import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auth, user } from './session.mjs';

const sessMap = new Map();
globalThis.sessionStorage = {
  getItem: (k) => (sessMap.has(k) ? sessMap.get(k) : null),
  setItem: (k, v) => sessMap.set(k, String(v)),
  removeItem: (k) => sessMap.delete(k),
  clear: () => sessMap.clear()
};

const { saveSmartNote, loadSmartNote, makeNoteId } = await import('../src/services/notes/notesDbService.ts');
const { saveEmergencyDraft, loadEmergencyDraft, clearEmergencyDraft } = await import('../src/services/notes/notesDraftRecovery.ts');
const { createLessonSession, saveStudent } = await import('../src/services/lessons/lessonDbService.ts');
const { makeSessionNoteId, listNotesForBook, copyPublicSessionNotes } = await import('../src/services/notes/notesQueryService.ts');
const {
  buildNotesUpdatePayload, buildPageUpdatePayload, buildClearStagePayload
} = await import('../src/services/lessons/studentViewChannel.ts');

test('Phase 2.5: Serialized concurrent writes preserve latest revision cleanly', async () => {
  const noteId = makeNoteId('race-book', 'lesson');
  const p1 = saveSmartNote({ id: noteId, bookId: 'race-book', scope: 'lesson', html: '<div>Step 1</div>' });
  const p2 = saveSmartNote({ id: noteId, bookId: 'race-book', scope: 'lesson', html: '<div>Step 2 latest</div>' });
  await Promise.all([p1, p2]);
  const final = await loadSmartNote(noteId);
  assert.equal(final.plainText, 'Step 2 latest');
  assert.equal(final.version, 2);
});

test('Phase 2.5: Emergency draft recovery survives crash/reload and clears on success', () => {
  const draft = { noteId: 'b1::s1::teaching::lesson', bookId: 'b1', sessionId: 's1', html: '<div>Unsaved draft</div>', savedAt: Date.now() };
  saveEmergencyDraft(draft);
  const loaded = loadEmergencyDraft(draft.noteId);
  assert.ok(loaded);
  assert.equal(loaded.html, '<div>Unsaved draft</div>');
  clearEmergencyDraft(draft.noteId);
  assert.equal(loadEmergencyDraft(draft.noteId), null);
});

test('Phase 2.5: Two concurrent Student View channels stay completely isolated and granular', () => {
  const msgA = buildPageUpdatePayload({ channelId: 'win_A', bookTitle: 'Book A', pageNumber: 1, totalPages: 10, pageImages: ['imgA'] });
  const msgB = buildNotesUpdatePayload({ channelId: 'win_B', publicNotesHtml: '<div>Notes B</div>', showNotes: true });
  const clearA = buildClearStagePayload('win_A');

  assert.equal(msgA.channelId, 'win_A');
  assert.equal(msgA.type, 'PAGE_UPDATE');
  assert.equal(msgB.channelId, 'win_B');
  assert.equal(msgB.type, 'NOTES_UPDATE');
  assert.equal('pageImages' in msgB, false);
  assert.equal(clearA.type, 'CLEAR_STAGE');
  assert.equal(clearA.channelId, 'win_A');
});

test('Phase 2.5: Duplicate session copies ONLY public Teaching Notes and never Private Notes', async () => {
  const stu = await saveStudent('Lan Anh');
  const src = await createLessonSession({ bookId: 'dup-book', studentId: stu.id, studentName: stu.name, title: 'Lesson 1' });
  const dst = await createLessonSession({ bookId: 'dup-book', studentId: stu.id, studentName: stu.name, title: 'Lesson 1 (Copy)' });

  const pubId = makeSessionNoteId({ bookId: 'dup-book', sessionId: src.id, visibility: 'teaching', scope: 'lesson' });
  const prvId = makeSessionNoteId({ bookId: 'dup-book', sessionId: src.id, visibility: 'private', scope: 'lesson' });

  await saveSmartNote({ id: pubId, bookId: 'dup-book', scope: 'lesson', html: '<div>Public vocab</div>' });
  await saveSmartNote({ id: prvId, bookId: 'dup-book', scope: 'lesson', html: '<div>PRIVATE_ONLY_FEEDBACK</div>' });

  const copied = await copyPublicSessionNotes('dup-book', src.id, dst.id);
  assert.equal(copied, 1);

  const all = await listNotesForBook('dup-book');
  const dstNotes = all.filter(n => n.id.includes(`::${dst.id}::`));
  assert.equal(dstNotes.length, 1);
  assert.match(dstNotes[0].plainText, /Public vocab/);
  assert.ok(!dstNotes.some(n => n.plainText.includes('PRIVATE_ONLY_FEEDBACK')));
});

test('Phase 2.5: Emergency draft respects session account boundary', () => {
  try {
    auth.currentUser = { ...user, uid: 'evil', email: 'evil@example.test' };
    assert.equal(loadEmergencyDraft('b1::s1::teaching::lesson'), null);
  } finally {
    auth.currentUser = user;
  }
});
