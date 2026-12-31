import { escapeHtml, sanitizeNoteHtml } from '../../services/notes/notesSanitizer';
import { subscribeStudentView } from '../../services/lessons/studentViewChannel';
import { StudentViewMessage } from '../../services/lessons/lessonTypes';

export function isStudentViewMode(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('studentView') === '1';
}

export function mountStudentViewApp(root: HTMLElement): void {
  document.title = 'TutorFlipbook — Màn hình Học viên (Student View)';
  root.innerHTML = `
  <div class="h-screen w-screen flex flex-col bg-[#F6F8FC] text-[#172033] overflow-hidden select-none">
    <header class="h-11 px-4 bg-white border-b border-slate-200 flex items-center justify-between shrink-0">
      <div class="flex items-center gap-2 min-w-0">
        <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"></span>
        <span id="sv-book-title" class="text-sm font-bold text-slate-900 truncate">Đang kết nối với màn hình Giáo viên...</span>
      </div>
      <div class="flex items-center gap-3 text-xs font-mono font-bold text-slate-600 shrink-0">
        <span id="sv-timer" class="hidden px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800"></span>
        <span id="sv-page-badge" class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">Trang —</span>
      </div>
    </header>

    <main class="flex-1 flex min-h-0 w-full relative overflow-hidden">
      <div id="sv-stage" class="flex-1 flex items-center justify-center gap-3 p-4 bg-[#E2E8F0]/60 overflow-hidden relative">
        <div id="sv-pages-wrap" class="flex items-center justify-center gap-2 max-w-full max-h-full">
          <div class="text-sm font-medium text-slate-500 bg-white px-5 py-4 rounded-2xl border border-slate-200 shadow-sm">
            Chia sẻ cửa sổ này qua Google Meet / Zoom. Nội dung riêng tư của giáo viên sẽ không bao giờ hiển thị ở đây.
          </div>
        </div>
        <div id="sv-laser" class="hidden fixed w-4 h-4 rounded-full bg-red-500 shadow-[0_0_12px_4px_rgba(239,68,68,0.85)] pointer-events-none z-50"></div>
      </div>

      <aside id="sv-notes-panel" class="hidden w-[32%] min-w-[280px] max-w-[460px] h-full bg-white border-l border-slate-200 flex flex-col overflow-hidden">
        <div class="px-3.5 py-2.5 bg-[#F6F8FC] border-b border-slate-200 text-xs font-bold text-[#2563EB]">
          📝 Ghi chú bài học
        </div>
        <div id="sv-notes-body" class="sn-editor flex-1 p-4 overflow-y-auto text-[16px] leading-relaxed select-text"></div>
      </aside>
    </main>
  </div>
  `;

  const applySync = (msg: StudentViewMessage) => {
    if (msg.type !== 'SYNC_STATE') return;
    const titleEl = document.getElementById('sv-book-title');
    const pageBadge = document.getElementById('sv-page-badge');
    const pagesWrap = document.getElementById('sv-pages-wrap');
    const notesPanel = document.getElementById('sv-notes-panel');
    const notesBody = document.getElementById('sv-notes-body');
    const timerEl = document.getElementById('sv-timer');
    const laserEl = document.getElementById('sv-laser');

    if (titleEl) titleEl.textContent = msg.bookTitle || 'TutorFlipbook';
    if (pageBadge) pageBadge.textContent = `Trang ${msg.pageNumber || 1} / ${msg.totalPages || 1}`;

    if (pagesWrap && msg.pageImages && msg.pageImages.length > 0) {
      pagesWrap.innerHTML = msg.pageImages
        .map(src => `<img src="${escapeHtml(src)}" alt="Trang sách" class="max-h-[calc(100vh-88px)] max-w-full object-contain rounded-lg shadow-lg bg-white" />`)
        .join('');
    }

    if (notesPanel && notesBody) {
      const hasNotes = Boolean(msg.showNotes && msg.publicNotesHtml && msg.publicNotesHtml.trim());
      notesPanel.classList.toggle('hidden', !hasNotes);
      if (hasNotes) {
        notesBody.innerHTML = sanitizeNoteHtml(msg.publicNotesHtml || '');
      }
    }

    if (timerEl) {
      timerEl.classList.toggle('hidden', !msg.timerText);
      if (msg.timerText) timerEl.textContent = `⏱ ${msg.timerText}`;
    }

    if (laserEl) {
      const active = Boolean(msg.laser?.active);
      laserEl.classList.toggle('hidden', !active);
      if (active && msg.laser) {
        laserEl.style.left = `${Math.round(msg.laser.x * window.innerWidth)}px`;
        laserEl.style.top = `${Math.round(msg.laser.y * window.innerHeight)}px`;
      }
    }
  };

  subscribeStudentView(applySync);
}
