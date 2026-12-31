import type { Book } from '../../types';
import type { Progress } from '../../services/readingHistory';
import { escapeHtml } from '../../services/notes/notesSanitizer';

const categories:Record<string,string> = {textbook:'Giáo trình', exercise:'Bài tập',reference:'Tham khảo'};

export function renderBookCardHtml(b:Book, progress?:Progress):string {
  const id = escapeHtml(b.id);
  const title = escapeHtml(b.title);
  const src = b.coverImage || b.pages?.[0];
  const audio = b.audioTracks?.length || 0;
  const page = Math.min(progress?.page || 1,b.totalPages);
  const href = `href="?bookId=${encodeURIComponent(b.id)}" data-book-id="${id}"`;
  function action(name:string, icon:string, label:string) {
    return `<button data-action="${name}" title="${label}" aria-label="${label}"> <i data-lucide="${icon}"></i></button>`;
  }
  return `<article class="tf-card" data-id="${id}">
    <a ${href} class="book-open-trigger tf-cover" aria-label="Mở ${title}">
      ${src?`<img referrerpolicy="no-referrer" loading="${b.isSample?'eager':'lazy'}" src="${escapeHtml(src)}" alt="">`:`<strong>${title}</strong>`}
      ${progress?.time?`<span class="tf-progress" style="width:${100*page/b.totalPages}%"></span>`:''}
    </a>
    <div class="tf-details">
      <a ${href} class="book-open-trigger tf-title" title="${title}">${title}</a>
      <span>${categories[b.category] || 'Giáo trình'} · ${progress?.time?`Trang ${page}/${b.totalPages}`:`${b.totalPages} trang`}${audio?` · ${audio} audio`:''}</span>
    </div>
    <div class="tf-card-tools">
      <button data-action="favorite" aria-pressed="${!!progress?.favorite}" title="${progress?.favorite?'Bỏ yêu thích':'Yêu thích'}"><i data-lucide="star"></i></button>
      ${b.isSample?'':action('media','headphones','Thêm audio hoặc video') + (b.videoUrl?action('video','video','Xem video'):'') + action('delete','trash-2','Xóa sách')}
      <a ${href} class="book-open-trigger" title="Mở sách"><i data-lucide="arrow-right"></i></a>
    </div>
  </article>`;
}
