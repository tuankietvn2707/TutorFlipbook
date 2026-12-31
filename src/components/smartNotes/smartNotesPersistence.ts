import { appState } from '../../state/appState';
import { saveSmartNote } from '../../services/notes/notesDbService';
import { clearEmergencyDraft, saveEmergencyDraft } from '../../services/notes/notesDraftRecovery';
import { SmartNoteVersion } from '../../services/notes/notesTypes';
import { getEditorEl } from './smartNotesEditor';
import { setSaveStatusBadge, smartNotesState } from './smartNotesState';
import { syncStudentViewNotes } from './smartNotesTabsController';

export { hydrateSmartNotesPrefsAndTemplates, restoreLatestNoteVersion } from './smartNotesHydrate';
export { loadActiveScopedNote, loadSmartNoteForBook } from './smartNotesLoader';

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
          sessionId: snapshot.sessionId,
          visibility: snapshot.visibility,
          scope: snapshot.scope,
          pageNumber: snapshot.pageNumber,
          html: snapshot.html
        },
        snapshotReason
      );

      void import('../../services/firebase/studioSyncQueue').then(({ enqueueStudioSync }) =>
        enqueueStudioSync({ kind: 'note', id: saved.id, bookId: saved.bookId })
      );

      if (
        smartNotesState.activeNoteId === snapshot.noteId &&
        smartNotesState.editGeneration === snapshot.editGeneration
      ) {
        smartNotesState.activeRecord = saved;
        smartNotesState.isDirty = false;
        clearEmergencyDraft(snapshot.noteId);
        setSaveStatusBadge('saved_local');
      } else if (smartNotesState.activeNoteId === snapshot.noteId) {
        scheduleSmartNotesAutosave();
      }

      if (snapshot.visibility === 'teaching' && !smartNotesState.isTransitioningVisibility &&
          snapshot.noteId === smartNotesState.activeNoteId && snapshot.editGeneration === smartNotesState.editGeneration) {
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
