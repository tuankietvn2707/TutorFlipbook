import type { AudioTrack, Book } from '../types';

export function normalizeCategory(value?: string): 'textbook' | 'exercise' | 'reference' {
  return value === 'exercise' || value === 'reference' ? value : 'textbook';
}

export function validTrack(track: AudioTrack): boolean {
  return Boolean(track?.id && track.name && (
    track.blob?.size || /^(data:[^,]+,.+|https?:\/\/.+)$/i.test(track.url || '')
  ));
}

export function completeBook(book: Book | null | undefined): boolean {
  if (!book || book.summaryOnly || book.needsRefresh || !Number.isInteger(book.totalPages) || book.totalPages < 1 ||
      book.pages?.length !== book.totalPages) return false;
  // An ambiguous legacy one-page record is viewable locally, never uploadable.
  if (book.totalPages === 1 && !book.fullContent && book.pages[0] === book.coverImage) return false;
  const tracks = book.audioTracks || [];
  return Array.from(book.pages).every(page => typeof page === 'string' && page.length > 0) &&
    Array.from(tracks).every(validTrack) && new Set(tracks.map(t => t.id)).size === tracks.length;
}

export function requireCompleteBook(book: Book): void {
  if (!completeBook(book)) {
    throw new Error('Sách chưa đủ trang hoặc bài nghe. Hãy tải lại bản đầy đủ trước khi lưu.');
  }
}

export function bookSummary(book: Book): Book {
  const cover = book.coverImage || book.pages?.[0] || '';
  return {
    ...book, category: normalizeCategory(book.category), summaryOnly: true, fullContent: false,
    coverImage: cover, pages: [], audioTracks: Array.from({length: book.audioTracks?.length || 0},
      () => ({ id: '', name: '', url: '' }))
  };
}

export function joinParts(parts: { index: number; value: string }[], expected: number): string {
  if (!Number.isInteger(expected) || expected < 1 || parts.length !== expected) {
    throw new Error('Thiếu dữ liệu trên Cloud. Vui lòng thử lại sau.');
  }
  return parts.sort((a,b) => a.index - b.index).map(({ index, value }, i) => {
    if (index !== i || typeof value !== 'string' || !value) throw new Error('Dữ liệu Cloud không đầy đủ.');
    return value;
  }).join('');
}
