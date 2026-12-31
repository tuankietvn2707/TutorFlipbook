import { assertLibrarySession, libraryNotesDatabaseName } from '../librarySession';
import { loadSmartNote } from '../notes/notesDbService';
import { loadPageAnnotations } from '../annotation/annotationDbService';
import { isVerifiedEmailSignedIn } from './firebaseLibraryPath';
import { pullStudioNotesFromCloud, syncSmartNoteToCloud } from './firebaseStudioSync';
import { pullPageAnnotationFromCloud, syncPageAnnotationToCloud } from './firebaseStudioAnnotationSync';
import { pullSessionsFromCloud, pullTemplatesAndPrefsFromCloud } from './firebaseStudioMetaSync';

export type StudioQueueItem =
  | { kind: 'note'; id: string; bookId: string }
  | { kind: 'annotation'; id: string; bookId: string; sessionId: string; pageIndex: number };

export type StudioSyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error' | 'conflict';

type StatusListener = (status: StudioSyncStatus, detail?: string) => void;

const listeners = new Set<StatusListener>();
let currentStatus: StudioSyncStatus = 'idle';
let processing = false;
let retryCount = 0;
let retryTimer: number | null = null;
let onlineWired = false;

function queueKey(): string {
  return `tf_studio_sync_q:${libraryNotesDatabaseName()}`;
}

function readQueue(): StudioQueueItem[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(queueKey());
    return raw ? (JSON.parse(raw) as StudioQueueItem[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(items: StudioQueueItem[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(queueKey(), JSON.stringify(items));
  } catch {
    // ignore storage quota
  }
}

function emitStatus(status: StudioSyncStatus, detail = ''): void {
  currentStatus = status;
  listeners.forEach(fn => fn(status, detail));
}

export function getStudioSyncStatus(): StudioSyncStatus {
  return currentStatus;
}

export function subscribeStudioSyncStatus(fn: StatusListener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getPendingStudioSyncCount(): number {
  try {
    return readQueue().length;
  } catch {
    return 0;
  }
}

export async function enqueueStudioSync(item: StudioQueueItem): Promise<void> {
  try {
    assertLibrarySession();
  } catch {
    return;
  }
  const items = readQueue().filter(x => !(x.kind === item.kind && x.id === item.id));
  items.push(item);
  writeQueue(items);

  if (!onlineWired && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    onlineWired = true;
    window.addEventListener('online', () => { void flushStudioSyncQueue(); });
    window.addEventListener('offline', () => emitStatus('offline'));
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    emitStatus('offline');
    return;
  }
  if (!isVerifiedEmailSignedIn()) return;
  void flushStudioSyncQueue();
}

export async function flushStudioSyncQueue(): Promise<StudioSyncStatus> {
  if (processing) return currentStatus;
  if (!isVerifiedEmailSignedIn()) return 'idle';
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    emitStatus('offline');
    return 'offline';
  }

  const queue = readQueue();
  if (!queue.length) return currentStatus;

  processing = true;
  emitStatus('syncing');
  const remaining: StudioQueueItem[] = [];
  let hadConflict = false;
  let hadError = false;

  try {
    for (const item of queue) {
      assertLibrarySession();
      try {
        if (item.kind === 'note') {
          const rec = await loadSmartNote(item.id);
          if (!rec) continue;
          const res = await syncSmartNoteToCloud(rec);
          if (res.status === 'conflict') { hadConflict = true; remaining.push(item); }
          else if (res.status === 'skipped') remaining.push(item);
        } else if (item.kind === 'annotation') {
          const rec = await loadPageAnnotations(item.bookId, item.sessionId, item.pageIndex);
          if (!rec) continue;
          const res = await syncPageAnnotationToCloud(rec);
          if (res.status === 'conflict') { hadConflict = true; remaining.push(item); }
          else if (res.status === 'skipped') remaining.push(item);
        }
      } catch {
        hadError = true;
        remaining.push(item);
      }
    }
  } finally {
    processing = false;
  }

  writeQueue(remaining);

  if (hadConflict) {
    emitStatus('conflict', 'Có xung đột phiên bản trên Cloud');
    return 'conflict';
  }
  if (hadError || remaining.length > 0) {
    retryCount = Math.min(5, retryCount + 1);
    const delayMs = Math.min(30000, 2000 * Math.pow(2, retryCount - 1));
    if (retryTimer) window.clearTimeout(retryTimer);
    if (typeof window !== 'undefined' && typeof window.setTimeout === 'function') {
      retryTimer = window.setTimeout(() => { void flushStudioSyncQueue(); }, delayMs);
    }
    emitStatus('error', 'Đồng bộ thất bại — đang thử lại');
    return 'error';
  }

  retryCount = 0;
  emitStatus('synced');
  return 'synced';
}

export async function pullAllStudioDataForBook(bookId: string, sessionId?: string, pageIndex?: number): Promise<void> {
  if (!isVerifiedEmailSignedIn()) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    emitStatus('offline');
    return;
  }
  emitStatus('syncing');
  try {
    await pullSessionsFromCloud(bookId);
    const noteRes = await pullStudioNotesFromCloud(bookId);
    if (sessionId && typeof pageIndex === 'number') {
      await pullPageAnnotationFromCloud(bookId, sessionId, pageIndex).catch(() => false);
    }
    await pullTemplatesAndPrefsFromCloud().catch(() => {});
    emitStatus(noteRes.failed > 0 ? 'error' : 'synced');
  } catch {
    emitStatus('error', 'Không thể tải ghi chú từ Cloud');
  }
}
