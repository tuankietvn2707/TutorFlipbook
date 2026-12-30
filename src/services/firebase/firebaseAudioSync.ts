import {
  collection,
  deleteDoc,
  doc,
  getDocsFromServer,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import { AudioTrack } from '../../types';
import { db, withTimeout } from './firebaseClient';
import { OperationType, handleFirestoreError } from './firebaseErrors';
import {
  sanitizeFirestoreId,
  serializeAudioTrackPayload,
  splitStringIntoChunks
} from './firebaseMediaHelpers';
import { deleteTrackChunksFromCloud } from './firebaseAudioDelete';

const AUDIO_CHUNK_BATCH_LIMIT = 4;

export async function checkCloudTracks(
  libraryId: string, bookId: string, tracks: AudioTrack[], deleted: string[] = []
): Promise<Set<string>> {
  const col = collection(db, 'libraries', libraryId, 'books', bookId, 'audioTracks');
  const snap = await withTimeout(getDocsFromServer(query(col,
    where('ownerEmail', '==', libraryId), where('bookId', '==', bookId))), 25000);
  const desired = new Set(tracks.map(track => track.id));
  if (snap.docs.some(d => !desired.has(d.id) && !deleted.includes(d.id))) {
    throw new Error('Có bài nghe chưa được tải về. Đã hủy ghi đè danh sách.');
  }
  return new Set(snap.docs.map(d => d.id));
}

export async function uploadBookAudioToCloud(
  libraryId: string,
  uid: string,
  bookId: string,
  tracks: AudioTrack[],
  onProgress?: (done: number, total: number) => void,
  isNewBook: boolean = false,
  deletedTrackIds: string[] = [],
  existingIds?: Set<string>,
  retry = false
): Promise<void> {
  const tracksPath = `libraries/${libraryId}/books/${bookId}/audioTracks`;
  const tracksCol = collection(db, 'libraries', libraryId, 'books', bookId, 'audioTracks');

  const existingTrackIds = isNewBook ? new Set<string>() :
    existingIds || await checkCloudTracks(libraryId, bookId, tracks, deletedTrackIds);
  const normalized = tracks.map((track, sortOrder) => ({
    track, trackId: sanitizeFirestoreId(track.id), sortOrder
  }));
  const removed = [...existingTrackIds].filter(id => deletedTrackIds.includes(id) && !tracks.some(t => t.id === id));

  onProgress?.(0, normalized.length);

  for (let idx = 0; idx < normalized.length; idx++) {
    const { track, trackId, sortOrder } = normalized[idx];
    const trackPath = `${tracksPath}/${trackId}`;
    const trackRef = doc(tracksCol, trackId);
    // Track IDs are immutable. Adding/sorting another track must not rewrite old audio bytes.
    if (existingTrackIds.has(trackId) && !retry) {
      await withTimeout(updateDoc(trackRef, {sortOrder, updatedAt: serverTimestamp()}), 25000);
      onProgress?.(idx + 1, normalized.length);
      continue;
    }
    const payload = await serializeAudioTrackPayload(track);
    if (!payload.dataString && !payload.externalUrl) throw new Error('Bài nghe không có nội dung.');
    const chunks = payload.dataString ? splitStringIntoChunks(payload.dataString) : [];

    const metaFields = {
      ownerId: uid,
      name: (track.name || 'Audio').slice(0, 300),
      folder: (track.folder || '').slice(0, 200),
      fileType: (track.fileType || 'MP3').slice(0, 32),
      mimeType: payload.mimeType.slice(0, 128),
      size: Math.max(0, Math.round(payload.size || 0)),
      totalChunks: chunks.length,
      externalUrl: payload.externalUrl,
      sortOrder,
      updatedAt: serverTimestamp()
    };

    const isExistingTrack = existingTrackIds.has(trackId);
    try {
      if (isExistingTrack) {
        await withTimeout(updateDoc(trackRef, metaFields), 25000);
      } else {
        await withTimeout(
          setDoc(trackRef, {
            id: trackId,
            ownerId: uid,
            ownerEmail: libraryId,
            bookId,
            ...metaFields,
            createdAt: serverTimestamp()
          }),
          25000
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, trackPath);
    }

    await uploadSingleTrackChunks(libraryId, uid, bookId, trackId, chunks, !isExistingTrack);
    onProgress?.(idx + 1, normalized.length);
  }

  // Only explicit removals, after all desired audio was successfully uploaded.
  for (const id of removed) {
    await deleteTrackChunksFromCloud(libraryId, bookId, id);
    await withTimeout(deleteDoc(doc(tracksCol, id)), 20000);
  }
}

async function uploadSingleTrackChunks(
  libraryId: string,
  uid: string,
  bookId: string,
  trackId: string,
  chunks: string[],
  isNewTrack: boolean
): Promise<void> {
  if (chunks.length === 0 && isNewTrack) return;
  const chunksPath = `libraries/${libraryId}/books/${bookId}/audioTracks/${trackId}/chunks`;
  const chunksCol = collection(
    db,
    'libraries',
    libraryId,
    'books',
    bookId,
    'audioTracks',
    trackId,
    'chunks'
  );

  let existingChunkIds = new Set<string>();
  if (!isNewTrack) {
    const existingChunkSnap = await withTimeout(
      getDocsFromServer(
        query(
          chunksCol,
          where('ownerEmail', '==', libraryId),
          where('bookId', '==', bookId),
          where('trackId', '==', trackId)
        )
      ),
      25000
    );
    existingChunkIds = new Set(existingChunkSnap.docs.map((d) => d.id));
    const desiredChunkIds = new Set(chunks.map((_, ci) => `chunk_${ci}`));
    const staleDocs = existingChunkSnap.docs.filter((d) => !desiredChunkIds.has(d.id));
    for (let s = 0; s < staleDocs.length; s += 50) {
      const batch = writeBatch(db);
      staleDocs.slice(s, s + 50).forEach((d) => batch.delete(d.ref));
      await withTimeout(batch.commit(), 25000);
    }
  }

  for (let c = 0; c < chunks.length; c += AUDIO_CHUNK_BATCH_LIMIT) {
    const slice = chunks.slice(c, c + AUDIO_CHUNK_BATCH_LIMIT);
    const batch = writeBatch(db);
    slice.forEach((chunkData, offset) => {
      const chunkIndex = c + offset;
      const chunkId = `chunk_${chunkIndex}`;
      const chunkRef = doc(chunksCol, chunkId);
      if (existingChunkIds.has(chunkId)) {
        batch.update(chunkRef, { ownerId: uid, chunkIndex, data: chunkData, updatedAt: serverTimestamp() });
      } else {
        batch.set(chunkRef, {
          ownerId: uid,
          ownerEmail: libraryId,
          bookId,
          trackId,
          chunkIndex,
          data: chunkData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
    });
    try {
      await withTimeout(batch.commit(), 30000, 'Tải dữ liệu Audio lên Cloud quá thời gian chờ.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, chunksPath);
    }
  }
}
