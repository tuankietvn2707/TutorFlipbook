import { loadPageAnnotations } from './annotationDbService';
import { renderInteractiveOverlays } from './annotationOverlays';
import { attachVectorPointerHandlers } from './annotationPointer';
import { renderVectorCanvas } from './annotationRenderer';
import {
  AnnotationContext, flushAllPendingAnnotationSaves, flushAnnotationContext, scheduleContextSave
} from './annotationSaveQueue';
import { AnnotationObject } from './annotationTypes';
import { broadcastToStudentView, buildAnnotationUpdatePayload, isStudentViewOpen } from '../lessons/studentViewChannel';
import { showToast } from '../../utils/toast';
import { smartNotesState } from '../../components/smartNotes/smartNotesState';

export { flushAllPendingAnnotationSaves, flushAnnotationContext };
export type { AnnotationContext };

const MAX_UNDO_STEPS = 50;

let activeCtx: AnnotationContext | null = null;
let loadGen = 0;
let editGen = 0;
let currentObjects: AnnotationObject[] = [];
let undoStack: AnnotationObject[][] = [];
let redoStack: AnnotationObject[][] = [];
let annotationsVisible = true;
let penOnlyMode = false;

function getCanvas(): HTMLCanvasElement | null {
  return document.getElementById('annotation-canvas') as HTMLCanvasElement | null;
}

function cloneObjects(list: AnnotationObject[]): AnnotationObject[] {
  return JSON.parse(JSON.stringify(list));
}

function pushUndo(): void {
  undoStack.push(cloneObjects(currentObjects));
  if (undoStack.length > MAX_UNDO_STEPS) undoStack.shift();
  redoStack = [];
}

export function broadcastCurrentAnnotations(): void {
  if (!isStudentViewOpen()) return;
  broadcastToStudentView(
    buildAnnotationUpdatePayload({ annotationsJson: JSON.stringify(annotationsVisible ? currentObjects : []) })
  );
}

function commitChange(): void {
  editGen += 1;
  redrawAll();
  if (activeCtx) scheduleContextSave(activeCtx, currentObjects);
  broadcastCurrentAnnotations();
}

function redrawAll(): void {
  const canvas = getCanvas();
  if (!canvas) return;
  renderVectorCanvas(canvas, currentObjects, annotationsVisible, null, false);
  renderInteractiveOverlays(canvas, currentObjects, annotationsVisible, {
    onUpdate: (id, patch) => {
      pushUndo();
      currentObjects = currentObjects.map(o => (o.id === id ? ({ ...o, ...patch } as AnnotationObject) : o));
      commitChange();
    },
    onDelete: (id) => {
      pushUndo();
      currentObjects = currentObjects.filter(o => o.id !== id);
      commitChange();
    },
    onDuplicate: (id) => {
      const orig = currentObjects.find(o => o.id === id);
      if (!orig || (orig.kind !== 'text' && orig.kind !== 'sticky')) return;
      pushUndo();
      currentObjects = [...currentObjects, { ...orig, id: `ann_${Date.now()}`, x: Math.min(0.85, orig.x + 0.03), y: Math.min(0.85, orig.y + 0.03) }];
      commitChange();
    }
  });
}

export function setPenOnlyMode(enabled: boolean): void { penOnlyMode = enabled; }
export function isPenOnlyMode(): boolean { return penOnlyMode; }
export function areAnnotationsVisible(): boolean { return annotationsVisible; }
export function getCurrentAnnotationObjects(): AnnotationObject[] { return cloneObjects(currentObjects); }
export function getActiveAnnotationContext(): AnnotationContext | null { return activeCtx ? { ...activeCtx } : null; }

export function toggleAnnotationsVisibility(): boolean {
  annotationsVisible = !annotationsVisible;
  redrawAll();
  broadcastCurrentAnnotations();
  return annotationsVisible;
}

export function revealAllAnswers(): void {
  pushUndo();
  currentObjects = currentObjects.map(o => (o.kind === 'reveal' ? { ...o, revealed: true } : o));
  commitChange();
}

export function hideAllAnswers(): void {
  pushUndo();
  currentObjects = currentObjects.map(o => (o.kind === 'reveal' ? { ...o, revealed: false } : o));
  commitChange();
}

export function clearAllAnnotations(): void {
  if (!currentObjects.length) return;
  pushUndo();
  currentObjects = [];
  commitChange();
}

export function undoLastAnnotation(): boolean {
  if (!undoStack.length) return false;
  redoStack.push(cloneObjects(currentObjects));
  currentObjects = undoStack.pop()!;
  commitChange();
  return true;
}

export function redoLastAnnotation(): boolean {
  if (!redoStack.length) return false;
  undoStack.push(cloneObjects(currentObjects));
  currentObjects = redoStack.pop()!;
  commitChange();
  return true;
}

export async function switchAnnotationContext(bookId: string, sessionId: string, pageIndex: number): Promise<void> {
  if (!bookId || !sessionId) return;
  if (activeCtx) {
    void flushAnnotationContext(activeCtx);
  }
  const myLoadGen = ++loadGen;
  const startEditGen = editGen;
  activeCtx = { bookId, sessionId, pageIndex };
  undoStack = [];
  redoStack = [];
  currentObjects = [];
  redrawAll();
  broadcastCurrentAnnotations();

  try {
    const rec = await loadPageAnnotations(bookId, sessionId, pageIndex);
    if (myLoadGen !== loadGen || editGen !== startEditGen) return;
    currentObjects = rec?.objects ? cloneObjects(rec.objects) : [];
    redrawAll();
    broadcastCurrentAnnotations();
  } catch (err: any) {
    if (myLoadGen !== loadGen) return;
    showToast(`⚠️ Không thể tải chú thích trang ${pageIndex + 1}: ${err?.message || ''}`);
  }
}

export function switchAnnotationPage(bookId: string, pageIndex: number): void {
  const sessionId = smartNotesState.activeSession?.id;
  if (!bookId || !sessionId) return;
  void switchAnnotationContext(bookId, sessionId, pageIndex);
}

export function resizeAnnotationCanvas(): void {
  const canvas = getCanvas();
  const stage = document.getElementById('reader-stage');
  const readerContainer = document.getElementById('view-reader-container');
  if (!canvas || !stage) return;
  if (readerContainer && readerContainer.classList.contains('hidden')) return;
  const width = stage.clientWidth || window.innerWidth;
  const height = stage.clientHeight || window.innerHeight;
  if (width <= 0 || height <= 0) return;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  redrawAll();
}

export function setupCanvasDrawing(canvas: HTMLCanvasElement): void {
  attachVectorPointerHandlers(canvas, {
    isPenOnly: () => penOnlyMode,
    areVisible: () => annotationsVisible,
    getObjects: () => currentObjects,
    setObjects: (next) => { currentObjects = next; },
    pushUndo,
    commitChange
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flushAllPendingAnnotationSaves();
  });
  window.addEventListener('pagehide', () => { void flushAllPendingAnnotationSaves(); });
}
