import { assertLibrarySession, libraryLessonsDatabaseName } from '../librarySession';
import { LessonSession, StudentProfile } from './lessonTypes';

const DB_VERSION = 1;
const STORE_STUDENTS = 'students';
const STORE_SESSIONS = 'sessions';

let lessonsConn: Promise<IDBDatabase> | undefined;
let lessonsConnName = '';

export function resetLessonsDbConnection(): void {
  lessonsConn = undefined;
  lessonsConnName = '';
}

export async function initLessonsDB(): Promise<IDBDatabase> {
  const name = libraryLessonsDatabaseName();
  if (lessonsConn && lessonsConnName !== name) resetLessonsDbConnection();
  lessonsConnName = name;
  lessonsConn ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(name, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_STUDENTS)) {
        db.createObjectStore(STORE_STUDENTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
        const store = db.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
        store.createIndex('bookId', 'bookId', { unique: false });
      }
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => { req.result.close(); resetLessonsDbConnection(); };
      resolve(req.result);
    };
    req.onerror = () => { resetLessonsDbConnection(); reject(req.error); };
  });
  const db = await lessonsConn;
  assertLibrarySession();
  return db;
}

export async function listStudents(): Promise<StudentProfile[]> {
  const db = await initLessonsDB();
  const rows = await new Promise<StudentProfile[]>((resolve, reject) => {
    const req = db.transaction(STORE_STUDENTS, 'readonly').objectStore(STORE_STUDENTS).getAll();
    req.onsuccess = () => resolve((req.result as StudentProfile[]) || []);
    req.onerror = () => reject(req.error);
  });
  assertLibrarySession();
  return rows.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
}

export async function saveStudent(name: string, level = ''): Promise<StudentProfile> {
  const db = await initLessonsDB();
  const student: StudentProfile = {
    id: `stu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim(),
    level: level.trim(),
    createdAt: Date.now()
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_STUDENTS, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error('Không thể lưu học viên.'));
    try {
      assertLibrarySession();
      tx.objectStore(STORE_STUDENTS).put(student);
    } catch (err) {
      tx.abort();
      reject(err);
    }
  });
  assertLibrarySession();
  return student;
}

export async function listSessionsForBook(bookId: string, includeArchived = false): Promise<LessonSession[]> {
  const db = await initLessonsDB();
  const rows = await new Promise<LessonSession[]>((resolve, reject) => {
    const idx = db.transaction(STORE_SESSIONS, 'readonly').objectStore(STORE_SESSIONS).index('bookId');
    const req = idx.getAll(bookId);
    req.onsuccess = () => resolve((req.result as LessonSession[]) || []);
    req.onerror = () => reject(req.error);
  });
  assertLibrarySession();
  return rows
    .filter(s => includeArchived || !s.archived)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveLessonSession(session: LessonSession): Promise<LessonSession> {
  const db = await initLessonsDB();
  const updated: LessonSession = { ...session, updatedAt: Date.now() };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_SESSIONS, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error('Không thể lưu buổi học.'));
    try {
      assertLibrarySession();
      tx.objectStore(STORE_SESSIONS).put(updated);
    } catch (err) {
      tx.abort();
      reject(err);
    }
  });
  assertLibrarySession();
  return updated;
}

export async function createLessonSession(params: {
  bookId: string;
  title?: string;
  studentId?: string | null;
  studentName?: string;
  isQuickSession?: boolean;
}): Promise<LessonSession> {
  const now = Date.now();
  const dateLabel = new Date(now).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
  const session: LessonSession = {
    id: `ses_${now}_${Math.random().toString(36).slice(2, 6)}`,
    bookId: params.bookId,
    studentId: params.studentId ?? null,
    studentName: (params.studentName || 'Quick Session').trim(),
    title: (params.title || `Buổi học ${dateLabel}`).trim(),
    createdAt: now,
    updatedAt: now,
    lastPage: 1,
    archived: false,
    isQuickSession: Boolean(params.isQuickSession)
  };
  return saveLessonSession(session);
}

const pendingSessions = new Map<string, Promise<LessonSession>>();

export async function getOrCreateActiveSession(bookId: string): Promise<LessonSession> {
  assertLibrarySession();
  const pending = pendingSessions.get(bookId);
  if (pending) return pending;
  const request = findOrCreateSession(bookId);
  pendingSessions.set(bookId, request);
  try { return await request; }
  finally { pendingSessions.delete(bookId); }
}

async function findOrCreateSession(bookId: string): Promise<LessonSession> {
  const existing = await listSessionsForBook(bookId, false);
  if (existing.length > 0) return existing[0];
  return createLessonSession({ bookId, studentName: 'Quick Session', isQuickSession: true });
}

export async function duplicateLessonSession(source: LessonSession): Promise<LessonSession> {
  return createLessonSession({
    bookId: source.bookId,
    studentId: source.studentId,
    studentName: source.studentName,
    title: `${source.title} (Bản sao)`
  });
}

export async function archiveLessonSession(session: LessonSession, archived = true): Promise<LessonSession> {
  return saveLessonSession({ ...session, archived });
}
