import { appState } from '../../state/appState';
import { showToast } from '../../utils/toast';
import { applySmartNotesLayout, setNotesViewMode } from '../smartNotes/smartNotesLayout';
import { smartNotesState } from '../smartNotes/smartNotesState';

export type WorkspacePreset = 'reading' | 'teaching' | 'listening' | 'writing' | 'whiteboard';
export type WhiteboardPattern = 'white' | 'lined' | 'grid' | 'dots' | 'dark';

const DARK_MODE_KEY = 'tf_studio_dark_mode_v1';

export function applyWorkspacePreset(preset: WorkspacePreset): void {
  if (preset === 'reading') {
    smartNotesState.isOpen = false;
    applySmartNotesLayout();
    showToast('📖 Chế độ Reading: PDF toàn màn hình');
    return;
  }

  if (preset === 'teaching') {
    smartNotesState.isOpen = true;
    smartNotesState.prefs.minimized = false;
    smartNotesState.prefs.dockSide = 'right';
    smartNotesState.prefs.splitRatio = 0.3;
    setNotesViewMode('split');
    showToast('👩‍🏫 Chế độ Teaching: PDF 70% • Ghi chú 30%');
    return;
  }

  if (preset === 'listening') {
    smartNotesState.isOpen = true;
    smartNotesState.prefs.minimized = false;
    smartNotesState.prefs.dockSide = 'right';
    smartNotesState.prefs.splitRatio = 0.3;
    setNotesViewMode('split');
    appState.set('isMediaDockOpen', true);
    showToast('🎧 Chế độ Listening: PDF • Audio • Ghi chú');
    return;
  }

  if (preset === 'writing') {
    smartNotesState.isOpen = true;
    smartNotesState.prefs.minimized = false;
    smartNotesState.prefs.dockSide = 'right';
    smartNotesState.prefs.splitRatio = 0.45;
    setNotesViewMode('split');
    showToast('✍️ Chế độ Writing: PDF 55% • Ghi chú 45%');
    return;
  }

  if (preset === 'whiteboard') {
    smartNotesState.isOpen = true;
    smartNotesState.prefs.minimized = false;
    setNotesViewMode('whiteboard');
    showToast('🧑‍🏫 Chế độ Whiteboard toàn màn hình');
  }
}

export function setWhiteboardPattern(pattern: WhiteboardPattern): void {
  const editor = document.getElementById('sn-editor');
  if (!editor) return;
  editor.classList.remove('sn-wb-lined', 'sn-wb-grid', 'sn-wb-dots', 'sn-wb-dark');
  if (pattern !== 'white') editor.classList.add(`sn-wb-${pattern}`);
}

export function toggleDarkMode(): boolean {
  const active = document.body.classList.toggle('studio-dark-mode');
  try { localStorage.setItem(DARK_MODE_KEY, active ? '1' : '0'); } catch {}
  showToast(active ? '🌙 Đã bật Dark Mode' : '☀️ Đã bật Light Mode');
  return active;
}

export function initSavedStudioTheme(): void {
  try {
    if (localStorage.getItem(DARK_MODE_KEY) === '1') {
      document.body.classList.add('studio-dark-mode');
    }
  } catch {
    // ignore
  }
}

export function setupWorkspacePresetListeners(): void {
  initSavedStudioTheme();

  document.getElementById('studio-workspace-select')?.addEventListener('change', (e) => {
    const val = (e.target as HTMLSelectElement).value as WorkspacePreset;
    if (val) applyWorkspacePreset(val);
  });

  document.getElementById('btn-studio-dark-mode')?.addEventListener('click', () => {
    toggleDarkMode();
  });

  document.getElementById('btn-toggle-toolbar-hide')?.addEventListener('click', () => {
    document.getElementById('more-tools-dropdown')?.classList.add('hidden');
    const hidden = document.body.classList.toggle('toolbar-hidden');
    window.dispatchEvent(new Event('resize'));
    showToast(hidden ? '🙈 Đã ẩn thanh công cụ vẽ' : '👁 Đã hiện thanh công cụ vẽ');
  });
}
