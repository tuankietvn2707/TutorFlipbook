import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import type { Book } from '../../types';
import { changeStoredBook, loadBookById } from '../dbService';
import { normalizeCategory, requireCompleteBook } from '../bookIntegrity';
import { assertLibrarySession, isCurrentSession } from '../librarySession';
import { showToast } from '../../utils/toast';
import { auth, db } from './firebaseClient';
import { getVerifiedEmailLibraryId } from './firebaseLibraryPath';
import { compressCoverImageForCloud, sanitizeFirestoreId } from './firebaseMediaHelpers';
import { uploadBookPagesToCloud } from './firebasePageSync';
import { checkCloudTracks, uploadBookAudioToCloud } from './firebaseAudioSync';
import { updateCloudSyncStatus } from './firebaseSyncState';
import { markBookAsKnownInCloud } from './firebaseCloudBooks';

export {
  deleteBookFromCloud, hydrateBookFromCloud, stopCloudBooksSubscription, subscribeToCloudBooks
} from './firebaseCloudBooks';

type Options = { includePages?: boolean; includeAudio?: boolean };
let queue = Promise.resolve();

export async function syncBookToCloud(book: Book, options: Options = {}): Promise<void> {
  const libraryId = getVerifiedEmailLibraryId();
  const uid = auth.currentUser?.uid;
  if (!libraryId || !uid) return;
  requireCompleteBook(book);
  const task = queue.then(async () => {
    assertLibrarySession();
    const stored = await loadBookById(book.id);
    const latest = stored && (stored.lastModified ?? 0) >= (book.lastModified ?? 0) ? stored : book;
    if (latest.cloudRevision !== undefined && latest.cloudRevision === latest.lastModified) return;
    await upload(latest, uid, libraryId, options);
  });
  queue = task.catch(() => undefined);
  return task;
}

export function syncInBackground(book: Book, options?: Options): void {
  void syncBookToCloud(book, options).catch(() => {
    if (isCurrentSession()) showToast('Đã lưu trên máy. Chưa đồng bộ được, hãy kiểm tra Cloud trước khi thử lại.');
  });
}

async function upload(book: Book, uid: string, libraryId: string, options: Options): Promise<void> {
  requireCompleteBook(book);
  const bookId = sanitizeFirestoreId(book.id);
  const tracks = book.audioTracks || [];
  if (!book.id || bookId !== book.id || tracks.some(t => t.id !== sanitizeFirestoreId(t.id))) {
    throw new Error('Mã sách hoặc bài nghe không hợp lệ.');
  }
  const ref = doc(db, 'libraries', libraryId, 'books', bookId);
  const revision = book.lastModified ?? Date.now();
  const progress = (progressPercent: number, syncingLabel: string) =>
    updateCloudSyncStatus({ isSyncing: true, syncingLabel, progressPercent });

  progress(5, 'Đang kiểm tra phiên bản sách…');
  try {
    const coverImage = await compressCoverImageForCloud(book.coverImage || book.pages[0]);
    const fields = {
      ownerId: uid, title: (book.title || 'Sách').slice(0, 300),
      category: normalizeCategory(book.category), color: (book.color || 'emerald').slice(0, 32),
      totalPages: book.totalPages, coverImage, videoUrl: (book.videoUrl || '').slice(0, 2048),
      audioCount: tracks.length, syncStatus: 'syncing', lastModified: revision, updatedAt: serverTimestamp()
    };

    if (options.includeAudio === false && (tracks.length || book.deletedTrackIds?.length)) {
      throw new Error('Cần đồng bộ cả bài nghe để giữ đúng nội dung sách.');
    }
    const knownTracks = book.cloudRevision !== undefined || book.pendingRevision !== undefined
      ? await checkCloudTracks(libraryId, bookId, tracks, book.deletedTrackIds) : undefined;
    // Claim the version atomically so two devices cannot silently replace one another.
    const mode = await runTransaction(db, async tx => {
      const remote = (await tx.get(ref)).data();
      assertLibrarySession();
      if (!remote) {
        if (book.cloudRevision !== undefined) throw new Error('Sách đã bị xóa ở thiết bị khác.');
        tx.set(ref, { ...fields, id: bookId, ownerEmail: libraryId, createdAt: serverTimestamp(),
          bookCreatedAt: (book.createdAt || new Date().toISOString()).slice(0, 64) });
        return 'new';
      }
      if (remote.totalPages !== book.totalPages) throw new Error('Số trang không khớp với Cloud.');
      if (remote.lastModified === revision) return remote.syncStatus === 'synced' ? 'done' : 'retry';
      if (remote.syncStatus === 'syncing' && remote.lastModified === book.pendingRevision) {
        tx.update(ref, fields);
        return 'retry';
      }
      if (remote.syncStatus !== 'synced' || remote.lastModified !== book.cloudRevision) {
        throw new Error('Cloud có thay đổi chưa tải về. Đã giữ cả hai bản.');
      }
      tx.update(ref, fields);
      return 'edit';
    });

    if (mode !== 'done') {
      await changeStoredBook(bookId, local => {
        if (local && !local.summaryOnly) return { ...local, pendingRevision: revision };
      });
      // The editor never replaces a PDF. Only a new book or its retry needs pages.
      if (mode === 'new' || (mode === 'retry' && book.cloudRevision === undefined)) {
        await uploadBookPagesToCloud(libraryId, uid, bookId, book.pages,
          (n, total) => progress(10 + Math.round(n / total * 60), 'Đang tải trang sách…'), mode === 'new');
      }
      assertLibrarySession();
      await uploadBookAudioToCloud(libraryId, uid, bookId, tracks,
        (n, total) => progress(75 + Math.round(n / Math.max(total, 1) * 20), 'Đang tải bài nghe…'),
        mode === 'new', book.deletedTrackIds, knownTracks, mode === 'retry');
      await runTransaction(db, async tx => {
        const current = (await tx.get(ref)).data();
        assertLibrarySession();
        if (current?.lastModified !== revision) throw new Error('Phiên bản sách đã thay đổi.');
        tx.update(ref, { syncStatus: 'synced', updatedAt: serverTimestamp() });
      });
    }
    await changeStoredBook(bookId, local => {
      if (!local || local.summaryOnly || local.cloudRevision !== book.cloudRevision) return;
      return { ...local, cloudRevision: revision, pendingRevision: undefined,
        deletedTrackIds: local.deletedTrackIds?.filter(id => !book.deletedTrackIds?.includes(id)) };
    });
    markBookAsKnownInCloud(bookId);
    updateCloudSyncStatus({ progressPercent: 100, lastSyncedAt: new Date().toLocaleTimeString('vi-VN') });
  } finally {
    updateCloudSyncStatus({ isSyncing: false, syncingLabel: '' });
  }
}
