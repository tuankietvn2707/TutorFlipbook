import { appState } from '../../state/appState';
import {
  buildLessonMarkdown, buildVocabOnlyText, CompiledLessonSummary,
  compilePublicLessonSummary, LessonExportOptions
} from '../../services/export/lessonExportBuilder';
import { buildRealDocxBytes } from '../../services/export/docxBuilder';
import { escapeHtml } from '../../services/notes/notesSanitizer';
import { showToast } from '../../utils/toast';
import { flushSmartNotesSave } from '../smartNotes/smartNotesPersistence';
import { smartNotesState } from '../smartNotes/smartNotesState';

let cachedSummary: CompiledLessonSummary | null = null;

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getExportOptions(): LessonExportOptions {
  return {
    includeStudentName: (document.getElementById('el-opt-student') as HTMLInputElement)?.checked ?? true,
    includeTeacherName: (document.getElementById('el-opt-teacher') as HTMLInputElement)?.checked ?? false,
    teacherName: (document.getElementById('el-teacher-name') as HTMLInputElement)?.value || '',
    includeGeneralNotes: (document.getElementById('el-opt-general') as HTMLInputElement)?.checked ?? true,
    includePageNotes: (document.getElementById('el-opt-pages') as HTMLInputElement)?.checked ?? true,
    includeVocab: (document.getElementById('el-opt-vocab') as HTMLInputElement)?.checked ?? true
  };
}

function getEditedPreviewText(): string {
  return (document.getElementById('el-preview-textarea') as HTMLTextAreaElement)?.value || '';
}

function lessonHtml(previewMarkdown: string): string {
  const bodyHtml = previewMarkdown
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(line => {
      const t = line.trim();
      if (!t) return '<br/>';
      if (t.startsWith('# ')) return `<h1>${escapeHtml(t.slice(2))}</h1>`;
      if (t.startsWith('## ')) return `<h2>${escapeHtml(t.slice(3))}</h2>`;
      if (t.startsWith('### ')) return `<h3>${escapeHtml(t.slice(4))}</h3>`;
      if (t.startsWith('- ')) return `<div class="bullet">• ${escapeHtml(t.slice(2).replace(/\*\*/g, ''))}</div>`;
      return `<p>${escapeHtml(t.replace(/\*\*/g, ''))}</p>`;
    })
    .join('');

  return bodyHtml;
}

function buildPrintableHtmlFromPreview(title: string, previewMarkdown: string): string {
  const bodyHtml = lessonHtml(previewMarkdown);
  return `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><title>${escapeHtml(title)}</title>
<style>body{font-family:'Inter','Be Vietnam Pro',Arial,sans-serif;color:#172033;max-width:780px;margin:32px auto;padding:0 24px;line-height:1.6}h1{color:#126957;margin-bottom:8px}h2{border-bottom:1px solid #E2E8F0;padding-bottom:4px;margin-top:22px;color:#0F766E}h3{color:#1E293B;margin-top:14px}p,.bullet{margin:4px 0}</style>
</head><body>${bodyHtml}</body></html>`;
}

function showPrintView(show: boolean): void {
  const area = document.getElementById('el-preview-textarea')!;
  const view = document.getElementById('tf-print-view')!;
  const button = document.getElementById('tf-show-print')!;
  view.hidden = !show;
  area.hidden = show;
  button.textContent = show ? 'Sửa nội dung' : 'Xem bản in';
  if (show) view.innerHTML = lessonHtml(getEditedPreviewText());
}
function refreshPreview(): void {
  const preview = document.getElementById('el-preview-textarea') as HTMLTextAreaElement | null;
  if (!preview || !cachedSummary) return;
  preview.value = buildLessonMarkdown(cachedSummary, getExportOptions());
  if (!document.getElementById('tf-print-view')?.hidden) showPrintView(true);
}

export function renderEndLessonModalHtml(): string {
  return `
  <div id="modal-end-lesson" class="hidden fixed inset-0 z-[80] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
    <div class="w-full max-w-2xl max-h-[90vh] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
      <div class="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-[#F6F8FC]">
        <div>
          <h3 class="text-sm font-bold text-slate-900">Tổng kết buổi học</h3>
          <p class="text-[11px] text-emerald-700 font-semibold mt-0.5">Đã loại trừ ghi chú riêng. Chỉnh sửa trong ô xem trước sẽ áp dụng cho mọi định dạng xuất.</p>
        </div>
        <button type="button" id="el-btn-close" class="w-7 h-7 rounded-lg hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer">✕</button>
      </div>

      <div class="p-4 space-y-3 overflow-y-auto flex-1">
        <div class="flex flex-wrap items-center gap-3 text-xs text-slate-700">
          <label class="flex items-center gap-1.5 cursor-pointer"><input id="el-opt-student" type="checkbox" checked class="accent-blue-600" /> Tên học viên</label>
          <label class="flex items-center gap-1.5 cursor-pointer"><input id="el-opt-general" type="checkbox" checked class="accent-blue-600" /> Ghi chú buổi học</label>
          <label class="flex items-center gap-1.5 cursor-pointer"><input id="el-opt-pages" type="checkbox" checked class="accent-blue-600" /> Ghi chú theo trang</label>
          <label class="flex items-center gap-1.5 cursor-pointer"><input id="el-opt-vocab" type="checkbox" checked class="accent-blue-600" /> Từ vựng</label>
          <label class="flex items-center gap-1.5 cursor-pointer"><input id="el-opt-teacher" type="checkbox" class="accent-blue-600" /> Tên GV:</label>
          <input id="el-teacher-name" type="text" placeholder="Nhập tên GV" class="px-2 py-1 rounded-md border border-slate-200 text-xs w-32 select-text" />
        </div>

        <div class="flex justify-between items-center text-xs text-slate-600 font-semibold">
          Nội dung gửi học viên
          <button id="tf-show-print" type="button">Xem bản in</button>
        </div>
        <div id="tf-print-view" hidden></div>
        <textarea id="el-preview-textarea" aria-label="Nội dung xuất cho học viên" rows="13" class="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono text-slate-800 focus:outline-none focus:border-blue-500 select-text"></textarea>
      </div>

      <div class="px-4 py-3 border-t border-slate-200 bg-[#F6F8FC] flex flex-wrap items-center justify-between gap-2 text-xs">
        <button type="button" id="el-btn-vocab-only" class="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer">Chép từ vựng</button>
        <div class="flex flex-wrap items-center gap-1.5">
          <button type="button" id="el-btn-copy" class="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer">Sao chép</button>
          <button type="button" id="el-btn-md" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold cursor-pointer">.MD</button>
          <button type="button" id="el-btn-txt" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold cursor-pointer">.TXT</button>
          <button type="button" id="el-btn-docx" class="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer">Word (.docx)</button>
          <button type="button" id="el-btn-pdf" class="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer">In / PDF</button>
        </div>
      </div>
    </div>
  </div>`;
}

export async function openEndLessonModal(): Promise<void> {
  const savedOk = await flushSmartNotesSave();
  if (!savedOk) {
    showToast('Chưa thể tổng kết. Hãy lưu lại ghi chú mới nhất trước khi xuất.');
    return;
  }
  const book = appState.get('currentBook');
  const session = smartNotesState.activeSession;
  if (!book || !session || session.bookId !== book.id) {
    showToast('⚠️ Hãy mở một giáo trình trước khi tổng hợp buổi học');
    return;
  }
  showPrintView(false);
  cachedSummary = await compilePublicLessonSummary(book.id, book.title, session);
  refreshPreview();
  document.getElementById('modal-end-lesson')?.classList.remove('hidden');
}

export function setupEndLessonModalListeners(): void {
  document.getElementById('tf-show-print')!.onclick = () => showPrintView(document.getElementById('tf-print-view')!.hidden);
  document.getElementById('btn-end-lesson')?.addEventListener('click', () => void openEndLessonModal());
  document.getElementById('el-btn-close')?.addEventListener('click', () => {
    document.getElementById('modal-end-lesson')?.classList.add('hidden');
  });

  ['el-opt-student', 'el-opt-general', 'el-opt-pages', 'el-opt-vocab', 'el-opt-teacher', 'el-teacher-name'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', refreshPreview);
    document.getElementById(id)?.addEventListener('change', refreshPreview);
  });

  document.getElementById('el-btn-copy')?.addEventListener('click', () => {
    navigator.clipboard?.writeText(getEditedPreviewText());
    showToast('📋 Đã sao chép tổng hợp buổi học!');
  });
  document.getElementById('el-btn-vocab-only')?.addEventListener('click', () => {
    if (!cachedSummary) return;
    navigator.clipboard?.writeText(buildVocabOnlyText(cachedSummary));
    showToast('📋 Đã sao chép danh sách từ vựng!');
  });
  document.getElementById('el-btn-md')?.addEventListener('click', () => {
    downloadBlob(new Blob(['\uFEFF' + getEditedPreviewText()], { type: 'text/markdown;charset=utf-8' }), `${cachedSummary?.sessionTitle || 'lesson'}.md`);
  });
  document.getElementById('el-btn-txt')?.addEventListener('click', () => {
    downloadBlob(new Blob(['\uFEFF' + getEditedPreviewText()], { type: 'text/plain;charset=utf-8' }), `${cachedSummary?.sessionTitle || 'lesson'}.txt`);
  });
  document.getElementById('el-btn-docx')?.addEventListener('click', () => {
    const bytes = buildRealDocxBytes(getEditedPreviewText());
    downloadBlob(
      new Blob([bytes.buffer as ArrayBuffer], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }),
      `${cachedSummary?.sessionTitle || 'lesson'}.docx`
    );
    showToast('✓ Đã xuất file Word (.docx chuẩn OOXML) hỗ trợ đầy đủ tiếng Việt & IPA');
  });
  document.getElementById('el-btn-pdf')?.addEventListener('click', () => {
    const title = `${cachedSummary?.bookTitle || 'TutorFlipbook'} - ${cachedSummary?.sessionTitle || 'Lesson'}`;
    const html = buildPrintableHtmlFromPreview(title, getEditedPreviewText());
    const win = window.open('', '_blank', 'width=840,height=900');
    if (!win) { showToast('⚠️ Hãy cho phép popup để in / lưu PDF'); return; }
    win.document.write(html);
    win.document.close();
    win.focus();
    window.setTimeout(() => win.print(), 250);
  });
}
