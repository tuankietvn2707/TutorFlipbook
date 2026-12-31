import { setupWorkspaceTools } from '../components/toolbar/workspaceTools';
import { setupVersionCheck } from './versionCheck';
import { setupReaderMarks } from '../components/flipbook/readerMarks';
import { bookSummary } from '../services/bookIntegrity';
import { appState } from '../state/appState';
import { Book } from '../types';
import { showToast } from '../utils/toast';
import { setupSidebarListeners } from '../components/Sidebar';
import { setupHeaderListeners, updateHeaderStats } from '../components/Header';
import { setupLibraryListeners, renderLibraryGrid } from '../components/LibraryView';
import {
  setupFlipbookReaderListeners,
  openBookInReader,
  toggleFullscreenTeachingMode
} from '../components/FlipbookReader';
import { setupMediaDockListeners } from '../components/MediaDock';
import { setupMobileNavListeners } from '../components/MobileBottomNav';
import { setupUploadModalListeners, openUploadModal } from '../components/UploadModal';
import { setupBatchMediaListeners, openBatchMediaModal } from '../components/BatchMediaModal';
import { setupCloudSyncListeners, openCloudSyncModal } from '../components/CloudSyncModal';
import { registerLibrarySyncCallback } from '../services/firebaseService';
import { setupThumbnailsListeners, openThumbnailsModal } from '../components/ThumbnailsModal';
import { setupShortcutsListeners } from '../components/ShortcutsModal';
import { setupVideoModalListeners, openVideoModal } from '../components/VideoModal';
import { setupDeleteConfirmListeners, openDeleteConfirmModal } from '../components/DeleteConfirmModal';
import { setupPwaListeners, openPwaInstallModal } from '../components/PwaInstallModal';
import { setupEndLessonModalListeners } from '../components/export/EndLessonModal';
import { handleOpenBook, showLibraryView, showReaderView } from './viewRouter';

export function initializeAppListeners(): void {
  setupReaderMarks();
  setupWorkspaceTools();
  document.getElementById('dropzone')?.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      document.getElementById('file-pdf-input')?.click();
    }
  });
  setupVersionCheck();
  setupSidebarListeners({
    onShowLibrary: showLibraryView,
    onResumeReader: showReaderView,
    onOpenTeachingMeet: async () => {
      await showReaderView();
      if (appState.get('currentBook') && !appState.get('isTeachingMode')) {
        toggleFullscreenTeachingMode();
      }
    },
    onOpenUploadModal: openUploadModal,
    onOpenBatchMediaModal: openBatchMediaModal,
    onOpenDriveModal: openCloudSyncModal,
    onOpenPwaModal: openPwaInstallModal
  });

  setupHeaderListeners({
    onSearch: (query) => {
      appState.set('searchQuery', query);
      renderLibraryGrid();
    },
    onShowLibrary: showLibraryView,
    onOpenUpload: openUploadModal,
    onOpenDriveModal: openCloudSyncModal,
    onOpenPwaModal: openPwaInstallModal
  });

  setupLibraryListeners({
    onOpenBook: handleOpenBook,
    onDeleteBook: (book) => openDeleteConfirmModal(book),
    onOpenUpload: openUploadModal,
    onOpenBatchMedia: (bookId?: string) => openBatchMediaModal(bookId)
  });

  setupFlipbookReaderListeners({
    onBackToLibrary: showLibraryView,
    onOpenThumbnails: openThumbnailsModal,
    onOpenBatchAudio: openBatchMediaModal,
    onOpenVideo: (url, title) => openVideoModal(url, title)
  });

  setupMediaDockListeners({ onOpenBatchMedia: openBatchMediaModal });

  setupMobileNavListeners({
    onShowLibrary: showLibraryView,
    onResumeReader: showReaderView,
    onOpenUpload: openUploadModal,
    onToggleAudio: () => {
      appState.set('isMediaDockOpen', !appState.get('isMediaDockOpen'));
    },
    onOpenDrive: openCloudSyncModal
  });

  setupUploadModalListeners((newBook: Book) => {
    const updated = [bookSummary(newBook), ...appState.get('allBooks')];
    appState.set('allBooks', updated);
    renderLibraryGrid();
    updateHeaderStats(updated.length);
    appState.set('currentBook', newBook);
    void showReaderView();
    void openBookInReader(newBook);
    showToast(`🎉 Sách "${newBook.title}" đã được tải lên thành công!`);
  });

  setupBatchMediaListeners(() => renderLibraryGrid());

  setupCloudSyncListeners();
  registerLibrarySyncCallback(() => {
    renderLibraryGrid();
    updateHeaderStats(appState.get('allBooks').length);
  });

  setupThumbnailsListeners();
  setupShortcutsListeners();
  setupVideoModalListeners();

  setupDeleteConfirmListeners((deletedId: string) => {
    const filtered = appState.get('allBooks').filter(b => b.id !== deletedId);
    appState.set('allBooks', filtered);
    renderLibraryGrid();
    updateHeaderStats(filtered.length);

    const cur = appState.get('currentBook');
    if (cur && cur.id === deletedId) {
      appState.set('currentBook', null);
      showLibraryView();
    }
  });

  setupPwaListeners();
  setupEndLessonModalListeners();

}
