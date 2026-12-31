import { assertLibrarySession, libraryNotesDatabaseName } from '../librarySession';
import { SmartNoteRecord, SmartNoteVersion } from './notesTypes';
import { htmlToPlainText, sanitizeNoteHtml } from './notesSanitizer';

export const STORE_NOTES = 'notes';
export const STORE_VERSIONS = 'versions';
export const STORE_TEMPLATES = 'templates';
export const STORE_PREFS = 'prefs';
const DB_VERSION = 1;
const MAX_VERSIONS_PER_NOTE = 15;

export {
  deleteCustomTemplate,
  listCustomTemplates,
  loadNotesLayoutPrefs,
  saveCustomTemplate,
  saveNotesLayoutPrefs
} from './notesPrefsDb';

let notesConn: Promise<IDBDatabase> | undefined;
let notesConnName = '';

export function resetNotesDbConnection(): void {
  notesConn = undefined;
  notesConnName = '';
}

export async function initNotesDB(): Promise<IDBDatabase> {
  const name = libraryNotesDatabaseName();
  if (notesConn && notesConnName !== name) {
    resetNotesDbConnection();
  }
  notesConnName = name;
  notesConn ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(name, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NOTES)) {
        const store = db.createObjectStore(STORE_NOTES, { keyPath: 'id' });
        store.createIndex('bookId', 'bookId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_VERSIONS)) {
        const store = db.createObjectStore(STORE_VERSIONS, { keyPath: 'id' });
        store.createIndex('noteId', 'noteId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_TEMPLATES)) {
        db.createObjectStore(STORE_TEMPLATES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_PREFS)) {
        db.createObjectStore(STORE_PREFS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => { req.result.close(); resetNotesDbConnection(); };
      resolve(req.result);
    };
    req.onerror = () => { resetNotesDbConnection(); reject(req.error); };
  });
  const db = await notesConn;
  assertLibrarySession();
  return db;
}

export function makeNoteId(bookId: string, scope: 'lesson' | 'page' = 'lesson', pageNumber?: number): string {
  return scope === 'page' && pageNumber ? `${bookId}::page::${pageNumber}` : `${bookId}::lesson`;
}

export async function loadSmartNote(noteId: string): Promise<SmartNoteRecord | null> {
  const db = await initNotesDB();
  const rec = await new Promise<SmartNoteRecord | null>((resolve, reject) => {
    const req = db.transaction(STORE_NOTES, 'readonly').objectStore(STORE_NOTES).get(noteId);
    req.onsuccess = () => resolve((req.result as SmartNoteRecord) || null);
    req.onerror = () => reject(req.error);
  });
  assertLibrarySession();
  return rec;
}

export async function saveSmartNote(
  note: Omit<SmartNoteRecord, 'plainText' | 'updatedAt' | 'version'> & {
    updatedAt?: number;
    version?: number;
  },
  snapshotReason?: SmartNoteVersion['reason']
): Promise<SmartNoteRecord> {
  const db = await initNotesDB();
  const cleanHtml = sanitizeNoteHtml(note.html);
  const plainText = htmlToPlainText(cleanHtml);
  const now = note.updatedAt ?? Date.now();

  const saved = await new Promise<SmartNoteRecord>((resolve, reject) => {
    const stores = snapshotReason ? [STORE_NOTES, STORE_VERSIONS] : [STORE_NOTES];
    const tx = db.transaction(stores, 'readwrite');
    let finalRecord: SmartNoteRecord | null = null;
    tx.oncomplete = () => resolve(finalRecord!);
    tx.onabort = () => reject(tx.error || new Error('Không thể lưu ghi chú vào IndexedDB.'));
    tx.onerror = () => reject(tx.error || new Error('Lỗi khi lưu ghi chú.'));

    const noteStore = tx.objectStore(STORE_NOTES);
    const getReq = noteStore.get(note.id);
    getReq.onsuccess = () => {
      try {
        assertLibrarySession();
        const prev = getReq.result as SmartNoteRecord | undefined;
        finalRecord = {
          ...note,
          sessionId: note.sessionId ?? prev?.sessionId,
          visibility: note.visibility ?? prev?.visibility,
          html: cleanHtml,
          plainText,
          updatedAt: now,
          version: (prev?.version ?? 0) + 1,
          cloudRevision: note.cloudRevision ?? prev?.cloudRevision,
          migratedFromLegacy: note.migratedFromLegacy ?? prev?.migratedFromLegacy ?? false,
          deletedAt: note.deletedAt ?? null
        };
        noteStore.put(finalRecord);

        if (snapshotReason && prev && prev.plainText.trim()) {
          const ver: SmartNoteVersion = {
            id: `${note.id}::${now}::${Math.random().toString(36).slice(2, 6)}`,
            noteId: note.id,
            bookId: note.bookId,
            html: prev.html,
            plainText: prev.plainText,
            savedAt: prev.updatedAt || now,
            reason: snapshotReason
          };
          tx.objectStore(STORE_VERSIONS).put(ver);
        }
      } catch (err) {
        tx.abort();
        reject(err);
      }
    };
  });
  assertLibrarySession();
  if (snapshotReason) void pruneOldVersions(note.id);
  return saved;
}

async function pruneOldVersions(noteId: string): Promise<void> {
  try {
    const versions = await listNoteVersions(noteId);
    if (versions.length <= MAX_VERSIONS_PER_NOTE) return;
    const toDelete = versions.slice(MAX_VERSIONS_PER_NOTE);
    const db = await initNotesDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_VERSIONS, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      const store = tx.objectStore(STORE_VERSIONS);
      toDelete.forEach(v => store.delete(v.id));
    });
  } catch {
    // Non-fatal background cleanup
  }
}

export async function listNoteVersions(noteId: string): Promise<SmartNoteVersion[]> {
  const db = await initNotesDB();
  const list = await new Promise<SmartNoteVersion[]>((resolve, reject) => {
    const idx = db.transaction(STORE_VERSIONS, 'readonly').objectStore(STORE_VERSIONS).index('noteId');
    const req = idx.getAll(noteId);
    req.onsuccess = () => resolve((req.result as SmartNoteVersion[]) || []);
    req.onerror = () => reject(req.error);
  });
  assertLibrarySession();
  return list.sort((a, b) => b.savedAt - a.savedAt);
}
