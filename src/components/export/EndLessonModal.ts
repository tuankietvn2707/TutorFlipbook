import { appState } from '../../state/appState';
import {
  buildLessonMarkdown, buildPrintableLessonHtml, buildVocabOnlyText,
  CompiledLessonSummary, compilePublicLessonSummary, LessonExportOptions
} from '../../services/export/lessonExportBuilder';
import { showToast } from '../../utils/toast';
import { flushSmartNotesSave } from '../smartNotes/smartNotesPersistence';
import { smartNotesState } from '../smartNotes/smartNotesState';

let cachedSummary: CompiledLessonSummary | null = null;

function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob(['\uFEFF' + content], { type: mimeType });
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

function refreshPreview(): void {
  const preview = document.getElementById('el-preview-textarea') as HTMLTextAreaElement | null;
  if (!preview || !cachedSummary) return;
  preview.value = buildLessonMarkdown(cachedSummary, getExportOptions());
}

export function renderEndLessonModalHtml(): string {
  return `
  <div id="modal-end-lesson" class="hidden fixed inset-0 z-[80] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
    <div class="w-full max-w-2xl max-h-[90vh] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
      <div class="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-[#F6F8FC]">
        <div>
          <h3 class="text-sm font-bold text-slate-900">📋 Kết thúc buổi học &amp; Tổng hợp bài giảng</h3>
          <p class="text-[11px] text-emerald-700 font-semibold mt-0.5">🔒 Toàn bộ Private Notes của giáo viên đã tự động loại trừ.</p>
        </div>
        <button type="button" id="el-btn-close" class="w-7 h-7 rounded-lg hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer">✕</button>
      </div>

      <div class="p-4 space-y-3 overflow-y-auto flex-1">
        <div class="flex flex-wrap items-center gap-3 text-xs text-slate-700">
          <label class="flex items-center gap-1.5 cursor-pointer"><input id="el-opt-student" type="checkbox" checked class="accent-blue-600" /> Tên học viên</label>
          <label class="flex items-center gap-1.5 cursor-pointer"><input id="el-opt-general" type="checkbox" checked class="accent-blue-600" /> Ghi chú buổi học</label>
          <label class="flex items-center gap-1.5 cursor-pointer"><input id="el-opt-pages" type="checkbox" checked class="accent-blue-600" /> Ghi chú theo trang</label>
          <label class="flex items-center gap-1.5 cursor-pointer"><input id="el-opt-vocab" type="checkbox" checked class="accent-blue-600" /> Từ vựng</label>
          <label class="flex items-center gap-1.5 cursor-pointer"><input id="el-opt-teacher" type="checkbox" class="accent-blue-600" /> Tên giáo viên:</label>
          <input id="el-teacher-name" type="text" placeholder="Nhập tên GV" class="px-2 py-1 rounded-md border border-slate-200 text-xs w-32 select-text" />
        </div>

        <textarea id="el-preview-textarea" rows="13" class="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono text-slate-800 focus:outline-none focus:border-blue-500 select-text"></textarea>
      </div>

      <div class="px-4 py-3 border-t border-slate-200 bg-[#F6F8FC] flex flex-wrap items-center justify-between gap-2 text-xs">
        <button type="button" id="el-btn-vocab-only" class="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer">Copy Từ vựng</button>
        <div class="flex flex-wrap items-center gap-1.5">
          <button type="button" id="el-btn-copy" class="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer">Copy</button>
          <button type="button" id="el-btn-md" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold cursor-pointer">.MD</button>
          <button type="button" id="el-btn-txt" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold cursor-pointer">.TXT</button>
          <button type="button" id="el-btn-docx" class="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer">Word (.doc)</button>
          <button type="button" id="el-btn-pdf" class="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer">Xuất PDF</button>
        </div>
      </div>
    </div>
  </div>`;
}

export async function openEndLessonModal(): Promise<void> {
  await flushSmartNotesSave();
  const book = appState.get('currentBook');
  const session = smartNotesState.activeSession;
  if (!book || !session) {
    showToast('⚠️ Hãy mở một giáo trình trước khi tổng hợp buổi học');
    return;
  }
  cachedSummary = await compilePublicLessonSummary(book.id, book.title, session);
  refreshPreview();
  document.getElementById('modal-end-lesson')?.classList.remove('hidden');
}

export function setupEndLessonModalListeners(): void {
  document.getElementById('btn-end-lesson')?.addEventListener('click', () => void openEndLessonModal());
  document.getElementById('el-btn-close')?.addEventListener('click', () => {
    document.getElementById('modal-end-lesson')?.classList.add('hidden');
  });

  ['el-opt-student', 'el-opt-general', 'el-opt-pages', 'el-opt-vocab', 'el-opt-teacher', 'el-teacher-name'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', refreshPreview);
    document.getElementById(id)?.addEventListener('change', refreshPreview);
  });

  document.getElementById('el-btn-copy')?.addEventListener('click', () => {
    const val = (document.getElementById('el-preview-textarea') as HTMLTextAreaElement)?.value || '';
    navigator.clipboard?.writeText(val);
    showToast('📋 Đã sao chép tổng hợp buổi học!');
  });
  document.getElementById('el-btn-vocab-only')?.addEventListener('click', () => {
    if (!cachedSummary) return;
    navigator.clipboard?.writeText(buildVocabOnlyText(cachedSummary));
    showToast('📋 Đã sao chép danh sách từ vựng!');
  });
  document.getElementById('el-btn-md')?.addEventListener('click', () => {
    const val = (document.getElementById('el-preview-textarea') as HTMLTextAreaElement)?.value || '';
    downloadFile(val, `${cachedSummary?.sessionTitle || 'lesson'}.md`, 'text/markdown;charset=utf-8');
  });
  document.getElementById('el-btn-txt')?.addEventListener('click', () => {
    const val = (document.getElementById('el-preview-textarea') as HTMLTextAreaElement)?.value || '';
    downloadFile(val, `${cachedSummary?.sessionTitle || 'lesson'}.txt`, 'text/plain;charset=utf-8');
  });
  document.getElementById('el-btn-docx')?.addEventListener('click', () => {
    if (!cachedSummary) return;
    const html = buildPrintableLessonHtml(cachedSummary, getExportOptions());
    downloadFile(html, `${cachedSummary.sessionTitle || 'lesson'}.doc`, 'application/msword;charset=utf-8');
    showToast('✓ Đã xuất file Word (.doc) hỗ trợ đầy đủ tiếng Việt & IPA');
  });
  document.getElementById('el-btn-pdf')?.addEventListener('click', () => {
    if (!cachedSummary) return;
    const win = window.open('', '_blank', 'width=840,height=900');
    if (!win) { showToast('⚠️ Hãy cho phép popup để in / lưu PDF'); return; }
    win.document.write(buildPrintableLessonHtml(cachedSummary, getExportOptions()));
    win.document.close();
    win.focus();
    window.setTimeout(() => win.print(), 250);
  });
}
