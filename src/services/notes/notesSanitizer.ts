const ALLOWED_TAGS = new Set([
  'P', 'DIV', 'BR', 'SPAN', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'STRIKE',
  'H1', 'H2', 'H3', 'UL', 'OL', 'LI', 'INPUT', 'LABEL', 'TABLE', 'THEAD',
  'TBODY', 'TR', 'TH', 'TD', 'HR', 'BLOCKQUOTE', 'MARK', 'CODE', 'DETAILS', 'SUMMARY'
]);

const ALLOWED_STYLE_PROPS = new Set([
  'color', 'background-color', 'text-align', 'font-size', 'line-height', 'font-weight'
]);

export function escapeHtml(raw: string): string {
  return (raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeStyleValue(styleText: string): string {
  const safeParts: string[] = [];
  for (const decl of styleText.split(';')) {
    const colonIdx = decl.indexOf(':');
    if (colonIdx === -1) continue;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const val = decl.slice(colonIdx + 1).trim();
    if (!ALLOWED_STYLE_PROPS.has(prop)) continue;
    if (/url\s*\(|expression\s*\(|javascript:/i.test(val)) continue;
    if (val) safeParts.push(`${prop}: ${val}`);
  }
  return safeParts.join('; ');
}

function sanitizeNode(node: Node, doc: Document): Node | null {
  if (node.nodeType === 3) {
    return doc.createTextNode(node.textContent || '');
  }
  if (node.nodeType !== 1) return null;

  const el = node as HTMLElement;
  const tag = el.tagName.toUpperCase();
  if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT' || tag === 'EMBED') {
    return null;
  }

  if (!ALLOWED_TAGS.has(tag)) {
    const frag = doc.createDocumentFragment();
    Array.from(el.childNodes).forEach(child => {
      const clean = sanitizeNode(child, doc);
      if (clean) frag.appendChild(clean);
    });
    return frag;
  }

  const out = doc.createElement(tag.toLowerCase());

  if (tag === 'INPUT') {
    const inputType = (el.getAttribute('type') || '').toLowerCase();
    if (inputType !== 'checkbox') return null;
    out.setAttribute('type', 'checkbox');
    if (el.hasAttribute('checked') || (el as HTMLInputElement).checked) {
      out.setAttribute('checked', 'checked');
    }
    out.setAttribute('class', 'sn-checkbox');
  }

  const cls = el.getAttribute('class');
  if (cls) {
    const safeCls = cls
      .split(/\s+/)
      .filter(c => /^sn-[a-z0-9-]+$/i.test(c))
      .join(' ');
    if (safeCls) out.setAttribute('class', safeCls);
  }

  for (const attr of Array.from(el.attributes)) {
    const name = attr.name.toLowerCase();
    if (name === 'style') {
      const safeStyle = sanitizeStyleValue(attr.value);
      if (safeStyle) out.setAttribute('style', safeStyle);
    } else if (name === 'data-field' || name === 'data-optional' || name === 'data-template-id') {
      out.setAttribute(name, attr.value.slice(0, 80));
    } else if (name === 'open' && tag === 'DETAILS') {
      out.setAttribute('open', '');
    }
  }

  Array.from(el.childNodes).forEach(child => {
    const clean = sanitizeNode(child, doc);
    if (clean) out.appendChild(clean);
  });

  return out;
}

export function sanitizeNoteHtml(rawHtml: string): string {
  if (!rawHtml) return '';
  if (typeof DOMParser === 'undefined') {
    return rawHtml
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  }
  const parser = new DOMParser();
  const parsed = parser.parseFromString(`<div>${rawHtml}</div>`, 'text/html');
  const root = parsed.body.firstElementChild;
  if (!root) return '';
  const outDoc = parsed.implementation.createHTMLDocument('');
  const container = outDoc.createElement('div');
  Array.from(root.childNodes).forEach(child => {
    const clean = sanitizeNode(child, outDoc);
    if (clean) container.appendChild(clean);
  });
  return container.innerHTML;
}

export function plainTextToSafeHtml(text: string): string {
  if (!text) return '';
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(line => (line ? `<div>${escapeHtml(line)}</div>` : '<div><br></div>'))
    .join('');
}

export function htmlToPlainText(html: string): string {
  if (!html) return '';
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
    return (doc.body.textContent || '').replace(/\u00A0/g, ' ').trim();
  }
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(div|p|li|tr|h[1-3])>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}
