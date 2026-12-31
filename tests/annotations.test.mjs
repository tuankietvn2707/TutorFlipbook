import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auth, user } from './session.mjs';

const {
  copySessionAnnotations,
  loadPageAnnotations,
  savePageAnnotations
} = await import('../src/services/annotation/annotationDbService.ts');
const { hitTestVectorObject } = await import('../src/services/annotation/annotationRenderer.ts');

test('Phase 3: Normalized vector strokes, Text Boxes and Answer Reveal boxes persist per session & page', async () => {
  const objects = [
    { id: 's1', kind: 'pencil', color: '#DC2626', width: 4, points: [{ x: 0.1, y: 0.2 }, { x: 0.3, y: 0.4 }] },
    { id: 't1', kind: 'text', x: 0.5, y: 0.5, w: 0.24, h: 0.06, text: 'achieve /əˈtʃiːv/', fontSize: 16, color: '#2563EB', bgColor: '#FFF' },
    { id: 'r1', kind: 'reveal', x: 0.2, y: 0.7, w: 0.2, h: 0.08, index: 1, color: '#1E293B', revealed: false }
  ];
  const saved = await savePageAnnotations('ann-book', 'ses-1', 4, objects);
  assert.equal(saved.version, 1);

  const loaded = await loadPageAnnotations('ann-book', 'ses-1', 4);
  assert.ok(loaded);
  assert.equal(loaded.objects.length, 3);
  assert.equal(loaded.objects[1].kind, 'text');
  assert.equal(loaded.objects[2].kind, 'reveal');

  // Different session on the same book/page has isolated annotations
  const other = await loadPageAnnotations('ann-book', 'ses-2', 4);
  assert.equal(other, null);
});

test('Phase 3: Hit test detects normalized strokes, text boxes and reveal covers', () => {
  const objects = [
    { id: 's1', kind: 'pencil', color: '#000', width: 3, points: [{ x: 0.1, y: 0.1 }, { x: 0.2, y: 0.2 }] },
    { id: 't1', kind: 'text', x: 0.5, y: 0.5, w: 0.2, h: 0.1, text: 'Hi', fontSize: 16, color: '#000', bgColor: '#fff' },
    { id: 'r1', kind: 'reveal', x: 0.7, y: 0.8, w: 0.15, h: 0.08, index: 1, color: '#1E293B', revealed: false }
  ];
  assert.equal(hitTestVectorObject(objects, { x: 0.1, y: 0.1 }), 's1');
  assert.equal(hitTestVectorObject(objects, { x: 0.55, y: 0.55 }), 't1');
  assert.equal(hitTestVectorObject(objects, { x: 0.75, y: 0.82 }), 'r1');
  assert.equal(hitTestVectorObject(objects, { x: 0.99, y: 0.01 }), null);
});

test('Phase 3: Copy session annotations duplicates page vectors to target session', async () => {
  const copied = await copySessionAnnotations('ann-book', 'ses-1', 'ses-copy');
  assert.equal(copied, 1);
  const loaded = await loadPageAnnotations('ann-book', 'ses-copy', 4);
  assert.ok(loaded);
  assert.equal(loaded.objects.length, 3);
});

test('Phase 3: Account switch immediately blocks annotation reads and writes', async () => {
  try {
    auth.currentUser = { ...user, uid: 'bob', email: 'bob@example.test' };
    await assert.rejects(loadPageAnnotations('ann-book', 'ses-1', 4), /Tài khoản/);
    await assert.rejects(savePageAnnotations('ann-book', 'ses-1', 4, []), /Tài khoản/);
  } finally {
    auth.currentUser = user;
  }
});
