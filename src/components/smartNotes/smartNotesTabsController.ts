import { appState } from '../../state/appState';
import { getOrCreateActiveSession, listSessionsForBook, listStudents } from '../../services/lessons/lessonDbService';
import { onStudentViewReady, openStudentViewWindow } from '../../services/lessons/studentViewChannel';
import { NotesTabId, NoteVisibility } from '../../services/lessons/lessonTypes';
import { escapeHtml } from '../../services/notes/notesSanitizer';
import { showToast } from '../../utils/toast';
import { jumpToPage } from '../FlipbookReader';
import { clearStudentViewStage, syncStudentViewNotes, syncStudentViewPage } from './smartNotesBroadcast';
import { flushSmartNotesSave, loadActiveScopedNote } from './smartNotesPersistence';
import { renderHistoryTab, renderVocabTab } from './smartNotesSecondaryTabs';
import { setupSessionCrudListeners } from './smartNotesSessionActions';
import { smartNotesState } from './smartNotesState';

export { clearStudentViewStage, syncStudentViewNotes, syncStudentViewPage };

let readyUnsub: (() => void) | null = null;

export async function refreshSessionsDropdown(bookId: string): Promise<void> {
  const select = document.getElementById('sn-session-select') as HTMLSelectElement | null;
  const datalist = document.getElementById('sn-students-datalist');
  try {
    const [sessions, students] = await Promise.all([listSessionsForBook(bookId), listStudents()]);
    if (appState.get('currentBook')?.id !== bookId) return;
    smartNotesState.sessions = sessions;
    smartNotesState.students = students;
    if (!smartNotesState.activeSession || smartNotesState.activeSession.bookId !== bookId) {
      const session = sessions[0] || (await getOrCreateActiveSession(bookId));
      if (appState.get('currentBook')?.id !== bookId) return;
      smartNotesState.activeSession = session;
      if (!sessions.length) smartNotesState.sessions = [smartNotesState.activeSession];
    }
    if (select) {
      select.innerHTML = smartNotesState.sessions
        .map(s => `<option value="${escapeHtml(s.id)}" ${s.id === smartNotesState.activeSession?.id ? 'selected' : ''}>${escapeHtml(s.studentName)} • ${escapeHtml(s.title)}</option>`)
        .join('');
    }
    if (datalist) {
      datalist.innerHTML = students.map(st => `<option value="${escapeHtml(st.name)}"></option>`).join('');
    }
  } catch {
    // ignore if session not ready
  }
}

export function updateSpreadPagePicker(): void {
  const current = appState.get('currentPage') || 1;
  const total = appState.get('totalPages') || 1;
  const tabNum = document.getElementById('sn-tab-page-num');
  const picker = document.getElementById('sn-spread-picker');
  const leftBtn = document.getElementById('sn-page-left-btn');
  const rightBtn = document.getElementById('sn-page-right-btn');

  const isSpread = current > 1 && current < total && current % 2 === 0;
  if (smartNotesState.selectedPageNoteNumber !== current && smartNotesState.selectedPageNoteNumber !== current + 1) {
    smartNotesState.selectedPageNoteNumber = current;
  }
  if (tabNum) tabNum.textContent = String(smartNotesState.selectedPageNoteNumber);

  if (picker && leftBtn && rightBtn) {
    const showPicker = smartNotesState.activeTab === 'page' && isSpread;
    picker.classList.toggle('hidden', !showPicker);
    picker.classList.toggle('flex', showPicker);
    if (showPicker) {
      leftBtn.textContent = `Tr. ${current}`;
      rightBtn.textContent = `Tr. ${current + 1}`;
      const isLeft = smartNotesState.selectedPageNoteNumber === current;
      leftBtn.className = `px-1.5 py-0.5 rounded font-bold cursor-pointer ${isLeft ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'}`;
      rightBtn.className = `px-1.5 py-0.5 rounded font-bold cursor-pointer ${!isLeft ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'}`;
    }
  }
}

export async function switchNotesTab(tab: NotesTabId): Promise<void> {
  if (smartNotesState.activeTab === 'lesson' || smartNotesState.activeTab === 'page') {
    const ok = await flushSmartNotesSave();
    if (!ok) { showToast('Hãy thử lưu lại ghi chú trước khi chuyển mục.'); return; }
  }
  smartNotesState.activeTab = tab;

  document.querySelectorAll<HTMLElement>('.sn-tab-btn').forEach(btn => {
    const active = btn.getAttribute('data-sn-tab') === tab;
    btn.classList.toggle('border-[#2563EB]', active);
    btn.classList.toggle('text-[#2563EB]', active);
    btn.classList.toggle('font-bold', active);
    btn.classList.toggle('border-transparent', !active);
    btn.classList.toggle('text-slate-500', !active);
  });

  const isEditorTab = tab === 'lesson' || tab === 'page';
  document.getElementById('sn-editor-host')?.classList.toggle('hidden', !isEditorTab);
  document.getElementById('sn-format-toolbar')?.classList.toggle('hidden', !isEditorTab);
  document.getElementById('sn-templates-bar')?.classList.toggle('hidden', !isEditorTab);
  document.getElementById('sn-panel-vocab')?.classList.toggle('hidden', tab !== 'vocab');
  document.getElementById('sn-panel-history')?.classList.toggle('hidden', tab !== 'history');

  updateSpreadPagePicker();
  if (isEditorTab) await loadActiveScopedNote();
  else if (tab === 'vocab') await renderVocabTab();
  else if (tab === 'history') await renderHistoryTab((document.getElementById('sn-history-search') as HTMLInputElement)?.value || '');
}

export async function switchNoteVisibility(vis: NoteVisibility): Promise<void> {
  smartNotesState.isTransitioningVisibility = true;
  try {
    if (!await flushSmartNotesSave()) return;
    smartNotesState.visibility = vis;
    const isPrivate = vis === 'private';
    document.getElementById('sn-private-banner')?.classList.toggle('hidden', !isPrivate);
    const pubBtn = document.getElementById('sn-vis-teaching');
    const prvBtn = document.getElementById('sn-vis-private');
    if (pubBtn && prvBtn) {
      pubBtn.className = `px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${!isPrivate ? 'bg-white text-[#2563EB] shadow-xs' : 'text-slate-500'}`;
      prvBtn.className = `px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${isPrivate ? 'bg-amber-100 text-amber-800 shadow-xs' : 'text-slate-500'}`;
    }
    await loadActiveScopedNote();
  } finally {
    smartNotesState.isTransitioningVisibility = false;
    syncStudentViewNotes();
  }
}

export function setupSessionAndTabsListeners(): void {
  readyUnsub?.();
  readyUnsub = onStudentViewReady(() => {
    syncStudentViewPage();
    syncStudentViewNotes();
    void import('../../services/annotationService').then(({ broadcastCurrentAnnotations }) =>
      broadcastCurrentAnnotations()
    );
  });

  document.querySelectorAll<HTMLElement>('.sn-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-sn-tab') as NotesTabId;
      if (tab) void switchNotesTab(tab);
    });
  });

  document.getElementById('sn-vis-teaching')?.addEventListener('click', () => void switchNoteVisibility('teaching'));
  document.getElementById('sn-vis-private')?.addEventListener('click', () => void switchNoteVisibility('private'));

  document.getElementById('sn-page-left-btn')?.addEventListener('click', async () => {
    if (!await flushSmartNotesSave()) return;
    smartNotesState.selectedPageNoteNumber = appState.get('currentPage') || 1;
    updateSpreadPagePicker();
    await loadActiveScopedNote();
  });
  document.getElementById('sn-page-right-btn')?.addEventListener('click', async () => {
    if (!await flushSmartNotesSave()) return;
    smartNotesState.selectedPageNoteNumber = (appState.get('currentPage') || 1) + 1;
    updateSpreadPagePicker();
    await loadActiveScopedNote();
  });

  document.getElementById('sn-btn-student-view')?.addEventListener('click', () => {
    const win = openStudentViewWindow();
    if (!win) { showToast('⚠️ Trình duyệt chặn popup. Hãy cho phép mở cửa sổ Student View.'); return; }
    showToast('📺 Đã mở Student View độc lập! Hãy chia sẻ riêng cửa sổ này trên Meet/Zoom.');
  });

  setupSessionCrudListeners();

  document.getElementById('sn-history-search')?.addEventListener('input', (e) => {
    void renderHistoryTab((e.target as HTMLInputElement).value);
  });

  document.getElementById('widget-teaching-notes')?.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const scopeBtn = target.closest<HTMLElement>('.sn-sec-scope-btn');
    if (scopeBtn) {
      smartNotesState.secondaryScope = (scopeBtn.getAttribute('data-sec-scope') as 'session' | 'student') || 'session';
      if (smartNotesState.activeTab === 'vocab') void renderVocabTab();
      else if (smartNotesState.activeTab === 'history') {
        void renderHistoryTab((document.getElementById('sn-history-search') as HTMLInputElement)?.value || '');
      }
      return;
    }
    const jumpBtn = target.closest<HTMLElement>('.sn-jump-page');
    if (jumpBtn) {
      const p = Number(jumpBtn.getAttribute('data-jump-page'));
      if (p > 0) {
        jumpToPage(p);
        showToast(`📖 Đã chuyển đến trang ${p}`);
      }
    }
  });
}
