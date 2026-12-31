import { noteTools } from '../toolbar/workspaceTools';
import { BUILT_IN_TEMPLATES } from '../../services/notes/notesTemplates';
import { DEFAULT_NOTES_LAYOUT_PREFS } from '../../services/notes/notesTypes';
import {
  renderColorPalettePopoverHtml,
  renderCustomTemplateModalHtml,
  renderFloatingFormatToolbarHtml,
  renderIpaPickerPopoverHtml
} from './smartNotesPopoversHtml';
import {
  renderSecondaryTabsPanelsHtml,
  renderSessionAndTabsBarHtml
} from './smartNotesSessionBarHtml';

export function renderSmartNotesHtml(): string {
  const tplButtons = BUILT_IN_TEMPLATES.map(
    t => `<button type="button" data-tpl-id="${t.id}" class="sn-tpl-btn px-2 py-1 rounded-md bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-[11px] font-semibold text-slate-700 whitespace-nowrap cursor-pointer transition-colors" title="Chèn mẫu ${t.name} (${t.slashCommand})">+ ${t.name}</button>`
  ).join('');

  return `
  <!-- Split View Resize Handle -->
  <div id="sn-split-resizer" class="hidden sn-split-resizer" title="Kéo để thay đổi tỷ lệ PDF / Ghi chú"></div>

  <!-- Smart Notes Studio Panel -->
  <aside id="widget-teaching-notes" class="hidden sn-panel bg-white border-slate-200 flex flex-col overflow-hidden select-none" data-mode="split">
    
    <!-- Header Bar (Draggable in Floating Mode) -->
    <div id="sn-panel-header" class="px-2.5 py-2 border-b border-slate-200 flex items-center justify-between gap-1 bg-[#F6F8FC] shrink-0">
      <div class="flex items-center gap-1.5 min-w-0">
        <i data-lucide="notebook-pen" class="w-4 h-4 text-[#2563EB] shrink-0"></i>
        <span class="text-xs font-bold text-[#172033] whitespace-nowrap">Ghi chú</span>
      </div>

      <div class="flex items-center gap-0.5 shrink-0">
        <button type="button" id="sn-btn-back-pdf" class="hidden px-2 py-1 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer mr-1" title="Quay lại đúng trang PDF đang xem">
          <i data-lucide="arrow-left" class="w-3 h-3"></i>
          <span>Quay lại PDF</span>
        </button>

        <button type="button" id="sn-mode-split" class="sn-mode-btn w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-200 cursor-pointer" title="Chế độ Chia đôi màn hình (Split View)">
          <i data-lucide="columns-2" class="w-3.5 h-3.5"></i>
        </button>
        <button type="button" id="sn-mode-floating" class="sn-mode-btn w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-200 cursor-pointer" title="Chế độ Cửa sổ nổi (Floating Notes)">
          <i data-lucide="layers" class="w-3.5 h-3.5"></i>
        </button>
        <button type="button" id="sn-mode-whiteboard" class="sn-mode-btn w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-200 cursor-pointer" title="Mở rộng thành Bảng trắng (Whiteboard) [W]">
          <i data-lucide="maximize-2" class="w-3.5 h-3.5"></i>
        </button>

        <div class="w-px h-4 bg-slate-200 mx-0.5"></div>

        <button type="button" id="sn-btn-dock-side" class="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-200 cursor-pointer" title="Đổi ghim Trái / Phải">
          <i data-lucide="panel-left" class="w-3.5 h-3.5"></i>
        </button>
        <button type="button" id="sn-btn-minimize" class="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-200 cursor-pointer" title="Thu nhỏ thành nút nổi">
          <i data-lucide="minimize-2" class="w-3.5 h-3.5"></i>
        </button>
        <button type="button" id="btn-notes-close" class="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200 cursor-pointer" title="Đóng bảng ghi chú [N]">
          <i data-lucide="x" class="w-3.5 h-3.5"></i>
        </button>
      </div>
    </div>

    ${renderSessionAndTabsBarHtml()}

    <!-- Floating Opacity Slider -->
    <div id="sn-opacity-bar" class="hidden px-3 py-1 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500 shrink-0">
      <span>Độ trong suốt</span>
      <input id="sn-opacity-slider" type="range" min="0.55" max="1" step="0.05" value="0.96" class="w-28 accent-blue-600 cursor-pointer" />
    </div>

    ${noteTools}
    <div id="sn-format-toolbar" class="relative px-2 py-1.5 border-b border-slate-200 bg-white flex items-center gap-0.5 flex-wrap shrink-0">
      <button type="button" data-sn-cmd="bold" class="sn-fmt-btn sn-tb-btn font-bold" title="In đậm (Cmd+B)">B</button>
      <button type="button" data-sn-cmd="italic" class="sn-fmt-btn sn-tb-btn italic" title="In nghiêng (Cmd+I)">I</button>
      <button type="button" data-sn-cmd="underline" class="sn-fmt-btn sn-tb-btn underline" title="Gạch chân (Cmd+U)">U</button>
      <button type="button" data-sn-cmd="strikeThrough" class="sn-fmt-btn sn-tb-btn line-through" title="Gạch ngang">S</button>
      <button type="button" id="sn-btn-color-toggle" class="sn-tb-btn text-[#2563EB]" title="Màu chữ & Highlight giảng dạy">
        <i data-lucide="palette" class="w-3.5 h-3.5"></i>
      </button>

      <div class="w-px h-4 bg-slate-200 mx-0.5"></div>

      <button type="button" id="sn-btn-heading" class="sn-tb-btn text-[11px] font-bold" title="Tiêu đề (Heading)">H</button>
      <button type="button" data-sn-cmd="insertUnorderedList" class="sn-fmt-btn sn-tb-btn" title="Danh sách chấm đầu dòng"><i data-lucide="list" class="w-3.5 h-3.5"></i></button>
      <button type="button" data-sn-cmd="insertOrderedList" class="sn-fmt-btn sn-tb-btn" title="Danh sách đánh số"><i data-lucide="list-ordered" class="w-3.5 h-3.5"></i></button>
      <button type="button" id="sn-btn-checklist" class="sn-tb-btn" title="Chèn Checklist"><i data-lucide="list-checks" class="w-3.5 h-3.5"></i></button>
      <button type="button" id="sn-btn-table" class="sn-tb-btn" title="Chèn bảng đơn giản (2×3)"><i data-lucide="table" class="w-3.5 h-3.5"></i></button>

      <div class="w-px h-4 bg-slate-200 mx-0.5"></div>

      <button type="button" data-sn-cmd="justifyLeft" class="sn-fmt-btn sn-tb-btn" title="Căn trái"><i data-lucide="align-left" class="w-3.5 h-3.5"></i></button>
      <button type="button" data-sn-cmd="justifyCenter" class="sn-fmt-btn sn-tb-btn" title="Căn giữa"><i data-lucide="align-center" class="w-3.5 h-3.5"></i></button>
      <button type="button" data-sn-cmd="justifyRight" class="sn-fmt-btn sn-tb-btn" title="Căn phải"><i data-lucide="align-right" class="w-3.5 h-3.5"></i></button>

      <div class="w-px h-4 bg-slate-200 mx-0.5"></div>

      <button type="button" id="btn-notes-font-dec" class="sn-tb-btn text-[11px] font-bold" title="Giảm cỡ chữ">A−</button>
      <span id="sn-font-size-label" class="text-[10px] font-mono text-slate-500 w-7 text-center">15</span>
      <button type="button" id="btn-notes-font-inc" class="sn-tb-btn text-[11px] font-bold" title="Tăng cỡ chữ (tối đa 48px)">A+</button>
      <button type="button" id="sn-btn-share-zoom" class="sn-tb-btn text-[10px] font-bold px-1.5" title="Phóng to nhanh khi chia sẻ màn hình (24px)">HD</button>
      <button type="button" id="sn-btn-line-spacing" class="sn-tb-btn text-[10px] font-mono" title="Đổi giãn dòng (Line spacing)">↕</button>

      <div class="w-px h-4 bg-slate-200 mx-0.5"></div>

      <button type="button" id="sn-btn-ipa-toggle" class="px-2 h-7 rounded-md bg-blue-50 hover:bg-blue-100 text-[#2563EB] text-[11px] font-bold cursor-pointer" title="Mở bảng phiên âm IPA">/ə/</button>
      <button type="button" data-sn-cmd="undo" class="sn-fmt-btn sn-tb-btn" title="Hoàn tác (Cmd+Z)"><i data-lucide="undo-2" class="w-3.5 h-3.5"></i></button>
      <button type="button" data-sn-cmd="redo" class="sn-fmt-btn sn-tb-btn" title="Làm lại (Cmd+Shift+Z)"><i data-lucide="redo-2" class="w-3.5 h-3.5"></i></button>

      ${renderColorPalettePopoverHtml()}
      ${renderIpaPickerPopoverHtml(DEFAULT_NOTES_LAYOUT_PREFS.recentIpa)}
    </div>

    <!-- English Teaching Templates Quick Bar -->
    <div id="sn-templates-bar" class="px-2.5 py-1.5 border-b border-slate-100 bg-slate-50/70 flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
      ${tplButtons}
      <button type="button" id="sn-btn-custom-tpl" class="px-2 py-1 rounded-md border border-dashed border-slate-300 hover:border-blue-400 hover:text-blue-600 text-[11px] font-semibold text-slate-500 whitespace-nowrap cursor-pointer" title="Tạo hoặc quản lý mẫu riêng">+ Mẫu riêng</button>
    </div>

    <!-- Rich Text Editor Surface -->
    <div id="sn-editor-host" class="relative flex-1 min-h-0 overflow-y-auto bg-white">
      <div
        id="sn-editor" aria-label="Nội dung ghi chú" role="textbox" aria-multiline="true"
        contenteditable="true"
        spellcheck="false"
        data-placeholder="Viết ghi chú hoặc gõ / để chọn mẫu…"
        class="sn-editor w-full min-h-full p-3.5 text-[#172033] focus:outline-none select-text"
        style="font-size: 15px; line-height: 1.6;"
      ></div>
      <div id="sn-slash-menu" class="hidden absolute z-[60] w-56 bg-white border border-slate-200 rounded-xl shadow-xl p-1"></div>
    </div>

    ${renderSecondaryTabsPanelsHtml()}

    <!-- Footer -->
    <div class="px-3 py-1.5 border-t border-slate-200 bg-[#F6F8FC] flex items-center justify-between gap-2 shrink-0">
      <div class="flex items-center gap-2 min-w-0">
        <span id="sn-save-status" class="text-[11px] font-semibold text-slate-400 truncate">Sẵn sàng</span>
        <button type="button" id="sn-btn-retry-save" class="hidden text-[11px] font-bold text-red-600 hover:underline cursor-pointer shrink-0">Thử lại</button>
        <button type="button" id="sn-btn-undo-clear" class="hidden text-[11px] font-bold text-blue-600 hover:underline cursor-pointer shrink-0">Khôi phục</button>
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        <button type="button" id="sn-btn-cloud-sync" class="w-7 h-7 rounded-lg hover:bg-blue-50 text-slate-500 hover:text-blue-600 flex items-center justify-center cursor-pointer" title="Đồng bộ ghi chú & chú thích lên Cloud">
          <i data-lucide="cloud-upload" class="w-3.5 h-3.5"></i>
        </button>
        <button type="button" id="sn-btn-versions" class="w-7 h-7 rounded-lg hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer" title="Khôi phục bản lưu trước">
          <i data-lucide="history" class="w-3.5 h-3.5"></i>
        </button>
        <button type="button" id="btn-notes-clear" class="text-[11px] font-semibold text-slate-500 hover:text-red-600 px-1.5 py-1 rounded cursor-pointer" title="Xóa ghi chú (có thể khôi phục)">Xóa</button>
        <button type="button" id="btn-notes-copy" class="px-2.5 py-1 rounded-lg bg-[#172033] hover:bg-slate-800 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer" title="Sao chép ghi chú">
          <i data-lucide="copy" class="w-3 h-3"></i>
          <span>Sao chép</span>
        </button>
      </div>
    </div>

    <div id="sn-floating-resizer" class="hidden sn-floating-resizer" title="Kéo để thay đổi kích thước"></div>
    ${renderCustomTemplateModalHtml()}
  </aside>

  <button type="button" id="sn-minimized-pill" class="hidden fixed bottom-20 right-5 z-50 px-3.5 py-2 rounded-full bg-[#2563EB] hover:bg-blue-700 text-white shadow-lg flex items-center gap-2 text-xs font-bold cursor-pointer">
    <i data-lucide="notebook-pen" class="w-4 h-4"></i>
    <span>Teaching Notes</span>
  </button>

  ${renderFloatingFormatToolbarHtml()}
  `;
}
