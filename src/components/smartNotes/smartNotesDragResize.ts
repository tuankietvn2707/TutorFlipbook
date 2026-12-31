import { smartNotesState } from './smartNotesState';

export function setupSmartNotesDragResize(
  onResizeComplete: () => void,
  onPrefsChanged: () => void
): void {
  const panel = document.getElementById('widget-teaching-notes');
  const header = document.getElementById('sn-panel-header');
  const splitResizer = document.getElementById('sn-split-resizer');
  const floatResizer = document.getElementById('sn-floating-resizer');
  const workspace = document.getElementById('reader-workspace');

  splitResizer?.addEventListener('pointerdown', (startEvt) => {
    if (smartNotesState.prefs.mode !== 'split' || !workspace) return;
    startEvt.preventDefault();
    let rafId = 0;

    const onMove = (e: PointerEvent) => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const rect = workspace.getBoundingClientRect();
        if (!rect.width) return;
        const rawRatio = smartNotesState.prefs.dockSide === 'left'
          ? (e.clientX - rect.left) / rect.width
          : (rect.right - e.clientX) / rect.width;
        smartNotesState.prefs.splitRatio = Math.max(0.24, Math.min(0.45, rawRatio));
        if (panel) panel.style.width = `${Math.round(smartNotesState.prefs.splitRatio * 100)}%`;
      });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (rafId) window.cancelAnimationFrame(rafId);
      onResizeComplete();
      onPrefsChanged();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });

  header?.addEventListener('pointerdown', (startEvt) => {
    if (smartNotesState.prefs.mode !== 'floating') return;
    if ((startEvt.target as HTMLElement)?.closest('button, input')) return;
    startEvt.preventDefault();
    const startX = startEvt.clientX;
    const startY = startEvt.clientY;
    const origX = smartNotesState.prefs.floating.x;
    const origY = smartNotesState.prefs.floating.y;
    let rafId = 0;

    const onMove = (e: PointerEvent) => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const maxX = Math.max(12, window.innerWidth - smartNotesState.prefs.floating.width - 12);
        const maxY = Math.max(56, window.innerHeight - smartNotesState.prefs.floating.height - 12);
        smartNotesState.prefs.floating.x = Math.max(12, Math.min(maxX, origX + (e.clientX - startX)));
        smartNotesState.prefs.floating.y = Math.max(56, Math.min(maxY, origY + (e.clientY - startY)));
        if (panel) {
          panel.style.left = `${smartNotesState.prefs.floating.x}px`;
          panel.style.top = `${smartNotesState.prefs.floating.y}px`;
        }
      });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (rafId) window.cancelAnimationFrame(rafId);
      onPrefsChanged();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });

  floatResizer?.addEventListener('pointerdown', (startEvt) => {
    if (smartNotesState.prefs.mode !== 'floating') return;
    startEvt.preventDefault();
    const startX = startEvt.clientX;
    const startY = startEvt.clientY;
    const origW = smartNotesState.prefs.floating.width;
    const origH = smartNotesState.prefs.floating.height;
    let rafId = 0;

    const onMove = (e: PointerEvent) => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        smartNotesState.prefs.floating.width = Math.max(300, Math.min(window.innerWidth - 32, origW + (e.clientX - startX)));
        smartNotesState.prefs.floating.height = Math.max(320, Math.min(window.innerHeight - 80, origH + (e.clientY - startY)));
        if (panel) {
          panel.style.width = `${smartNotesState.prefs.floating.width}px`;
          panel.style.height = `${smartNotesState.prefs.floating.height}px`;
        }
      });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (rafId) window.cancelAnimationFrame(rafId);
      onPrefsChanged();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });
}
