import type { Book } from '../../types';
import { completeBook } from '../../services/bookIntegrity';
import { resolveBook } from '../../services/bookEditor';
import { initPageFlip } from './flipbookInitializer';

export async function openBookInReader(book: Book, initialPage = 0): Promise<void> {
  const full = completeBook(book) ? book : await resolveBook(book.id);
  initPageFlip(full, Math.max(0, Math.min(initialPage, full.totalPages - 1)));
}
