import { appState } from '../../state/appState';
import { getOrCreateActiveSession } from '../../services/lessons/lessonDbService';
import { loadSmartNote, saveSmartNote } from '../../services/notes/notesDbService';
import { clearEmergencyDraft, loadEmergencyDraft, saveEmergencyDraft } from '../../services/notes/notesDraftRecovery';
import { loadOrMigrateBookLessonNote } from '../../services/notes/notesMigration';
import { makeSessionNoteId } from '../../services/notes/notesQueryService';
import { SmartNoteVersion } from '../../services/notes/notesTypes';
import { showToast } from '../../utils/toast';
import { getEditorEl } from './smartNotesEditor';
import { setSaveStatusBadge, smartNotesState } from './smartNotesState';
import {
  clearStudentViewStage, refreshSessionsDropdown, syncStudentViewNotes,
  syncStudentViewPage, updateSpreadPagePicker
} from './smartNotesTabsController';

const AUTOSAVE_DELAY_MS = 400;
const saveQueues = new Map<string, Promise<boolean>>();

export function getActiveBookId(): string {
  return appState.get('currentBook')?.id || 'default';
}

export function persistEmergencyDraftNow(): void {
  const editor = getEditorEl();
  if (!editor || !smartNotesState.isDirty) return;
  saveEmergencyDraft({
    noteId: smartNotesState.activeNoteId,
    bookId: smartNotesState.activeBookId,
    sessionId: smartNotesState.activeSession?.id || '',
    html: editor.innerHTML,
    savedAt: Date.now()
  });
}

export async function flushSmartNotesSave(snapshotReason?: SmartNoteVersion['reason']): Promise<boolean> {
  if (smartNotesState.autosaveTimer) {
    window.clearTimeout(smartNotesState.autosaveTimer);
    smartNotesState.autosaveTimer = null;
  }
  const editor = getEditorEl();
  if (!editor) return true;
  if (!smartNotesState.isDirty && !snapshotReason) {
    return (await saveQueues.get(smartNotesState.activeNoteId)) ?? true;
  }

  // Immutable snapshot for this exact save operation
  const snapshot = {
    noteId: smartNotesState.activeNoteId,
    bookId: smartNotesState.activeBookId,
    sessionId: smartNotesState.activeSession?.id || '',
    visibility: smartNotesState.visibility,
    scope: (smartNotesState.activeTab === 'page' ? 'page' : 'lesson') as 'lesson' | 'page',
    pageNumber: smartNotesState.activeTab === 'page' ? smartNotesState.selectedPageNoteNumber : undefined,
    html: editor.innerHTML,
    editGeneration: smartNotesState.editGeneration
  };

  const prevQueue = saveQueues.get(snapshot.noteId) || Promise.resolve(true);
  const nextTask = prevQueue.catch(() => false).then(async (): Promise<boolean> => {
    setSaveStatusBadge('saving');
    try {
      const saved = await saveSmartNote(
        {
          id: snapshot.noteId,
          bookId: snapshot.bookId,
          scope: snapshot.scope,
          pageNumber: snapshot.pageNumber,
          html: snapshot.html
        },
        snapshotReason
      );

      // Only clear dirty/draft if user has NOT edited further during this async save
      if (
        smartNotesState.activeNoteId === snapshot.noteId &&
        smartNotesState.editGeneration === snapshot.editGeneration
      ) {
        smartNotesState.activeRecord = saved;
        smartNotesState.isDirty = false;
        clearEmergencyDraft(snapshot.noteId);
        setSaveStatusBadge('saved_local');
      } else if (smartNotesState.activeNoteId === snapshot.noteId) {
        // Newer edits exist -> keep isDirty = true and schedule follow-up save
        scheduleSmartNotesAutosave();
      }

      if (snapshot.visibility === 'teaching' && !smartNotesState.isTransitioningVisibility) {
        smartNotesState.verifiedPublicSnapshot = {
          bookId: snapshot.bookId,
          sessionId: snapshot.sessionId,
          html: saved.html
        };
        syncStudentViewNotes();
      }
      return true;
    } catch (err: any) {
      saveEmergencyDraft({
        noteId: snapshot.noteId,
        bookId: snapshot.bookId,
        sessionId: snapshot.sessionId,
        html: snapshot.html,
        savedAt: Date.now()
      });
      const msg = err?.name === 'QuotaExceededError'
        ? 'Hết dung lượng lưu trên máy'
        : (err?.message || 'Lỗi lưu ghi chú');
      setSaveStatusBadge('error', msg);
      return false;
    }
  });

  saveQueues.set(snapshot.noteId, nextTask);
  return nextTask;
}

export function scheduleSmartNotesAutosave(): void {
  smartNotesState.editGeneration += 1;
  smartNotesState.isDirty = true;
  setSaveStatusBadge('saving');

  if (smartNotesState.visibility === 'teaching' && !smartNotesState.isTransitioningVisibility) {
    const ed = getEditorEl();
    if (ed) {
      smartNotesState.verifiedPublicSnapshot = {
        bookId: smartNotesState.activeBookId,
        sessionId: smartNotesState.activeSession?.id || '',
        html: ed.innerHTML
      };
      if (smartNotesState.notesBroadcastTimer) window.clearTimeout(smartNotesState.notesBroadcastTimer);
      smartNotesState.notesBroadcastTimer = window.setTimeout(() => syncStudentViewNotes(), 120);
    }
  }

  if (smartNotesState.autosaveTimer) window.clearTimeout(smartNotesState.autosaveTimer);
  smartNotesState.autosaveTimer = window.setTimeout(() => {
    void flushSmartNotesSave();
  }, AUTOSAVE_DELAY_MS);
}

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

    // Recover emergency draft if newer than persisted IndexedDB record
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
  } catch (err: any) {
    if (myLoadGen !== smartNotesState.loadGeneration) return;
    setSaveStatusBadge('error', err?.message || 'Không thể tải ghi chú');
  }
}

export async function loadSmartNoteForBook(bookId: string): Promise<void> {
  if (smartNotesState.isDirty) {
    const ok = await flushSmartNotesSave('autosave');
    if (!ok) showToast('⚠️ Ghi chú cũ chưa lưu vào DB — đã giữ bản nháp khẩn cấp.');
  }
  clearStudentViewStage();
  smartNotesState.activeBookId = bookId;
  smartNotesState.selectedPageNoteNumber = appState.get('currentPage') || 1;
  await refreshSessionsDropdown(bookId);
  updateSpreadPagePicker();
  await loadActiveScopedNote();
  syncStudentViewPage();
}

export { hydrateSmartNotesPrefsAndTemplates, restoreLatestNoteVersion } from './smartNotesHydrate';
