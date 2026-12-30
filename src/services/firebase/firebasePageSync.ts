import { joinParts } from '../bookIntegrity';
import {
  collection,
  doc,
  getDocsFromServer,
  query,
  serverTimestamp,
  where,
  writeBatch
} from 'firebase/firestore';
import { db, withTimeout } from './firebaseClient';
import { OperationType, handleFirestoreError } from './firebaseErrors';
import { compressPageImageForCloud, splitStringIntoChunks } from './firebaseMediaHelpers';

const BATCH_DOC_LIMIT = 4;

export async function uploadBookPagesToCloud(
  libraryId: string,
  uid: string,
  bookId: string,
  pages: string[],
  onProgress?: (done: number, total: number) => void,
  isNewBook: boolean = false
): Promise<void> {
  const pagesPath = `libraries/${libraryId}/books/${bookId}/pages`;
  const colRef = collection(db, 'libraries', libraryId, 'books', bookId, 'pages');

  let existingIds = new Set<string>();
  if (!isNewBook) {
    try {
      const snap = await withTimeout(
        getDocsFromServer(query(colRef, where('ownerEmail', '==', libraryId), where('bookId', '==', bookId))),
        25000,
        'Kiểm tra danh sách trang sách quá thời gian chờ.'
      );
      existingIds = new Set(snap.docs.map((d) => d.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, pagesPath);
    }
  }

  const desiredDocs: Array<{
    id: string;
    pageIndex: number;
    partIndex: number;
    totalParts: number;
    chunk: string;
  }> = [];

  for (let pageIndex = 0; pageIndex < pages.length; pageIndex++) {
    const preparedPage = await compressPageImageForCloud(pages[pageIndex]);
    const parts = splitStringIntoChunks(preparedPage);
    parts.forEach((chunk, partIndex) => {
      desiredDocs.push({
        id: `page_${pageIndex}_p${partIndex}`,
        pageIndex,
        partIndex,
        totalParts: parts.length,
        chunk
      });
    });
  }

  const desiredIdSet = new Set(desiredDocs.map((d) => d.id));
  if (Array.from(existingIds).some(id => !desiredIdSet.has(id))) {
    throw new Error('Số trang trên Cloud không khớp. Đã giữ nguyên dữ liệu cũ.');
  }

  onProgress?.(0, desiredDocs.length);

  for (let i = 0; i < desiredDocs.length; i += BATCH_DOC_LIMIT) {
    const slice = desiredDocs.slice(i, i + BATCH_DOC_LIMIT);
    const batch = writeBatch(db);
    slice.forEach((item) => {
      const ref = doc(colRef, item.id);
      if (existingIds.has(item.id)) {
        batch.update(ref, {
          ownerId: uid,
          pageIndex: item.pageIndex,
          partIndex: item.partIndex,
          totalParts: item.totalParts,
          chunk: item.chunk,
          updatedAt: serverTimestamp()
        });
      } else {
        batch.set(ref, {
          ownerId: uid,
          ownerEmail: libraryId,
          bookId,
          pageIndex: item.pageIndex,
          partIndex: item.partIndex,
          totalParts: item.totalParts,
          chunk: item.chunk,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
    });
    try {
      await withTimeout(batch.commit(), 30000, 'Tải dữ liệu trang sách lên Cloud quá thời gian chờ.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, pagesPath);
    }
    onProgress?.(Math.min(i + slice.length, desiredDocs.length), desiredDocs.length);
  }
}

export async function downloadBookPagesFromCloud(
  libraryId: string,
  bookId: string,
  collectionRoot: 'libraries' | 'users' = 'libraries'
): Promise<string[]> {
  const pagesPath = `${collectionRoot}/${libraryId}/books/${bookId}/pages`;
  const colRef = collection(db, collectionRoot, libraryId, 'books', bookId, 'pages');
  const ownerField = collectionRoot === 'libraries' ? 'ownerEmail' : 'ownerId';

  try {
    const snap = await withTimeout(
      getDocsFromServer(query(colRef, where(ownerField, '==', libraryId), where('bookId', '==', bookId))),
      30000
    );
    const byPage = new Map<number, { count: number; parts: {index: number; value: string}[] }>();
    snap.forEach(d => {
      const {pageIndex, partIndex, totalParts, chunk} = d.data();
      if (!Number.isInteger(pageIndex) || pageIndex < 0) throw new Error('Số trang không hợp lệ.');
      const group = byPage.get(pageIndex) || { count: totalParts, parts: [] };
      if (group.count !== totalParts) throw new Error('Số phần của trang không khớp.');
      group.parts.push({index: partIndex, value: chunk});
      byPage.set(pageIndex, group);
    });
    return Array.from({length: byPage.size}, (_, i) => {
      const group = byPage.get(i);
      if (!group) throw new Error('Thiếu trang trên Cloud.');
      return joinParts(group.parts, group.count);
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, pagesPath);
  }
}

export async function deleteAllBookPagesFromCloud(
  libraryId: string,
  bookId: string
): Promise<void> {
  const pagesPath = `libraries/${libraryId}/books/${bookId}/pages`;
  const colRef = collection(db, 'libraries', libraryId, 'books', bookId, 'pages');

  try {
    const snap = await withTimeout(
      getDocsFromServer(query(colRef, where('ownerEmail', '==', libraryId), where('bookId', '==', bookId))),
      25000
    );
    const docs = snap.docs;
    for (let i = 0; i < docs.length; i += 100) {
      const batch = writeBatch(db);
      docs.slice(i, i + 100).forEach((d) => batch.delete(d.ref));
      await withTimeout(batch.commit(), 25000);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, pagesPath);
  }
}
