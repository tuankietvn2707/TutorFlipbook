import { APP_VERSION } from '../../version';

export const sections = {
  library:'Thư viện của tôi', recent:'Mở gần đây', favorites:'Sách yêu thích', samples:'Bài học mẫu'
};
export type Section = keyof typeof sections;

export function renderLibraryViewHtml(): string {
  return `<section id="view-library">
    <div class="tf-page-title"><h1 id="shelf-title">Thư viện của tôi</h1>
      <select id="mobile-section" aria-label="Chọn kệ sách" class="md:hidden">
        ${Object.entries(sections).map(([value,name])=>`<option value="${value}">${name}</option>`).join('')}
      </select>
    </div>
    <div id="tf-hero" hidden></div>
    <div class="tf-shelf">
      <h2 id="collection-title"></h2><span id="library-result-summary" aria-live="polite"></span>
      <div class="tf-shelf-actions">
        <button type="button" id="btn-filter-audio-only" title="Chỉ hiện sách có audio"><i data-lucide="headphones"></i><span>Có audio</span></button>
        <select id="select-library-sort" aria-label="Sắp xếp">
          <option value="recent">Mới nhất</option><option value="opened">Vừa đọc</option>
          <option value="title">Tên A–Z</option><option value="audio">Nhiều audio</option>
          <option value="pages">Nhiều trang</option>
        </select>
        <div class="tf-toggle">
          <button id="tf-grid" title="Dạng lưới"><i data-lucide="layout-grid"></i></button>
          <button id="tf-list" title="Dạng danh sách"><i data-lucide="list"></i></button>
        </div>
      </div>
    </div>
    <div id="tf-cats">
      ${Object.entries({all:'Tất cả',textbook:'Giáo trình',exercise:'Bài tập',reference:'Tham khảo'})
        .map(([key,name])=>`<button class="btn-lib-cat" data-category="${key}">${name}</button>`).join('')}
    </div>
    <div id="books-grid"></div>
    <div id="empty-state" class="hidden">
      <i data-lucide="book-open"></i>
      <h3></h3><p></p>
      <button id="tf-reset">Xem tất cả</button>
      <button id="btn-empty-upload" class="tf-primary"><i data-lucide="plus"></i>Thêm sách PDF</button>
    </div>
    <footer class="md:hidden">TutorFlipbook v${APP_VERSION}</footer>
  </section>`;
}
