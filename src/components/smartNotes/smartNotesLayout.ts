import { syncStudentViewNotes } from './smartNotesBroadcast';
import { NotesDockSide, NotesViewMode } from '../../services/notes/notesTypes';
import { saveNotesLayoutPrefs } from '../../services/notes/notesDbService';
import { setupSmartNotesDragResize } from './smartNotesDragResize';
import { smartNotesState } from './smartNotesState';

function schedulePrefsSave(): void {
  if (smartNotesState.prefsSaveTimer) window.clearTimeout(smartNotesState.prefsSaveTimer);
  smartNotesState.prefsSaveTimer = window.setTimeout(() => {
    void saveNotesLayoutPrefs(smartNotesState.prefs).catch(() => {});
  }, 300);
}

function triggerStageResize(): void {
  window.requestAnimationFrame(() => {
    window.dispatchEvent(new Event('resize'));
  });
}

export function applySmartNotesTypography(): void {
  const editor = document.getElementById('sn-editor');
  const label = document.getElementById('sn-font-size-label');
  if (editor) {
    editor.style.fontSize = `${smartNotesState.prefs.fontSize}px`;
    editor.style.lineHeight = String(smartNotesState.prefs.lineHeight);
  }
  if (label) label.textContent = String(smartNotesState.prefs.fontSize);
  schedulePrefsSave();
}

export function applySmartNotesLayout(): void {
  const workspace = document.getElementById('reader-workspace');
  const panel = document.getElementById('widget-teaching-notes');
  const resizer = document.getElementById('sn-split-resizer');
  const pill = document.getElementById('sn-minimized-pill');
  const opacityBar = document.getElementById('sn-opacity-bar');
  const backPdfBtn = document.getElementById('sn-btn-back-pdf');
  const dockBtn = document.getElementById('sn-btn-dock-side');
  const floatResizer = document.getElementById('sn-floating-resizer');
  if (!panel) return;

  const { mode, dockSide, splitRatio, floating, minimized } = smartNotesState.prefs;
  const open = smartNotesState.isOpen;

  const select = document.getElementById('studio-workspace-select') as HTMLSelectElement;
  if (select) select.value = !open || minimized ? 'reading' : mode === 'whiteboard' ? 'whiteboard'
    : splitRatio >= 0.4 ? 'writing' : select.value === 'listening' ? 'listening' : 'teaching';
  document.getElementById('btn-top-notes')?.setAttribute('aria-pressed',String(open && !minimized));
  pill?.classList.toggle('hidden', !open || !minimized);
  panel.classList.toggle('hidden', !open || minimized);
  resizer?.classList.toggle('hidden', !open || minimized || mode !== 'split');

  panel.setAttribute('data-mode', mode);
  panel.style.left = '';
  panel.style.top = '';
  panel.style.width = '';
  panel.style.height = '';
  panel.style.opacity = '1';

  workspace?.classList.remove('sn-split-left', 'sn-split-right', 'sn-whiteboard-active');
  opacityBar?.classList.add('hidden');
  backPdfBtn?.classList.add('hidden');
  floatResizer?.classList.add('hidden');
  dockBtn?.classList.toggle('hidden', mode !== 'split');

  if (open && !minimized) {
    if (mode === 'split') {
      const clamped = Math.max(0.24, Math.min(0.45, splitRatio));
      workspace?.classList.add(dockSide === 'left' ? 'sn-split-left' : 'sn-split-right');
      panel.style.width = `${Math.round(clamped * 100)}%`;
    } else if (mode === 'floating') {
      const maxX = Math.max(12, window.innerWidth - floating.width - 12);
      const maxY = Math.max(12, window.innerHeight - floating.height - 12);
      panel.style.left = `${Math.max(12, Math.min(maxX, floating.x))}px`;
      panel.style.top = `${Math.max(56, Math.min(maxY, floating.y))}px`;
      panel.style.width = `${Math.max(300, floating.width)}px`;
      panel.style.height = `${Math.max(320, floating.height)}px`;
      panel.style.opacity = String(floating.opacity);
      opacityBar?.classList.remove('hidden');
      floatResizer?.classList.remove('hidden');
    } else if (mode === 'whiteboard') {
      workspace?.classList.add('sn-whiteboard-active');
      backPdfBtn?.classList.remove('hidden');
    }
  }

  (['split', 'floating', 'whiteboard'] as NotesViewMode[]).forEach(m => {
    const btn = document.getElementById(`sn-mode-${m}`);
    if (!btn) return;
    btn.classList.toggle('bg-blue-100', mode === m);
    btn.classList.toggle('text-blue-700', mode === m);
  });

  syncStudentViewNotes();
  triggerStageResize();
  schedulePrefsSave();
}

export function setNotesViewMode(mode: NotesViewMode): void {
  smartNotesState.prefs.mode = mode;
  smartNotesState.prefs.minimized = false;
  applySmartNotesLayout();
}

export function toggleNotesDockSide(): void {
  const next: NotesDockSide = smartNotesState.prefs.dockSide === 'right' ? 'left' : 'right';
  smartNotesState.prefs.dockSide = next;
  applySmartNotesLayout();
}

export function setupSmartNotesLayoutInteractions(): void {
  setupSmartNotesDragResize(triggerStageResize, schedulePrefsSave);
}
