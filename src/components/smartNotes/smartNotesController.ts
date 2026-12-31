import { NotesViewMode } from '../../services/notes/notesTypes';
import { renderSmartNotesHtml } from './smartNotesHtml';
import { applySmartNotesLayout, setNotesViewMode } from './smartNotesLayout';
import { setupSmartNotesListeners } from './smartNotesListeners';
import {
  flushSmartNotesSave,
  getActiveBookId,
  hydrateSmartNotesPrefsAndTemplates,
  loadSmartNoteForBook
} from './smartNotesPersistence';
import { smartNotesState } from './smartNotesState';
import { refreshLucideIcons } from '../../utils/icons';

let initialized = false;

export { renderSmartNotesHtml, flushSmartNotesSave };

export function isSmartNotesOpen(): boolean {
  return smartNotesState.isOpen && !smartNotesState.prefs.minimized;
}

export async function syncSmartNotesForCurrentBook(): Promise<void> {
  await loadSmartNoteForBook(getActiveBookId());
}

export function toggleSmartNotes(): void {
  if (smartNotesState.isOpen && !smartNotesState.prefs.minimized) {
    void flushSmartNotesSave();
    smartNotesState.isOpen = false;
    applySmartNotesLayout();
    return;
  }
  smartNotesState.isOpen = true;
  smartNotesState.prefs.minimized = false;
  applySmartNotesLayout();
  void loadSmartNoteForBook(getActiveBookId());
  refreshLucideIcons();
}

export function openSmartNotesInMode(mode: NotesViewMode): void {
  smartNotesState.isOpen = true;
  smartNotesState.prefs.minimized = false;
  setNotesViewMode(mode);
  void loadSmartNoteForBook(getActiveBookId());
  refreshLucideIcons();
}

export function setupSmartNotes(): void {
  if (initialized) return;
  initialized = true;
  setupSmartNotesListeners();
  void hydrateSmartNotesPrefsAndTemplates();
}
