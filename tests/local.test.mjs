import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auth, sample, user } from './session.mjs';
const { bookSummary, completeBook, joinParts, normalizeCategory } = await import('../src/services/bookIntegrity.ts');
const { saveBookToDB, loadBookById, loadAllBooksFromDB, storeCloudSummary } = await import('../src/services/dbService.ts');
const { libraryDatabaseName, scopedNotesKey } = await import('../src/services/librarySession.ts');
const { syncBookToCloud } = await import('../src/services/firebase/firebaseSyncService.ts');
const { syncAllLocalBooksToCloud } = await import('../src/services/firebase/firebaseBatchSync.ts');

test('one-page originals are distinct from cover-only rows', () => {
  const book = {...sample(), totalPages: 1, pages: ['small']};
  assert.ok(completeBook(book));
  assert.ok(!completeBook(bookSummary(book)));
  assert.ok(!completeBook({...book, fullContent: false}));
});

test('partial pages and dummy tracks are rejected before any write', async () => {
  const book = sample();
  for (const patch of [{pages: ['cover']}, {pages: new Array(6)}, {audioTracks: [{url: ''}]},
    {audioTracks: [...book.audioTracks, ...book.audioTracks]}, {summaryOnly: true}]) {
    await assert.rejects(syncBookToCloud({...book, ...patch}), /chưa đủ/);
  }
});

test('missing, duplicate and gapped parts fail closed', () => {
  const a = {index: 0, value: 'a'}, b = {index: 1, value: 'b'};
  assert.equal(joinParts([b,a], 2), 'ab');
  for (const data of [[a], [a,a], [b,b]]) assert.throws(() => joinParts(data, 2));
});

test('legacy category maps to textbook while exercise and reference survive', () => {
  assert.deepEqual(['general', 'exercise', 'reference'].map(normalizeCategory),
    ['textbook', 'exercise', 'reference']);
});

test('manual sync ignores a cloud-only listing even if it has a cover', async () => {
  await storeCloudSummary({...sample('cover'), cloudRevision: 10});
  assert.equal(await syncAllLocalBooksToCloud(), 0);
  assert.deepEqual((await loadBookById('cover')).pages, []);
});

test('late cloud summaries cannot erase offline edits', async () => {
  const edited = {...sample('local'), lastModified: 20, cloudRevision: 10};
  await saveBookToDB(edited);
  await storeCloudSummary({...edited, lastModified: 11, cloudRevision: 11, audioTracks: []});
  assert.deepEqual(await loadBookById('local'), edited);
  assert.ok((await loadAllBooksFromDB()).every(row => row.summaryOnly));
});

test('logout or switching user invalidates the entire outstanding session', async () => {
  assert.notEqual(libraryDatabaseName(), 'Biblio3D_TutorFlow_DB');
  try {
    for (const other of [null, {...user, uid:'bob', email:'bob@example.test'}, {...user, email:'new@example.test'}]) {
      auth.currentUser = other;
      assert.throws(scopedNotesKey);
      await assert.rejects(loadBookById('local'), /Tài khoản/);
      await assert.rejects(syncAllLocalBooksToCloud(), /Tài khoản/);
      await assert.rejects(syncBookToCloud(sample()), /Tài khoản/);
    }
  } finally { auth.currentUser = user; }
});

test('switching accounts mid-transaction cancels pending edits', async () => {
  const before = await loadBookById('local');
  const pending = saveBookToDB({...before, title: 'pending'});
  auth.currentUser = {...user, uid:'other'};
  try { await assert.rejects(pending, /Tài khoản/); }
  finally { auth.currentUser = user; }
  assert.deepEqual(await loadBookById('local'), before);
});

test('unowned books in the legacy database stay outside account sync', async () => {
  const name = 'Biblio3D_TutorFlow_DB';
  await new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 2);
    req.onupgradeneeded = () => req.result.createObjectStore('books', {keyPath:'id'});
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction('books','readwrite');
      tx.objectStore('books').put(sample('unowned'));
      tx.oncomplete = () => { req.result.close(); resolve(); };
    };
  });
  assert.equal(await loadBookById('unowned'), null);
  assert.ok(!(await loadAllBooksFromDB()).some(b => b.id === 'unowned'));
});
