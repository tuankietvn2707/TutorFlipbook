import { sanitizeNoteHtml } from '../notes/notesSanitizer';
import { StudentViewMessage } from './lessonTypes';

export const STUDENT_VIEW_CHANNEL = 'tutorflipbook_student_view_v1';

let channel: BroadcastChannel | null = null;
let studentWindow: Window | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  channel ??= new BroadcastChannel(STUDENT_VIEW_CHANNEL);
  return channel;
}

/**
 * Strict privacy boundary: allowlists ONLY public teaching fields.
 * Private Notes, account info, student info, and feedback history are NEVER included.
 */
export function buildSafeStudentPayload(input: {
  bookTitle: string;
  pageNumber: number;
  totalPages: number;
  pageImages: string[];
  publicNotesHtml: string;
  showNotes: boolean;
  timerText?: string | null;
  laser?: { x: number; y: number; active: boolean } | null;
}): StudentViewMessage {
  return {
    type: 'SYNC_STATE',
    bookTitle: String(input.bookTitle || 'TutorFlipbook').slice(0, 200),
    pageNumber: Math.max(1, Number(input.pageNumber) || 1),
    totalPages: Math.max(1, Number(input.totalPages) || 1),
    pageImages: (input.pageImages || []).slice(0, 2),
    publicNotesHtml: sanitizeNoteHtml(input.publicNotesHtml || ''),
    showNotes: Boolean(input.showNotes),
    timerText: input.timerText ?? null,
    laser: input.laser ? { x: input.laser.x, y: input.laser.y, active: Boolean(input.laser.active) } : null,
    timestamp: Date.now()
  };
}

export function broadcastToStudentView(payload: StudentViewMessage): void {
  const ch = getChannel();
  if (!ch) return;
  try {
    ch.postMessage(payload);
  } catch {
    // ignore channel errors
  }
}

export function openStudentViewWindow(): Window | null {
  if (typeof window === 'undefined') return null;
  const url = `${window.location.origin}${window.location.pathname}?studentView=1`;
  studentWindow = window.open(url, 'TutorFlipbook_StudentView', 'width=1200,height=780,menubar=no,toolbar=no,location=no,status=no');
  return studentWindow;
}

export function isStudentViewOpen(): boolean {
  return Boolean(studentWindow && !studentWindow.closed);
}

export function subscribeStudentView(onMessage: (msg: StudentViewMessage) => void): () => void {
  const ch = getChannel();
  if (!ch) return () => {};
  const handler = (ev: MessageEvent) => {
    const data = ev.data as StudentViewMessage | null;
    if (data && typeof data === 'object' && typeof data.type === 'string') {
      onMessage(data);
    }
  };
  ch.addEventListener('message', handler);
  return () => ch.removeEventListener('message', handler);
}
