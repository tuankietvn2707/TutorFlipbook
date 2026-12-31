import { assertLibrarySession, libraryAnnotationsDatabaseName } from '../librarySession';
import { AnnotationObject, makeAnnotationId, PageAnnotationRecord } from './annotationTypes';

const DB_VERSION = 1;
const STORE_ANN = 'page_annotations';

let annConn: Promise<IDBDatabase> | undefined;
let annConnName = '';

export function resetAnnotationsDbConnection(): void {
  annConn = undefined;
  annConnName = '';
}

export async function initAnnotationsDB(): Promise<IDBDatabase> {
  const name = libraryAnnotationsDatabaseName();
  if (annConn && annConnName !== name) resetAnnotationsDbConnection();
  annConnName = name;
  annConn ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(name, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ANN)) {
        const store = db.createObjectStore(STORE_ANN, { keyPath: 'id' });
        store.createIndex('bookId', 'bookId', { unique: false });
      }
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => { req.result.close(); resetAnnotationsDbConnection(); };
      resolve(req.result);
    };
    req.onerror = () => { resetAnnotationsDbConnection(); reject(req.error); };
  });
  const db = await annConn;
  assertLibrarySession();
  return db;
}

export async function loadPageAnnotations(
  bookId: string,
  sessionId: string,
  pageIndex: number
): Promise<PageAnnotationRecord | null> {
  const db = await initAnnotationsDB();
  const id = makeAnnotationId(bookId, sessionId, pageIndex);
  const rec = await new Promise<PageAnnotationRecord | null>((resolve, reject) => {
    const req = db.transaction(STORE_ANN, 'readonly').objectStore(STORE_ANN).get(id);
    req.onsuccess = () => resolve((req.result as PageAnnotationRecord) || null);
    req.onerror = () => reject(req.error);
  });
  assertLibrarySession();
  return rec;
}

export async function savePageAnnotations(
  bookId: string,
  sessionId: string,
  pageIndex: number,
  objects: AnnotationObject[],
  cloudRevision?: number
): Promise<PageAnnotationRecord> {
  if (!bookId || !sessionId) {
    throw new Error('Thiếu ngữ cảnh sách hoặc buổi học khi lưu chú thích.');
  }
  const db = await initAnnotationsDB();
  const id = makeAnnotationId(bookId, sessionId, pageIndex);
  const now = Date.now();

  const saved = await new Promise<PageAnnotationRecord>((resolve, reject) => {
    const tx = db.transaction(STORE_ANN, 'readwrite');
    let finalRec: PageAnnotationRecord | null = null;
    tx.oncomplete = () => resolve(finalRec!);
    tx.onabort = () => reject(tx.error || new Error('Không thể lưu chú thích PDF.'));
    tx.onerror = () => reject(tx.error || new Error('Lỗi lưu chú thích PDF.'));
    const store = tx.objectStore(STORE_ANN);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      try {
        assertLibrarySession();
        const prev = getReq.result as PageAnnotationRecord | undefined;
        finalRec = {
          id,
          bookId,
          sessionId,
          pageIndex,
          objects,
          updatedAt: now,
          version: (prev?.version ?? 0) + 1,
          cloudRevision: cloudRevision ?? prev?.cloudRevision
        };
        store.put(finalRec);
      } catch (err) {
        tx.abort();
        reject(err);
      }
    };
  });
  assertLibrarySession();
  return saved;
}

export async function listAnnotationsForBook(bookId: string): Promise<PageAnnotationRecord[]> {
  const db = await initAnnotationsDB();
  const rows = await new Promise<PageAnnotationRecord[]>((resolve, reject) => {
    const idx = db.transaction(STORE_ANN, 'readonly').objectStore(STORE_ANN).index('bookId');
    const req = idx.getAll(bookId);
    req.onsuccess = () => resolve((req.result as PageAnnotationRecord[]) || []);
    req.onerror = () => reject(req.error);
  });
  assertLibrarySession();
  return rows;
}

export async function copySessionAnnotations(
  bookId: string,
  sourceSessionId: string,
  targetSessionId: string
): Promise<number> {
  const all = await listAnnotationsForBook(bookId);
  const matching = all.filter(r => r.sessionId === sourceSessionId);
  for (const rec of matching) {
    await savePageAnnotations(bookId, targetSessionId, rec.pageIndex, rec.objects);
  }
  return matching.length;
}
