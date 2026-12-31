import { escapeHtml } from '../notes/notesSanitizer';
import { showToast } from '../../utils/toast';
import { insertHtmlAtCaret } from '../../components/smartNotes/smartNotesEditor';
import { getPageFrameRect } from './annotationRenderer';
import { AnnotationObject, AnswerRevealObject, StickyNoteObject, TextBoxObject } from './annotationTypes';

export interface OverlayCallbacks {
  onUpdate: (id: string, patch: Partial<TextBoxObject | StickyNoteObject | AnswerRevealObject>) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
}

export function syncOverlayLayerFrame(canvas: HTMLCanvasElement): HTMLElement | null {
  let layer = document.getElementById('annotation-overlay-layer');
  if (!layer) {
    const stage = document.getElementById('reader-stage');
    if (!stage) return null;
    layer = document.createElement('div');
    layer.id = 'annotation-overlay-layer';
    layer.className = 'absolute z-[32] pointer-events-none overflow-hidden';
    stage.appendChild(layer);
  }
  const f = getPageFrameRect(canvas);
  layer.style.left = `${f.left}px`;
  layer.style.top = `${f.top}px`;
  layer.style.width = `${f.width}px`;
  layer.style.height = `${f.height}px`;
  return layer;
}

export function renderInteractiveOverlays(
  canvas: HTMLCanvasElement,
  objects: AnnotationObject[],
  visible: boolean,
  callbacks: OverlayCallbacks
): void {
  const layer = syncOverlayLayerFrame(canvas);
  if (!layer) return;
  if (!visible) {
    layer.innerHTML = '';
    return;
  }

  const domItems = objects.filter(
    (o): o is TextBoxObject | StickyNoteObject | AnswerRevealObject =>
      o.kind === 'text' || o.kind === 'sticky' || o.kind === 'reveal'
  );

  layer.innerHTML = domItems.map(obj => {
    const pos = `left:${(obj.x * 100).toFixed(2)}%;top:${(obj.y * 100).toFixed(2)}%;width:${(obj.w * 100).toFixed(2)}%;min-height:${(obj.h * 100).toFixed(2)}%;`;

    if (obj.kind === 'reveal') {
      const hiddenCls = obj.revealed
        ? 'bg-emerald-500/15 border-2 border-dashed border-emerald-500 text-emerald-700'
        : 'text-white shadow-md';
      const bgStyle = obj.revealed ? '' : `background:${escapeHtml(obj.color || '#1E293B')};`;
      return `
        <div data-ann-id="${escapeHtml(obj.id)}" data-ann-kind="reveal" class="ann-overlay-item pointer-events-auto absolute rounded-lg flex items-center justify-center cursor-pointer select-none transition-all group" style="${pos}${bgStyle}">
          <div class="w-full h-full flex items-center justify-center font-bold text-xs px-2 ${hiddenCls}">
            <span>${obj.revealed ? `✓ #${obj.index}` : `Đáp án #${obj.index}`}</span>
          </div>
          <button type="button" data-ann-del="${escapeHtml(obj.id)}" class="hidden group-hover:flex absolute -top-2 -right-2 w-5 h-5 rounded-full bg-red-600 text-white text-[10px] items-center justify-center shadow cursor-pointer" title="Xóa vùng che">✕</button>
        </div>`;
    }

    if (obj.kind === 'sticky') {
      return `
        <div data-ann-id="${escapeHtml(obj.id)}" data-ann-kind="sticky" class="ann-overlay-item pointer-events-auto absolute rounded-xl shadow-lg border border-amber-300 flex flex-col overflow-hidden group" style="${pos}background:${escapeHtml(obj.bgColor || '#FEF08A')};">
          <div class="ann-drag-handle px-2 py-0.5 bg-amber-300/60 flex items-center justify-between text-[10px] font-bold text-amber-900 cursor-move">
            <span>📌 Ghi chú</span>
            <button type="button" data-ann-del="${escapeHtml(obj.id)}" class="hover:text-red-600 cursor-pointer">✕</button>
          </div>
          <div contenteditable="true" spellcheck="false" data-ann-edit="${escapeHtml(obj.id)}" class="ann-editable flex-1 p-2 text-xs text-slate-900 focus:outline-none select-text whitespace-pre-wrap">${escapeHtml(obj.text)}</div>
        </div>`;
    }

    // Text Box on PDF
    const textStyle = `font-size:${obj.fontSize || 16}px;color:${escapeHtml(obj.color || '#DC2626')};background:${escapeHtml(obj.bgColor || 'rgba(255,255,255,0.88)')};font-weight:${obj.bold ? 700 : 500};font-style:${obj.italic ? 'italic' : 'normal'};text-decoration:${obj.underline ? 'underline' : 'none'};`;
    return `
      <div data-ann-id="${escapeHtml(obj.id)}" data-ann-kind="text" class="ann-overlay-item pointer-events-auto absolute rounded-lg border border-blue-400/70 shadow-sm group" style="${pos}${textStyle}">
        <div class="ann-drag-handle hidden group-hover:flex group-focus-within:flex items-center gap-1 absolute -top-7 left-0 bg-slate-900 text-white rounded-lg px-1.5 py-0.5 text-[10px] shadow-lg whitespace-nowrap cursor-move z-10">
          <button type="button" data-ann-size="-2" data-ann-target="${escapeHtml(obj.id)}" class="px-1 hover:bg-slate-700 rounded cursor-pointer">A−</button>
          <button type="button" data-ann-size="2" data-ann-target="${escapeHtml(obj.id)}" class="px-1 hover:bg-slate-700 rounded cursor-pointer">A+</button>
          <button type="button" data-ann-bold="${escapeHtml(obj.id)}" class="px-1 font-bold hover:bg-slate-700 rounded cursor-pointer">B</button>
          <button type="button" data-ann-to-notes="${escapeHtml(obj.id)}" class="px-1 text-sky-300 hover:bg-slate-700 rounded cursor-pointer" title="Chuyển sang Smart Notes">→Notes</button>
          <button type="button" data-ann-dup="${escapeHtml(obj.id)}" class="px-1 hover:bg-slate-700 rounded cursor-pointer" title="Nhân bản">⧉</button>
          <button type="button" data-ann-del="${escapeHtml(obj.id)}" class="px-1 text-rose-400 hover:bg-slate-700 rounded cursor-pointer" title="Xóa">✕</button>
        </div>
        <div contenteditable="true" spellcheck="false" data-ann-edit="${escapeHtml(obj.id)}" class="ann-editable w-full h-full px-2 py-1 focus:outline-none select-text whitespace-pre-wrap">${escapeHtml(obj.text)}</div>
      </div>`;
  }).join('');

  bindOverlayEvents(layer, domItems, callbacks);
}

function bindOverlayEvents(
  layer: HTMLElement,
  items: Array<TextBoxObject | StickyNoteObject | AnswerRevealObject>,
  cb: OverlayCallbacks
): void {
  layer.querySelectorAll<HTMLElement>('[data-ann-del]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-ann-del');
      if (id) cb.onDelete(id);
    });
  });

  layer.querySelectorAll<HTMLElement>('[data-ann-dup]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-ann-dup');
      if (id) cb.onDuplicate(id);
    });
  });

  layer.querySelectorAll<HTMLElement>('[data-ann-size]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-ann-target');
      const delta = Number(btn.getAttribute('data-ann-size') || 0);
      const item = items.find(i => i.id === id) as TextBoxObject | undefined;
      if (item) cb.onUpdate(item.id, { fontSize: Math.max(12, Math.min(44, (item.fontSize || 16) + delta)) });
    });
  });

  layer.querySelectorAll<HTMLElement>('[data-ann-bold]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-ann-bold');
      const item = items.find(i => i.id === id) as TextBoxObject | undefined;
      if (item) cb.onUpdate(item.id, { bold: !item.bold });
    });
  });

  layer.querySelectorAll<HTMLElement>('[data-ann-to-notes]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-ann-to-notes');
      const item = items.find(i => i.id === id) as TextBoxObject | undefined;
      if (item?.text.trim()) {
        insertHtmlAtCaret(`<div><span style="color:${escapeHtml(item.color)}">${escapeHtml(item.text)}</span></div>`, false);
        showToast('📝 Đã gửi Text Box sang Smart Notes');
      }
    });
  });

  layer.querySelectorAll<HTMLElement>('[data-ann-kind="reveal"]').forEach(el => {
    el.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      const id = el.getAttribute('data-ann-id');
      const item = items.find(i => i.id === id) as AnswerRevealObject | undefined;
      if (item) cb.onUpdate(item.id, { revealed: !item.revealed });
    });
  });

  layer.querySelectorAll<HTMLElement>('.ann-editable').forEach(ed => {
    ed.addEventListener('blur', () => {
      const id = ed.getAttribute('data-ann-edit');
      if (id) cb.onUpdate(id, { text: ed.innerText });
    });
    ed.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); ed.blur(); }
    });
  });

  layer.querySelectorAll<HTMLElement>('.ann-drag-handle').forEach(handle => {
    handle.addEventListener('pointerdown', (startEvt) => {
      if ((startEvt.target as HTMLElement).closest('button')) return;
      startEvt.preventDefault();
      const parent = handle.closest<HTMLElement>('.ann-overlay-item');
      const id = parent?.getAttribute('data-ann-id');
      const item = items.find(i => i.id === id);
      if (!parent || !item) return;
      const rect = layer.getBoundingClientRect();
      const startX = startEvt.clientX;
      const startY = startEvt.clientY;
      const origX = item.x;
      const origY = item.y;

      const onMove = (e: PointerEvent) => {
        const nx = Math.max(0, Math.min(1 - item.w, origX + (e.clientX - startX) / Math.max(1, rect.width)));
        const ny = Math.max(0, Math.min(1 - item.h, origY + (e.clientY - startY) / Math.max(1, rect.height)));
        parent.style.left = `${(nx * 100).toFixed(2)}%`;
        parent.style.top = `${(ny * 100).toFixed(2)}%`;
      };
      const onUp = (e: PointerEvent) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        const nx = Math.max(0, Math.min(1 - item.w, origX + (e.clientX - startX) / Math.max(1, rect.width)));
        const ny = Math.max(0, Math.min(1 - item.h, origY + (e.clientY - startY) / Math.max(1, rect.height)));
        cb.onUpdate(item.id, { x: nx, y: ny });
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  });
}
