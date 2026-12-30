import { appState } from '../state/appState';
import type { AudioTrack, Book } from '../types';
import { bookSummary, completeBook, requireCompleteBook } from './bookIntegrity';
import { changeStoredBook, loadBookById } from './dbService';
import { hydrateBookFromCloud, syncInBackground } from './firebase/firebaseSyncService';
import { naturalSortAudioTracks } from '../utils/sorting';
import { showToast } from '../utils/toast';

export async function resolveBook(id: string): Promise<Book> {
  const stored = await loadBookById(id);
  if (stored && completeBook(stored)) return stored;
  const full = await hydrateBookFromCloud(id);
  if (!full) throw new Error('Không thể tải đủ trang hoặc bài nghe. Kiểm tra kết nối rồi thử lại.');
  requireCompleteBook(full);
  return full;
}

type Edit = { add: AudioTrack[] } | { remove: string } | { sort: true };

export async function editAudio(id: string, edit: Edit): Promise<Book> {
  await resolveBook(id);
  let result: Book;
  await changeStoredBook(id, current => {
    if (!current) throw new Error('Không tìm thấy sách.');
    requireCompleteBook(current);
    const tracks = current.audioTracks || [];
    const removed = new Set(current.deletedTrackIds);
    let next: AudioTrack[];
    if ('remove' in edit) {
      if (!tracks.some(t => t.id === edit.remove)) throw new Error('Không tìm thấy bài nghe.');
      removed.add(edit.remove);
      next = tracks.filter(t => t.id !== edit.remove);
    } else {
      next = naturalSortAudioTracks('add' in edit ? [...tracks, ...edit.add] : tracks);
    }
    result = { ...current, audioTracks: next, deletedTrackIds: [...removed],
      lastModified: Math.max(Date.now(), (current.lastModified ?? 0) + 1) };
    requireCompleteBook(result);
    return result;
  });
  syncInBackground(result!, { includePages: false, includeAudio: true });
  return result!;
}

export async function tryEditAudio(id: string, edit: Edit): Promise<Book | null> {
  try {
    const saved = await editAudio(id, edit);
    appState.set('allBooks', appState.get('allBooks').map(b => b.id === id ? bookSummary(saved) : b));
    if (appState.get('currentBook')?.id === id) appState.set('currentBook', saved);
    return saved;
  }
  catch {
    showToast('Chưa thể lưu bài nghe. Hãy kiểm tra kết nối và tải đủ sách trước khi thử lại.');
    return null;
  }
}
