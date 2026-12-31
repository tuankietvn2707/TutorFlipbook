import { IPA_GROUPS, TEACHING_HIGHLIGHT_COLORS, TEACHING_TEXT_COLORS } from '../../services/notes/ipaData';
import { TeachingTemplate } from '../../services/notes/notesTypes';
import { escapeHtml } from '../../services/notes/notesSanitizer';

export function renderFloatingFormatToolbarHtml(): string {
  const quickColors = TEACHING_TEXT_COLORS.slice(0, 5)
    .map(c => `<button type="button" data-sn-color="${c.color}" class="sn-fmt-color w-4 h-4 rounded-full border border-slate-300 cursor-pointer hover:scale-110 transition-transform" style="background:${c.color}" title="${c.name}"></button>`)
    .join('');

  return `
  <div id="sn-floating-toolbar" class="hidden fixed z-[65] bg-slate-900 text-white rounded-xl shadow-xl px-1.5 py-1 flex items-center gap-1 border border-slate-700">
    <button type="button" data-sn-cmd="bold" class="sn-fmt-btn px-1.5 py-1 rounded hover:bg-slate-700 text-xs font-bold cursor-pointer" title="Đậm (Cmd+B)">B</button>
    <button type="button" data-sn-cmd="italic" class="sn-fmt-btn px-1.5 py-1 rounded hover:bg-slate-700 text-xs italic cursor-pointer" title="Nghiêng (Cmd+I)">I</button>
    <button type="button" data-sn-cmd="underline" class="sn-fmt-btn px-1.5 py-1 rounded hover:bg-slate-700 text-xs underline cursor-pointer" title="Gạch chân (Cmd+U)">U</button>
    <button type="button" data-sn-cmd="strikeThrough" class="sn-fmt-btn px-1.5 py-1 rounded hover:bg-slate-700 text-xs line-through cursor-pointer" title="Gạch ngang">S</button>
    <div class="w-px h-4 bg-slate-700 mx-0.5"></div>
    <div class="flex items-center gap-1 px-0.5">${quickColors}</div>
    <div class="w-px h-4 bg-slate-700 mx-0.5"></div>
    <button type="button" data-sn-hilite="#FEF08A" class="sn-fmt-hilite px-1.5 py-0.5 rounded bg-yellow-200 text-slate-900 text-[10px] font-bold cursor-pointer" title="Highlight vàng">HL</button>
  </div>`;
}

export function renderColorPalettePopoverHtml(): string {
  const textSwatches = TEACHING_TEXT_COLORS.map(
    c => `<button type="button" data-sn-color="${c.color}" class="sn-fmt-color flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-slate-100 text-[11px] text-slate-700 text-left cursor-pointer">
      <span class="w-3.5 h-3.5 rounded-full shrink-0 border border-slate-300" style="background:${c.color}"></span>
      <span class="truncate">${c.name}</span>
    </button>`
  ).join('');

  const hlSwatches = TEACHING_HIGHLIGHT_COLORS.map(
    c => `<button type="button" data-sn-hilite="${c.color}" class="sn-fmt-hilite w-6 h-6 rounded-lg border border-slate-300 cursor-pointer hover:scale-110 transition-transform flex items-center justify-center text-[10px]" style="background:${c.color === 'transparent' ? '#FFFFFF' : c.color}" title="${c.name}">${c.color === 'transparent' ? '✕' : ''}</button>`
  ).join('');

  return `
  <div id="sn-color-popover" class="hidden absolute left-2 top-full mt-1 z-[60] w-64 bg-white border border-slate-200 rounded-xl shadow-xl p-2.5 text-xs">
    <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Màu chữ giảng dạy</div>
    <div class="grid grid-cols-1 gap-0.5 mb-2">${textSwatches}</div>
    <div class="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100 mb-2">
      <span class="text-[11px] font-semibold text-slate-600">Màu tùy chỉnh</span>
      <input id="sn-custom-text-color" type="color" value="#2563EB" class="w-7 h-6 rounded cursor-pointer border border-slate-200" title="Chọn màu chữ tùy chỉnh" />
    </div>
    <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Màu nền Highlight</div>
    <div class="flex items-center gap-1.5 flex-wrap">${hlSwatches}</div>
  </div>`;
}

export function renderIpaPickerPopoverHtml(recentIpa: string[]): string {
  const recentBtns = recentIpa
    .map(sym => `<button type="button" data-ipa="${escapeHtml(sym)}" class="sn-ipa-btn px-2 py-1 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-800 font-semibold text-xs cursor-pointer">${escapeHtml(sym)}</button>`)
    .join('');

  const groupBlocks = IPA_GROUPS.map(
    g => `
    <div class="mb-2 last:mb-0">
      <div class="text-[10px] font-bold text-slate-400 mb-1">${g.label}</div>
      <div class="flex flex-wrap gap-1">
        ${g.symbols.map(s => `<button type="button" data-ipa="${escapeHtml(s)}" class="sn-ipa-btn min-w-[28px] px-1.5 py-1 rounded-md bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-800 font-medium text-xs cursor-pointer transition-colors">${escapeHtml(s)}</button>`).join('')}
      </div>
    </div>`
  ).join('');

  return `
  <div id="sn-ipa-popover" class="hidden absolute right-2 top-full mt-1 z-[60] w-72 max-h-80 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl p-2.5">
    <div class="flex items-center justify-between mb-2">
      <span class="text-xs font-bold text-slate-800">Bảng phiên âm IPA</span>
      <button type="button" id="sn-ipa-wrap-slash" class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer" title="Chèn cặp dấu / /">/ /</button>
    </div>
    <div class="mb-2 pb-2 border-b border-slate-100">
      <div class="text-[10px] font-bold text-slate-400 mb-1">Dùng gần đây</div>
      <div id="sn-ipa-recent-list" class="flex flex-wrap gap-1">${recentBtns}</div>
    </div>
    ${groupBlocks}
  </div>`;
}

export function renderSlashMenuItemsHtml(templates: TeachingTemplate[], activeIdx: number): string {
  if (!templates.length) {
    return `<div class="px-3 py-2 text-xs text-slate-400">Không tìm thấy mẫu phù hợp</div>`;
  }
  return templates
    .map((tpl, idx) => `
      <button type="button" data-slash-tpl="${escapeHtml(tpl.id)}" class="sn-slash-item w-full px-2.5 py-1.5 rounded-lg text-left flex items-center justify-between gap-2 text-xs cursor-pointer ${idx === activeIdx ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-700 hover:bg-slate-50'}">
        <span class="truncate">${escapeHtml(tpl.name)}</span>
        <kbd class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">${escapeHtml(tpl.slashCommand)}</kbd>
      </button>`)
    .join('');
}

export function renderCustomTemplateModalHtml(): string {
  return `
  <div id="sn-template-modal" class="hidden absolute inset-0 z-[70] bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-3">
    <div class="w-full max-w-sm bg-white border border-slate-200 rounded-2xl shadow-2xl p-3.5 space-y-2.5">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold text-slate-900">Tạo / Quản lý mẫu ghi chú riêng</span>
        <button type="button" id="sn-tpl-modal-close" class="w-6 h-6 rounded-md hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer">✕</button>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <input id="sn-tpl-name" type="text" placeholder="Tên mẫu (vd: IELTS Tip)" class="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-blue-500 select-text" />
        <input id="sn-tpl-slash" type="text" placeholder="Lệnh (vd: /ielts)" class="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:border-blue-500 select-text" />
      </div>
      <textarea id="sn-tpl-body" rows="4" placeholder="Nội dung mẫu (mỗi dòng 1 mục, vd:&#10;Idea: ...&#10;Vocab: ...)" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-blue-500 select-text"></textarea>
      <div class="flex items-center justify-end gap-2">
        <button type="button" id="sn-tpl-save-btn" class="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer">Lưu mẫu</button>
      </div>
      <div id="sn-custom-tpl-list" class="max-h-28 overflow-y-auto space-y-1 pt-1 border-t border-slate-100"></div>
    </div>
  </div>`;
}
