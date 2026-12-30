import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { doc, setDoc, getDocFromServer, terminate, updateDoc, serverTimestamp, deleteDoc } from 'firebase/firestore';
import { db, sample, user } from './session.mjs';

const { saveBookToDB, loadBookById, loadAllBooksFromDB, clearAllBooksDB } = await import('../src/services/dbService.ts');
const { syncBookToCloud, hydrateBookFromCloud, subscribeToCloudBooks, stopCloudBooksSubscription } =
  await import('../src/services/firebase/firebaseSyncService.ts');
const { ensureEmailLibraryDoc } = await import('../src/services/firebase/firebaseLibraryPath.ts');
const { syncAllLocalBooksToCloud } = await import('../src/services/firebase/firebaseBatchSync.ts');
const { editAudio } = await import('../src/services/bookEditor.ts');
const { appState } = await import('../src/state/appState.ts');
const { submitBatchAudioToBook } = await import('../src/components/batchMedia/batchMediaSubmit.ts');
const { getBatchAudioQueue } = await import('../src/components/batchMedia/batchMediaQueue.ts');
const { bookSummary } = await import('../src/services/bookIntegrity.ts');

const id = 'book_' + crypto.randomUUID();
const book = sample(id);
const ref = doc(db, 'libraries', user.email, 'books', id);
const remote = async () => (await getDocFromServer(ref)).data();
after(async () => { stopCloudBooksSubscription(); await terminate(db); });

test('two-device round trip using project Firestore rules', {timeout: 30000}, async t => {
  await ensureEmailLibraryDoc(user.uid, user.email);
  await saveBookToDB(book);
  await syncBookToCloud(book);
  assert.equal((await remote()).syncStatus, 'synced');
  await t.test('fresh device receives a summary and push-all leaves original intact', async () => {
    await clearAllBooksDB();
    await new Promise(resolve => subscribeToCloudBooks(user.email, () => {}, resolve));
    stopCloudBooksSubscription();
    assert.equal((await loadBookById(id)).summaryOnly, true);
    assert.equal(await syncAllLocalBooksToCloud(), 0);
    const full = await hydrateBookFromCloud(id);
    assert.deepEqual(full.pages, book.pages);
    assert.equal(full.audioTracks[0].url, book.audioTracks[0].url);
    assert.equal(full.category, 'exercise');
  });

  await t.test('add audio after a reload without opening the book', async () => {
    appState.set('allBooks', await loadAllBooksFromDB(false));
    assert.equal(appState.get('allBooks').find(b => b.id === id).audioTracks[0].url, '');
    globalThis.FileReader = class {
      readAsDataURL() { this.result = 'data:audio/mpeg;base64,BBBB'; this.onload(); }
    };
    document.getElementById = key => key === 'batch-target-book-select' ? {value: id} : null;
    getBatchAudioQueue().push({name: 'two.mp3', file: new File(['demo'], 'two.mp3'), size: 4});
    await submitBatchAudioToBook(() => {}, () => {});
    const edited = await loadBookById(id);
    await syncBookToCloud(edited);
    const full = await hydrateBookFromCloud(id);
    assert.deepEqual(full.audioTracks.map(track => track.url), [book.audioTracks[0].url, 'data:audio/mpeg;base64,BBBB']);
    assert.deepEqual(full.pages, book.pages);
  });

  await t.test('deletion requires an explicit track id and preserves its sibling', async () => {
    const edited = await editAudio(id, {remove:'first'});
    await syncBookToCloud(edited);
    const full = await hydrateBookFromCloud(id);
    assert.equal(full.audioTracks.length, 1);
    assert.equal(full.audioTracks[0].name, 'two.mp3');
  });

  await t.test('reject stale device and partial records before upload', async () => {
    const before = await remote();
    await assert.rejects(syncBookToCloud(bookSummary(book)));
    await assert.rejects(syncBookToCloud({...book, cloudRevision:10, lastModified:before.lastModified + 100}));
    assert.deepEqual(await remote(), before);
  });

  await t.test('unexpected removals abort before touching metadata or audio', async () => {
    const before = await remote();
    const local = await loadBookById(id);
    await assert.rejects(syncBookToCloud({...local, audioTracks: [], lastModified: local.lastModified + 1}),
      /chưa được tải/);
    assert.deepEqual(await remote(), before);
  });

  await t.test('interrupted upload resumes after a restart with a newer local change', async () => {
    const prior = await loadBookById(id);
    const pendingRevision = prior.lastModified + 1;
    await updateDoc(ref, {syncStatus:'syncing', lastModified:pendingRevision, updatedAt:serverTimestamp()});
    const next = {...prior, lastModified: pendingRevision + 1, pendingRevision, title: 'Resumed'};
    await saveBookToDB(next);
    await syncBookToCloud(next);
    assert.equal((await remote()).syncStatus, 'synced');
    assert.equal((await hydrateBookFromCloud(id)).title, 'Resumed');
  });

  await t.test('one page on a fresh device hydrates the page, never its thumbnail', async () => {
    const single = {...sample('single_' + id), totalPages:1, pages:['original'], audioTracks:[]};
    await saveBookToDB(single);
    await syncBookToCloud(single);
    await clearAllBooksDB();
    await new Promise(resolve => subscribeToCloudBooks(user.email, () => {}, resolve));
    stopCloudBooksSubscription();
    assert.equal(await syncAllLocalBooksToCloud(), 0);
    const full = await hydrateBookFromCloud(single.id);
    assert.deepEqual(full.pages, ['original']);
    await hydrateBookFromCloud(id);
  });

  await t.test('adding to a summary-only book hydrates existing audio before editing', async () => {
    const extra = sample('extra_' + id);
    await saveBookToDB(extra);
    await syncBookToCloud(extra);
    await clearAllBooksDB();
    await new Promise(resolve => subscribeToCloudBooks(user.email, () => {}, resolve));
    stopCloudBooksSubscription();
    const added = await editAudio(extra.id, {add:[{id:'second', name:'two', url:'data:audio/mpeg;base64,BBBB'}]});
    await syncBookToCloud(added);
    const restored = await hydrateBookFromCloud(extra.id);
    assert.deepEqual(restored.audioTracks.map(a => a.id), ['first', 'second']);
    assert.deepEqual(restored.pages, extra.pages);
    await hydrateBookFromCloud(id);
  });

  await t.test('incomplete downloads do not replace the previous full local copy', async () => {
    const prior = await loadBookById(id);
    const track = prior.audioTracks[0];
    const chunk = doc(ref, 'audioTracks', track.id, 'chunks', 'chunk_0');
    const data = (await getDocFromServer(chunk)).data();
    await deleteDoc(chunk);
    await assert.rejects(hydrateBookFromCloud(id));
    assert.deepEqual(await loadBookById(id), prior);
    await setDoc(chunk, {...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp()});
    await updateDoc(ref, {syncStatus:'syncing', updatedAt:serverTimestamp()});
    await assert.rejects(hydrateBookFromCloud(id));
    await deleteDoc(doc(ref, 'pages', 'page_5_p0'));
    await updateDoc(ref, {syncStatus:'synced', updatedAt:serverTimestamp()});
    await assert.rejects(hydrateBookFromCloud(id), /Thiếu trang/);
    assert.deepEqual(await loadBookById(id), prior);
  });
});
