import { historyForReader } from '../services/readingHistory';
import { escapeHtml } from '../services/notes/notesSanitizer';
import { appState } from '../state/appState';
import { jumpToPage } from './FlipbookReader';

export function renderThumbnailsModalHtml(): string {
  return `
  <!-- MODAL: THUMBNAILS MODAL -->
  <div id="modal-thumbnails" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
    <div class="card-3d w-full max-w-3xl max-h-[85vh] p-6 shadow-2xl flex flex-col space-y-4 bg-white">
      <div class="flex items-center justify-between pb-2 border-b-2 border-slate-100">
        <div class="flex items-center gap-2">
          <i data-lucide="layout-grid" class="w-5 h-5 text-duoBlue"></i>
          <h3 class="font-black text-base text-slate-800">Tìm trang</h3>
        </div>
        <button id="btn-close-thumbnails" class="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </div>
      <div class="tf-page-search">
        <input id="tf-page-search" type="search" placeholder="Tìm số trang" aria-label="Tìm số trang" inputmode="numeric">
        <button id="tf-only-marks" aria-pressed="false">Đã đánh dấu</button>
      </div>
      <div id="thumbnails-container" class="flex-1 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 p-1"></div>
    </div>
  </div>
  `;
}

export function openThumbnailsModal(): void {
  const modal = document.getElementById('modal-thumbnails');
  const container = document.getElementById('thumbnails-container');
  const book = appState.get('currentBook');
  const curPage = appState.get('currentPage');

  if (!modal || !container || !book) return;

  const marks=historyForReader()[book.id]?.marks || [];
  const filter=document.getElementById('tf-only-marks')!;
  const input=document.getElementById('tf-page-search') as HTMLInputElement;
  input.value='';
  filter.setAttribute('aria-pressed','false');
  filter.innerText='Đã đánh dấu (' + marks.length + ')';
  function draw() {
    const only=filter.getAttribute('aria-pressed')==='true';
    const query=input.value.trim();
    const pages=book.pages.flatMap((src,i)=>{
      const n=i+1;
      if ((only && !marks.includes(n)) || !String(n).startsWith(query)) return [];
      return [`<button type="button" data-page="${n}" aria-current="${n===curPage?'page':'false'}">
        <img src="${escapeHtml(src)}" loading="lazy" decoding="async" alt="">
        <span>${marks.includes(n)?'★ ':''}Trang ${n}</span>
      </button>`];
    });
    container.innerHTML=pages.join('') || '<p class="col-span-full text-center">Không có trang phù hợp.</p>';
  }
  filter.onclick=()=>{
    filter.setAttribute('aria-pressed',String(filter.getAttribute('aria-pressed')!=='true'));
    draw();
  };
  input.oninput=draw;
  input.onkeydown=e=>{
    if(e.key==='Enter') container.querySelector('button')?.click();
  };
  draw();
  modal.classList.remove('hidden');
  container.querySelector('[aria-current=page]')?.scrollIntoView({block:'nearest'});
  input.focus();
}

export function closeThumbnailsModal(): void {
  const modal = document.getElementById('modal-thumbnails');
  modal?.classList.add('hidden');
  const container = document.getElementById('thumbnails-container');
  const input=document.getElementById('tf-page-search') as HTMLInputElement;
  input.oninput=input.onkeydown=null;
  document.getElementById('tf-only-marks')!.onclick=null;
  if (container) {
    container.innerHTML = '';
  }
}

export function setupThumbnailsListeners(): void {
  document.getElementById('btn-close-thumbnails')?.addEventListener('click', closeThumbnailsModal);
  document.getElementById('thumbnails-container')?.addEventListener('click',event=>{
    const page=(event.target as HTMLElement).closest('button')?.dataset.page;
    if(page) (window as any).onThumbnailClick(Number(page));
  });
  (window as any).onThumbnailClick = (pageNum: number) => {
    jumpToPage(pageNum);
    closeThumbnailsModal();
  };
}
