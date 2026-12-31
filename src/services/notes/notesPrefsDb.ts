import { assertLibrarySession } from '../librarySession';
import { initNotesDB, STORE_PREFS, STORE_TEMPLATES } from './notesDbService';
import { sanitizeNoteHtml } from './notesSanitizer';
import { DEFAULT_NOTES_LAYOUT_PREFS, NotesLayoutPrefs, TeachingTemplate } from './notesTypes';

export async function loadNotesLayoutPrefs(): Promise<NotesLayoutPrefs> {
  try {
    const db = await initNotesDB();
    const rec = await new Promise<NotesLayoutPrefs | null>((resolve, reject) => {
      const req = db.transaction(STORE_PREFS, 'readonly').objectStore(STORE_PREFS).get('default');
      req.onsuccess = () => resolve((req.result as NotesLayoutPrefs) || null);
      req.onerror = () => reject(req.error);
    });
    if (!rec) return { ...DEFAULT_NOTES_LAYOUT_PREFS, floating: { ...DEFAULT_NOTES_LAYOUT_PREFS.floating } };
    return {
      ...DEFAULT_NOTES_LAYOUT_PREFS,
      ...rec,
      floating: { ...DEFAULT_NOTES_LAYOUT_PREFS.floating, ...(rec.floating || {}) }
    };
  } catch {
    return { ...DEFAULT_NOTES_LAYOUT_PREFS, floating: { ...DEFAULT_NOTES_LAYOUT_PREFS.floating } };
  }
}

export async function saveNotesLayoutPrefs(prefs: NotesLayoutPrefs): Promise<void> {
  const db = await initNotesDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_PREFS, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error('Không thể lưu cấu hình ghi chú.'));
    try {
      assertLibrarySession();
      tx.objectStore(STORE_PREFS).put({ ...prefs, id: 'default' });
    } catch (err) {
      tx.abort();
      reject(err);
    }
  });
  assertLibrarySession();
}

export async function listCustomTemplates(): Promise<TeachingTemplate[]> {
  const db = await initNotesDB();
  const rows = await new Promise<TeachingTemplate[]>((resolve, reject) => {
    const req = db.transaction(STORE_TEMPLATES, 'readonly').objectStore(STORE_TEMPLATES).getAll();
    req.onsuccess = () => resolve((req.result as TeachingTemplate[]) || []);
    req.onerror = () => reject(req.error);
  });
  assertLibrarySession();
  return rows.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export async function saveCustomTemplate(tpl: TeachingTemplate): Promise<void> {
  const db = await initNotesDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_TEMPLATES, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error('Không thể lưu mẫu ghi chú.'));
    try {
      assertLibrarySession();
      tx.objectStore(STORE_TEMPLATES).put({
        ...tpl,
        html: sanitizeNoteHtml(tpl.html),
        isBuiltIn: false,
        updatedAt: Date.now()
      });
    } catch (err) {
      tx.abort();
      reject(err);
    }
  });
  assertLibrarySession();
}

export async function deleteCustomTemplate(id: string): Promise<void> {
  const db = await initNotesDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_TEMPLATES, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    try {
      assertLibrarySession();
      tx.objectStore(STORE_TEMPLATES).delete(id);
    } catch (err) {
      tx.abort();
      reject(err);
    }
  });
  assertLibrarySession();
}
