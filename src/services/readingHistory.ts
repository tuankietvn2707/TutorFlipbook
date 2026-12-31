import { libraryDatabaseName } from './librarySession';
import type { Book } from '../types';
import { showToast } from '../utils/toast';

export interface Progress { page: number; time: number; favorite: boolean; marks: number[] }
type Shelf = Record<string, Progress>;
function key() { return libraryDatabaseName() + ':reader-v1'; }
export function historyForReader(): Shelf {
  try {
    return Object.assign(Object.create(null), JSON.parse(localStorage.getItem(key()) || '{}'));
  } catch { return Object.create(null); }
}
export function changeProgress(id: string, patch: Partial<Progress>) {
  try {
    const shelf = historyForReader();
    shelf[id] = {page:1, time:0, favorite:false, marks:[], ...shelf[id], ...patch};
    localStorage.setItem(key(), JSON.stringify(shelf));
  } catch { showToast('Không thể lưu vị trí đọc trên thiết bị này.'); }
}
export function resumeBook(books: Book[], history = historyForReader()) {
  return [...books].sort((a,b) => (history[b.id]?.time || 0) - (history[a.id]?.time || 0))[0];
}
export function searchKey(text:string) {
  return text.toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d').trim();
}
