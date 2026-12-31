import { appState } from '../../state/appState';
import { escapeHtml } from '../../services/notes/notesSanitizer';
import { showToast } from '../../utils/toast';
import { insertHtmlAtCaret } from './smartNotesEditor';

function getActiveAudioEl(): HTMLAudioElement | null {
  return (document.getElementById('book-audio-player') || document.querySelector('audio')) as HTMLAudioElement | null;
}

function formatAudioMMSS(secs: number): string {
  const s = Math.max(0, Math.floor(secs || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m < 10 ? '0' : ''}${m}:${rem < 10 ? '0' : ''}${rem}`;
}

export function insertCurrentAudioTimestampIntoNotes(): void {
  const track = appState.get('currentAudioTrack');
  const audioEl = getActiveAudioEl();
  if (!track || !audioEl) {
    showToast('⚠️ Hãy chọn một bài nghe Audio trước khi chèn mốc thời gian');
    return;
  }
  const timeSec = Math.floor(audioEl.currentTime || 0);
  const timeStr = formatAudioMMSS(timeSec);
  const label = `[${track.name} – ${timeStr}]`;
  insertHtmlAtCaret(
    `<span class="sn-audio-ts" data-field="ts-${track.id}-${timeSec}" contenteditable="false" title="Bấm để phát từ ${timeStr}">${escapeHtml(label)}</span>&nbsp;`,
    false
  );
  showToast(`🎧 Đã chèn mốc ${label} vào ghi chú`);
}

export function handleAudioTimestampClick(target: HTMLElement): boolean {
  const pill = target.closest<HTMLElement>('.sn-audio-ts');
  if (!pill) return false;

  const text = pill.textContent || '';
  const match = text.match(/^\[(.+?)\s*[–-]\s*(\d{1,2}):(\d{2})\]$/);
  if (!match) return false;

  const trackName = match[1].trim();
  const targetSec = Number(match[2]) * 60 + Number(match[3]);
  const book = appState.get('currentBook');
  const tracks = book?.audioTracks || [];
  const idx = tracks.findIndex(t => t.name === trackName);
  if (idx === -1) {
    showToast(`⚠️ Không tìm thấy bài nghe "${trackName}"`);
    return true;
  }

  appState.set('isMediaDockOpen', true);
  const sel = document.getElementById('media-track-select') as HTMLSelectElement | null;
  if (sel && sel.value !== String(idx)) {
    sel.value = String(idx);
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  }
  window.setTimeout(() => {
    const audioEl = getActiveAudioEl();
    if (audioEl) {
      audioEl.currentTime = targetSec;
      void audioEl.play().catch(() => {});
    }
  }, 150);
  showToast(`▶ Đang phát "${trackName}" từ ${match[2]}:${match[3]}`);
  return true;
}
