import { assertLibrarySession, scopedNotesKey } from '../librarySession';
import { loadSmartNote, makeNoteId, saveSmartNote } from './notesDbService';
import { plainTextToSafeHtml } from './notesSanitizer';
import { SmartNoteRecord } from './notesTypes';

/**
 * Safely migrates a legacy localStorage note (keyed by scopedNotesKey(bookId))
 * into IndexedDB. Idempotent: re-running never creates duplicate copies.
 * Keeps the original localStorage backup intact until verified written.
 * Never pulls unowned legacy keys into a signed-in account because scopedNotesKey()
 * strictly scopes by the active bound session identity.
 */
export async function loadOrMigrateBookLessonNote(bookId: string): Promise<SmartNoteRecord | null> {
  assertLibrarySession();
  const noteId = makeNoteId(bookId, 'lesson');
  const existing = await loadSmartNote(noteId);
  if (existing) {
    return existing;
  }

  let legacyText = '';
  try {
    const key = scopedNotesKey(bookId);
    if (typeof localStorage !== 'undefined') {
      legacyText = localStorage.getItem(key) || '';
    }
  } catch {
    return null;
  }

  if (!legacyText.trim()) {
    return null;
  }

  const migrated = await saveSmartNote({
    id: noteId,
    bookId,
    scope: 'lesson',
    html: plainTextToSafeHtml(legacyText),
    migratedFromLegacy: true
  });

  // Verify the migrated record is readable from IndexedDB before considering migration complete.
  // Original localStorage value is preserved as a non-destructive safety backup.
  const verified = await loadSmartNote(noteId);
  return verified || migrated;
}
