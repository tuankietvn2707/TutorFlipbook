import { Book, CategoryFilter } from '../../types';
import { appState } from '../../state/appState';
import { openBatchMediaModal } from '../BatchMediaModal';
import { renderLibraryGrid } from '../LibraryView';
import { changeProgress, historyForReader } from '../../services/readingHistory';
import { starterBooks } from './starterLessons';
import { Section, sections } from './libraryViewTemplate';
import { toggleDarkMode } from '../teachingTools/workspacePresets';
import { openSmartNotesInMode } from '../teachingTools/notesBoardWidget';

let onlyWithAudio = false;
let sortBy = 'recent';
let section: Section = 'library';
let list = false;
export function getLibraryFilterState() {
  return {onlyWithAudio,sortBy,section,list};
}

export function setupLibraryListeners(callbacks: {
  onOpenBook: (book:Book)=>void;
  onDeleteBook: (book:Book)=>void;
  onOpenUpload?: ()=>void;
  onOpenBatchMedia?: (bookId?:string)=>void;
}):void {
  const el = (id:string)=>document.getElementById(id)!;
  const search = el('header-search-input') as HTMLInputElement;
  const sort = el('select-library-sort') as HTMLSelectElement;
  const lookup = (id:string)=>appState.get('allBooks').find(b=>b.id===id) || starterBooks.find(b=>b.id===id);
  const reset = (next:Section)=>{
    section=next;
    sort.value=sortBy=next==='recent'?'opened':'recent';
    onlyWithAudio=false;
    appState.set('currentCategory','all');
    appState.set('searchQuery','');
    search.value='';
    el('btn-clear-search').classList.add('hidden');
    el('view-library-container').scrollTop=0;
    renderLibraryGrid();
  };
  try { list=localStorage.getItem('tf-shelf-view')==='list'; } catch {}
  for (const key of Object.keys(sections) as Section[]) el('nav-btn-'+key).onclick=()=>reset(key);
  el('brand-logo-btn').onclick=el('header-mobile-brand-btn').onclick=el('tf-reset').onclick=()=>reset('library');
  el('mobile-section').onchange=e=>reset((e.target as HTMLSelectElement).value as Section);
  el('tf-theme').onclick=()=>toggleDarkMode();
  for (const mode of ['grid','list']) el('tf-'+mode).onclick=()=>{
    list=mode==='list';
    try { localStorage.setItem('tf-shelf-view',mode); } catch {}
    renderLibraryGrid();
  };
  document.querySelectorAll<HTMLButtonElement>('.btn-lib-cat').forEach(btn=>{
    btn.onclick=()=>{
      appState.set('currentCategory',btn.dataset.category as CategoryFilter);
      renderLibraryGrid();
    };
  });
  el('btn-filter-audio-only').onclick=()=>{
    onlyWithAudio=!onlyWithAudio;
    renderLibraryGrid();
  };
  sort.onchange=()=>{sortBy=sort.value; renderLibraryGrid();};
  window.addEventListener('keydown',e=>{
    if (document.querySelector('#modals-root [id^=modal-]:not(.hidden)')) return;
    if ((e.metaKey||e.ctrlKey) && e.key.toLowerCase()==='k' && search.getClientRects().length && !e.isComposing) {
      e.preventDefault(); search.focus(); search.select();
    }
  });
  const actions: Record<string,(book:Book)=>void>={
    delete: callbacks.onDeleteBook,
    media: book=>(callbacks.onOpenBatchMedia || openBatchMediaModal)(book.id),
    video: book=>{if(book.videoUrl) (window as any).openVideoModalGlobal?.(book.videoUrl,book.title);},
    favorite: book=>{
      changeProgress(book.id,{favorite:!historyForReader()[book.id]?.favorite});
      renderLibraryGrid();
    }
  };
  el('view-library-container').addEventListener('click',async e=>{
    const target=e.target as HTMLElement;
    const id=target.closest<HTMLElement>('[data-teach]')?.dataset.teach;
    if (id) {
      const book=lookup(id);
      if (book) await callbacks.onOpenBook(book);
      if(appState.get('currentBook')?.id===id) openSmartNotesInMode('split');
      return;
    }
    const action=target.closest<HTMLElement>('[data-action]')?.dataset.action;
    if(action){
      const book=lookup(target.closest<HTMLElement>('[data-id]')?.dataset.id || '');
      if(book) actions[action]?.(book);
      return;
    }
    const link=target.closest<HTMLElement>('.book-open-trigger');
    if(!link || e.metaKey || e.ctrlKey || e.shiftKey || e.button!==0) return;
    e.preventDefault();
    const book=lookup(link.dataset.bookId || '');
    if(book) callbacks.onOpenBook(book);
  });
  const api=window as any;
  api.onBookCardClick=(id:string,e?:Event)=>{e?.preventDefault();const book=lookup(id);if(book) callbacks.onOpenBook(book);};
  api.onBookDeleteClick=(id:string)=>{const b=lookup(id);if(b) actions.delete(b);};
  api.onBookVideoClick=(id:string)=>{const b=lookup(id);if(b) actions.video(b);};
  api.onBookAddAudioClick=(id:string)=>(callbacks.onOpenBatchMedia||openBatchMediaModal)(id);
  if(callbacks.onOpenUpload) el('btn-empty-upload').onclick=callbacks.onOpenUpload;
}
