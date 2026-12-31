import { appState } from '../../state/appState';
import {
  listCustomTemplates,
  listNoteVersions,
  loadNotesLayoutPrefs,
  makeNoteId,
  saveSmartNote
} from '../../services/notes/notesDbService';
import { loadOrMigrateBookLessonNote } from '../../services/notes/notesMigration';
import { SmartNoteVersion } from '../../services/notes/notesTypes';
import { showToast } from '../../utils/toast';
import { getEditorEl } from './smartNotesEditor';
import { applySmartNotesLayout, applySmartNotesTypography } from './smartNotesLayout';
import { setSaveStatusBadge, smartNotesState } from './smartNotesState';

const AUTOSAVE_DELAY_MS = 400;

export function getActiveBookId(): string {
  return appState.get('currentBook')?.id || 'default';
}

export async function flushSmartNotesSave(snapshotReason?: SmartNoteVersion['reason']): Promise<boolean> {
  if (smartNotesState.autosaveTimer) {
    window.clearTimeout(smartNotesState.autosaveTimer);
    smartNotesState.autosaveTimer = null;
  }
  const editor = getEditorEl();
  if (!editor) return true;
  if (!smartNotesState.isDirty && !snapshotReason) return true;

  const bookId = smartNotesState.activeBookId;
  const noteId = smartNotesState.activeNoteId;
  const html = editor.innerHTML;

  setSaveStatusBadge('saving');
  try {
    const saved = await saveSmartNote(
      {
        id: noteId,
        bookId,
        scope: 'lesson',
        html
      },
      snapshotReason
    );
    smartNotesState.activeRecord = saved;
    smartNotesState.isDirty = false;
    setSaveStatusBadge('saved_local');
    return true;
  } catch (err: any) {
    const msg = err?.name === 'QuotaExceededError'
      ? 'Hết dung lượng lưu trên máy'
      : (err?.message || 'Lỗi lưu ghi chú');
    setSaveStatusBadge('error', msg);
    return false;
  }
}

export function scheduleSmartNotesAutosave(): void {
  smartNotesState.isDirty = true;
  setSaveStatusBadge('saving');
  if (smartNotesState.autosaveTimer) {
    window.clearTimeout(smartNotesState.autosaveTimer);
  }
  smartNotesState.autosaveTimer = window.setTimeout(() => {
    void flushSmartNotesSave();
  }, AUTOSAVE_DELAY_MS);
}

export async function loadSmartNoteForBook(bookId: string): Promise<void> {
  if (smartNotesState.isDirty) {
    await flushSmartNotesSave('autosave');
  }

  smartNotesState.activeBookId = bookId;
  smartNotesState.activeNoteId = makeNoteId(bookId, 'lesson');
  smartNotesState.lastClearedHtml = null;
  document.getElementById('sn-btn-undo-clear')?.classList.add('hidden');

  const editor = getEditorEl();
  if (!editor) return;

  try {
    const rec = await loadOrMigrateBookLessonNote(bookId);
    smartNotesState.activeRecord = rec;
    editor.innerHTML = rec?.html || '';
    smartNotesState.isDirty = false;
    setSaveStatusBadge(rec ? 'saved_local' : 'idle');
  } catch (err: any) {
    setSaveStatusBadge('error', err?.message || 'Không thể tải ghi chú');
  }
}

export async function hydrateSmartNotesPrefsAndTemplates(): Promise<void> {
  try {
    const [prefs, customTpls] = await Promise.all([
      loadNotesLayoutPrefs(),
      listCustomTemplates()
    ]);
    smartNotesState.prefs = prefs;
    smartNotesState.customTemplates = customTpls;
    const slider = document.getElementById('sn-opacity-slider') as HTMLInputElement | null;
    if (slider) slider.value = String(prefs.floating.opacity);
    applySmartNotesTypography();
    applySmartNotesLayout();
  } catch {
    // Keep defaults if session not yet ready
  }
}

export async function restoreLatestNoteVersion(): Promise<void> {
  const editor = getEditorEl();
  if (!editor) return;
  try {
    const versions = await listNoteVersions(smartNotesState.activeNoteId);
    if (!versions.length) {
      showToast('Chưa có bản lưu trước đó để khôi phục');
      return;
    }
    const latest = versions[0];
    editor.innerHTML = latest.html;
    smartNotesState.isDirty = true;
    await flushSmartNotesSave('manual');
    const timeStr = new Date(latest.savedAt).toLocaleTimeString('vi-VN');
    showToast(`✓ Đã khôi phục bản lưu lúc ${timeStr}`);
  } catch (err: any) {
    showToast(`⚠️ ${err?.message || 'Không thể khôi phục phiên bản'}`);
  }
}
