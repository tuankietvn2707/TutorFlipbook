import { appState } from '../../state/appState';
import { changeProgress, historyForReader } from '../../services/readingHistory';
import { jumpToPage } from './flipbookNavigation';

export const marksHtml = `<div class="relative" id="tf-marks">
  <button id="tf-marks-button" aria-expanded="false" title="Dấu trang"><i data-lucide="bookmark"></i></button>
  <div hidden id="tf-marks-panel"></div>
</div>`;

export function setupReaderMarks() {
  const panel = document.getElementById('tf-marks-panel')!;
  const button = document.getElementById('tf-marks-button')!;
  function show(open:boolean) {
    panel.hidden=!open;
    button.setAttribute('aria-expanded',String(open));
  }
  function refresh() {
    const book=appState.get('currentBook');
    if(!book) return;
    const page=appState.get('currentPage');
    const marks=(historyForReader()[book.id]?.marks || []).filter(n=>Number.isInteger(n) && n>0 && n<=book.totalPages);
    const marked=marks.includes(page);
    button.classList.toggle('is-marked',marked);
    panel.innerHTML=`<button data-mark="toggle">${marked?'Bỏ dấu':'Đánh dấu'} trang ${page}</button>
      <p>Dấu trang trên máy</p>
      ${marks.map(n=>`<button data-page="${n}">Trang ${n}</button>`).join('') || '<small>Chưa có dấu trang</small>'}`;
  }
  button.onclick=()=>{refresh();show(panel.hidden);};
  panel.onclick=e=>{
    const book=appState.get('currentBook');
    if(!book) return;
    const target=(e.target as HTMLElement).closest('button');
    if(target?.dataset.mark) {
      const page=appState.get('currentPage');
      const marks=historyForReader()[book.id]?.marks || [];
      changeProgress(book.id,{marks:marks.includes(page)?marks.filter(n=>n!==page):[...marks,page].sort((a,b)=>a-b)});
      refresh();
    } else if(target?.dataset.page) jumpToPage(Number(target.dataset.page));
    show(false);
  };
  document.addEventListener('click',e=>{
    if (!(e.target as Element).closest('#tf-marks')) show(false);
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !panel.hidden) {e.preventDefault();show(false);button.focus();}
  });
  appState.subscribe('currentPage',page=>{
    const book=appState.get('currentBook');
    if(!book || page<1 || page>book.totalPages) return;
    changeProgress(book.id,{page,time:Date.now()});
    refresh();
  });
}
