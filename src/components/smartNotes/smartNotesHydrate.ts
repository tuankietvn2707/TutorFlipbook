import { listCustomTemplates, listNoteVersions, loadNotesLayoutPrefs } from '../../services/notes/notesDbService';
import { showToast } from '../../utils/toast';
import { getEditorEl } from './smartNotesEditor';
import { applySmartNotesLayout, applySmartNotesTypography } from './smartNotesLayout';
import { flushSmartNotesSave } from './smartNotesPersistence';
import { smartNotesState } from './smartNotesState';

export async function hydrateSmartNotesPrefsAndTemplates(): Promise<void> {
  try {
    const [prefs, customTpls] = await Promise.all([loadNotesLayoutPrefs(), listCustomTemplates()]);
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
    if (!versions.length) { showToast('Chưa có bản lưu trước đó để khôi phục'); return; }
    const latest = versions[0];
    editor.innerHTML = latest.html;
    smartNotesState.editGeneration += 1;
    smartNotesState.isDirty = true;
    await flushSmartNotesSave('manual');
    showToast(`✓ Đã khôi phục bản lưu lúc ${new Date(latest.savedAt).toLocaleTimeString('vi-VN')}`);
  } catch (err: any) {
    showToast(`⚠️ ${err?.message || 'Không thể khôi phục phiên bản'}`);
  }
}
