import { AudioTrack, Book } from '../../types';
import { tryEditAudio } from '../../services/bookEditor';
import { showToast } from '../../utils/toast';
import { readFileAsAudioDataURL, detectAudioFormatLabel } from '../../utils/audioHelper';
import { isWavFormat, fileToWavBlob } from '../../services/audioService';
import { getBatchAudioQueue, clearBatchAudioQueue } from './batchMediaQueue';

export async function submitBatchAudioToBook(
  onCloseModal: () => void,
  onBatchAddedToBook: (book: Book) => void
): Promise<void> {
  const batchAudioQueue = getBatchAudioQueue();
  if (batchAudioQueue.length === 0) {
    showToast('⚠️ Vui lòng chọn ít nhất 1 file âm thanh!');
    return;
  }

  const select = document.getElementById('batch-target-book-select') as HTMLSelectElement;
  const targetBookId = select?.value;
  if (!targetBookId) {
    showToast('Vui lòng chọn sách để gán file audio');
    return;
  }

  showToast(`⏳ Đang lưu trữ ${batchAudioQueue.length} file audio vào sách...`);

  const folder = (document.getElementById('batch-folder-name') as HTMLInputElement)?.value.trim();
  const newTracks: AudioTrack[] = [];
  for (let i = 0; i < batchAudioQueue.length; i++) {
    const item = batchAudioQueue[i];
    const format = detectAudioFormatLabel(item.name);
    const isWav = isWavFormat(item.name);
    let wavBlob: Blob | undefined;
    if (isWav) {
      try {
        wavBlob = await fileToWavBlob(item.file);
      } catch {
        // fallback
      }
    }

    try {
      const dataUrl = await readFileAsAudioDataURL(item.file);
      newTracks.push({
        id: 'track_' + Date.now() + '_' + i + '_' + Math.random().toString(36).substr(2, 5),
        name: item.name,
        url: dataUrl,
        blob: wavBlob,
        size: item.size,
        folder: folder || item.folder,
        fileType: format
      });
    } catch {
      const url = URL.createObjectURL(item.file);
      newTracks.push({
        id: 'track_' + Date.now() + '_' + i + '_' + Math.random().toString(36).substr(2, 5),
        name: item.name,
        url,
        blob: wavBlob || item.file,
        size: item.size,
        folder: folder || item.folder,
        fileType: format
      });
    }
  }

  const targetBook = await tryEditAudio(targetBookId, { add: newTracks });
  if (!targetBook) return;

  clearBatchAudioQueue();
  onCloseModal();
  showToast(`🎉 Đã thêm ${newTracks.length} bài nghe Audio vào sách "${targetBook.title}"! Tổng: ${targetBook.audioTracks.length} bài`);
  onBatchAddedToBook(targetBook);
}
