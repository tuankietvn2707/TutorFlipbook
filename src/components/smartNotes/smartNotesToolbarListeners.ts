import { deleteCustomTemplate, listCustomTemplates, saveCustomTemplate } from '../../services/notes/notesDbService';
import { escapeHtml, htmlToPlainText, plainTextToSafeHtml } from '../../services/notes/notesSanitizer';
import { showToast } from '../../utils/toast';
import { execEditorCommand, getEditorEl, insertChecklistAtCaret, insertHtmlAtCaret, insertSimpleTableAtCaret, insertTextAtCaret } from './smartNotesEditor';
import { applySmartNotesLayout, applySmartNotesTypography, setNotesViewMode, toggleNotesDockSide } from './smartNotesLayout';
import { flushSmartNotesSave, restoreLatestNoteVersion } from './smartNotesPersistence';
import { handleAudioTimestampClick, insertCurrentAudioTimestampIntoNotes } from './smartNotesAudioTs';
import { smartNotesState } from './smartNotesState';

function renderCustomTemplatesList(): void {
  const list = document.getElementById('sn-custom-tpl-list');
  if (!list) return;
  if (!smartNotesState.customTemplates.length) {
    list.innerHTML = '<div class="text-[11px] text-slate-400">Chưa có mẫu riêng nào.</div>';
    return;
  }
  list.innerHTML = smartNotesState.customTemplates.map(t => `
    <div class="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-slate-50 text-xs">
      <button type="button" data-insert-custom="${escapeHtml(t.id)}" class="text-left font-semibold text-slate-700 hover:text-blue-600 truncate cursor-pointer">${escapeHtml(t.name)} <span class="font-mono text-[10px] text-slate-400">${escapeHtml(t.slashCommand)}</span></button>
      <button type="button" data-del-custom="${escapeHtml(t.id)}" class="text-[11px] text-red-500 hover:text-red-700 cursor-pointer shrink-0">Xóa</button>
    </div>
  `).join('');
}

export function setupSmartNotesToolbarListeners(): void {
  const editor = getEditorEl();
  const panel = document.getElementById('widget-teaching-notes');
  if (!editor || !panel) return;

  document.getElementById('sn-btn-color-toggle')?.addEventListener('click', () => {
    document.getElementById('sn-ipa-popover')?.classList.add('hidden');
    document.getElementById('sn-color-popover')?.classList.toggle('hidden');
  });
  document.getElementById('sn-custom-text-color')?.addEventListener('input', (e) => {
    execEditorCommand('foreColor', (e.target as HTMLInputElement).value);
  });
  document.getElementById('sn-btn-ipa-toggle')?.addEventListener('click', () => {
    document.getElementById('sn-color-popover')?.classList.add('hidden');
    document.getElementById('sn-ipa-popover')?.classList.toggle('hidden');
  });
  document.getElementById('sn-ipa-wrap-slash')?.addEventListener('click', () => insertTextAtCaret('/ /'));
  document.getElementById('sn-btn-heading')?.addEventListener('click', () => execEditorCommand('formatBlock', 'H3'));
  document.getElementById('sn-btn-checklist')?.addEventListener('click', insertChecklistAtCaret);
  document.getElementById('sn-btn-table')?.addEventListener('click', insertSimpleTableAtCaret);

  document.getElementById('btn-notes-font-inc')?.addEventListener('click', () => {
    smartNotesState.prefs.fontSize = Math.min(48, smartNotesState.prefs.fontSize + 2);
    applySmartNotesTypography();
  });
  document.getElementById('btn-notes-font-dec')?.addEventListener('click', () => {
    smartNotesState.prefs.fontSize = Math.max(12, smartNotesState.prefs.fontSize - 2);
    applySmartNotesTypography();
  });
  document.getElementById('sn-btn-share-zoom')?.addEventListener('click', () => {
    if (!smartNotesState.shareZoomActive) {
      smartNotesState.preShareFontSize = smartNotesState.prefs.fontSize;
      smartNotesState.prefs.fontSize = Math.max(24, smartNotesState.prefs.fontSize);
      smartNotesState.shareZoomActive = true;
      showToast('🔎 Đã bật cỡ chữ lớn chia sẻ màn hình (24px)');
    } else {
      smartNotesState.prefs.fontSize = smartNotesState.preShareFontSize;
      smartNotesState.shareZoomActive = false;
    }
    applySmartNotesTypography();
  });
  document.getElementById('sn-btn-line-spacing')?.addEventListener('click', () => {
    const steps = [1.4, 1.6, 1.8, 2.0];
    const nextIdx = (steps.findIndex(s => Math.abs(s - smartNotesState.prefs.lineHeight) < 0.05) + 1) % steps.length;
    smartNotesState.prefs.lineHeight = steps[nextIdx];
    applySmartNotesTypography();
    showToast(`Giãn dòng: ${steps[nextIdx]}x`);
  });

  document.getElementById('sn-mode-split')?.addEventListener('click', () => setNotesViewMode('split'));
  document.getElementById('sn-mode-floating')?.addEventListener('click', () => setNotesViewMode('floating'));
  document.getElementById('sn-mode-whiteboard')?.addEventListener('click', () => setNotesViewMode('whiteboard'));
  document.getElementById('sn-btn-back-pdf')?.addEventListener('click', () => setNotesViewMode('split'));
  document.getElementById('sn-btn-dock-side')?.addEventListener('click', toggleNotesDockSide);
  document.getElementById('sn-btn-minimize')?.addEventListener('click', () => {
    smartNotesState.prefs.minimized = true;
    applySmartNotesLayout();
  });
  document.getElementById('sn-minimized-pill')?.addEventListener('click', () => {
    smartNotesState.prefs.minimized = false;
    applySmartNotesLayout();
  });
  document.getElementById('sn-opacity-slider')?.addEventListener('input', (e) => {
    smartNotesState.prefs.floating.opacity = Number((e.target as HTMLInputElement).value);
    panel.style.opacity = String(smartNotesState.prefs.floating.opacity);
  });
  document.getElementById('btn-notes-close')?.addEventListener('click', () => {
    void flushSmartNotesSave();
    smartNotesState.isOpen = false;
    applySmartNotesLayout();
  });

  document.getElementById('btn-notes-clear')?.addEventListener('click', async () => {
    if (!editor.innerHTML.trim()) return;
    smartNotesState.lastClearedHtml = editor.innerHTML;
    if (!await flushSmartNotesSave('clear_backup')) return;
    editor.innerHTML = '';
    smartNotesState.isDirty = true;
    await flushSmartNotesSave();
    document.getElementById('sn-btn-undo-clear')?.classList.remove('hidden');
    showToast('Đã xóa ghi chú — bấm "Khôi phục" nếu xóa nhầm');
  });
  document.getElementById('sn-btn-undo-clear')?.addEventListener('click', async () => {
    if (!smartNotesState.lastClearedHtml) return;
    editor.innerHTML = smartNotesState.lastClearedHtml;
    smartNotesState.lastClearedHtml = null;
    document.getElementById('sn-btn-undo-clear')?.classList.add('hidden');
    smartNotesState.isDirty = true;
    await flushSmartNotesSave();
    showToast('✓ Đã khôi phục ghi chú vừa xóa');
  });
  document.getElementById('sn-btn-versions')?.addEventListener('click', () => void restoreLatestNoteVersion());
  document.getElementById('btn-notes-copy')?.addEventListener('click', () => {
    const plain = htmlToPlainText(editor.innerHTML);
    if (!plain) { showToast('⚠️ Chưa có nội dung để sao chép'); return; }
    navigator.clipboard?.writeText(plain);
    showToast('📋 Đã sao chép ghi chú bài giảng!');
  });

  document.getElementById('sn-btn-custom-tpl')?.addEventListener('click', () => {
    renderCustomTemplatesList();
    document.getElementById('sn-template-modal')?.classList.remove('hidden');
  });
  document.getElementById('sn-tpl-modal-close')?.addEventListener('click', () => {
    document.getElementById('sn-template-modal')?.classList.add('hidden');
  });
  document.getElementById('sn-tpl-save-btn')?.addEventListener('click', async () => {
    const nameEl = document.getElementById('sn-tpl-name') as HTMLInputElement;
    const slashEl = document.getElementById('sn-tpl-slash') as HTMLInputElement;
    const bodyEl = document.getElementById('sn-tpl-body') as HTMLTextAreaElement;
    const name = nameEl.value.trim();
    const rawSlash = slashEl.value.trim() || `/${name.toLowerCase().replace(/[^a-z0-9]+/g, '')}`;
    const body = bodyEl.value.trim();
    if (!name || !body) { showToast('Nhập tên và nội dung mẫu'); return; }
    await saveCustomTemplate({
      id: `custom-${Date.now()}`,
      name,
      slashCommand: rawSlash.startsWith('/') ? rawSlash : `/${rawSlash}`,
      icon: 'file-text',
      html: `<div class="sn-tpl-card"><div class="sn-tpl-title" style="color:#0F766E;font-weight:700;">${escapeHtml(name.toUpperCase())}</div>${plainTextToSafeHtml(body)}</div><div><br></div>`
    });
    smartNotesState.customTemplates = await listCustomTemplates();
    nameEl.value = ''; slashEl.value = ''; bodyEl.value = '';
    renderCustomTemplatesList();
    showToast(`✓ Đã lưu mẫu "${name}" (${rawSlash})`);
  });
  document.getElementById('sn-custom-tpl-list')?.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    const insId = t.getAttribute('data-insert-custom');
    const delId = t.getAttribute('data-del-custom');
    if (insId) {
      const tpl = smartNotesState.customTemplates.find(x => x.id === insId);
      if (tpl) {
        document.getElementById('sn-template-modal')?.classList.add('hidden');
        insertHtmlAtCaret(tpl.html, false);
      }
    } else if (delId) {
      await deleteCustomTemplate(delId);
      smartNotesState.customTemplates = await listCustomTemplates();
      renderCustomTemplatesList();
    }
  });

  document.getElementById('btn-audio-insert-ts')?.addEventListener('click', () => {
    insertCurrentAudioTimestampIntoNotes();
  });
  editor.addEventListener('click', (e) => {
    handleAudioTimestampClick(e.target as HTMLElement);
  });

  document.getElementById('sn-btn-cloud-sync')?.addEventListener('click', async () => {
    await flushSmartNotesSave();
    const { flushStudioSyncQueue, pullAllStudioDataForBook } = await import('../../services/firebase/studioSyncQueue');
    const st = await flushStudioSyncQueue();
    await pullAllStudioDataForBook(smartNotesState.activeBookId, smartNotesState.activeSession?.id);
    if (st === 'synced') showToast('☁️ Đã đồng bộ ghi chú & chú thích lên Cloud!');
    else if (st === 'offline') showToast('📡 Đang ngoại tuyến — sẽ tự đồng bộ khi có mạng');
    else if (st === 'conflict') showToast('⚠️ Có xung đột cần xử lý trên Cloud');
  });

  void import('../../services/firebase/studioSyncQueue').then(({ subscribeStudioSyncStatus }) => {
    subscribeStudioSyncStatus((st, detail) => {
      const badge = document.getElementById('sn-save-status');
      if (!badge) return;
      if (st === 'syncing') { badge.textContent = 'Đang đồng bộ...'; badge.className = 'text-[11px] font-semibold text-blue-600 truncate'; }
      else if (st === 'synced') { badge.textContent = '✓ Đã đồng bộ'; badge.className = 'text-[11px] font-semibold text-blue-600 truncate'; }
      else if (st === 'offline') { badge.textContent = '● Đang ngoại tuyến'; badge.className = 'text-[11px] font-semibold text-amber-600 truncate'; }
      else if (st === 'conflict') { badge.textContent = '⚠ Có xung đột cần xử lý'; badge.className = 'text-[11px] font-bold text-amber-700 truncate'; }
      else if (st === 'error') { badge.textContent = `⚠ ${detail || 'Đồng bộ thất bại'}`; badge.className = 'text-[11px] font-bold text-red-600 truncate'; }
    });
  });
}
