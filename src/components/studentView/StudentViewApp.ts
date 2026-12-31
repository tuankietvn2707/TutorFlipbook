import { escapeHtml, sanitizeNoteHtml } from '../../services/notes/notesSanitizer';
import {
  StudentViewPayload, subscribeIsolatedStudentView
} from '../../services/lessons/studentViewChannel';
import { AnnotationObject } from '../../services/annotation/annotationTypes';
import { renderVectorCanvas } from '../../services/annotation/annotationRenderer';

export function isStudentViewMode(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('studentView') === '1';
}

export function getStudentViewChannelParam(): string {
  if (typeof window === 'undefined') return 'default';
  return new URLSearchParams(window.location.search).get('channel') || 'default';
}

function renderStudentTextOverlays(objects: AnnotationObject[]): void {
  const overlay = document.getElementById('sv-text-overlay');
  if (!overlay) return;
  const items = objects.filter(o => o.kind === 'text' || o.kind === 'sticky');
  overlay.innerHTML = items.map(obj => {
    const pos = `left:${(obj.x * 100).toFixed(2)}%;top:${(obj.y * 100).toFixed(2)}%;width:${(obj.w * 100).toFixed(2)}%;min-height:${(obj.h * 100).toFixed(2)}%;`;
    if (obj.kind === 'sticky') {
      return `<div class="absolute rounded-xl shadow-md border border-amber-300 p-2 text-xs text-slate-900 whitespace-pre-wrap" style="${pos}background:${escapeHtml(obj.bgColor || '#FEF08A')};">${escapeHtml(obj.text)}</div>`;
    }
    if (obj.kind === 'text') {
      const style = `font-size:${obj.fontSize || 16}px;color:${escapeHtml(obj.color || '#DC2626')};background:${escapeHtml(obj.bgColor || 'rgba(255,255,255,0.9)')};font-weight:${obj.bold ? 700 : 500};font-style:${obj.italic ? 'italic' : 'normal'};text-decoration:${obj.underline ? 'underline' : 'none'};`;
      return `<div class="absolute rounded-lg px-2 py-1 shadow-xs whitespace-pre-wrap" style="${pos}${style}">${escapeHtml(obj.text)}</div>`;
    }
    return '';
  }).join('');
}

function renderStudentAnnotations(objects: AnnotationObject[]): void {
  const svCanvas = document.getElementById('sv-annotation-canvas') as HTMLCanvasElement | null;
  const wrap = document.getElementById('sv-pages-wrap');
  const overlay = document.getElementById('sv-text-overlay');
  if (!svCanvas || !wrap) return;

  const rect = wrap.getBoundingClientRect();
  if (rect.width > 20 && rect.height > 20) {
    svCanvas.width = Math.round(rect.width);
    svCanvas.height = Math.round(rect.height);
    svCanvas.style.width = `${Math.round(rect.width)}px`;
    svCanvas.style.height = `${Math.round(rect.height)}px`;
    if (overlay) {
      overlay.style.width = `${Math.round(rect.width)}px`;
      overlay.style.height = `${Math.round(rect.height)}px`;
    }
  }
  svCanvas.classList.remove('hidden');
  renderVectorCanvas(svCanvas, objects, true, null, true);
  renderStudentTextOverlays(objects);
}

export function mountStudentViewApp(root: HTMLElement): void {
  document.title = 'TutorFlipbook — Màn hình Học viên (Student View)';
  const channelId = getStudentViewChannelParam();
  let lastAnnotations: AnnotationObject[] = [];

  root.innerHTML = `
  <div class="h-screen w-screen flex flex-col bg-[#F6F8FC] text-[#172033] overflow-hidden select-none">
    <header id="tf-student-header" class="h-11 px-4 bg-white border-b border-slate-200 flex items-center justify-between shrink-0">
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
      <div id="sv-stage" class="flex-1 flex items-center justify-center p-4 bg-[#E2E8F0]/60 overflow-hidden relative">
        <div id="sv-pages-wrap" class="relative inline-flex items-center justify-center gap-2 max-w-full max-h-full">
          <div id="sv-pages-images" class="flex items-center justify-center gap-2 max-w-full max-h-full">
            <div class="text-sm font-medium text-slate-500 bg-white px-5 py-4 rounded-2xl border border-slate-200 shadow-sm">
              Chia sẻ riêng cửa sổ này qua Google Meet / Zoom. Ghi chú riêng của giáo viên không bao giờ được truyền tới đây.
            </div>
          </div>
          <canvas id="sv-annotation-canvas" class="hidden absolute inset-0 pointer-events-none z-20"></canvas>
          <div id="sv-text-overlay" class="absolute inset-0 pointer-events-none z-30 overflow-hidden"></div>
        </div>
        <div id="sv-laser" class="hidden fixed w-4 h-4 rounded-full bg-red-500 shadow-[0_0_12px_4px_rgba(239,68,68,0.85)] pointer-events-none z-50"></div>
      </div>

      <aside id="sv-notes-panel" class="hidden w-[32%] min-w-[280px] max-w-[460px] h-full bg-white border-l border-slate-200 flex flex-col overflow-hidden">
        <div class="px-3.5 py-2.5 bg-[#F6F8FC] border-b border-slate-200 text-xs font-bold text-[#2563EB]">
          Ghi chú bài học
        </div>
        <div id="sv-notes-body" class="sn-editor flex-1 p-4 overflow-y-auto text-[16px] leading-relaxed select-text"></div>
      </aside>
    </main>
  </div>
  `;

  const pages = document.getElementById('sv-pages-images');
  if (pages) new ResizeObserver(() => {
    if (lastAnnotations.length) renderStudentAnnotations(lastAnnotations);
  }).observe(pages);

  const applyMessage = (msg: StudentViewPayload) => {
    if (msg.type === 'CLEAR_STAGE') {
      lastAnnotations = [];
      const imgs = document.getElementById('sv-pages-images');
      if (imgs) imgs.innerHTML = '';
      const svCanvas = document.getElementById('sv-annotation-canvas') as HTMLCanvasElement | null;
      svCanvas?.getContext('2d')?.clearRect(0, 0, svCanvas.width, svCanvas.height);
      const overlay = document.getElementById('sv-text-overlay');
      if (overlay) overlay.innerHTML = '';
      const notesBody = document.getElementById('sv-notes-body');
      if (notesBody) notesBody.innerHTML = '';
      document.getElementById('sv-notes-panel')?.classList.add('hidden');
      document.getElementById('sv-timer')?.classList.add('hidden');
      document.getElementById('sv-laser')?.classList.add('hidden');
      return;
    }

    if (msg.type === 'PAGE_UPDATE') {
      const titleEl = document.getElementById('sv-book-title');
      const pageBadge = document.getElementById('sv-page-badge');
      const imgs = document.getElementById('sv-pages-images');
      if (titleEl) titleEl.textContent = msg.bookTitle || 'TutorFlipbook';
      if (pageBadge) pageBadge.textContent = `Trang ${msg.pageNumber || 1} / ${msg.totalPages || 1}`;
      if (imgs && msg.pageImages && msg.pageImages.length > 0) {
        imgs.innerHTML = msg.pageImages
          .map(src => `<img src="${escapeHtml(src)}" alt="Trang sách" class="max-h-[calc(100vh-88px)] max-w-full object-contain rounded-lg shadow-lg bg-white" />`)
          .join('');
        window.requestAnimationFrame(() => renderStudentAnnotations(lastAnnotations));
      }
      return;
    }

    if (msg.type === 'NOTES_UPDATE') {
      const notesPanel = document.getElementById('sv-notes-panel');
      const notesBody = document.getElementById('sv-notes-body');
      if (notesPanel && notesBody) {
        const clean = sanitizeNoteHtml(msg.publicNotesHtml || '');
        const hasNotes = Boolean(msg.showNotes && clean.trim());
        notesPanel.classList.toggle('hidden', !hasNotes);
        if (hasNotes) notesBody.innerHTML = clean;
      }
      return;
    }

    if (msg.type === 'ANNOTATION_UPDATE') {
      try {
        lastAnnotations = JSON.parse(msg.annotationsJson || '[]');
        renderStudentAnnotations(lastAnnotations);
      } catch {
        // ignore malformed json
      }
      return;
    }

    if (msg.type === 'TIMER_UPDATE') {
      const timerEl = document.getElementById('sv-timer');
      if (timerEl) {
        timerEl.classList.toggle('hidden', !msg.timerText);
        if (msg.timerText) timerEl.textContent = `⏱ ${msg.timerText}`;
      }
      return;
    }

    if (msg.type === 'LASER_UPDATE') {
      const laserEl = document.getElementById('sv-laser');
      if (laserEl) {
        const active = Boolean(msg.laser?.active);
        laserEl.classList.toggle('hidden', !active);
        if (active && msg.laser) {
          laserEl.style.left = `${Math.round(msg.laser.x * window.innerWidth)}px`;
          laserEl.style.top = `${Math.round(msg.laser.y * window.innerHeight)}px`;
        }
      }
    }
  };

  subscribeIsolatedStudentView(channelId, applyMessage);
}
