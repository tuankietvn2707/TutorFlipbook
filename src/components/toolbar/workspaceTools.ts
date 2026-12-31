import { setWhiteboardPattern, WhiteboardPattern } from '../teachingTools/workspacePresets';

export const noteTools = `<div id="tf-writing">
  <button type="button" id="tf-focus" aria-pressed="false" title="Thu gọn công cụ để viết">
    <i data-lucide="scan"></i><span>Tập trung</span>
  </button>
  <select id="tf-paper" aria-label="Nền giấy ghi chú">
    <option value="white">Giấy trơn</option><option value="lined">Kẻ dòng</option>
    <option value="grid">Ô vuông</option><option value="dots">Chấm bi</option>
    <option value="dark">Bảng tối</option>
  </select>
  <span id="tf-word-count">0 từ</span>
</div>`;

export const menuTools = `<div class="tf-mobile-tools">
  <button data-target="btn-top-timer">Đồng hồ</button>
  <button data-target="btn-top-scoreboard">Bảng điểm</button>
  <button data-target="btn-studio-dark-mode">Sáng / tối</button>
  <button data-target="btn-end-lesson">Kết thúc buổi học</button>
</div>
<button id="btn-toggle-toolbar-hide" class="tf-menu-option">
  <i data-lucide="pen-tool"></i> Ẩn / hiện thanh vẽ
</button>`;

export function setupWorkspaceTools() {
  const el = (id:string)=>document.getElementById(id)!;
  const panel = el('widget-teaching-notes');
  const focus = el('tf-focus');
  focus.onclick=()=>{
    const active=panel.classList.toggle('tf-focused');
    focus.setAttribute('aria-pressed',String(active));
    focus.querySelector('span')!.textContent=active?'Hiện công cụ':'Tập trung';
    el('sn-editor').focus();
  };
  el('tf-paper').onchange=e=>setWhiteboardPattern((e.target as HTMLSelectElement).value as WhiteboardPattern);
  const editor=el('sn-editor');
  const count=new MutationObserver(()=>{
    const words=editor.innerText.trim().split(/\s+/).filter(word=>/[\p{L}\p{N}]/u.test(word));
    el('tf-word-count').textContent=(words?.length || 0)+' từ';
  });
  count.observe(editor,{subtree:true,childList:true,characterData:true});
  el('more-tools-dropdown').querySelectorAll<HTMLButtonElement>('[data-target]').forEach(button=>{
    button.onclick=()=>{
      el('more-tools-dropdown').classList.add('hidden');
      el(button.dataset.target!).click();
    };
  });

  // Move the original controls to preserve keyboard handlers and tool state.
  const dock=el('flipbook-bottom-toolbar');
  const secondary=el('tf-tools-extra');
  const trigger=el('tf-tools-expand');
  const ids=['btn-tool-sticky','btn-tool-line','btn-tool-arrow','btn-tool-rect','btn-tool-circle',
    'btn-tool-visibility','btn-tool-clear','btn-spotlight','btn-bottom-curtain','btn-bottom-confetti',
    'btn-tool-redo','btn-laser','btn-bottom-audio','btn-bottom-grid','btn-bottom-pan','btn-tool-reveal'];
  const anchors=ids.map(id=>{
    const element=el(id);
    const anchor=document.createComment(id);
    element.before(anchor);
    return {element,anchor};
  });
  function expand(open:boolean) {
    secondary.hidden=!open;
    trigger.setAttribute('aria-expanded',String(open));
  }
  let previous=-1;
  new ResizeObserver(([entry])=>{
    const w=entry.contentRect.width;
    const size=w<480?16:w<610?14:w<870?10:5;
    if(previous===size) return;
    previous=size;
    expand(false);
    for (const [i,{element,anchor}] of anchors.entries()) {
      if (i<size) secondary.append(element);
      else anchor.after(element);
    }
  }).observe(el('reader-stage'));
  trigger.onclick=()=>expand(secondary.hidden);
  document.addEventListener('click',e=>{
    if (!trigger.contains(e.target as Node)) expand(false);
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !secondary.hidden) {expand(false);trigger.focus();e.preventDefault();}
  });
  dock.querySelectorAll('button').forEach(button=>button.setAttribute('aria-label',button.title));
}
