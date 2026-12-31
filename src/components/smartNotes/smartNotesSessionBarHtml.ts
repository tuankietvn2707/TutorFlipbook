export function renderSessionAndTabsBarHtml(): string {
  return `
  <!-- Session Selector & Teaching/Private Switch -->
  <div id="sn-session-bar" class="px-2.5 py-1.5 border-b border-slate-200 bg-white flex items-center justify-between gap-1.5 shrink-0 text-[11px]">
    <div class="flex items-center gap-1 min-w-0 flex-1">
      <select id="sn-session-select" class="min-w-0 flex-1 max-w-[165px] h-7 px-2 rounded-lg bg-slate-100 border border-slate-200 text-slate-800 font-semibold text-[11px] truncate focus:outline-none focus:border-blue-500 cursor-pointer" title="Chọn buổi học hoặc học viên"></select>
      <button type="button" id="sn-btn-new-session" class="w-7 h-7 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer" title="Tạo buổi học mới / Chọn học viên">+</button>
    </div>

    <div class="flex items-center gap-1 shrink-0">
      <div class="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
        <button type="button" id="sn-vis-teaching" class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white text-[#2563EB] shadow-xs cursor-pointer" title="Ghi chú công khai cho học viên xem">Công khai</button>
        <button type="button" id="sn-vis-private" class="px-2 py-0.5 rounded-md text-[10px] font-bold text-slate-500 hover:text-amber-700 cursor-pointer" title="Ghi chú riêng của giáo viên (không gửi sang Student View)">🔒 Riêng</button>
      </div>
      <button type="button" id="sn-btn-student-view" class="h-7 px-2 rounded-lg bg-teal-50 hover:bg-teal-100 text-[#0F766E] border border-teal-200 font-bold text-[10px] flex items-center gap-1 cursor-pointer whitespace-nowrap" title="Mở cửa sổ Student View sạch để chia sẻ qua Meet / Zoom">
        <i data-lucide="presentation" class="w-3 h-3"></i>
        <span>Student</span>
      </button>
    </div>
  </div>

  <!-- Private Notes Privacy Warning Banner -->
  <div id="sn-private-banner" class="hidden px-3 py-1.5 bg-amber-50 border-b border-amber-200 text-[11px] text-amber-900 flex items-center justify-between gap-2 shrink-0">
    <span class="truncate">🔒 <strong>Ghi chú riêng</strong> — Không gửi sang Student View. Cảnh báo: chia sẻ toàn màn hình vẫn có thể lộ!</span>
  </div>

  <!-- 4 Tabs: Buổi học | Trang hiện tại | Từ vựng | Lịch sử -->
  <div id="sn-tabs-bar" class="px-2 pt-1 border-b border-slate-200 bg-[#F6F8FC] flex items-center justify-between gap-1 shrink-0">
    <div class="flex items-center gap-0.5">
      <button type="button" data-sn-tab="lesson" class="sn-tab-btn px-2.5 py-1.5 text-[11px] font-bold border-b-2 border-[#2563EB] text-[#2563EB] cursor-pointer">Buổi học</button>
      <button type="button" data-sn-tab="page" class="sn-tab-btn px-2.5 py-1.5 text-[11px] font-semibold border-b-2 border-transparent text-slate-500 hover:text-slate-800 cursor-pointer">Trang <span id="sn-tab-page-num">1</span></button>
      <button type="button" data-sn-tab="vocab" class="sn-tab-btn px-2.5 py-1.5 text-[11px] font-semibold border-b-2 border-transparent text-slate-500 hover:text-slate-800 cursor-pointer">Từ vựng</button>
      <button type="button" data-sn-tab="history" class="sn-tab-btn px-2.5 py-1.5 text-[11px] font-semibold border-b-2 border-transparent text-slate-500 hover:text-slate-800 cursor-pointer">Lịch sử</button>
    </div>
    <!-- Spread Page Selector (Left / Right page in 2-page spread mode) -->
    <div id="sn-spread-picker" class="hidden items-center gap-1 pb-1 text-[10px]">
      <button type="button" id="sn-page-left-btn" class="px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 font-bold cursor-pointer">Tr. 1</button>
      <button type="button" id="sn-page-right-btn" class="px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 font-semibold cursor-pointer">Tr. 2</button>
    </div>
  </div>`;
}

export function renderSecondaryTabsPanelsHtml(): string {
  return `
  <!-- Vocabulary Tab Panel -->
  <div id="sn-panel-vocab" class="hidden flex-1 min-h-0 overflow-y-auto p-3 space-y-2 bg-white">
    <div class="flex items-center justify-between">
      <span class="text-xs font-bold text-slate-800">Từ vựng đã ghi trong sách</span>
      <span id="sn-vocab-count" class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold">0 từ</span>
    </div>
    <div id="sn-vocab-list" class="space-y-1.5 text-xs"></div>
  </div>

  <!-- History & Search Tab Panel -->
  <div id="sn-panel-history" class="hidden flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5 bg-white">
    <input id="sn-history-search" type="search" placeholder="Tìm kiếm ghi chú theo từ khóa..." class="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-blue-500 select-text" />
    <div class="flex items-center gap-1.5 flex-wrap text-[11px]">
      <button type="button" id="sn-ses-rename" class="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer">Đổi tên</button>
      <button type="button" id="sn-ses-duplicate" class="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer">Nhân bản</button>
      <button type="button" id="sn-ses-archive" class="px-2 py-1 rounded-md bg-slate-100 hover:bg-amber-100 text-slate-700 font-semibold cursor-pointer">Lưu trữ</button>
    </div>
    <div id="sn-history-list" class="space-y-2 text-xs"></div>
  </div>

  <!-- New Session / Student Modal -->
  <div id="sn-session-modal" class="hidden absolute inset-0 z-[72] bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-3">
    <div class="w-full max-w-sm bg-white border border-slate-200 rounded-2xl shadow-2xl p-3.5 space-y-2.5">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold text-slate-900">Tạo buổi học mới</span>
        <button type="button" id="sn-ses-modal-close" class="w-6 h-6 rounded-md hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer">✕</button>
      </div>
      <input id="sn-ses-student-input" type="text" list="sn-students-datalist" placeholder="Tên học viên / Lớp (bỏ trống = Quick Session)" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-blue-500 select-text" />
      <datalist id="sn-students-datalist"></datalist>
      <input id="sn-ses-title-input" type="text" placeholder="Tên buổi học (vd: Lesson 12 - Unit 4)" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-blue-500 select-text" />
      <div class="flex items-center justify-end gap-2">
        <button type="button" id="sn-ses-create-quick" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer">Quick Session</button>
        <button type="button" id="sn-ses-create-btn" class="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer">Bắt đầu</button>
      </div>
    </div>
  </div>`;
}
