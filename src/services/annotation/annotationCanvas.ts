import { loadPageAnnotations, savePageAnnotations } from './annotationDbService';
import { renderInteractiveOverlays } from './annotationOverlays';
import { attachVectorPointerHandlers } from './annotationPointer';
import { renderVectorCanvas } from './annotationRenderer';
import { AnnotationObject } from './annotationTypes';
import { broadcastToStudentView, buildAnnotationUpdatePayload, isStudentViewOpen } from '../lessons/studentViewChannel';
import { smartNotesState } from '../../components/smartNotes/smartNotesState';

const MAX_UNDO_STEPS = 50;

let activeBookId = '';
let activePageIndex = 0;
let currentObjects: AnnotationObject[] = [];
let undoStack: AnnotationObject[][] = [];
let redoStack: AnnotationObject[][] = [];
let annotationsVisible = true;
let penOnlyMode = false;
let saveTimer: number | null = null;

function activeSessionId(): string {
  return smartNotesState.activeSession?.id || 'default';
}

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

function broadcastAnnotations(): void {
  if (!isStudentViewOpen()) return;
  broadcastToStudentView(
    buildAnnotationUpdatePayload({ annotationsJson: JSON.stringify(annotationsVisible ? currentObjects : []) })
  );
}

function scheduleAnnotationSave(): void {
  if (!activeBookId) return;
  if (saveTimer) window.clearTimeout(saveTimer);
  const bId = activeBookId;
  const sId = activeSessionId();
  const pIdx = activePageIndex;
  const snapshot = cloneObjects(currentObjects);
  saveTimer = window.setTimeout(() => {
    void savePageAnnotations(bId, sId, pIdx, snapshot).catch(() => {});
  }, 250);
}

function commitChange(): void {
  redrawAll();
  scheduleAnnotationSave();
  broadcastAnnotations();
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

export function toggleAnnotationsVisibility(): boolean {
  annotationsVisible = !annotationsVisible;
  redrawAll();
  broadcastAnnotations();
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

export function switchAnnotationPage(bookId: string, pageIndex: number): void {
  activeBookId = bookId;
  activePageIndex = pageIndex;
  undoStack = [];
  redoStack = [];
  currentObjects = [];
  redrawAll();
  void loadPageAnnotations(bookId, activeSessionId(), pageIndex).then(rec => {
    if (activeBookId !== bookId || activePageIndex !== pageIndex) return;
    currentObjects = rec?.objects || [];
    redrawAll();
    broadcastAnnotations();
  }).catch(() => {});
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
}
