import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auth, user } from './session.mjs';

const {
  archiveLessonSession,
  createLessonSession,
  duplicateLessonSession,
  getOrCreateActiveSession,
  listSessionsForBook,
  listStudents,
  saveStudent
} = await import('../src/services/lessons/lessonDbService.ts');
const { buildSafeStudentPayload } = await import('../src/services/lessons/studentViewChannel.ts');
const { saveSmartNote, loadSmartNote } = await import('../src/services/notes/notesDbService.ts');
const {
  extractVocabFromNotes,
  listNotesForBook,
  makeSessionNoteId
} = await import('../src/services/notes/notesQueryService.ts');

test('Quick Session auto-creates without forcing student details', async () => {
  const quick = await getOrCreateActiveSession('book-quick');
  assert.ok(quick.id);
  assert.equal(quick.isQuickSession, true);
  assert.equal(quick.studentName, 'Quick Session');
  const again = await getOrCreateActiveSession('book-quick');
  assert.equal(again.id, quick.id);
});

test('Multiple students on the same book have isolated Lesson and Page notes', async () => {
  const stuA = await saveStudent('Hoàng Yến', 'B1+');
  const stuB = await saveStudent('Minh Khang', 'A2');
  const students = await listStudents();
  assert.ok(students.some(s => s.id === stuA.id));
  assert.ok(students.some(s => s.id === stuB.id));

  const sesA = await createLessonSession({ bookId: 'shared-book', studentId: stuA.id, studentName: stuA.name, title: 'Lesson 12' });
  const sesB = await createLessonSession({ bookId: 'shared-book', studentId: stuB.id, studentName: stuB.name, title: 'Lesson 1' });

  const idA = makeSessionNoteId({ bookId: 'shared-book', sessionId: sesA.id, visibility: 'teaching', scope: 'page', pageNumber: 24 });
  const idB = makeSessionNoteId({ bookId: 'shared-book', sessionId: sesB.id, visibility: 'teaching', scope: 'page', pageNumber: 24 });

  await saveSmartNote({ id: idA, bookId: 'shared-book', scope: 'page', pageNumber: 24, html: '<div>achieve /əˈtʃiːv/ (v) — đạt được</div>' });
  await saveSmartNote({ id: idB, bookId: 'shared-book', scope: 'page', pageNumber: 24, html: '<div>apple /ˈæp.əl/ (n) — quả táo</div>' });

  assert.match((await loadSmartNote(idA)).plainText, /achieve/);
  assert.match((await loadSmartNote(idB)).plainText, /apple/);

  // Duplicate & archive session
  const dup = await duplicateLessonSession(sesA);
  assert.match(dup.title, /Bản sao/);
  await archiveLessonSession(dup, true);
  const active = await listSessionsForBook('shared-book', false);
  assert.ok(!active.some(s => s.id === dup.id));
});

test('Private Notes are isolated from public Vocabulary extraction and Student View payload', async () => {
  const ses = await getOrCreateActiveSession('book-privacy');
  const pubId = makeSessionNoteId({ bookId: 'book-privacy', sessionId: ses.id, visibility: 'teaching', scope: 'lesson' });
  const prvId = makeSessionNoteId({ bookId: 'book-privacy', sessionId: ses.id, visibility: 'private', scope: 'lesson' });

  await saveSmartNote({
    id: pubId,
    bookId: 'book-privacy',
    scope: 'lesson',
    html: '<div>resilient /rɪˈzɪliənt/ (adj) — kiên cường</div>'
  });
  await saveSmartNote({
    id: prvId,
    bookId: 'book-privacy',
    scope: 'lesson',
    html: '<div>SECRET_EVAL: Học viên hay phát âm sai âm /θ/</div>'
  });

  const allNotes = await listNotesForBook('book-privacy');
  const vocab = extractVocabFromNotes(allNotes);
  assert.equal(vocab.length, 1);
  assert.equal(vocab[0].word, 'resilient');
  assert.ok(!JSON.stringify(vocab).includes('SECRET_EVAL'));

  const payload = buildSafeStudentPayload({
    bookTitle: 'Navigate B1+',
    pageNumber: 24,
    totalPages: 156,
    pageImages: ['data:image/jpeg;base64,AAA'],
    publicNotesHtml: '<div>Public Note <script>alert(1)</script></div>',
    showNotes: true
  });
  assert.equal(payload.type, 'SYNC_STATE');
  assert.ok(!payload.publicNotesHtml.includes('<script'));
  assert.equal('privateNotes' in payload, false);
  assert.equal('studentName' in payload, false);
});

test('Switching accounts invalidates Lesson Sessions reads and writes', async () => {
  try {
    auth.currentUser = { ...user, uid: 'other', email: 'other@example.test' };
    await assert.rejects(listStudents(), /Tài khoản/);
    await assert.rejects(listSessionsForBook('shared-book'), /Tài khoản/);
  } finally {
    auth.currentUser = user;
  }
});
