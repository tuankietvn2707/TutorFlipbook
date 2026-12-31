import {
  collection, doc, getDoc, getDocs, query, runTransaction, serverTimestamp, setDoc, where
} from 'firebase/firestore';
import { assertLibrarySession } from '../librarySession';
import { AnnotationObject, makeAnnotationId, PageAnnotationRecord } from '../annotation/annotationTypes';
import { loadPageAnnotations, savePageAnnotations } from '../annotation/annotationDbService';
import { auth, db, withTimeout } from './firebaseClient';
import { getVerifiedEmailLibraryId } from './firebaseLibraryPath';
import {
  canonicalToDocId, computePayloadChecksum, reassembleVerifiedChunks,
  splitUtf8Chunks, utf8ByteLength, VerifiedChunkPart
} from './studioChunkCodec';
import type { StudioSyncResult } from './firebaseStudioSync';

/**
 * Uploads vector annotations of ANY size (1k, 30k, 100k+ points) without truncation.
 * Chunks UTF-8 JSON into revision-scoped chunk docs and publishes manifest atomically.
 */
export async function syncPageAnnotationToCloud(
  rec: PageAnnotationRecord & { cloudRevision?: number }
): Promise<StudioSyncResult> {
  assertLibrarySession();
  const libraryId = getVerifiedEmailLibraryId();
  const uid = auth.currentUser?.uid;
  if (!libraryId || !uid) return { status: 'skipped' };

  const canonicalId = rec.id || makeAnnotationId(rec.bookId, rec.sessionId, rec.pageIndex);
  const docId = canonicalToDocId('sa', canonicalId);
  const annRef = doc(db, 'libraries', libraryId, 'studioAnnotations', docId);
  const chunksCol = collection(db, 'libraries', libraryId, 'studioAnnotations', docId, 'chunks');

  const expectedBaseRev = rec.cloudRevision ?? 0;
  const preSnap = await withTimeout(getDoc(annRef), 15000);
  if (preSnap.exists()) {
    const remoteRev = (preSnap.data() as { revision?: number }).revision || 0;
    if (remoteRev > expectedBaseRev) return { status: 'conflict', remoteRevision: remoteRev };
  }

  const payload = JSON.stringify(rec.objects || []);
  const totalBytes = utf8ByteLength(payload);
  const checksum = computePayloadChecksum(payload);
  const chunks = splitUtf8Chunks(payload);
  const nextRevision = expectedBaseRev + 1;

  for (let i = 0; i < chunks.length; i++) {
    assertLibrarySession();
    const chunkId = `r${nextRevision}_c${i}`;
    await withTimeout(
      setDoc(doc(chunksCol, chunkId), {
        ownerId: uid,
        ownerEmail: libraryId,
        annDocId: docId,
        revision: nextRevision,
        chunkIndex: i,
        data: chunks[i],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }),
      25000,
      'Tải gói dữ liệu nét vẽ PDF quá thời gian chờ.'
    );
  }

  const txResult = await withTimeout(
    runTransaction(db, async (tx) => {
      const snap = await tx.get(annRef);
      if (snap.exists()) {
        const remote = snap.data() as { revision?: number };
        const remoteRev = remote.revision || 0;
        if (remoteRev > expectedBaseRev) {
          return { status: 'conflict' as const, remoteRevision: remoteRev };
        }
        tx.update(annRef, {
          ownerId: uid,
          canonicalId,
          bookId: rec.bookId,
          sessionId: rec.sessionId,
          pageIndex: Math.max(0, rec.pageIndex),
          revision: nextRevision,
          chunkCount: chunks.length,
          totalBytes,
          checksum,
          lastModified: rec.updatedAt,
          updatedAt: serverTimestamp()
        });
      } else {
        tx.set(annRef, {
          id: docId,
          canonicalId,
          ownerId: uid,
          ownerEmail: libraryId,
          bookId: rec.bookId,
          sessionId: rec.sessionId,
          pageIndex: Math.max(0, rec.pageIndex),
          revision: nextRevision,
          chunkCount: chunks.length,
          totalBytes,
          checksum,
          lastModified: rec.updatedAt,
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
    await savePageAnnotations(rec.bookId, rec.sessionId, rec.pageIndex, rec.objects, nextRevision);
  }
  return txResult;
}

/**
 * Downloads and verifies all annotation chunks before replacing IndexedDB.
 * Fails closed and preserves previous good local annotations if any chunk is missing/corrupt.
 */
export async function pullPageAnnotationFromCloud(
  bookId: string,
  sessionId: string,
  pageIndex: number
): Promise<boolean> {
  assertLibrarySession();
  const libraryId = getVerifiedEmailLibraryId();
  if (!libraryId) return false;

  const canonicalId = makeAnnotationId(bookId, sessionId, pageIndex);
  const docId = canonicalToDocId('sa', canonicalId);
  const annRef = doc(db, 'libraries', libraryId, 'studioAnnotations', docId);
  const snap = await withTimeout(getDoc(annRef), 20000);
  if (!snap.exists()) return false;

  const m = snap.data() as any;
  const remoteRev: number = m.revision || 1;
  const local = await loadPageAnnotations(bookId, sessionId, pageIndex);
  if (local && (local.cloudRevision ?? 0) >= remoteRev) return false;

  const chunksCol = collection(db, 'libraries', libraryId, 'studioAnnotations', docId, 'chunks');
  const chunkSnap = await withTimeout(
    getDocs(query(chunksCol, where('ownerEmail', '==', libraryId), where('revision', '==', remoteRev))),
    25000
  );
  const parts: VerifiedChunkPart[] = chunkSnap.docs.map(cd => {
    const cdata = cd.data() as { chunkIndex: number; data: string };
    return { chunkIndex: cdata.chunkIndex, data: cdata.data };
  });

  const joined = reassembleVerifiedChunks(parts, m.chunkCount, m.checksum, m.totalBytes);
  const parsed = JSON.parse(joined) as AnnotationObject[];
  if (!Array.isArray(parsed)) throw new Error('Dữ liệu nét vẽ tải về không hợp lệ.');

  await savePageAnnotations(bookId, sessionId, pageIndex, parsed, remoteRev);
  return true;
}
