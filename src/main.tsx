import { auth } from './services/firebase/firebaseClient';
import { bindLibrarySession } from './services/librarySession';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Global resilience handler for cross-origin third-party script noise
if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    if (event.message === 'Script error.' || !event.filename) {
      // Cross-origin script error from sandboxed external resource
      event.preventDefault();
      return true;
    }
  });

  window.addEventListener('unhandledrejection', (event) => {
    if (event.reason && typeof event.reason === 'object' && event.reason.message === 'Script error.') {
      event.preventDefault();
    }
  });
}

import { isStudentViewMode, mountStudentViewApp } from './components/studentView/StudentViewApp';

// Student View runs isolated from teacher auth, IndexedDB and private notes.
if (isStudentViewMode()) {
  mountStudentViewApp(document.getElementById('root')!);
} else {
  // The imperative DOM listeners in App are registered once per session.
  auth.authStateReady().then(() => {
    bindLibrarySession();
    createRoot(document.getElementById('root')!).render(<App />);
  }).catch(() => {
    document.getElementById('root')!.textContent = 'Không thể mở thư viện. Vui lòng tải lại trang.';
  });
}
