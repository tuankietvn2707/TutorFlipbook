import { appState } from '../../state/appState';
import {
  broadcastToStudentView,
  buildClearStagePayload,
  buildNotesUpdatePayload,
  buildPageUpdatePayload,
  isStudentViewOpen
} from '../../services/lessons/studentViewChannel';
import { smartNotesState } from './smartNotesState';

export function clearStudentViewStage(): void {
  smartNotesState.verifiedPublicSnapshot = { bookId: '', sessionId: '', html: '' };
  if (!isStudentViewOpen()) return;
  broadcastToStudentView(buildClearStagePayload());
}

export function syncStudentViewPage(): void {
  if (!isStudentViewOpen()) return;
  const book = appState.get('currentBook');
  const page = appState.get('currentPage') || 1;
  const total = appState.get('totalPages') || book?.totalPages || 1;
  const imgs: string[] = [];
  if (book?.pages?.length) {
    const p1 = book.pages[page - 1];
    if (p1) imgs.push(p1);
    if (page > 1 && page < book.pages.length && page % 2 === 0 && book.pages[page]) {
      imgs.push(book.pages[page]);
    }
  }
  broadcastToStudentView(
    buildPageUpdatePayload({
      bookTitle: book?.title || 'TutorFlipbook',
      pageNumber: page,
      totalPages: total,
      pageImages: imgs
    })
  );
}

export function syncStudentViewNotes(): void {
  if (!isStudentViewOpen() || smartNotesState.isTransitioningVisibility) return;
  const snap = smartNotesState.verifiedPublicSnapshot;
  if (snap.bookId !== smartNotesState.activeBookId) return;
  if (smartNotesState.activeSession && snap.sessionId !== smartNotesState.activeSession.id) return;

  broadcastToStudentView(
    buildNotesUpdatePayload({
      publicNotesHtml: snap.html,
      showNotes: smartNotesState.isOpen && !smartNotesState.prefs.minimized
    })
  );
}
