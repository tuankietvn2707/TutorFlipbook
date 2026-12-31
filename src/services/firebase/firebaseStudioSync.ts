import {
  collection, doc, getDoc, getDocs, query, runTransaction, serverTimestamp, setDoc, where
} from 'firebase/firestore';
import { assertLibrarySession } from '../librarySession';
import { SmartNoteRecord, isPrivateNoteRecord } from '../notes/notesTypes';
import { loadSmartNote, saveSmartNote } from '../notes/notesDbService';
import { auth, db, withTimeout } from './firebaseClient';
import { getVerifiedEmailLibraryId } from './firebaseLibraryPath';
import {
  canonicalToDocId, computePayloadChecksum, reassembleVerifiedChunks,
  splitUtf8Chunks, utf8ByteLength, VerifiedChunkPart
} from './studioChunkCodec';

export type StudioSyncResult =
  | { status: 'synced'; revision: number; docId: string }
  | { status: 'skipped' }
  | { status: 'conflict'; remoteRevision: number };

const inferSessionId = (note: SmartNoteRecord): string =>
  note.sessionId || (note.id.split('::')[1] || 'default');
export async function syncSmartNoteToCloud(note: SmartNoteRecord): Promise<StudioSyncResult> {
  assertLibrarySession();
  const libraryId = getVerifiedEmailLibraryId();
  const uid = auth.currentUser?.uid;
  if (!libraryId || !uid) return { status: 'skipped' };

  const docId = canonicalToDocId('sn', note.id);
  const noteRef = doc(db, 'libraries', libraryId, 'studioNotes', docId);
  const chunksCol = collection(db, 'libraries', libraryId, 'studioNotes', docId, 'chunks');

  const expectedBaseRev = note.cloudRevision ?? 0;
  const preSnap = await withTimeout(getDoc(noteRef), 15000);
  if (preSnap.exists()) {
    const remoteRev = (preSnap.data() as { revision?: number }).revision || 0;
    if (remoteRev > expectedBaseRev) return { status: 'conflict', remoteRevision: remoteRev };
  }

  const payload = JSON.stringify({ html: note.html || '', plainText: note.plainText || '' });
  const totalBytes = utf8ByteLength(payload);
  const checksum = computePayloadChecksum(payload);
  const chunks = splitUtf8Chunks(payload);
  const nextRevision = expectedBaseRev + 1;

  // Step 1: Upload all revision-scoped chunks BEFORE publishing manifest
  for (let i = 0; i < chunks.length; i++) {
    assertLibrarySession();
    const chunkId = `r${nextRevision}_c${i}`;
    await withTimeout(
      setDoc(doc(chunksCol, chunkId), {
        ownerId: uid,
        ownerEmail: libraryId,
        noteDocId: docId,
        revision: nextRevision,
        chunkIndex: i,
        data: chunks[i],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }),
      25000,
      'Tải gói dữ liệu ghi chú quá thời gian chờ.'
    );
  }

  // Step 2: Atomic compare-and-set manifest publish via Firestore transaction
  const visibility = isPrivateNoteRecord(note) ? 'private' : 'teaching';
  const sessionId = inferSessionId(note);

  const txResult = await withTimeout(
    runTransaction(db, async (tx) => {
      const snap = await tx.get(noteRef);
      if (snap.exists()) {
        const remote = snap.data() as { revision?: number };
        const remoteRev = remote.revision || 0;
        if (remoteRev > expectedBaseRev) {
          return { status: 'conflict' as const, remoteRevision: remoteRev };
        }
        tx.update(noteRef, {
          ownerId: uid,
          canonicalId: note.id,
          bookId: note.bookId,
          sessionId,
          visibility,
          scope: note.scope,
          pageNumber: note.pageNumber ?? null,
          revision: nextRevision,
          chunkCount: chunks.length,
          totalBytes,
          checksum,
          lastModified: note.updatedAt,
          deletedAt: note.deletedAt ?? null,
          updatedAt: serverTimestamp()
        });
      } else {
        tx.set(noteRef, {
          id: docId,
          canonicalId: note.id,
          ownerId: uid,
          ownerEmail: libraryId,
          bookId: note.bookId,
          sessionId,
          visibility,
          scope: note.scope,
          pageNumber: note.pageNumber ?? null,
          revision: nextRevision,
          chunkCount: chunks.length,
          totalBytes,
          checksum,
          lastModified: note.updatedAt,
          deletedAt: note.deletedAt ?? null,
          migratedFromLegacy: Boolean(note.migratedFromLegacy),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
      return { status: 'synced' as const, revision: nextRevision, docId };
    }),
    25000
  );

  assertLibrarySession();
  if (txResult.status === 'synced') {
    await saveSmartNote({
      id: note.id,
      bookId: note.bookId,
      sessionId,
      visibility,
      scope: note.scope,
      pageNumber: note.pageNumber,
      html: note.html,
      updatedAt: note.updatedAt,
      cloudRevision: nextRevision,
      deletedAt: note.deletedAt ?? null
    });
  }
  return txResult;
}

/** Pulls Smart Notes for a book, verifying chunks & checksum; fails closed preserving local copy. */
export async function pullStudioNotesFromCloud(bookId: string): Promise<{ updated: number; failed: number }> {
  assertLibrarySession();
  const libraryId = getVerifiedEmailLibraryId();
  if (!libraryId) return { updated: 0, failed: 0 };

  const colRef = collection(db, 'libraries', libraryId, 'studioNotes');
  const snap = await withTimeout(
    getDocs(query(colRef, where('ownerEmail', '==', libraryId), where('bookId', '==', bookId))),
    25000
  );
  assertLibrarySession();

  let updated = 0;
  let failed = 0;

  for (const d of snap.docs) {
    const m = d.data() as any;
    const canonicalId: string = m.canonicalId || m.id;
    const remoteRev: number = m.revision || 1;
    const local = await loadSmartNote(canonicalId);

    // Skip if local already has this revision or newer
    if (local && (local.cloudRevision ?? 0) >= remoteRev) continue;

    try {
      const chunksCol = collection(db, 'libraries', libraryId, 'studioNotes', d.id, 'chunks');
      const chunkSnap = await withTimeout(
        getDocs(query(chunksCol, where('ownerEmail', '==', libraryId), where('revision', '==', remoteRev))),
        25000
      );
      const parts: VerifiedChunkPart[] = chunkSnap.docs.map(cd => {
        const cdata = cd.data() as { chunkIndex: number; data: string };
        return { chunkIndex: cdata.chunkIndex, data: cdata.data };
      });

      const joined = reassembleVerifiedChunks(parts, m.chunkCount, m.checksum, m.totalBytes);
      const parsed = JSON.parse(joined) as { html: string; plainText?: string };

      await saveSmartNote({
        id: canonicalId,
        bookId: m.bookId,
        sessionId: m.sessionId,
        visibility: m.visibility === 'private' ? 'private' : 'teaching',
        scope: m.scope === 'page' ? 'page' : 'lesson',
        pageNumber: typeof m.pageNumber === 'number' ? m.pageNumber : undefined,
        html: parsed.html || '',
        updatedAt: m.lastModified || Date.now(),
        cloudRevision: remoteRev,
        deletedAt: m.deletedAt ?? null
      });
      updated += 1;
    } catch {
      // Fail closed: keep previous good local copy intact
      failed += 1;
    }
  }
  return { updated, failed };
}

export { pullPageAnnotationFromCloud, syncPageAnnotationToCloud } from './firebaseStudioAnnotationSync';
