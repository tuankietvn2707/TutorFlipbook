import { sanitizeNoteHtml } from '../notes/notesSanitizer';

export type StudentViewMsgType =
  | 'STUDENT_READY'
  | 'PAGE_UPDATE'
  | 'NOTES_UPDATE'
  | 'ANNOTATION_UPDATE'
  | 'TIMER_UPDATE'
  | 'LASER_UPDATE'
  | 'CLEAR_STAGE';

export interface StudentViewPayload {
  type: StudentViewMsgType;
  channelId: string;
  bookTitle?: string;
  pageNumber?: number;
  totalPages?: number;
  pageImages?: string[];
  publicNotesHtml?: string;
  showNotes?: boolean;
  annotationsJson?: string;
  timerText?: string | null;
  laser?: { x: number; y: number; active: boolean } | null;
  timestamp: number;
}

const CHANNEL_PREFIX = 'tutorflipbook_sv_';
let teacherChannelId: string | null = null;
let teacherChannel: BroadcastChannel | null = null;
let studentWindow: Window | null = null;

export function getTeacherChannelId(): string {
  if (!teacherChannelId) {
    teacherChannelId = `win_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
  return teacherChannelId;
}

export function createIsolatedChannel(channelId: string): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  return new BroadcastChannel(`${CHANNEL_PREFIX}${channelId}`);
}

function getTeacherChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  teacherChannel ??= createIsolatedChannel(getTeacherChannelId());
  return teacherChannel;
}

export function buildPageUpdatePayload(input: {
  channelId?: string;
  bookTitle: string;
  pageNumber: number;
  totalPages: number;
  pageImages: string[];
}): StudentViewPayload {
  return {
    type: 'PAGE_UPDATE',
    channelId: input.channelId || getTeacherChannelId(),
    bookTitle: String(input.bookTitle || 'TutorFlipbook').slice(0, 200),
    pageNumber: Math.max(1, Number(input.pageNumber) || 1),
    totalPages: Math.max(1, Number(input.totalPages) || 1),
    pageImages: (input.pageImages || []).slice(0, 2),
    timestamp: Date.now()
  };
}

export function buildNotesUpdatePayload(input: {
  channelId?: string;
  publicNotesHtml: string;
  showNotes: boolean;
}): StudentViewPayload {
  return {
    type: 'NOTES_UPDATE',
    channelId: input.channelId || getTeacherChannelId(),
    publicNotesHtml: sanitizeNoteHtml(input.publicNotesHtml || ''),
    showNotes: Boolean(input.showNotes),
    timestamp: Date.now()
  };
}

export function buildAnnotationUpdatePayload(input: {
  channelId?: string;
  annotationsJson: string;
}): StudentViewPayload {
  return {
    type: 'ANNOTATION_UPDATE',
    channelId: input.channelId || getTeacherChannelId(),
    annotationsJson: input.annotationsJson || '[]',
    timestamp: Date.now()
  };
}

export function buildTimerUpdatePayload(timerText: string | null, channelId?: string): StudentViewPayload {
  return {
    type: 'TIMER_UPDATE',
    channelId: channelId || getTeacherChannelId(),
    timerText,
    timestamp: Date.now()
  };
}

export function buildLaserUpdatePayload(
  laser: { x: number; y: number; active: boolean } | null,
  channelId?: string
): StudentViewPayload {
  return {
    type: 'LASER_UPDATE',
    channelId: channelId || getTeacherChannelId(),
    laser: laser ? { x: laser.x, y: laser.y, active: Boolean(laser.active) } : null,
    timestamp: Date.now()
  };
}

export function buildClearStagePayload(channelId?: string): StudentViewPayload {
  return {
    type: 'CLEAR_STAGE',
    channelId: channelId || getTeacherChannelId(),
    timestamp: Date.now()
  };
}

export function broadcastToStudentView(payload: StudentViewPayload): void {
  const ch = getTeacherChannel();
  if (!ch) return;
  try {
    ch.postMessage(payload);
  } catch {
    // ignore channel errors
  }
}

export function onStudentViewReady(callback: () => void): () => void {
  const ch = getTeacherChannel();
  if (!ch) return () => {};
  const expectedId = getTeacherChannelId();
  const handler = (ev: MessageEvent) => {
    const data = ev.data as StudentViewPayload | null;
    if (data && data.type === 'STUDENT_READY' && data.channelId === expectedId) {
      callback();
    }
  };
  ch.addEventListener('message', handler);
  return () => ch.removeEventListener('message', handler);
}

export function openStudentViewWindow(): Window | null {
  if (typeof window === 'undefined') return null;
  const chId = getTeacherChannelId();
  const url = `${window.location.origin}${window.location.pathname}?studentView=1&channel=${encodeURIComponent(chId)}`;
  studentWindow = window.open(url, `TutorFlipbook_SV_${chId}`, 'width=1200,height=780,menubar=no,toolbar=no,location=no,status=no');
  return studentWindow;
}

export function isStudentViewOpen(): boolean {
  return Boolean(studentWindow && !studentWindow.closed);
}

export function subscribeIsolatedStudentView(
  channelId: string,
  onMessage: (msg: StudentViewPayload) => void
): () => void {
  const ch = createIsolatedChannel(channelId);
  if (!ch) return () => {};
  const handler = (ev: MessageEvent) => {
    const data = ev.data as StudentViewPayload | null;
    if (data && typeof data === 'object' && data.channelId === channelId) {
      onMessage(data);
    }
  };
  ch.addEventListener('message', handler);
  try {
    ch.postMessage({ type: 'STUDENT_READY', channelId, timestamp: Date.now() });
  } catch {
    // ignore
  }
  return () => {
    ch.removeEventListener('message', handler);
    ch.close();
  };
}
