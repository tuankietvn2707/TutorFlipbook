import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auth, user } from './session.mjs';

const { createLessonSession } = await import('../src/services/lessons/lessonDbService.ts');
const { saveSmartNote } = await import('../src/services/notes/notesDbService.ts');
const { makeSessionNoteId } = await import('../src/services/notes/notesQueryService.ts');
const {
  buildLessonMarkdown,
  buildPrintableLessonHtml,
  buildVocabOnlyText,
  compilePublicLessonSummary
} = await import('../src/services/export/lessonExportBuilder.ts');
const { syncSmartNoteToCloud } = await import('../src/services/firebase/firebaseStudioSync.ts');

test('Phase 5: End Lesson export strictly excludes Private Notes and preserves Vietnamese + IPA', async () => {
  const ses = await createLessonSession({ bookId: 'exp-book', studentName: 'Hoàng Yến', title: 'Lesson 12' });
  const genId = makeSessionNoteId({ bookId: 'exp-book', sessionId: ses.id, visibility: 'teaching', scope: 'lesson' });
  const pageId = makeSessionNoteId({ bookId: 'exp-book', sessionId: ses.id, visibility: 'teaching', scope: 'page', pageNumber: 24 });
  const prvId = makeSessionNoteId({ bookId: 'exp-book', sessionId: ses.id, visibility: 'private', scope: 'lesson' });

  await saveSmartNote({ id: genId, bookId: 'exp-book', scope: 'lesson', html: '<div>achieve /əˈtʃiːv/ (v) — đạt được</div>' });
  await saveSmartNote({ id: pageId, bookId: 'exp-book', scope: 'page', pageNumber: 24, html: '<div>Grammar: S + have/has + V3</div>' });
  await saveSmartNote({ id: prvId, bookId: 'exp-book', scope: 'lesson', html: '<div>CONFIDENTIAL_TEACHER_EVAL: Cần luyện âm /θ/</div>' });

  const summary = await compilePublicLessonSummary('exp-book', 'Navigate B1+', ses, 'Cô Lan');
  assert.equal(summary.vocab.length, 1);
  assert.equal(summary.vocab[0].word, 'achieve');
  assert.equal(summary.pageNotes.length, 1);
  assert.equal(summary.pageNotes[0].pageNumber, 24);

  const opts = {
    includeStudentName: true,
    includeTeacherName: true,
    teacherName: 'Cô Lan',
    includeGeneralNotes: true,
    includePageNotes: true,
    includeVocab: true
  };
  const md = buildLessonMarkdown(summary, opts);
  const html = buildPrintableLessonHtml(summary, opts);
  const vocabTxt = buildVocabOnlyText(summary);

  assert.match(md, /Navigate B1\+/);
  assert.match(md, /Hoàng Yến/);
  assert.match(md, /achieve.*\/əˈtʃiːv\/.*đạt được/);
  assert.match(md, /Trang 24/);
  assert.ok(!md.includes('CONFIDENTIAL_TEACHER_EVAL'));
  assert.ok(!html.includes('CONFIDENTIAL_TEACHER_EVAL'));
  assert.ok(!vocabTxt.includes('CONFIDENTIAL_TEACHER_EVAL'));
  assert.match(html, /achieve.*\/əˈtʃiːv\//);
  assert.match(vocabTxt, /1\. achieve \/əˈtʃiːv\/ — đạt được/);
});

test('Phase 5: Studio Cloud Sync enforces session isolation on account change', async () => {
  try {
    auth.currentUser = { ...user, uid: 'other', email: 'other@example.test' };
    await assert.rejects(
      syncSmartNoteToCloud({
        id: 'n1', bookId: 'b1', scope: 'lesson', html: '<div>x</div>',
        plainText: 'x', updatedAt: 10, version: 1
      }),
      /Tài khoản/
    );
  } finally {
    auth.currentUser = user;
  }
});
