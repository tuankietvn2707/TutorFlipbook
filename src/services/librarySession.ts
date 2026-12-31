import { auth } from './firebase/firebaseClient';

const legacyDatabase = 'Biblio3D_TutorFlow_DB';
let boundKey: string | undefined;

function currentKey(): string {
  const user = auth.currentUser;
  return user ? JSON.stringify([user.uid, user.email?.trim().toLowerCase()]) : '';
}

// Bind exactly one identity to this page, after Firebase restores its session.
// Never redirect an outstanding read, write or callback into another account.
export function bindLibrarySession(): void {
  if (boundKey === undefined) boundKey = currentKey();
  assertLibrarySession();
}

export function isCurrentSession(): boolean {
  return boundKey !== undefined && boundKey === currentKey();
}

export function assertLibrarySession(): void {
  if (!isCurrentSession()) throw new Error('Tài khoản đã thay đổi. Vui lòng tải lại thư viện.');
}

export function libraryDatabaseName(): string {
  assertLibrarySession();
  // Pre-upgrade data has no provable owner. Keep it intact in local-only mode.
  return boundKey ? legacyDatabase + ':' + boundKey : legacyDatabase;
}

export function libraryNotesDatabaseName(): string {
  assertLibrarySession();
  const base = 'Biblio3D_TutorFlow_Notes_DB';
  return boundKey ? base + ':' + boundKey : base;
}

export function libraryLessonsDatabaseName(): string {
  assertLibrarySession();
  const base = 'Biblio3D_TutorFlow_Lessons_DB';
  return boundKey ? base + ':' + boundKey : base;
}

export function libraryAnnotationsDatabaseName(): string {
  assertLibrarySession();
  const base = 'Biblio3D_TutorFlow_Annotations_DB';
  return boundKey ? base + ':' + boundKey : base;
}

export function scopedNotesKey(bookId: string): string {
  assertLibrarySession();
  return 'biblio_lesson_notes_' + (boundKey ? boundKey + ':' : '') + bookId;
}
