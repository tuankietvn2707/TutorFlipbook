import {
  DEFAULT_NOTES_LAYOUT_PREFS,
  NoteSaveStatus,
  NotesLayoutPrefs,
  SmartNoteRecord,
  TeachingTemplate
} from '../../services/notes/notesTypes';
import { LessonSession, NotesTabId, NoteVisibility, StudentProfile } from '../../services/lessons/lessonTypes';
import { BUILT_IN_TEMPLATES } from '../../services/notes/notesTemplates';

export interface SmartNotesRuntimeState {
  isOpen: boolean;
  activeBookId: string;
  activeNoteId: string;
  activeRecord: SmartNoteRecord | null;
  activeSession: LessonSession | null;
  sessions: LessonSession[];
  students: StudentProfile[];
  activeTab: NotesTabId;
  visibility: NoteVisibility;
  isTransitioningVisibility: boolean;
  selectedPageNoteNumber: number;
  verifiedPublicSnapshot: { bookId: string; sessionId: string; html: string };
  secondaryScope: 'session' | 'student';
  editGeneration: number;
  loadGeneration: number;
  prefs: NotesLayoutPrefs;
  saveStatus: NoteSaveStatus;
  saveError: string;
  isDirty: boolean;
  isComposing: boolean;
  autosaveTimer: number | null;
  prefsSaveTimer: number | null;
  notesBroadcastTimer: number | null;
  savedRange: Range | null;
  customTemplates: TeachingTemplate[];
  slashQuery: string | null;
  slashActiveIndex: number;
  lastClearedHtml: string | null;
  shareZoomActive: boolean;
  preShareFontSize: number;
}

export const smartNotesState: SmartNotesRuntimeState = {
  isOpen: false,
  activeBookId: 'default',
  activeNoteId: 'default::lesson',
  activeRecord: null,
  activeSession: null,
  sessions: [],
  students: [],
  activeTab: 'lesson',
  visibility: 'teaching',
  isTransitioningVisibility: false,
  selectedPageNoteNumber: 1,
  verifiedPublicSnapshot: { bookId: '', sessionId: '', html: '' },
  secondaryScope: 'session',
  editGeneration: 0,
  loadGeneration: 0,
  prefs: {
    ...DEFAULT_NOTES_LAYOUT_PREFS,
    floating: { ...DEFAULT_NOTES_LAYOUT_PREFS.floating },
    recentIpa: [...DEFAULT_NOTES_LAYOUT_PREFS.recentIpa]
  },
  saveStatus: 'idle',
  saveError: '',
  isDirty: false,
  isComposing: false,
  autosaveTimer: null,
  prefsSaveTimer: null,
  notesBroadcastTimer: null,
  savedRange: null,
  customTemplates: [],
  slashQuery: null,
  slashActiveIndex: 0,
  lastClearedHtml: null,
  shareZoomActive: false,
  preShareFontSize: 15
};

export function getAllTemplates(): TeachingTemplate[] {
  return [...BUILT_IN_TEMPLATES, ...smartNotesState.customTemplates];
}

export function setSaveStatusBadge(status: NoteSaveStatus, errorMsg = ''): void {
  smartNotesState.saveStatus = status;
  smartNotesState.saveError = errorMsg;
  const badge = document.getElementById('sn-save-status');
  const retryBtn = document.getElementById('sn-btn-retry-save');
  retryBtn?.classList.toggle('hidden', status !== 'error');
  if (!badge) return;

  const map: Record<NoteSaveStatus, { text: string; cls: string }> = {
    idle: { text: 'Sẵn sàng', cls: 'text-slate-400' },
    saving: { text: 'Đang lưu...', cls: 'text-amber-600' },
    saved_local: { text: '✓ Đã lưu trên máy', cls: 'text-emerald-600' },
    synced: { text: '✓ Đã đồng bộ Cloud', cls: 'text-blue-600' },
    unsynced: { text: '● Chưa đồng bộ', cls: 'text-amber-600' },
    error: { text: `⚠ ${errorMsg || 'Lỗi lưu ghi chú'}`, cls: 'text-red-600 font-bold' }
  };

  const info = map[status];
  badge.textContent = info.text;
  badge.className = `text-[11px] font-semibold truncate ${info.cls}`;
}
