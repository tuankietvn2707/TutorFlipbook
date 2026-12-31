import { extractVocabFromNotes, listNotesForBook } from '../../services/notes/notesQueryService';
import { escapeHtml } from '../../services/notes/notesSanitizer';
import { SmartNoteRecord } from '../../services/notes/notesTypes';
import { getActiveBookId } from './smartNotesPersistence';
import { smartNotesState } from './smartNotesState';

function filterNotesByStudentAndSession(notes: SmartNoteRecord[]): SmartNoteRecord[] {
  const activeSes = smartNotesState.activeSession;
  if (!activeSes) return [];

  if (smartNotesState.secondaryScope === 'session') {
    const token = `::${activeSes.id}::`;
    return notes.filter(n => n.id.includes(token));
  }

  // 'student' scope: include ONLY sessions belonging to the SAME student (never mix students!)
  const sameStudentIds = new Set(
    smartNotesState.sessions
      .filter(s =>
        activeSes.studentId
          ? s.studentId === activeSes.studentId
          : s.studentName.toLowerCase() === activeSes.studentName.toLowerCase()
      )
      .map(s => s.id)
  );
  sameStudentIds.add(activeSes.id);
  return notes.filter(n => {
    const parts = n.id.split('::');
    return parts.length >= 2 && sameStudentIds.has(parts[1]);
  });
}

function renderScopeToggleHtml(): string {
  const isSes = smartNotesState.secondaryScope === 'session';
  return `
  <div class="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200 text-[10px]">
    <button type="button" data-sec-scope="session" class="sn-sec-scope-btn px-2 py-0.5 rounded-md font-bold cursor-pointer ${isSes ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-500'}">Buổi này</button>
    <button type="button" data-sec-scope="student" class="sn-sec-scope-btn px-2 py-0.5 rounded-md font-bold cursor-pointer ${!isSes ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-500'}">Cùng học viên</button>
  </div>`;
}

export async function renderVocabTab(): Promise<void> {
  const list = document.getElementById('sn-vocab-list');
  const badge = document.getElementById('sn-vocab-count');
  if (!list) return;
  const allNotes = await listNotesForBook(getActiveBookId()).catch(() => []);
  const scoped = filterNotesByStudentAndSession(allNotes);
  const vocab = extractVocabFromNotes(scoped);
  if (badge) badge.textContent = `${vocab.length} từ`;

  const header = `<div class="flex items-center justify-between mb-2">${renderScopeToggleHtml()}</div>`;
  if (!vocab.length) {
    list.innerHTML = `${header}<div class="text-slate-400 text-xs py-4 text-center">Chưa có từ vựng nào trong phạm vi đã chọn.</div>`;
    return;
  }
  list.innerHTML = header + vocab.map(v => `
    <div class="p-2 rounded-xl bg-slate-50 border border-slate-200/80 flex items-start justify-between gap-2">
      <div class="min-w-0">
        <div class="font-bold text-[#2563EB]">${escapeHtml(v.word)} <span class="font-normal text-slate-500">${escapeHtml(v.ipa)}</span></div>
        ${v.meaning ? `<div class="text-slate-700 text-[11px] mt-0.5">${escapeHtml(v.meaning)}</div>` : ''}
      </div>
      ${v.pageNumber ? `<button type="button" data-jump-page="${v.pageNumber}" class="sn-jump-page px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-bold shrink-0 cursor-pointer">Tr. ${v.pageNumber}</button>` : ''}
    </div>`).join('');
}

export async function renderHistoryTab(searchQuery = ''): Promise<void> {
  const list = document.getElementById('sn-history-list');
  if (!list) return;
  const allNotes = await listNotesForBook(getActiveBookId()).catch(() => []);
  const scoped = filterNotesByStudentAndSession(allNotes);
  const q = searchQuery.trim().toLowerCase();
  const filtered = q ? scoped.filter(n => n.plainText.toLowerCase().includes(q)) : scoped;

  const header = `<div class="flex items-center justify-between mb-1.5">${renderScopeToggleHtml()}<span class="text-[10px] text-slate-400">${filtered.length} mục</span></div>`;
  if (!filtered.length) {
    list.innerHTML = `${header}<div class="text-slate-400 text-xs py-4 text-center">Không tìm thấy ghi chú nào trong phạm vi này.</div>`;
    return;
  }
  list.innerHTML = header + filtered.slice(0, 30).map(n => {
    const isPrivate = n.id.includes('::private::');
    const preview = escapeHtml((n.plainText || '(Trống)').slice(0, 120));
    const time = new Date(n.updatedAt).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    return `
      <div class="p-2.5 rounded-xl border ${isPrivate ? 'bg-amber-50/60 border-amber-200' : 'bg-slate-50 border-slate-200/80'} space-y-1">
        <div class="flex items-center justify-between gap-2 text-[10px] text-slate-500">
          <span class="font-bold ${isPrivate ? 'text-amber-700' : 'text-slate-700'}">${isPrivate ? '🔒 Riêng' : '📝 Công khai'} • ${n.scope === 'page' && n.pageNumber ? `Trang ${n.pageNumber}` : 'Buổi học'}</span>
          <span>${time}</span>
        </div>
        <div class="text-slate-700 text-[11px] line-clamp-2">${preview}</div>
        ${n.pageNumber ? `<button type="button" data-jump-page="${n.pageNumber}" class="sn-jump-page text-[10px] font-bold text-[#2563EB] hover:underline cursor-pointer">→ Mở trang ${n.pageNumber}</button>` : ''}
      </div>`;
  }).join('');
}
