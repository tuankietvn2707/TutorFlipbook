import { AudioTrack } from '../../types';
import { appState } from '../../state/appState';
import { showToast } from '../../utils/toast';
import { tryEditAudio } from '../../services/bookEditor';
import { isWavFormat, fileToWavBlob } from '../../services/audioService';
import {
  readFileAsAudioDataURL,
  detectAudioFormatLabel,
  isAudioFile
} from '../../utils/audioHelper';

export async function handleAddAudioFilesToBook(files: FileList | null): Promise<void> {
  if (!files || files.length === 0) return;
  const selected = Array.from(files);
  const curBook = appState.get('currentBook');
  if (!curBook) {
    showToast('⚠️ Vui lòng mở một cuốn sách trước khi thêm bài nghe');
    return;
  }

  if (curBook.isSample) {
    showToast('Hãy mở sách PDF của bạn để thêm bài nghe. Bài học mẫu chỉ dùng để dạy thử.');
    return;
  }

  let baseFolder = '';
  try {
    baseFolder = prompt('Thư mục bài nghe (tùy chọn)', '')?.trim() || '';
  } catch {
    // Embedded browsers may disable native prompt dialogs.
  }

  showToast(`⏳ Đang xử lý ${files.length} tệp âm thanh (WAV/MP3)...`);

  const newTracks: AudioTrack[] = [];
  for (let i = 0; i < selected.length; i++) {
    const file = selected[i];
    if (!isAudioFile(file)) continue;

    const isWav = isWavFormat(file.name);
    let wavBlob: Blob | undefined;
    if (isWav) {
      try {
        wavBlob = await fileToWavBlob(file);
      } catch {
        // fallback
      }
    }

    const dataUrl = await readFileAsAudioDataURL(file);
    const cleanName = file.name.replace(/\.[^/.]+$/, '');
    const format = detectAudioFormatLabel(file.name);

    let trackFolder = baseFolder;
    if (!trackFolder && file.webkitRelativePath) {
      const parts = file.webkitRelativePath.split('/');
      if (parts.length > 1) {
        trackFolder = parts[parts.length - 2];
      }
    }

    newTracks.push({
      id: `track-${Date.now()}-${i}-${Math.random().toString(36).substring(2, 6)}`,
      name: cleanName,
      url: dataUrl,
      blob: wavBlob,
      folder: trackFolder || undefined,
      fileType: format
    });
  }

  if (newTracks.length === 0) {
    showToast('⚠️ Không có file âm thanh hợp lệ (.wav, .mp3, .m4a)');
    return;
  }

  const saved = await tryEditAudio(curBook.id, { add: newTracks });
  if (!saved) return;
  showToast(`🎉 Đã thêm thành công ${newTracks.length} bài nghe (.WAV/.MP3) vào sách!`);
}
