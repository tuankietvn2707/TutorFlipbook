import { joinParts } from '../bookIntegrity';
import { collection, getDocsFromServer, query, where } from 'firebase/firestore';
import { AudioTrack } from '../../types';
import { db } from './firebaseClient';
import { OperationType, handleFirestoreError } from './firebaseErrors';
import { reconstructAudioTrack } from './firebaseMediaHelpers';

export async function downloadBookAudioFromCloud(
  libraryId: string,
  bookId: string,
  collectionRoot: 'libraries' | 'users' = 'libraries'
): Promise<AudioTrack[]> {
  const tracksPath = `${collectionRoot}/${libraryId}/books/${bookId}/audioTracks`;
  const tracksCol = collection(db, collectionRoot, libraryId, 'books', bookId, 'audioTracks');
  const ownerField = collectionRoot === 'libraries' ? 'ownerEmail' : 'ownerId';

  try {
    const snap = await getDocsFromServer(
      query(tracksCol, where(ownerField, '==', libraryId), where('bookId', '==', bookId))
    );
    const trackMetas = snap.docs
      .map(d => {
        const data = d.data();
        if (data.id !== d.id || !Number.isInteger(data.totalChunks) || data.totalChunks < 0) {
          throw new Error('Thông tin bài nghe không hợp lệ.');
        }
        return data;
      })
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

    const results: AudioTrack[] = [];
    for (const meta of trackMetas) {
      let dataString = '';
      if ((meta.totalChunks ?? 0) > 0) {
        const chunksCol = collection(
          db,
          collectionRoot,
          libraryId,
          'books',
          bookId,
          'audioTracks',
          meta.id,
          'chunks'
        );
        const cSnap = await getDocsFromServer(
          query(
            chunksCol,
            where(ownerField, '==', libraryId),
            where('bookId', '==', bookId),
            where('trackId', '==', meta.id)
          )
        );
        dataString = joinParts(cSnap.docs.map(d => ({
          index: d.data().chunkIndex, value: d.data().data
        })), meta.totalChunks);
      }
      results.push(reconstructAudioTrack({ ...meta, id: meta.id, name: meta.name }, dataString));
    }
    return results;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, tracksPath);
  }
}
