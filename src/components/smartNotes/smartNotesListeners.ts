import { appState } from '../../state/appState';
import { pushRecentIpa } from '../../services/notes/ipaData';
import { saveNotesLayoutPrefs } from '../../services/notes/notesDbService';
import { escapeHtml } from '../../services/notes/notesSanitizer';
import {
  applySlashTemplate, execEditorCommand, getEditorEl, getFilteredSlashTemplates,
  handleCleanPaste, insertHtmlAtCaret, insertTextAtCaret, jumpToNextTemplateField,
  saveEditorSelection, updateFloatingToolbarPosition, updateSlashCommandMenu
} from './smartNotesEditor';
import { setupSmartNotesLayoutInteractions } from './smartNotesLayout';
import { flushSmartNotesSave, getActiveBookId, loadActiveScopedNote, loadSmartNoteForBook, persistEmergencyDraftNow, scheduleSmartNotesAutosave } from './smartNotesPersistence';
import { getAllTemplates, smartNotesState } from './smartNotesState';
import { setupSessionAndTabsListeners, syncStudentViewPage, updateSpreadPagePicker } from './smartNotesTabsController';
import { setupSmartNotesToolbarListeners } from './smartNotesToolbarListeners';

function closePopovers(): void {
  document.getElementById('sn-color-popover')?.classList.add('hidden');
  document.getElementById('sn-ipa-popover')?.classList.add('hidden');
  document.getElementById('sn-slash-menu')?.classList.add('hidden');
}

function renderRecentIpaButtons(): void {
  const host = document.getElementById('sn-ipa-recent-list');
  if (!host) return;
  host.innerHTML = smartNotesState.prefs.recentIpa
    .map(sym => `<button type="button" data-ipa="${escapeHtml(sym)}" class="sn-ipa-btn px-2 py-1 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-800 font-semibold text-xs cursor-pointer">${escapeHtml(sym)}</button>`)
    .join('');
}

export function setupSmartNotesListeners(): void {
  const editor = getEditorEl();
  const panel = document.getElementById('widget-teaching-notes');
  if (!editor || !panel) return;

  setupSmartNotesLayoutInteractions();
  setupSmartNotesToolbarListeners();
  setupSessionAndTabsListeners();

  // Preserve caret & selection when clicking formatting/template toolbar buttons
  panel.addEventListener('mousedown', (e) => {
    const target = e.target as HTMLElement;
    if (
      target.closest('button') &&
      !target.closest('#sn-template-modal') &&
      !target.closest('#sn-session-modal') &&
      !target.closest('#sn-panel-history')
    ) {
      saveEditorSelection();
      e.preventDefault();
    }
  });
  document.getElementById('sn-floating-toolbar')?.addEventListener('mousedown', (e) => {
    saveEditorSelection();
    e.preventDefault();
  });

  // Vietnamese IME (Telex/VNI/macOS) composition guards
  editor.addEventListener('compositionstart', () => { smartNotesState.isComposing = true; });
  editor.addEventListener('compositionend', () => {
    smartNotesState.isComposing = false;
    saveEditorSelection();
    scheduleSmartNotesAutosave();
    updateSlashCommandMenu();
  });

  editor.addEventListener('input', () => {
    if (smartNotesState.isComposing) return;
    saveEditorSelection();
    scheduleSmartNotesAutosave();
    updateSlashCommandMenu();
  });
  editor.addEventListener('paste', handleCleanPaste);
  editor.addEventListener('keyup', () => {
    if (smartNotesState.isComposing) return;
    saveEditorSelection();
    updateFloatingToolbarPosition();
  });
  editor.addEventListener('mouseup', () => {
    saveEditorSelection();
    updateFloatingToolbarPosition();
  });

  editor.addEventListener('keydown', (e) => {
    if (e.isComposing || smartNotesState.isComposing || e.keyCode === 229) return;

    if (smartNotesState.slashQuery) {
      const matches = getFilteredSlashTemplates(smartNotesState.slashQuery);
      if (e.key === 'ArrowDown' && matches.length) {
        e.preventDefault();
        smartNotesState.slashActiveIndex = (smartNotesState.slashActiveIndex + 1) % matches.length;
        updateSlashCommandMenu();
        return;
      }
      if (e.key === 'ArrowUp' && matches.length) {
        e.preventDefault();
        smartNotesState.slashActiveIndex = (smartNotesState.slashActiveIndex - 1 + matches.length) % matches.length;
        updateSlashCommandMenu();
        return;
      }
      if (e.key === 'Enter' && matches.length) {
        e.preventDefault();
        applySlashTemplate(matches[smartNotesState.slashActiveIndex] || matches[0]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        smartNotesState.slashQuery = null;
        document.getElementById('sn-slash-menu')?.classList.add('hidden');
        return;
      }
    }

    if (e.key === 'Tab' && jumpToNextTemplateField(e.shiftKey)) {
      e.preventDefault();
    }
  });

  editor.addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement;
    if (input.type === 'checkbox') {
      if (input.checked) input.setAttribute('checked', 'checked');
      else input.removeAttribute('checked');
      scheduleSmartNotesAutosave();
    }
  });

  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const fmtBtn = target.closest<HTMLElement>('.sn-fmt-btn');
    if (fmtBtn) {
      const cmd = fmtBtn.getAttribute('data-sn-cmd');
      if (cmd) execEditorCommand(cmd);
      return;
    }
    const colorBtn = target.closest<HTMLElement>('.sn-fmt-color');
    if (colorBtn) {
      const color = colorBtn.getAttribute('data-sn-color');
      if (color) execEditorCommand('foreColor', color);
      document.getElementById('sn-color-popover')?.classList.add('hidden');
      return;
    }
    const hlBtn = target.closest<HTMLElement>('.sn-fmt-hilite');
    if (hlBtn) {
      const bg = hlBtn.getAttribute('data-sn-hilite');
      if (bg) execEditorCommand('hiliteColor', bg);
      document.getElementById('sn-color-popover')?.classList.add('hidden');
      return;
    }
    const ipaBtn = target.closest<HTMLElement>('.sn-ipa-btn');
    if (ipaBtn) {
      const sym = ipaBtn.getAttribute('data-ipa') || '';
      if (sym) {
        insertTextAtCaret(sym);
        smartNotesState.prefs.recentIpa = pushRecentIpa(smartNotesState.prefs.recentIpa, sym);
        renderRecentIpaButtons();
        void saveNotesLayoutPrefs(smartNotesState.prefs).catch(() => {});
      }
      return;
    }
    const tplBtn = target.closest<HTMLElement>('.sn-tpl-btn');
    if (tplBtn) {
      const tpl = getAllTemplates().find(t => t.id === tplBtn.getAttribute('data-tpl-id'));
      if (tpl) insertHtmlAtCaret(tpl.html, true);
      return;
    }
    const slashBtn = target.closest<HTMLElement>('.sn-slash-item');
    if (slashBtn) {
      const tpl = getAllTemplates().find(t => t.id === slashBtn.getAttribute('data-slash-tpl'));
      if (tpl) applySlashTemplate(tpl);
      return;
    }
    if (!target.closest('#sn-format-toolbar')) closePopovers();
  });

  document.getElementById('sn-btn-retry-save')?.addEventListener('click', () => {
    void flushSmartNotesSave();
  });

  appState.subscribe('currentBook', () => { void loadSmartNoteForBook(getActiveBookId()); });
  appState.subscribe('currentPage', async (page) => {
    await flushSmartNotesSave();
    smartNotesState.selectedPageNoteNumber = page || 1;
    updateSpreadPagePicker();
    if (smartNotesState.activeTab === 'page') {
      await loadActiveScopedNote();
    }
    syncStudentViewPage();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      persistEmergencyDraftNow();
      void flushSmartNotesSave();
    }
  });
  window.addEventListener('pagehide', () => {
    persistEmergencyDraftNow();
    void flushSmartNotesSave();
  });
}
