import { appState } from '../../state/appState';
import {
  clearAllAnnotations, cycleSpotlightRadius, getAnnotationState, hideAllAnswers,
  isPenOnlyMode, redoLastAnnotation, revealAllAnswers, setDrawingTool,
  setInkColor, setPenOnlyMode, setStrokeSize, toggleAnnotationsVisibility,
  toggleLaser, toggleSpotlight, undoLastAnnotation
} from '../../services/annotationService';
import { showToast } from '../../utils/toast';
import { ToolbarCallbacks, updateZoomCheckmarks } from './topToolbarListeners';

export function setupBottomToolbarListeners(callbacks: ToolbarCallbacks): void {
  const toggleTool = (tool: Parameters<typeof setDrawingTool>[0]) => {
    const state = getAnnotationState();
    setDrawingTool(state.currentDrawingTool === tool ? 'none' : tool);
  };

  document.getElementById('btn-tool-none')?.addEventListener('click', () => {
    setDrawingTool('none');
    showToast('🖱️ Đã chuyển về Con trỏ lật trang');
  });
  document.getElementById('btn-tool-pencil')?.addEventListener('click', () => toggleTool('pencil'));
  document.getElementById('btn-tool-highlighter')?.addEventListener('click', () => toggleTool('highlighter'));
  document.getElementById('btn-tool-text')?.addEventListener('click', () => toggleTool('text'));
  document.getElementById('btn-tool-sticky')?.addEventListener('click', () => toggleTool('sticky'));
  document.getElementById('btn-tool-line')?.addEventListener('click', () => toggleTool('line'));
  document.getElementById('btn-tool-arrow')?.addEventListener('click', () => toggleTool('arrow'));
  document.getElementById('btn-tool-rect')?.addEventListener('click', () => toggleTool('rect'));
  document.getElementById('btn-tool-circle')?.addEventListener('click', () => toggleTool('circle'));
  document.getElementById('btn-tool-reveal')?.addEventListener('click', () => toggleTool('reveal'));
  document.getElementById('btn-tool-eraser')?.addEventListener('click', () => toggleTool('eraser'));

  document.getElementById('btn-tool-undo')?.addEventListener('click', () => {
    showToast(undoLastAnnotation() ? '↩️ Đã hoàn tác chú thích' : 'Không còn thao tác để hoàn tác');
  });
  document.getElementById('btn-tool-redo')?.addEventListener('click', () => {
    showToast(redoLastAnnotation() ? '↪️ Đã làm lại chú thích' : 'Không còn thao tác để làm lại');
  });
  document.getElementById('btn-tool-visibility')?.addEventListener('click', () => {
    const visible = toggleAnnotationsVisibility();
    showToast(visible ? '👁 Đã hiện chú thích trên trang' : '🙈 Đã ẩn toàn bộ chú thích (xem trang PDF sạch)');
  });
  document.getElementById('btn-reveal-all')?.addEventListener('click', () => {
    revealAllAnswers();
    showToast('✓ Đã hiện tất cả đáp án trên trang');
  });
  document.getElementById('btn-hide-all')?.addEventListener('click', () => {
    hideAllAnswers();
    showToast('🔒 Đã che lại tất cả đáp án trên trang');
  });
  document.getElementById('btn-pen-only')?.addEventListener('click', () => {
    const next = !isPenOnlyMode();
    setPenOnlyMode(next);
    const btn = document.getElementById('btn-pen-only');
    btn?.classList.toggle('bg-blue-600', next);
    btn?.classList.toggle('text-white', next);
    showToast(next ? '✏️ Chế độ chỉ vẽ bằng bút (Apple Pencil)' : 'Đã tắt chế độ chỉ vẽ bằng bút');
  });

  document.querySelectorAll('.ink-color-swatch').forEach(el => {
    el.addEventListener('click', () => {
      const color = el.getAttribute('data-color');
      if (color) setInkColor(color);
    });
  });

  document.querySelectorAll('.ink-size-btn').forEach(el => {
    el.addEventListener('click', () => {
      const size = Number(el.getAttribute('data-size'));
      if (size) setStrokeSize(size);
    });
  });

  document.getElementById('btn-bottom-audio')?.addEventListener('click', callbacks.onToggleAudioDock);
  document.getElementById('btn-bottom-grid')?.addEventListener('click', callbacks.onOpenThumbnails);
  document.getElementById('btn-bottom-curtain')?.addEventListener('click', () => callbacks.onToggleCurtain?.());

  document.getElementById('btn-laser')?.addEventListener('click', () => {
    showToast(toggleLaser() ? '🔴 Đã bật con trỏ Laser [L]' : 'Đã tắt con trỏ Laser');
  });
  document.getElementById('btn-spotlight')?.addEventListener('click', () => {
    showToast(toggleSpotlight() ? '💡 Đã bật Đèn rọi Spotlight [S]' : 'Đã tắt Đèn rọi Spotlight');
  });
  document.getElementById('btn-spotlight')?.addEventListener('dblclick', () => {
    showToast(`💡 Kích thước Spotlight: ${cycleSpotlightRadius()}px`);
  });

  document.getElementById('btn-bottom-pan')?.addEventListener('click', () => {
    const active = callbacks.onTogglePan();
    const btn = document.getElementById('btn-bottom-pan');
    if (btn) {
      btn.classList.toggle('bg-amber-500/15', active);
      btn.classList.toggle('text-amber-600', active);
      btn.classList.toggle('ring-1', active);
      btn.classList.toggle('ring-amber-400', active);
      btn.classList.toggle('text-slate-600', !active);
    }
    showToast(active ? '✋ Đã bật Bàn tay kéo trang [V]' : 'Đã tắt Bàn tay kéo trang');
  });

  document.getElementById('btn-tool-clear')?.addEventListener('click', () => {
    if (!confirm('Xóa toàn bộ chú thích trên trang này?')) return;
    clearAllAnnotations();
    showToast('🗑️ Đã xóa sạch chú thích trên trang — bấm Hoàn tác [U] nếu xóa nhầm');
  });

  document.getElementById('btn-bottom-confetti')?.addEventListener('click', callbacks.onTriggerConfetti);

  appState.subscribe('currentPage', (page) => {
    const input = document.getElementById('input-page-number') as HTMLInputElement;
    if (input) input.value = String(page);
    const topNum = document.getElementById('top-page-num');
    if (topNum) topNum.innerText = String(page);
  });
  appState.subscribe('totalPages', (total) => {
    const label = document.getElementById('total-pages-label');
    if (label) label.innerText = String(total);
    const topTotal = document.getElementById('top-total-pages');
    if (topTotal) topTotal.innerText = String(total);
  });
  appState.subscribe('zoomLevel', (zoom) => {
    const label = document.getElementById('top-zoom-label');
    if (label) label.innerText = `${Math.round(zoom * 100)}%`;
    updateZoomCheckmarks(String(zoom));
  });
}
