import { loadTrack, ensureAudioElement, resetAbLoopUI } from '../mediaDock/mediaDockController';
import { playLoadedTrack } from '../mediaDock/mediaDockTransport';
import { smartNotesState } from './smartNotesState';
import { appState } from '../../state/appState';
import { escapeHtml } from '../../services/notes/notesSanitizer';
import { showToast } from '../../utils/toast';
import { insertHtmlAtCaret } from './smartNotesEditor';

function getActiveAudioEl(): HTMLAudioElement | null {
  return ensureAudioElement();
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
  if (!smartNotesState.isOpen || smartNotesState.prefs.minimized || !['page','lesson'].includes(smartNotesState.activeTab)) {
    showToast('Mở ghi chú buổi học hoặc trang trước khi chèn mốc nghe.');
    return;
  }
  const timeSec = Math.floor(audioEl.currentTime || 0);
  const timeStr = formatAudioMMSS(timeSec);
  const label = `[${track.name} – ${timeStr}]`;
  insertHtmlAtCaret(
    `<span class="sn-audio-ts" data-field="ts-${escapeHtml(track.id)}-${timeSec}" contenteditable="false" title="Bấm để phát từ ${timeStr}">${escapeHtml(label)}</span>&nbsp;`,
    false
  );
  showToast(`🎧 Đã chèn mốc ${label} vào ghi chú`);
}

export function handleAudioTimestampClick(target: HTMLElement): boolean {
  const pill = target.closest<HTMLElement>('.sn-audio-ts');
  if (!pill) return false;

  const text = pill.textContent || '';
  const match = text.match(/^\[(.+?)\s*[–-]\s*(\d+):(\d{2})\]$/);
  if (!match) return false;

  const trackName = match[1].trim();
  const targetSec = Number(match[2]) * 60 + Number(match[3]);
  const book = appState.get('currentBook');
  const tracks = book?.audioTracks || [];
  const id = pill.dataset.field?.match(/^ts-(.+)-[0-9]+$/)?.[1];
  const matches = tracks.filter(t => t.name === trackName);
  const track = tracks.find(t => t.id === id) || (matches.length === 1 ? matches[0] : null);
  if (!track) {
    showToast(`⚠️ Không tìm thấy bài nghe "${trackName}"`);
    return true;
  }

  appState.set('isMediaDockOpen', true);
  if (appState.get('currentAudioTrack')?.id !== track.id) loadTrack(track);
  resetAbLoopUI();
  const audio = getActiveAudioEl();
  if (audio) {
    audio.currentTime = targetSec;
    playLoadedTrack();
  }
  return true;
}
