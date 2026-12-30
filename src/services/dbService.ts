import type { Book } from '../types';
import { bookSummary, completeBook, normalizeCategory, requireCompleteBook } from './bookIntegrity';
import { assertLibrarySession, libraryDatabaseName } from './librarySession';

const DB_STORE = 'books';
let connection: Promise<IDBDatabase> | undefined;

export async function initDB(): Promise<IDBDatabase> {
  const name = libraryDatabaseName();
  connection ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 2);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(DB_STORE)) {
        req.result.createObjectStore(DB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => { req.result.close(); connection = undefined; };
      resolve(req.result);
    };
    req.onerror = () => { connection = undefined; reject(req.error); };
  });
  const db = await connection;
  assertLibrarySession();
  return db;
}

function normalize(book: Book): Book {
  const localOriginal = !book.summaryOnly && book.totalPages === 1 && book.pages?.length === 1 &&
    libraryDatabaseName() === 'Biblio3D_TutorFlow_DB';
  return { ...book, category: normalizeCategory(book.category), ...(localOriginal && { fullContent: true }) };
}

export async function loadBookById(id: string): Promise<Book | null> {
  const db = await initDB();
  const result = await new Promise<Book | null>((resolve, reject) => {
    const req = db.transaction(DB_STORE).objectStore(DB_STORE).get(id);
    req.onsuccess = () => resolve(req.result ? normalize(req.result) : null);
    req.onerror = () => reject(req.error);
  });
  assertLibrarySession();
  return result;
}

export function loadAllBooksWithPagesFromDB(): Promise<Book[]> {
  return loadAllBooksFromDB(true);
}

export async function loadAllBooksFromDB(includeFullPages = false): Promise<Book[]> {
  const db = await initDB();
  const books = await new Promise<Book[]>((resolve, reject) => {
    const req = db.transaction(DB_STORE).objectStore(DB_STORE).openCursor();
    const rows: Book[] = [];
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) return resolve(rows);
      rows.push(includeFullPages ? normalize(cursor.value) : bookSummary(cursor.value));
      cursor.continue();
    };
    req.onerror = () => reject(req.error);
  });
  assertLibrarySession();
  return books;
}

// Read and modify within a single transaction. A successful put is not yet a commit.
export async function changeStoredBook(
  id: string, change: (current: Book | null) => Book | null | undefined
): Promise<void> {
  const db = await initDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    const store = tx.objectStore(DB_STORE);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error('Không thể lưu sách.'));
    const read = store.get(id);
    read.onsuccess = () => {
      try {
        assertLibrarySession();
        const next = change(read.result ? normalize(read.result) : null);
        if (next === null) store.delete(id);
        else if (next) store.put(normalize(next));
      } catch (error) {
        tx.abort();
        reject(error);
      }
    };
  });
  assertLibrarySession();
}

export function saveBookToDB(book: Book): Promise<void> {
  requireCompleteBook(book);
  return changeStoredBook(book.id, () => book);
}

export function storeCloudSummary(summary: Book): Promise<void> {
  return changeStoredBook(summary.id, current => {
    if (!current || current.summaryOnly) return bookSummary(summary);
    // A snapshot must not replace edits that have yet to reach the server.
    if (current.cloudRevision !== current.lastModified) return;
    if (current.cloudRevision === summary.cloudRevision && completeBook(current)) return;
    // Keep the previous full copy until a validated download replaces it.
    return { ...current, needsRefresh: true };
  });
}

export function deleteBookFromDB(id: string): Promise<void> {
  return changeStoredBook(id, () => null);
}

export async function clearAllBooksDB(): Promise<void> {
  const db = await initDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    tx.objectStore(DB_STORE).clear();
  });
}
