import { collection, deleteDoc, doc, onSnapshot, query, where } from 'firebase/firestore';
import type { Book } from '../../types';
import { appState } from '../../state/appState';
import { bookSummary } from '../bookIntegrity';
import { changeStoredBook, loadAllBooksFromDB, storeCloudSummary } from '../dbService';
import { assertLibrarySession, isCurrentSession } from '../librarySession';
import { showToast } from '../../utils/toast';
import { db } from './firebaseClient';
import { getVerifiedEmailLibraryId } from './firebaseLibraryPath';
import { sanitizeFirestoreId } from './firebaseMediaHelpers';
import { deleteAllBookPagesFromCloud } from './firebasePageSync';
import { deleteBookAudioFromCloud } from './firebaseAudioDelete';
import { updateCloudSyncStatus } from './firebaseSyncState';
import { downloadCompleteBook } from './firebaseBookDownload';

let unsubscribe: (() => void) | undefined;
let generation = 0;
const knownCloudIds = new Set<string>();

export function markBookAsKnownInCloud(bookId: string): void {
  knownCloudIds.add(bookId);
}

export function stopCloudBooksSubscription(): void {
  generation++;
  unsubscribe?.();
  unsubscribe = undefined;
  knownCloudIds.clear();
}

export async function hydrateBookFromCloud(bookId: string): Promise<Book | null> {
  const libraryId = getVerifiedEmailLibraryId();
  if (!libraryId) return null;
  const book = await downloadCompleteBook(libraryId, sanitizeFirestoreId(bookId), 'libraries');
  if (!book) return null;
  await changeStoredBook(book.id, current => {
    if (current && !current.summaryOnly && current.lastModified !== current.cloudRevision) {
      throw new Error('Sách có thay đổi trên máy chưa đồng bộ.');
    }
    return book;
  });
  appState.set('allBooks', appState.get('allBooks').map(b => b.id === book.id ? bookSummary(book) : b));
  return book;
}

export async function deleteBookFromCloud(bookId: string): Promise<void> {
  const libraryId = getVerifiedEmailLibraryId();
  if (!libraryId) return;
  const safeId = sanitizeFirestoreId(bookId);
  await deleteAllBookPagesFromCloud(libraryId, safeId);
  await deleteBookAudioFromCloud(libraryId, safeId);
  assertLibrarySession();
  await deleteDoc(doc(db, 'libraries', libraryId, 'books', safeId));
  knownCloudIds.delete(safeId);
  updateCloudSyncStatus({ cloudBookCount: knownCloudIds.size });
}

export function subscribeToCloudBooks(
  libraryId: string, onSyncedChange: () => void,
  onInitialCloudIds?: (cloudIds: Set<string>) => void
): () => void {
  stopCloudBooksSubscription();
  const version = generation;
  const active = () => isCurrentSession() && version === generation && getVerifiedEmailLibraryId() === libraryId;
  const q = query(collection(db, 'libraries', libraryId, 'books'), where('ownerEmail', '==', libraryId));
  // Only compare successive server listings. A just-completed local upload may
  // already be known while an earlier snapshot is still being processed.
  let previousListing: Set<string> | undefined;
  let pending = Promise.resolve();
  const failed = () => {
    if (active()) showToast('Không thể cập nhật thư viện từ Firebase. Hãy kiểm tra kết nối.');
  };
  unsubscribe = onSnapshot(q, { includeMetadataChanges: true }, snapshot => {
    // Cache-only results and pending writes are not authoritative deletion events.
    if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
    pending = pending.then(async () => {
      if (!active()) return;
      const ids = new Set(snapshot.docs.map(d => d.id));
      for (const d of snapshot.docs) {
        const meta = d.data();
        if (!active()) return;
        if (meta.syncStatus !== 'synced') continue;
        await storeCloudSummary({
          id: d.id, title: meta.title, category: meta.category, color: meta.color,
          totalPages: meta.totalPages, coverImage: meta.coverImage, pages: [],
          audioTracks: new Array(meta.audioCount || 0), videoUrl: meta.videoUrl,
          createdAt: meta.bookCreatedAt, lastModified: meta.lastModified, cloudRevision: meta.lastModified
        });
      }
      for (const id of previousListing || []) {
        if (!active()) return;
        if (!ids.has(id)) await changeStoredBook(id, current =>
          current?.cloudRevision !== undefined && current.lastModified === current.cloudRevision ? null : undefined
        );
      }
      const books = await loadAllBooksFromDB(false);
      if (!active()) return;
      knownCloudIds.clear();
      ids.forEach(id => knownCloudIds.add(id));
      appState.set('allBooks', books);
      updateCloudSyncStatus({ cloudBookCount: ids.size, lastSyncedAt: new Date().toLocaleTimeString('vi-VN') });
      onSyncedChange();
      if (!previousListing) onInitialCloudIds?.(new Set(ids));
      previousListing = ids;
    }).catch(failed);
  }, failed);
  return stopCloudBooksSubscription;
}
