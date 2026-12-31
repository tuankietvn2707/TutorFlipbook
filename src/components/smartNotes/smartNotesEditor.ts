import { plainTextToSafeHtml, sanitizeNoteHtml } from '../../services/notes/notesSanitizer';
import { smartNotesState } from './smartNotesState';

export function getEditorEl(): HTMLElement | null {
  return document.getElementById('sn-editor');
}

export function saveEditorSelection(): void {
  const editor = getEditorEl();
  const sel = window.getSelection();
  if (!editor || !sel || sel.rangeCount === 0) return;
  const range = sel.getRangeAt(0);
  if (editor.contains(range.commonAncestorContainer)) {
    smartNotesState.savedRange = range.cloneRange();
  }
}

export function restoreEditorSelection(): boolean {
  const editor = getEditorEl();
  if (!editor) return false;
  editor.focus({ preventScroll: true });
  const sel = window.getSelection();
  if (!sel) return false;
  if (smartNotesState.savedRange && editor.contains(smartNotesState.savedRange.commonAncestorContainer)) {
    sel.removeAllRanges();
    sel.addRange(smartNotesState.savedRange);
    return true;
  }
  const range = document.createRange();
  range.selectNodeContents(editor);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
  return true;
}

export function execEditorCommand(command: string, value?: string): void {
  restoreEditorSelection();
  try {
    document.execCommand(command, false, value);
  } catch {
    // ignore unsupported command
  }
  saveEditorSelection();
  getEditorEl()?.dispatchEvent(new Event('input', { bubbles: true }));
}

export function insertTextAtCaret(text: string): void {
  restoreEditorSelection();
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return;
  const range = sel.getRangeAt(0);
  range.deleteContents();
  const node = document.createTextNode(text);
  range.insertNode(node);
  range.setStartAfter(node);
  range.collapse(true);
  sel.removeAllRanges();
  sel.addRange(range);
  saveEditorSelection();
  getEditorEl()?.dispatchEvent(new Event('input', { bubbles: true }));
}

export function insertHtmlAtCaret(rawHtml: string, focusFirstField = false): void {
  const editor = getEditorEl();
  if (!editor) return;
  restoreEditorSelection();
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return;

  const clean = sanitizeNoteHtml(rawHtml);
  const range = sel.getRangeAt(0);
  range.deleteContents();

  const temp = document.createElement('div');
  temp.innerHTML = clean;
  const frag = document.createDocumentFragment();
  let lastNode: Node | null = null;
  let firstField: HTMLElement | null = null;

  while (temp.firstChild) {
    const child = temp.firstChild;
    if (!firstField && child instanceof HTMLElement) {
      firstField = child.matches('[data-field]') ? child : child.querySelector('[data-field]');
    }
    lastNode = frag.appendChild(child);
  }

  range.insertNode(frag);

  if (focusFirstField && firstField) {
    const fieldRange = document.createRange();
    fieldRange.selectNodeContents(firstField);
    sel.removeAllRanges();
    sel.addRange(fieldRange);
  } else if (lastNode) {
    const afterRange = document.createRange();
    afterRange.setStartAfter(lastNode);
    afterRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(afterRange);
  }

  saveEditorSelection();
  editor.dispatchEvent(new Event('input', { bubbles: true }));
}

export function insertChecklistAtCaret(): void {
  insertHtmlAtCaret(
    '<div class="sn-check-row"><input type="checkbox" class="sn-checkbox"> <span class="sn-field" data-field="item">Mục cần làm...</span></div>',
    true
  );
}

export function insertSimpleTableAtCaret(): void {
  insertHtmlAtCaret(
    `<table class="sn-table"><thead><tr><th>Cột 1</th><th>Cột 2</th></tr></thead><tbody><tr><td><span class="sn-field" data-field="c1">...</span></td><td><span class="sn-field" data-field="c2">...</span></td></tr><tr><td>...</td><td>...</td></tr></tbody></table><div><br></div>`,
    true
  );
}

export function handleCleanPaste(e: ClipboardEvent): void {
  e.preventDefault();
  const plain = e.clipboardData?.getData('text/plain') || '';
  if (!plain) return;
  if (plain.includes('\n')) {
    insertHtmlAtCaret(plainTextToSafeHtml(plain), false);
  } else {
    insertTextAtCaret(plain);
  }
}

export function jumpToNextTemplateField(reverse = false): boolean {
  const editor = getEditorEl();
  if (!editor) return false;
  const fields = Array.from(editor.querySelectorAll<HTMLElement>('[data-field]'));
  if (fields.length === 0) return false;

  const sel = window.getSelection();
  const anchor = sel?.anchorNode;
  let currentIdx = -1;
  if (anchor) {
    currentIdx = fields.findIndex(f => f === anchor || f.contains(anchor));
  }
  if (currentIdx === -1) return false;

  const nextIdx = reverse
    ? (currentIdx - 1 + fields.length) % fields.length
    : (currentIdx + 1) % fields.length;

  const target = fields[nextIdx];
  const parentDetails = target.closest('details');
  if (parentDetails) parentDetails.open = true;

  const range = document.createRange();
  range.selectNodeContents(target);
  sel?.removeAllRanges();
  sel?.addRange(range);
  saveEditorSelection();
  return true;
}

export {
  applySlashTemplate,
  getFilteredSlashTemplates,
  updateFloatingToolbarPosition,
  updateSlashCommandMenu
} from './smartNotesSlash';
