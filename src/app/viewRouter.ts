import { historyForReader, resumeBook } from '../services/readingHistory';
import { starterBooks } from '../components/library/starterLessons';
import { Book } from '../types';
import { appState } from '../state/appState';
import { loadAllBooksFromDB, loadBookById } from '../services/dbService';
import { resolveBook } from '../services/bookEditor';
import { showToast, showLoader } from '../utils/toast';
import { updateHeaderStats } from '../components/Header';
import { renderLibraryGrid } from '../components/LibraryView';
import { openBookInReader, cleanupFlipbookReader } from '../components/FlipbookReader';
import { updateNavStyles } from './navStyles';

export function showLibraryView(): void {
  void import('../components/smartNotes/smartNotesPersistence').then(({ flushSmartNotesSave }) => flushSmartNotesSave());
  void import('../services/annotationService').then(({ flushAllPendingAnnotationSaves }) => flushAllPendingAnnotationSaves());
  cleanupFlipbookReader();
  document.body.classList.remove('teaching-mode-active');
  appState.set('isTeachingMode', false);
  appState.set('isMediaDockOpen', false);
  appState.set('currentBook', null);

  document.getElementById('view-reader-container')?.classList.add('hidden');
  document.getElementById('view-library-container')?.classList.remove('hidden');

  document.getElementById('main-sidebar-container')?.classList.remove('hidden');
  document.getElementById('main-header-container')?.classList.remove('hidden');
  document.getElementById('mobile-bottom-nav-container')?.classList.remove('hidden');

  try {
    window.history.pushState({}, '', window.location.pathname);
  } catch {
    // ignore
  }

  updateNavStyles('library');
  renderLibraryGrid();
}

export async function showReaderView(): Promise<void> {
  const curBook = appState.get('currentBook');
  const allBooks = appState.get('allBooks');
  if (!curBook) {
    return handleOpenBook(resumeBook(allBooks.length ? allBooks : starterBooks));
  }

  document.getElementById('view-library-container')?.classList.add('hidden');
  document.getElementById('view-reader-container')?.classList.remove('hidden');

  document.getElementById('main-sidebar-container')?.classList.add('hidden');
  document.getElementById('main-header-container')?.classList.add('hidden');
  document.getElementById('mobile-bottom-nav-container')?.classList.add('hidden');

  updateNavStyles('reader');
}

export async function handleOpenBook(bookOrId: Book | string): Promise<void> {
  let book: Book | undefined;
  const allBooks = appState.get('allBooks');

  if (typeof bookOrId === 'string') {
    const idToFind = bookOrId.trim();
    const decodedId = decodeURIComponent(idToFind);
    book = [...allBooks, ...starterBooks].find(b =>
      b.id === idToFind ||
      b.id === decodedId ||
      encodeURIComponent(b.id) === idToFind ||
      b.title.toLowerCase().trim() === decodedId.toLowerCase().trim()
    );
    if (!book) {
      book = (await loadBookById(idToFind)) || (await loadBookById(decodedId)) || undefined;
    }
    if (!book) {
      const query = decodedId.toLowerCase();
      book = allBooks.find(b => b.title.toLowerCase().includes(query) || query.includes(b.title.toLowerCase()));
    }
  } else {
    book = bookOrId;
  }

  if (!book) {
    showToast('⚠️ Không tìm thấy cuốn sách được yêu cầu trong thư viện');
    return;
  }

  showLoader(true, 'Đang tải trang sách và bài nghe…');
  try {
    book = starterBooks.find(b => b === book) || await resolveBook(book.id);
  } catch {
    showToast('Không thể mở sách vì thiếu trang hoặc bài nghe. Kiểm tra kết nối rồi thử lại.');
    return;
  } finally {
    showLoader(false);
  }

  appState.set('currentBook', book);

  try {
    const newUrl = `${window.location.pathname}?bookId=${encodeURIComponent(book.id)}`;
    window.history.pushState({ bookId: book.id }, '', newUrl);
  } catch {
    // ignore
  }

  showReaderView();
  const page = historyForReader()[book.id]?.page || 1;
  await openBookInReader(book, Number.isInteger(page) ? page - 1 : 0);
}

export async function initAppBooks(): Promise<void> {
  try {
    const books = await loadAllBooksFromDB(false);
    appState.set('allBooks', books);
    renderLibraryGrid();
    updateHeaderStats(books.length);

    const urlParams = new URLSearchParams(window.location.search);
    const bookId = urlParams.get('bookId');
    if (bookId) {
      await handleOpenBook(bookId);
    }
  } catch (err) {
    console.error('Failed to load books:', err);
  }
}
