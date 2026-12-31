import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { deleteDoc, doc, terminate } from 'firebase/firestore';
import { db, user } from './session.mjs';

after(async () => { await terminate(db); });

const { loadSmartNote, saveSmartNote } = await import('../src/services/notes/notesDbService.ts');
const { loadPageAnnotations, savePageAnnotations } = await import('../src/services/annotation/annotationDbService.ts');
const { pullStudioNotesFromCloud, syncSmartNoteToCloud } = await import('../src/services/firebase/firebaseStudioSync.ts');
const { pullPageAnnotationFromCloud, syncPageAnnotationToCloud } = await import('../src/services/firebase/firebaseStudioAnnotationSync.ts');
const { canonicalToDocId } = await import('../src/services/firebase/studioChunkCodec.ts');

async function clearStore(dbName, storeName) {
  await new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName);
    req.onsuccess = () => {
      const idb = req.result;
      if (!idb.objectStoreNames.contains(storeName)) { idb.close(); return resolve(); }
      const tx = idb.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).clear();
      tx.oncomplete = () => { idb.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
    req.onerror = () => reject(req.error);
  });
}

const { libraryNotesDatabaseName, libraryAnnotationsDatabaseName } = await import('../src/services/librarySession.ts');

test('P0.1 Cloud: Smart Note canonical ID survives push -> empty Device B -> pull -> loadSmartNote(originalId)', async () => {
  const canonicalId = 'auditbook::auditlesson::teaching::page::3';
  const saved = await saveSmartNote({
    id: canonicalId,
    bookId: 'auditbook',
    sessionId: 'auditlesson',
    visibility: 'teaching',
    scope: 'page',
    pageNumber: 3,
    html: '<div>achieve /əˈtʃiːv/ — đạt được mục tiêu</div>'
  });

  const pushRes = await syncSmartNoteToCloud(saved);
  assert.equal(pushRes.status, 'synced');

  // Simulate empty Device B IndexedDB
  await clearStore(libraryNotesDatabaseName(), 'notes');
  assert.equal(await loadSmartNote(canonicalId), null);

  const pullRes = await pullStudioNotesFromCloud('auditbook');
  assert.equal(pullRes.failed, 0);
  assert.ok(pullRes.updated >= 1);

  const restored = await loadSmartNote(canonicalId);
  assert.ok(restored, 'Canonical ID must be found after cloud pull');
  assert.equal(restored.id, canonicalId);
  assert.equal(restored.visibility, 'teaching');
  assert.equal(restored.pageNumber, 3);
  assert.match(restored.plainText, /achieve \/əˈtʃiːv\/ — đạt được mục tiêu/);
});

test('P0.2 Cloud: 30,000-point (~600KB) annotation round-trips through Firestore chunks without truncation', async () => {
  const points = [];
  for (let i = 0; i < 30000; i++) {
    points.push({ x: Number(((i % 1000) / 1000).toFixed(4)), y: Number(((i % 500) / 500).toFixed(4)) });
  }
  const objects = [{ id: 'huge-30k', kind: 'pencil', color: '#DC2626', width: 3, points }];
  const saved = await savePageAnnotations('bigbook', 'bigses', 2, objects);

  const pushRes = await syncPageAnnotationToCloud(saved);
  assert.equal(pushRes.status, 'synced');

  // Clear local IndexedDB (Device B)
  await clearStore(libraryAnnotationsDatabaseName(), 'page_annotations');
  assert.equal(await loadPageAnnotations('bigbook', 'bigses', 2), null);

  const pulled = await pullPageAnnotationFromCloud('bigbook', 'bigses', 2);
  assert.equal(pulled, true);

  const restored = await loadPageAnnotations('bigbook', 'bigses', 2);
  assert.ok(restored);
  assert.equal(restored.objects[0].points.length, 30000);
});

test('P0.2 Cloud: Missing chunk fails closed and keeps existing good local annotation', async () => {
  const goodLocal = await savePageAnnotations('corruptbook', 'ses1', 0, [{ id: 'good', kind: 'pencil', color: '#000', width: 2, points: [{ x: 0.1, y: 0.1 }] }]);
  const bigPoints = Array.from({ length: 20000 }, (_, i) => ({ x: (i % 100) / 100, y: 0.5 }));
  const remoteRec = { ...goodLocal, objects: [{ id: 'remote-big', kind: 'pencil', color: '#000', width: 2, points: bigPoints }] };
  const pushRes = await syncPageAnnotationToCloud(remoteRec);
  assert.equal(pushRes.status, 'synced');

  // Corrupt remote by deleting chunk 0 of revision 1
  const docId = canonicalToDocId('sa', 'corruptbook::ses1::0');
  await deleteDoc(doc(db, 'libraries', user.email, 'studioAnnotations', docId, 'chunks', 'r1_c0'));

  // Restore local to rev 0 so pull attempts download
  await savePageAnnotations('corruptbook', 'ses1', 0, goodLocal.objects, 0);
  await assert.rejects(pullPageAnnotationFromCloud('corruptbook', 'ses1', 0), /Thiếu dữ liệu/);

  // Verify existing good local copy is untouched!
  const stillGood = await loadPageAnnotations('corruptbook', 'ses1', 0);
  assert.equal(stillGood.objects[0].id, 'good');
});

test('P0.5 Cloud: Stale base revision push detects conflict instead of overwriting newer remote data', async () => {
  const id = 'conflictbook::ses1::teaching::lesson';
  const v1 = await saveSmartNote({ id, bookId: 'conflictbook', sessionId: 'ses1', visibility: 'teaching', scope: 'lesson', html: '<div>v1</div>' });
  const r1 = await syncSmartNoteToCloud(v1);
  assert.equal(r1.status, 'synced');

  // Simulate another device pushing with stale cloudRevision = 0
  const staleRes = await syncSmartNoteToCloud({ ...v1, html: '<div>stale</div>', cloudRevision: 0 });
  assert.equal(staleRes.status, 'conflict');
  assert.equal(staleRes.remoteRevision, 1);
});
