import { doc, getDocFromServer } from 'firebase/firestore';
import type { Book } from '../../types';
import { normalizeCategory, requireCompleteBook } from '../bookIntegrity';
import { assertLibrarySession } from '../librarySession';
import { db, withTimeout } from './firebaseClient';
import { downloadBookAudioFromCloud } from './firebaseAudioDownload';
import { downloadBookPagesFromCloud } from './firebasePageSync';

export async function downloadCompleteBook(
  owner: string, id: string, root: 'users' | 'libraries'
): Promise<Book | null> {
  const ref = doc(db, root, owner, 'books', id);
  const read = () => withTimeout(getDocFromServer(ref), 25000);
  const meta = (await read()).data();
  if (!meta) return null;
  if (meta.syncStatus !== 'synced' || meta.id !== id) throw new Error('Sách đang đồng bộ.');
  const pages = await downloadBookPagesFromCloud(owner, id, root);
  if (pages.length !== meta.totalPages) throw new Error('Thiếu trang trên Cloud.');
  const audioTracks = await downloadBookAudioFromCloud(owner, id, root);
  const after = (await read()).data();
  assertLibrarySession();
  if (!after || after.syncStatus !== 'synced' || after.lastModified !== meta.lastModified ||
      after.totalPages !== pages.length || after.audioCount !== audioTracks.length ||
      pages.length !== meta.totalPages || audioTracks.length !== meta.audioCount) {
    throw new Error('Sách chưa đủ dữ liệu hoặc đã thay đổi trong khi tải. Vui lòng thử lại.');
  }
  const book: Book = {
    id, title: meta.title, category: normalizeCategory(meta.category), color: meta.color,
    totalPages: meta.totalPages, coverImage: meta.coverImage || pages[0],
    pages, audioTracks, videoUrl: meta.videoUrl || '', fullContent: true,
    createdAt: meta.bookCreatedAt, lastModified: meta.lastModified,
    cloudRevision: root === 'libraries' ? meta.lastModified : undefined
  };
  requireCompleteBook(book);
  return book;
}
