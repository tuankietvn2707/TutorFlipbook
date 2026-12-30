import { loadAllBooksFromDB, loadBookById } from '../dbService';
import { completeBook } from '../bookIntegrity';
import { assertLibrarySession, isCurrentSession } from '../librarySession';
import { showToast } from '../../utils/toast';
import { auth } from './firebaseClient';
import { getVerifiedEmailLibraryId, listLegacyUidBookIds } from './firebaseLibraryPath';
import { downloadCompleteBook } from './firebaseBookDownload';
import { syncBookToCloud } from './firebaseSyncService';

let activeBatch: Promise<number> | null = null;

async function pushChanges(): Promise<number> {
  let count = 0;
  let failed = 0;
  for (const row of await loadAllBooksFromDB(false)) {
    assertLibrarySession();
    // A cloud listing is not a local edit. Never upload it, even for one-page books.
    if (row.cloudRevision !== undefined && row.lastModified === row.cloudRevision) continue;
    const book = await loadBookById(row.id);
    if (!book || book.summaryOnly || book.needsRefresh) continue;
    if (!completeBook(book)) { failed++; continue; }
    try {
      await syncBookToCloud(book);
      count++;
    } catch {
      assertLibrarySession();
      failed++;
    }
  }
  if (failed) throw new Error(`Đã tải lên ${count} sách. Còn ${failed} sách chưa đồng bộ, bản trên máy được giữ nguyên.`);
  return count;
}

export async function migrateLegacyBooksAndSyncLocal(existingCloudIds: Set<string>): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !getVerifiedEmailLibraryId() || activeBatch) return;
  activeBatch = (async () => {
    const ids = await listLegacyUidBookIds(uid);
    for (const id of ids) {
      assertLibrarySession();
      if (existingCloudIds.has(id) || await loadBookById(id)) continue;
      const book = await downloadCompleteBook(uid, id, 'users');
      if (book) await syncBookToCloud(book);
    }
    return pushChanges();
  })();
  try {
    await activeBatch;
  } catch {
    if (isCurrentSession()) showToast('Đồng bộ chưa hoàn tất. Đã giữ bản trên máy để thử lại.');
  } finally {
    activeBatch = null;
  }
}

export async function syncAllLocalBooksToCloud(): Promise<number> {
  if (!getVerifiedEmailLibraryId()) return 0;
  if (activeBatch) return activeBatch;
  activeBatch = pushChanges();
  try { return await activeBatch; }
  finally { activeBatch = null; }
}
