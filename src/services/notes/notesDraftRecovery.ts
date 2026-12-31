import { assertLibrarySession } from '../librarySession';

export interface EmergencyDraft {
  noteId: string;
  bookId: string;
  sessionId: string;
  html: string;
  savedAt: number;
}

const DRAFT_PREFIX = 'tf_sn_draft_v1:';

function draftStorageKey(noteId: string): string {
  assertLibrarySession();
  return `${DRAFT_PREFIX}${noteId}`;
}

export function saveEmergencyDraft(draft: EmergencyDraft): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(draftStorageKey(draft.noteId), JSON.stringify(draft));
  } catch {
    // Best-effort emergency fallback; ignore quota errors in sessionStorage
  }
}

export function loadEmergencyDraft(noteId: string): EmergencyDraft | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(draftStorageKey(noteId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EmergencyDraft;
    if (!parsed || parsed.noteId !== noteId || typeof parsed.html !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearEmergencyDraft(noteId: string): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.removeItem(draftStorageKey(noteId));
  } catch {
    // ignore
  }
}
