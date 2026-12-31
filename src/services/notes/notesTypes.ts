export type NotesViewMode = 'split' | 'floating' | 'whiteboard';
export type NotesDockSide = 'left' | 'right';
export type NoteSaveStatus = 'idle' | 'saving' | 'saved_local' | 'synced' | 'unsynced' | 'error';

export interface SmartNoteRecord {
  id: string;
  bookId: string;
  sessionId?: string;
  visibility?: 'teaching' | 'private';
  scope: 'lesson' | 'page';
  pageNumber?: number;
  html: string;
  plainText: string;
  updatedAt: number;
  version: number;
  cloudRevision?: number;
  migratedFromLegacy?: boolean;
  deletedAt?: number | null;
}

export function isPrivateNoteRecord(note: Pick<SmartNoteRecord, 'id' | 'visibility'>): boolean {
  if (note.visibility === 'private') return true;
  if (note.visibility === 'teaching') return false;
  return note.id.includes('::private::');
}

export interface SmartNoteVersion {
  id: string;
  noteId: string;
  bookId: string;
  html: string;
  plainText: string;
  savedAt: number;
  reason: 'autosave' | 'manual' | 'clear_backup';
}

export interface TeachingTemplate {
  id: string;
  name: string;
  slashCommand: string;
  icon: string;
  html: string;
  isBuiltIn?: boolean;
  updatedAt?: number;
}

export interface FloatingBoxPrefs {
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
}

export interface NotesLayoutPrefs {
  id: string;
  mode: NotesViewMode;
  dockSide: NotesDockSide;
  splitRatio: number;
  floating: FloatingBoxPrefs;
  minimized: boolean;
  fontSize: number;
  lineHeight: number;
  recentIpa: string[];
  lastOpened: boolean;
}

export const DEFAULT_NOTES_LAYOUT_PREFS: NotesLayoutPrefs = {
  id: 'default',
  mode: 'split',
  dockSide: 'right',
  splitRatio: 0.3,
  floating: {
    x: 24,
    y: 24,
    width: 390,
    height: 500,
    opacity: 0.96
  },
  minimized: false,
  fontSize: 15,
  lineHeight: 1.6,
  recentIpa: ['/ə/', '/ɪ/', '/iː/', '/θ/', '/ʃ/', '/ˈ/'],
  lastOpened: false
};
