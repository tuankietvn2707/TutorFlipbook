import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { assertLibrarySession } from '../librarySession';
import { SmartNoteRecord } from '../notes/notesTypes';
import { saveSmartNote, loadSmartNote } from '../notes/notesDbService';
import { PageAnnotationRecord } from '../annotation/annotationTypes';
import { loadPageAnnotations, savePageAnnotations } from '../annotation/annotationDbService';
import { auth, db, withTimeout } from './firebaseClient';
import { getVerifiedEmailLibraryId } from './firebaseLibraryPath';
import { sanitizeFirestoreId } from './firebaseMediaHelpers';

/**
 * Local-first, conflict-safe Cloud Sync for Smart Notes and Vector Annotations.
 * Completely separate from PDF/Audio book documents — never reloads or touches books!
 */
export async function syncSmartNoteToCloud(note: SmartNoteRecord): Promise<'synced' | 'skipped' | 'conflict_remote_newer'> {
  assertLibrarySession();
  const libraryId = getVerifiedEmailLibraryId();
  const uid = auth.currentUser?.uid;
  if (!libraryId || !uid) return 'skipped';

  const docId = sanitizeFirestoreId(note.id);
  const ref = doc(db, 'libraries', libraryId, 'studioNotes', docId);
  const snap = await withTimeout(getDoc(ref), 15000);

  if (snap.exists()) {
    const remote = snap.data() as { lastModified?: number; html?: string; version?: number; deletedAt?: number | null };
    // Never overwrite a newer remote revision with an older local copy
    if ((remote.lastModified || 0) > (note.updatedAt || 0)) {
      await saveSmartNote({
        id: note.id,
        bookId: note.bookId,
        scope: note.scope,
        pageNumber: note.pageNumber,
        html: remote.html || '',
        updatedAt: remote.lastModified,
        deletedAt: remote.deletedAt ?? null
      });
      return 'conflict_remote_newer';
    }
    await withTimeout(updateDoc(ref, {
      ownerId: uid,
      html: note.html.slice(0, 450000),
      plainText: note.plainText.slice(0, 200000),
      version: Math.max(1, note.version || 1),
      lastModified: note.updatedAt,
      deletedAt: note.deletedAt ?? null,
      updatedAt: serverTimestamp()
    }), 15000);
  } else {
    await withTimeout(setDoc(ref, {
      id: docId,
      ownerId: uid,
      ownerEmail: libraryId,
      bookId: sanitizeFirestoreId(note.bookId),
      scope: note.scope,
      ...(note.pageNumber !== undefined && { pageNumber: note.pageNumber }),
      html: note.html.slice(0, 450000),
      plainText: note.plainText.slice(0, 200000),
      version: Math.max(1, note.version || 1),
      lastModified: note.updatedAt,
      deletedAt: note.deletedAt ?? null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }), 15000);
  }
  assertLibrarySession();
  return 'synced';
}

export async function pullStudioNotesFromCloud(bookId: string): Promise<number> {
  assertLibrarySession();
  const libraryId = getVerifiedEmailLibraryId();
  if (!libraryId) return 0;

  const safeBookId = sanitizeFirestoreId(bookId);
  const colRef = collection(db, 'libraries', libraryId, 'studioNotes');
  const snap = await withTimeout(
    getDocs(query(colRef, where('ownerEmail', '==', libraryId), where('bookId', '==', safeBookId))),
    20000
  );
  assertLibrarySession();

  let updated = 0;
  for (const d of snap.docs) {
    const data = d.data() as any;
    const local = await loadSmartNote(data.id);
    if (!local || (data.lastModified || 0) > (local.updatedAt || 0)) {
      await saveSmartNote({
        id: data.id,
        bookId: data.bookId,
        scope: data.scope === 'page' ? 'page' : 'lesson',
        pageNumber: data.pageNumber,
        html: data.html || '',
        updatedAt: data.lastModified || Date.now(),
        deletedAt: data.deletedAt ?? null
      });
      updated += 1;
    }
  }
  return updated;
}

export async function syncPageAnnotationToCloud(rec: PageAnnotationRecord): Promise<'synced' | 'skipped' | 'conflict_remote_newer'> {
  assertLibrarySession();
  const libraryId = getVerifiedEmailLibraryId();
  const uid = auth.currentUser?.uid;
  if (!libraryId || !uid) return 'skipped';

  const docId = sanitizeFirestoreId(rec.id);
  const ref = doc(db, 'libraries', libraryId, 'studioAnnotations', docId);
  const snap = await withTimeout(getDoc(ref), 15000);
  const objectsJson = JSON.stringify(rec.objects || []).slice(0, 450000);

  if (snap.exists()) {
    const remote = snap.data() as { lastModified?: number; objectsJson?: string };
    if ((remote.lastModified || 0) > (rec.updatedAt || 0)) {
      try {
        const parsed = JSON.parse(remote.objectsJson || '[]');
        await savePageAnnotations(rec.bookId, rec.sessionId, rec.pageIndex, parsed);
      } catch {}
      return 'conflict_remote_newer';
    }
    await withTimeout(updateDoc(ref, {
      ownerId: uid,
      objectsJson,
      version: Math.max(1, rec.version || 1),
      lastModified: rec.updatedAt,
      updatedAt: serverTimestamp()
    }), 15000);
  } else {
    await withTimeout(setDoc(ref, {
      id: docId,
      ownerId: uid,
      ownerEmail: libraryId,
      bookId: sanitizeFirestoreId(rec.bookId),
      sessionId: sanitizeFirestoreId(rec.sessionId),
      pageIndex: Math.max(0, rec.pageIndex),
      objectsJson,
      version: Math.max(1, rec.version || 1),
      lastModified: rec.updatedAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }), 15000);
  }
  assertLibrarySession();
  return 'synced';
}

export async function pullPageAnnotationFromCloud(
  bookId: string,
  sessionId: string,
  pageIndex: number
): Promise<boolean> {
  assertLibrarySession();
  const libraryId = getVerifiedEmailLibraryId();
  if (!libraryId) return false;
  const local = await loadPageAnnotations(bookId, sessionId, pageIndex);
  const docId = sanitizeFirestoreId(`${bookId}::${sessionId}::${pageIndex}`);
  const snap = await withTimeout(getDoc(doc(db, 'libraries', libraryId, 'studioAnnotations', docId)), 15000);
  if (!snap.exists()) return false;
  const data = snap.data() as { lastModified?: number; objectsJson?: string };
  if (!local || (data.lastModified || 0) > (local.updatedAt || 0)) {
    try {
      await savePageAnnotations(bookId, sessionId, pageIndex, JSON.parse(data.objectsJson || '[]'));
      return true;
    } catch {
      return false;
    }
  }
  return false;
}
