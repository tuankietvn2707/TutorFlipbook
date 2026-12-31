import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auth, user } from './session.mjs';

const storageMap = new Map();
globalThis.localStorage = {
  getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
  setItem: (k, v) => storageMap.set(k, String(v)),
  removeItem: (k) => storageMap.delete(k),
  clear: () => storageMap.clear()
};

const { scopedNotesKey } = await import('../src/services/librarySession.ts');
const { sanitizeNoteHtml, htmlToPlainText, plainTextToSafeHtml } = await import('../src/services/notes/notesSanitizer.ts');
const {
  saveSmartNote,
  loadSmartNote,
  listNoteVersions,
  makeNoteId,
  saveCustomTemplate,
  listCustomTemplates,
  deleteCustomTemplate,
  saveNotesLayoutPrefs,
  loadNotesLayoutPrefs
} = await import('../src/services/notes/notesDbService.ts');
const { loadOrMigrateBookLessonNote } = await import('../src/services/notes/notesMigration.ts');
const { pushRecentIpa } = await import('../src/services/notes/ipaData.ts');
const { BUILT_IN_TEMPLATES } = await import('../src/services/notes/notesTemplates.ts');

test('Smart Notes preserves Vietnamese diacritics and IPA symbols through IndexedDB', async () => {
  const noteId = makeNoteId('book-vi-ipa', 'lesson');
  const html = '<div><strong style="color: #2563EB;">achieve</strong> /əˈtʃiːv/ — đạt được mục tiêu tiếng Việt</div>';
  await saveSmartNote({ id: noteId, bookId: 'book-vi-ipa', scope: 'lesson', html });
  const loaded = await loadSmartNote(noteId);
  assert.ok(loaded);
  assert.match(loaded.plainText, /achieve \/əˈtʃiːv\/ — đạt được mục tiêu tiếng Việt/);
  assert.equal(loaded.version, 1);
});

test('Sanitizer strips scripts and event handlers while preserving teaching HTML', () => {
  const dirty = '<div onclick="alert(1)"><script>evil()</script><span style="color:#DC2626">✗ Sai</span></div>';
  const clean = sanitizeNoteHtml(dirty);
  assert.ok(!clean.includes('<script'));
  assert.ok(!clean.includes('onclick'));
  assert.match(clean, /✗ Sai/);
  assert.equal(htmlToPlainText(plainTextToSafeHtml('Dòng 1\nDòng 2')), 'Dòng 1\nDòng 2');
});

test('Legacy localStorage migration is safe, idempotent, and account-scoped', async () => {
  const key = scopedNotesKey('legacy-book');
  localStorage.setItem(key, '• Từ mới: resilient /rɪˈzɪliənt/ — kiên cường');
  // Unowned key must NOT be pulled into signed-in account
  localStorage.setItem('biblio_lesson_notes_legacy-book', 'UNOWNED_DATA');

  const first = await loadOrMigrateBookLessonNote('legacy-book');
  assert.ok(first);
  assert.equal(first.migratedFromLegacy, true);
  assert.match(first.plainText, /resilient \/rɪˈzɪliənt\//);
  assert.ok(!first.plainText.includes('UNOWNED_DATA'));
  // Original backup remains intact
  assert.ok(localStorage.getItem(key));

  // Re-running migration does not duplicate or bump version
  const second = await loadOrMigrateBookLessonNote('legacy-book');
  assert.equal(second.version, first.version);
});

test('Version history creates backup before clear and allows restore', async () => {
  const noteId = makeNoteId('book-clear', 'lesson');
  await saveSmartNote({ id: noteId, bookId: 'book-clear', scope: 'lesson', html: '<div>Nội dung quan trọng</div>' });
  await saveSmartNote({ id: noteId, bookId: 'book-clear', scope: 'lesson', html: '' }, 'clear_backup');

  const current = await loadSmartNote(noteId);
  assert.equal(current.plainText, '');

  const versions = await listNoteVersions(noteId);
  assert.equal(versions.length, 1);
  assert.equal(versions[0].reason, 'clear_backup');
  assert.equal(versions[0].plainText, 'Nội dung quan trọng');
});

test('Custom templates, layout prefs, built-in templates and recent IPA persist properly', async () => {
  assert.equal(BUILT_IN_TEMPLATES.length, 7);
  await saveCustomTemplate({ id: 'tpl-ielts', name: 'IELTS Band 8', slashCommand: '/ielts', icon: 'file-text', html: '<div>Band 8</div>' });
  const tpls = await listCustomTemplates();
  assert.equal(tpls.length, 1);
  assert.equal(tpls[0].slashCommand, '/ielts');
  await deleteCustomTemplate('tpl-ielts');
  assert.equal((await listCustomTemplates()).length, 0);

  const prefs = await loadNotesLayoutPrefs();
  prefs.mode = 'floating';
  prefs.fontSize = 24;
  prefs.recentIpa = pushRecentIpa(prefs.recentIpa, 'tʃ');
  await saveNotesLayoutPrefs(prefs);
  const reloaded = await loadNotesLayoutPrefs();
  assert.equal(reloaded.mode, 'floating');
  assert.equal(reloaded.fontSize, 24);
  assert.equal(reloaded.recentIpa[0], 'tʃ');
});

test('Switching accounts invalidates Smart Notes reads and writes immediately', async () => {
  const noteId = makeNoteId('book-iso', 'lesson');
  try {
    auth.currentUser = { ...user, uid: 'bob', email: 'bob@example.test' };
    await assert.rejects(loadSmartNote(noteId), /Tài khoản/);
    await assert.rejects(
      saveSmartNote({ id: noteId, bookId: 'book-iso', scope: 'lesson', html: '<div>cross</div>' }),
      /Tài khoản/
    );
  } finally {
    auth.currentUser = user;
  }
});
