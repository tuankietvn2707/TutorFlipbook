import { test } from 'node:test';
import assert from 'node:assert/strict';
import './session.mjs';

const {
  canonicalToDocId,
  computePayloadChecksum,
  reassembleVerifiedChunks,
  splitUtf8Chunks,
  utf8ByteLength
} = await import('../src/services/firebase/studioChunkCodec.ts');
const { isPrivateNoteRecord } = await import('../src/services/notes/notesTypes.ts');
const { loadPageAnnotations, savePageAnnotations } = await import('../src/services/annotation/annotationDbService.ts');
const {
  flushAllPendingAnnotationSaves,
  flushAnnotationContext,
  scheduleContextSave
} = await import('../src/services/annotation/annotationSaveQueue.ts');
const { buildRealDocxBytes } = await import('../src/services/export/docxBuilder.ts');

function makeLargeStroke(pointCount) {
  const points = [];
  for (let i = 0; i < pointCount; i++) {
    points.push({ x: Number(((i % 1000) / 1000).toFixed(4)), y: Number(((i % 700) / 700).toFixed(4)) });
  }
  return [{ id: 'big-stroke', kind: 'pencil', color: '#2563EB', width: 3, points }];
}

test('P0.1: Canonical ID hashing is deterministic, collision-free, and explicit visibility wins', () => {
  const idA = 'auditbook::auditlesson::teaching::page::3';
  const idB = 'auditbook__auditlesson__teaching__page__3';
  const docA = canonicalToDocId('sn', idA);
  const docB = canonicalToDocId('sn', idB);
  assert.notEqual(docA, docB);
  assert.match(docA, /^sn_[0-9a-f]{32}$/);
  assert.equal(isPrivateNoteRecord({ id: 'neutral-id', visibility: 'private' }), true);
  assert.equal(isPrivateNoteRecord({ id: 'a::private::b', visibility: 'teaching' }), false);
});

test('P0.2: UTF-8 chunking round-trips 1k, 30k, 100k points and long Vietnamese+IPA HTML without truncation', () => {
  for (const count of [1000, 30000, 100000]) {
    const payload = JSON.stringify(makeLargeStroke(count));
    const totalBytes = utf8ByteLength(payload);
    const checksum = computePayloadChecksum(payload);
    const chunks = splitUtf8Chunks(payload);
    assert.ok(chunks.every(c => utf8ByteLength(c) <= 260_000));
    const parts = chunks.map((data, chunkIndex) => ({ chunkIndex, data }));
    const restored = reassembleVerifiedChunks(parts, chunks.length, checksum, totalBytes);
    assert.equal(restored, payload);
    assert.equal(JSON.parse(restored)[0].points.length, count);
  }

  // Long Vietnamese + IPA HTML
  const unit = '<p>Tiếng Việt có dấu — achieve /əˈtʃiːv/ — pronunciation /prəˌnʌnsiˈeɪʃən/ — ngữ pháp</p>';
  const longHtml = unit.repeat(4000);
  const chunks = splitUtf8Chunks(longHtml);
  assert.ok(chunks.length >= 2);
  const parts = chunks.map((data, chunkIndex) => ({ chunkIndex, data }));
  const restored = reassembleVerifiedChunks(parts, chunks.length, computePayloadChecksum(longHtml), utf8ByteLength(longHtml));
  assert.equal(restored, longHtml);

  // Missing chunk fails closed
  assert.throws(() =>
    reassembleVerifiedChunks(parts.slice(1), chunks.length, computePayloadChecksum(longHtml), utf8ByteLength(longHtml)),
    /Thiếu dữ liệu/
  );
  // Corrupt checksum fails closed
  assert.throws(() =>
    reassembleVerifiedChunks(parts, chunks.length, '0000000000000000', utf8ByteLength(longHtml)),
    /Checksum/
  );
});

test('P0.3: Cross-student annotation contexts A -> B -> A on same page stay strictly isolated', async () => {
  const ctxA = { bookId: 'p03-book', sessionId: 'ses-A', pageIndex: 0 };
  const ctxB = { bookId: 'p03-book', sessionId: 'ses-B', pageIndex: 0 };
  const annA = [{ id: 'a1', kind: 'reveal', x: 0.1, y: 0.1, w: 0.2, h: 0.1, index: 1, color: '#1E293B', revealed: true }];
  const annB = [{ id: 'b1', kind: 'reveal', x: 0.5, y: 0.5, w: 0.2, h: 0.1, index: 1, color: '#1E293B', revealed: false }];

  await savePageAnnotations(ctxA.bookId, ctxA.sessionId, ctxA.pageIndex, annA);
  await savePageAnnotations(ctxB.bookId, ctxB.sessionId, ctxB.pageIndex, annB);

  // Schedule edit on A, immediately switch to B and flush A, then edit B
  scheduleContextSave(ctxA, annA);
  await flushAnnotationContext(ctxA);
  scheduleContextSave(ctxB, annB);
  await flushAnnotationContext(ctxB);

  const loadedA = await loadPageAnnotations(ctxA.bookId, ctxA.sessionId, ctxA.pageIndex);
  const loadedB = await loadPageAnnotations(ctxB.bookId, ctxB.sessionId, ctxB.pageIndex);
  assert.equal(loadedA.objects[0].id, 'a1');
  assert.equal(loadedA.objects[0].revealed, true);
  assert.equal(loadedB.objects[0].id, 'b1');
  assert.equal(loadedB.objects[0].revealed, false);
});

test('P0.4: Rapidly flipping and annotating 10 pages within 50ms saves ALL 10 pages cleanly', async () => {
  for (let p = 0; p < 10; p++) {
    const ctx = { bookId: 'p04-book', sessionId: 'ses-rapid', pageIndex: p };
    scheduleContextSave(ctx, [{ id: `stroke-${p}`, kind: 'pencil', color: '#000', width: 3, points: [{ x: 0.1, y: 0.1 }] }]);
  }
  const ok = await flushAllPendingAnnotationSaves();
  assert.equal(ok, true);

  for (let p = 0; p < 10; p++) {
    const rec = await loadPageAnnotations('p04-book', 'ses-rapid', p);
    assert.ok(rec, `Missing page ${p}`);
    assert.equal(rec.objects[0].id, `stroke-${p}`);
  }
});

test('P1: Real OOXML DOCX binary has valid ZIP header and preserves Vietnamese + IPA', () => {
  const bytes = buildRealDocxBytes('# Navigate B1+\n- achieve /əˈtʃiːv/ — đạt được');
  // ZIP magic bytes PK\x03\x04
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);
  const text = new TextDecoder().decode(bytes);
  assert.ok(text.includes('[Content_Types].xml'));
  assert.ok(text.includes('word/document.xml'));
  assert.ok(text.includes('achieve /əˈtʃiːv/ — đạt được'));
});
