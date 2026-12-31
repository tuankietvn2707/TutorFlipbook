import { appState } from '../../state/appState';
import { getOrCreateActiveSession } from '../../services/lessons/lessonDbService';
import { loadSmartNote, saveSmartNote } from '../../services/notes/notesDbService';
import { loadEmergencyDraft } from '../../services/notes/notesDraftRecovery';
import { loadOrMigrateBookLessonNote } from '../../services/notes/notesMigration';
import { makeSessionNoteId } from '../../services/notes/notesQueryService';
import { showToast } from '../../utils/toast';
import { getEditorEl } from './smartNotesEditor';
import { flushSmartNotesSave, scheduleSmartNotesAutosave } from './smartNotesPersistence';
import { setSaveStatusBadge, smartNotesState } from './smartNotesState';
import {
  clearStudentViewStage, refreshSessionsDropdown, syncStudentViewNotes,
  syncStudentViewPage, updateSpreadPagePicker
} from './smartNotesTabsController';

export async function loadActiveScopedNote(): Promise<void> {
  const myLoadGen = ++smartNotesState.loadGeneration;
  const bookId = smartNotesState.activeBookId;
  if (!smartNotesState.activeSession || smartNotesState.activeSession.bookId !== bookId) {
    smartNotesState.activeSession = await getOrCreateActiveSession(bookId);
  }
  if (myLoadGen !== smartNotesState.loadGeneration) return;

  const scope = smartNotesState.activeTab === 'page' ? 'page' : 'lesson';
  const pageNumber = scope === 'page' ? smartNotesState.selectedPageNoteNumber : undefined;
  const noteId = makeSessionNoteId({
    bookId,
    sessionId: smartNotesState.activeSession.id,
    visibility: smartNotesState.visibility,
    scope,
    pageNumber
  });

  smartNotesState.activeNoteId = noteId;
  smartNotesState.lastClearedHtml = null;
  document.getElementById('sn-btn-undo-clear')?.classList.add('hidden');

  const editor = getEditorEl();
  if (!editor) return;

  try {
    let rec = await loadSmartNote(noteId);
    if (myLoadGen !== smartNotesState.loadGeneration) return;

    if (!rec && scope === 'lesson' && smartNotesState.visibility === 'teaching' && smartNotesState.sessions.length <= 1) {
      const legacy = await loadOrMigrateBookLessonNote(bookId);
      if (myLoadGen !== smartNotesState.loadGeneration) return;
      if (legacy?.html) {
        rec = await saveSmartNote({ id: noteId, bookId, scope: 'lesson', html: legacy.html, migratedFromLegacy: true });
      }
    }
    if (myLoadGen !== smartNotesState.loadGeneration) return;

    const draft = loadEmergencyDraft(noteId);
    const useDraft = Boolean(draft && draft.savedAt > (rec?.updatedAt || 0));
    const htmlToLoad = useDraft ? draft!.html : (rec?.html || '');

    smartNotesState.activeRecord = rec;
    editor.innerHTML = htmlToLoad;
    smartNotesState.isDirty = useDraft;
    if (useDraft) {
      showToast('♻️ Đã khôi phục bản nháp chưa lưu gần nhất');
      scheduleSmartNotesAutosave();
    } else {
      setSaveStatusBadge(rec ? 'saved_local' : 'idle');
    }

    if (smartNotesState.visibility === 'teaching' && !smartNotesState.isTransitioningVisibility) {
      smartNotesState.verifiedPublicSnapshot = {
        bookId,
        sessionId: smartNotesState.activeSession.id,
        html: htmlToLoad
      };
      syncStudentViewNotes();
    }

    const pageIdx = Math.max(0, (appState.get('currentPage') || 1) - 1);
    const session = smartNotesState.activeSession;
    void import('../../services/annotationService').then(({ switchAnnotationContext }) => {
      if (myLoadGen === smartNotesState.loadGeneration && session === smartNotesState.activeSession &&
          appState.get('currentBook')?.id === bookId && appState.get('currentPage') === pageIdx + 1) {
        return switchAnnotationContext(bookId, session.id, pageIdx);
      }
    });
  } catch (err: any) {
    if (myLoadGen !== smartNotesState.loadGeneration) return;
    setSaveStatusBadge('error', err?.message || 'Không thể tải ghi chú');
  }
}

let opening: {id:string; task:Promise<void>} | undefined;
export async function loadSmartNoteForBook(bookId: string): Promise<void> {
  if (opening?.id === bookId) return opening.task;
  const task = openBookNotes(bookId);
  opening = {id:bookId, task};
  try { await task; } finally { if (opening?.task === task) opening = undefined; }
}

async function openBookNotes(bookId: string): Promise<void> {
  if (smartNotesState.isDirty) {
    const ok = await flushSmartNotesSave('autosave');
    if (!ok) showToast('⚠️ Ghi chú cũ chưa lưu vào DB — đã giữ bản nháp khẩn cấp.');
  }
  if (bookId !== (appState.get('currentBook')?.id || 'default')) return;
  clearStudentViewStage();
  smartNotesState.activeBookId = bookId;
  smartNotesState.selectedPageNoteNumber = appState.get('currentPage') || 1;
  if (!appState.get('currentBook')) {
    smartNotesState.loadGeneration++;
    smartNotesState.activeSession = null;
    return;
  }
  await refreshSessionsDropdown(bookId);
  if (appState.get('currentBook')?.id !== bookId) return;
  updateSpreadPagePicker();
  await loadActiveScopedNote();
  syncStudentViewPage();

  const sesId = smartNotesState.activeSession?.id;
  const pageIdx = Math.max(0, (appState.get('currentPage') || 1) - 1);
  void import('../../services/firebase/studioSyncQueue').then(({ pullAllStudioDataForBook }) =>
    pullAllStudioDataForBook(bookId, sesId, pageIdx)
  );
}
