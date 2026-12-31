export type NotesTabId = 'lesson' | 'page' | 'vocab' | 'history';
export type NoteVisibility = 'teaching' | 'private';

export interface StudentProfile {
  id: string;
  name: string;
  level?: string;
  createdAt: number;
}

export interface LessonSession {
  id: string;
  bookId: string;
  studentId: string | null;
  studentName: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  lastPage: number;
  archived?: boolean;
  isQuickSession?: boolean;
}

export interface ExtractedVocabItem {
  word: string;
  ipa: string;
  meaning: string;
  sourceNoteId: string;
  pageNumber?: number;
}

export interface StudentViewMessage {
  type: 'SYNC_STATE' | 'PING' | 'CLOSE';
  bookTitle?: string;
  pageNumber?: number;
  totalPages?: number;
  pageImages?: string[];
  publicNotesHtml?: string;
  showNotes?: boolean;
  timerText?: string | null;
  laser?: { x: number; y: number; active: boolean } | null;
  timestamp: number;
}
