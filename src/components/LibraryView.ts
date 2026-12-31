import { appState } from '../state/appState';
import { refreshLucideIcons } from '../utils/icons';
import { renderBookCardHtml } from './library/bookCardTemplate';
import { getLibraryFilterState } from './library/libraryListeners';
import { historyForReader, resumeBook, searchKey } from '../services/readingHistory';
import { escapeHtml } from '../services/notes/notesSanitizer';
import { starterBooks } from './library/starterLessons';
import { sections } from './library/libraryViewTemplate';

export { renderLibraryViewHtml } from './library/libraryViewTemplate';
export { setupLibraryListeners } from './library/libraryListeners';

export function renderLibraryGrid(): void {
  const el = (id:string) => document.getElementById(id)!;
  if (!el('books-grid')) return;
  const books = appState.get('allBooks');
  const {section, onlyWithAudio, sortBy, list} = getLibraryFilterState();
  const query = searchKey(appState.get('searchQuery'));
  const category = appState.get('currentCategory');
  const history = historyForReader();
  const isHome = section==='library';
  const samples = section==='samples' || (isHome && !books.length);
  const recent = section==='recent';
  const shelf = samples ? starterBooks : isHome ? books : [...books,...starterBooks].filter(b =>
    recent ? history[b.id]?.time : history[b.id]?.favorite);
  const filtered = shelf.filter(b =>
    (category==='all' || category===(b.category || 'textbook')) &&
    (!onlyWithAudio || b.audioTracks?.length) && searchKey(b.title).includes(query));
  filtered.sort((a,b)=>{
    switch(sortBy) {
      case 'title':return a.title.localeCompare(b.title,'vi');
      case 'audio':return (b.audioTracks?.length || 0)-(a.audioTracks?.length || 0);
      case 'pages':return b.totalPages-a.totalPages;
      case 'opened':return (history[b.id]?.time || 0)-(history[a.id]?.time || 0);
      default:return (b.lastModified || 0)-(a.lastModified || 0);
    }
  });
  el('sidebar-book-count').textContent=String(books.length);
  el('shelf-title').textContent=sections[section];
  (el('mobile-section') as HTMLSelectElement).value=section;
  Object.keys(sections).forEach(k=>el('nav-btn-'+k).setAttribute('aria-pressed',String(section===k)));
  el('collection-title').textContent=query?'Kết quả tìm kiếm':samples && isHome?'Bài học mẫu':'Tài liệu';
  el('library-result-summary').textContent=String(filtered.length);
  const hero = el('tf-hero');
  hero.hidden = !isHome || !!query;
  if (!hero.hidden) {
    const b=resumeBook(books.length?books:starterBooks,history);
    const info=history[b.id];
    const started=!!info?.time;
    const page=Math.min(b.totalPages,info?.page || 1);
    hero.innerHTML=`<div><small><i data-lucide="${started?'history':'book-open'}"></i>${started?'Đang đọc':'Phòng dạy học'}</small>
      <h2>${started?escapeHtml(b.title):'Sẵn sàng vào lớp?'}</h2>
      <p>${started?`Trang ${page} / ${b.totalPages} · ${info.marks.length} dấu trang`:books.length?'Chọn một giáo trình để bắt đầu buổi học.':'Thử lật sách, viết ghi chú và trình chiếu với bài học mẫu.'}</p>
      <button class="tf-primary" data-teach="${escapeHtml(b.id)}">${started?'Tiếp tục dạy':books.length?'Mở giáo trình':'Dạy thử ngay'} <i data-lucide="arrow-right"></i></button>
      </div>`;
  }
  el('tf-grid').setAttribute('aria-pressed',String(!list));
  el('tf-list').setAttribute('aria-pressed',String(list));
  el('btn-filter-audio-only').setAttribute('aria-pressed',String(onlyWithAudio));
  el('btn-filter-audio-only').hidden=samples;
  el('tf-cats').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(category===b.dataset.category)));
  el('books-grid').classList.toggle('tf-list',list);
  el('books-grid').innerHTML=filtered.map(b=>renderBookCardHtml(b,history[b.id])).join('');
  const empty=el('empty-state');
  empty.classList.toggle('hidden',!!filtered.length);
  empty.querySelector('h3')!.textContent=shelf.length?'Không tìm thấy sách phù hợp':recent?'Chưa có sách vừa đọc':'Chưa có sách yêu thích';
  empty.querySelector('p')!.textContent=shelf.length?'Thử thay đổi từ khóa hoặc bộ lọc.':recent?'Sách bạn mở sẽ xuất hiện tại đây.':'Nhấn ngôi sao trên sách để lưu vào mục này.';
  refreshLucideIcons();
}
