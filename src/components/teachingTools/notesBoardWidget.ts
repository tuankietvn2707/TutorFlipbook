import {
  flushSmartNotesSave,
  isSmartNotesOpen,
  openSmartNotesInMode,
  renderSmartNotesHtml,
  setupSmartNotes,
  syncSmartNotesForCurrentBook,
  toggleSmartNotes
} from '../smartNotes/smartNotesController';

export {
  flushSmartNotesSave,
  isSmartNotesOpen,
  openSmartNotesInMode
};

export function syncNotesBoardForCurrentBook(): void {
  void syncSmartNotesForCurrentBook();
}

export function toggleNotesWidget(): void {
  toggleSmartNotes();
}

export function renderNotesBoardHtml(): string {
  return renderSmartNotesHtml();
}

export function setupNotesBoardListeners(): void {
  setupSmartNotes();
}
