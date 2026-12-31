import { LessonSession, ExtractedVocabItem } from '../lessons/lessonTypes';
import { escapeHtml, htmlToPlainText } from '../notes/notesSanitizer';
import { extractVocabFromNotes, listNotesForBook } from '../notes/notesQueryService';
import { SmartNoteRecord } from '../notes/notesTypes';

export interface LessonExportOptions {
  includeStudentName: boolean;
  includeTeacherName: boolean;
  teacherName: string;
  includeGeneralNotes: boolean;
  includePageNotes: boolean;
  includeVocab: boolean;
}

export interface CompiledLessonSummary {
  bookTitle: string;
  sessionTitle: string;
  studentName: string;
  dateLabel: string;
  teacherName: string;
  generalNoteText: string;
  pageNotes: Array<{ pageNumber: number; text: string }>;
  vocab: ExtractedVocabItem[];
}

/**
 * Compiles a student-safe lesson summary for a session.
 * STRICT PRIVACY: Private Notes (`::private::`) are ALWAYS excluded.
 */
export async function compilePublicLessonSummary(
  bookId: string,
  bookTitle: string,
  session: LessonSession,
  teacherName = ''
): Promise<CompiledLessonSummary> {
  const all = await listNotesForBook(bookId);
  const publicToken = `::${session.id}::teaching::`;
  const publicNotes: SmartNoteRecord[] = all.filter(
    n => n.id.includes(publicToken) && !n.id.includes('::private::')
  );

  const general = publicNotes.find(n => n.scope === 'lesson');
  const pageNotes = publicNotes
    .filter(n => n.scope === 'page' && typeof n.pageNumber === 'number' && n.plainText.trim())
    .sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0))
    .map(n => ({ pageNumber: n.pageNumber!, text: htmlToPlainText(n.html) }));

  const vocab = extractVocabFromNotes(publicNotes);
  const dateLabel = new Date(session.updatedAt || Date.now()).toLocaleDateString('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric'
  });

  return {
    bookTitle: bookTitle || 'Giáo trình tiếng Anh',
    sessionTitle: session.title || 'Buổi học',
    studentName: session.studentName || 'Học viên',
    dateLabel,
    teacherName: teacherName.trim(),
    generalNoteText: general ? htmlToPlainText(general.html) : '',
    pageNotes,
    vocab
  };
}

export function buildLessonMarkdown(s: CompiledLessonSummary, opts: LessonExportOptions): string {
  const lines: string[] = [`# ${s.bookTitle} — ${s.sessionTitle}`, ''];
  if (opts.includeStudentName) lines.push(`- **Học viên:** ${s.studentName}`);
  if (opts.includeTeacherName && opts.teacherName) lines.push(`- **Giáo viên:** ${opts.teacherName}`);
  lines.push(`- **Ngày học:** ${s.dateLabel}`, '');

  if (opts.includeGeneralNotes && s.generalNoteText) {
    lines.push('## Nội dung buổi học', '', s.generalNoteText, '');
  }
  if (opts.includeVocab && s.vocab.length) {
    lines.push('## Từ vựng trọng tâm', '');
    s.vocab.forEach(v => {
      lines.push(`- **${v.word}** ${v.ipa}${v.meaning ? ` — ${v.meaning}` : ''}`);
    });
    lines.push('');
  }
  if (opts.includePageNotes && s.pageNotes.length) {
    lines.push('## Ghi chú theo trang sách', '');
    s.pageNotes.forEach(p => {
      lines.push(`### Trang ${p.pageNumber}`, '', p.text, '');
    });
  }
  return lines.join('\n').trim() + '\n';
}

export function buildVocabOnlyText(s: CompiledLessonSummary): string {
  if (!s.vocab.length) return 'Chưa có từ vựng nào trong buổi học này.';
  return s.vocab
    .map((v, i) => `${i + 1}. ${v.word} ${v.ipa}${v.meaning ? ` — ${v.meaning}` : ''}`)
    .join('\n');
}

export function buildPrintableLessonHtml(s: CompiledLessonSummary, opts: LessonExportOptions): string {
  const meta: string[] = [];
  if (opts.includeStudentName) meta.push(`<strong>Học viên:</strong> ${escapeHtml(s.studentName)}`);
  if (opts.includeTeacherName && opts.teacherName) meta.push(`<strong>Giáo viên:</strong> ${escapeHtml(opts.teacherName)}`);
  meta.push(`<strong>Ngày học:</strong> ${escapeHtml(s.dateLabel)}`);

  const vocabHtml = opts.includeVocab && s.vocab.length
    ? `<h2>Từ vựng trọng tâm</h2><ul>${s.vocab.map(v => `<li><strong>${escapeHtml(v.word)}</strong> <span style="color:#475569">${escapeHtml(v.ipa)}</span>${v.meaning ? ` — ${escapeHtml(v.meaning)}` : ''}</li>`).join('')}</ul>`
    : '';

  const generalHtml = opts.includeGeneralNotes && s.generalNoteText
    ? `<h2>Nội dung buổi học</h2><pre style="white-space:pre-wrap;font-family:inherit;margin:0">${escapeHtml(s.generalNoteText)}</pre>`
    : '';

  const pagesHtml = opts.includePageNotes && s.pageNotes.length
    ? `<h2>Ghi chú theo trang</h2>${s.pageNotes.map(p => `<h3>Trang ${p.pageNumber}</h3><pre style="white-space:pre-wrap;font-family:inherit;margin:0">${escapeHtml(p.text)}</pre>`).join('')}`
    : '';

  return `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><title>${escapeHtml(s.bookTitle)} - ${escapeHtml(s.sessionTitle)}</title>
<style>body{font-family:'Inter','Be Vietnam Pro',Arial,sans-serif;color:#172033;max-width:780px;margin:32px auto;padding:0 24px;line-height:1.6}h1{color:#2563EB;margin-bottom:6px}h2{border-bottom:1px solid #E2E8F0;padding-bottom:4px;margin-top:24px;color:#0F766E}ul{padding-left:20px}.meta{color:#64748B;font-size:14px;margin-bottom:20px}</style>
</head><body><h1>${escapeHtml(s.bookTitle)} — ${escapeHtml(s.sessionTitle)}</h1><div class="meta">${meta.join(' &nbsp;|&nbsp; ')}</div>${generalHtml}${vocabHtml}${pagesHtml}</body></html>`;
}
