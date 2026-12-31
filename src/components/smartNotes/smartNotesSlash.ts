import { TeachingTemplate } from '../../services/notes/notesTypes';
import { getEditorEl, insertHtmlAtCaret, saveEditorSelection } from './smartNotesEditor';
import { renderSlashMenuItemsHtml } from './smartNotesPopoversHtml';
import { getAllTemplates, smartNotesState } from './smartNotesState';

export function updateFloatingToolbarPosition(): void {
  const bar = document.getElementById('sn-floating-toolbar');
  const editor = getEditorEl();
  if (!bar || !editor) return;
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
    bar.classList.add('hidden');
    return;
  }
  const range = sel.getRangeAt(0);
  if (!editor.contains(range.commonAncestorContainer)) {
    bar.classList.add('hidden');
    return;
  }
  const rect = range.getBoundingClientRect();
  if (!rect.width && !rect.height) {
    bar.classList.add('hidden');
    return;
  }
  bar.classList.remove('hidden');
  const barW = bar.offsetWidth || 220;
  const left = Math.max(12, Math.min(window.innerWidth - barW - 12, rect.left + rect.width / 2 - barW / 2));
  const top = Math.max(12, rect.top - 42);
  bar.style.left = `${left}px`;
  bar.style.top = `${top}px`;
}

export function getFilteredSlashTemplates(query: string): TeachingTemplate[] {
  const q = query.toLowerCase();
  return getAllTemplates().filter(
    t => t.slashCommand.toLowerCase().startsWith(q) || t.name.toLowerCase().includes(q.slice(1))
  );
}

export function updateSlashCommandMenu(): void {
  const menu = document.getElementById('sn-slash-menu');
  const editor = getEditorEl();
  if (!menu || !editor) return;

  const sel = window.getSelection();
  if (!sel || !sel.isCollapsed || sel.rangeCount === 0) {
    smartNotesState.slashQuery = null;
    menu.classList.add('hidden');
    return;
  }

  const node = sel.anchorNode;
  if (!node || node.nodeType !== 3 || !editor.contains(node)) {
    smartNotesState.slashQuery = null;
    menu.classList.add('hidden');
    return;
  }

  const textBefore = (node.textContent || '').slice(0, sel.anchorOffset);
  const match = textBefore.match(/(?:^|\s)(\/[a-z0-9_-]*)$/i);
  if (!match) {
    smartNotesState.slashQuery = null;
    menu.classList.add('hidden');
    return;
  }

  smartNotesState.slashQuery = match[1];
  const matches = getFilteredSlashTemplates(match[1]);
  smartNotesState.slashActiveIndex = Math.min(smartNotesState.slashActiveIndex, Math.max(0, matches.length - 1));
  menu.innerHTML = renderSlashMenuItemsHtml(matches, smartNotesState.slashActiveIndex);
  menu.classList.remove('hidden');

  const rect = sel.getRangeAt(0).getBoundingClientRect();
  const hostRect = editor.parentElement?.getBoundingClientRect();
  if (hostRect) {
    menu.style.left = `${Math.max(8, Math.min(hostRect.width - 232, rect.left - hostRect.left))}px`;
    menu.style.top = `${Math.max(8, rect.bottom - hostRect.top + (editor.parentElement?.scrollTop || 0) + 4)}px`;
  }
}

export function applySlashTemplate(template: TeachingTemplate): void {
  const sel = window.getSelection();
  if (sel && sel.rangeCount > 0 && sel.anchorNode?.nodeType === 3 && smartNotesState.slashQuery) {
    const node = sel.anchorNode;
    const end = sel.anchorOffset;
    const start = Math.max(0, end - smartNotesState.slashQuery.length);
    const range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, end);
    sel.removeAllRanges();
    sel.addRange(range);
    saveEditorSelection();
  }
  smartNotesState.slashQuery = null;
  document.getElementById('sn-slash-menu')?.classList.add('hidden');
  insertHtmlAtCaret(template.html, true);
}
