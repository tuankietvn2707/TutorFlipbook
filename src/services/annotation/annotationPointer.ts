import { getAnnotationState, setDrawingTool } from './annotationState';
import { clientToNormalized, hitTestVectorObject, renderVectorCanvas } from './annotationRenderer';
import { AnnotationObject, AnswerRevealObject, ShapeObject, StrokeObject } from './annotationTypes';

export interface PointerDrawHost {
  isPenOnly: () => boolean;
  areVisible: () => boolean;
  getObjects: () => AnnotationObject[];
  setObjects: (next: AnnotationObject[]) => void;
  pushUndo: () => void;
  commitChange: () => void;
}

export function attachVectorPointerHandlers(canvas: HTMLCanvasElement, host: PointerDrawHost): void {
  let isDrawing = false;
  let draftObject: AnnotationObject | null = null;

  canvas.addEventListener('pointerdown', (e: PointerEvent) => {
    const { currentDrawingTool, inkColor, strokeSize } = getAnnotationState();
    if (currentDrawingTool === 'none') return;
    if (host.isPenOnly() && e.pointerType === 'touch') return;

    const pt = clientToNormalized(canvas, e.clientX, e.clientY);

    if (currentDrawingTool === 'eraser') {
      const hitId = hitTestVectorObject(host.getObjects(), pt, 0.03);
      if (hitId) {
        host.pushUndo();
        host.setObjects(host.getObjects().filter(o => o.id !== hitId));
        host.commitChange();
      }
      return;
    }

    if (currentDrawingTool === 'text' || currentDrawingTool === 'sticky') {
      host.pushUndo();
      const id = `ann_${Date.now()}`;
      const newObj: AnnotationObject = currentDrawingTool === 'text'
        ? { id, kind: 'text', x: pt.x, y: pt.y, w: 0.24, h: 0.06, text: 'Nhập chữ...', fontSize: 16, color: inkColor, bgColor: 'rgba(255,255,255,0.9)' }
        : { id, kind: 'sticky', x: pt.x, y: pt.y, w: 0.22, h: 0.16, text: 'Ghi chú...', bgColor: '#FEF08A' };
      host.setObjects([...host.getObjects(), newObj]);
      setDrawingTool('none');
      host.commitChange();
      window.setTimeout(() => {
        const ed = document.querySelector<HTMLElement>(`[data-ann-edit="${id}"]`);
        if (ed) { ed.focus(); document.execCommand('selectAll', false); }
      }, 20);
      return;
    }

    isDrawing = true;
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    const id = `ann_${Date.now()}`;
    const normWidth = strokeSize * 1.4;

    if (currentDrawingTool === 'pencil' || currentDrawingTool === 'highlighter') {
      draftObject = {
        id, kind: currentDrawingTool,
        color: currentDrawingTool === 'highlighter' ? 'rgba(250, 204, 21, 0.42)' : inkColor,
        width: normWidth, points: [pt]
      } as StrokeObject;
    } else if (currentDrawingTool === 'reveal') {
      const nextIndex = host.getObjects().filter(o => o.kind === 'reveal').length + 1;
      draftObject = { id, kind: 'reveal', x: pt.x, y: pt.y, w: 0.01, h: 0.01, index: nextIndex, color: '#1E293B', revealed: false } as AnswerRevealObject;
    } else {
      draftObject = { id, kind: currentDrawingTool as ShapeObject['kind'], color: inkColor, width: normWidth, x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y } as ShapeObject;
    }
    renderVectorCanvas(canvas, host.getObjects(), host.areVisible(), draftObject, true);
  });

  canvas.addEventListener('pointermove', (e: PointerEvent) => {
    if (!isDrawing || !draftObject) return;
    const pt = clientToNormalized(canvas, e.clientX, e.clientY);
    if (draftObject.kind === 'pencil' || draftObject.kind === 'highlighter') {
      draftObject.points.push(pt);
    } else if (draftObject.kind === 'reveal') {
      draftObject.w = Math.max(0.03, Math.abs(pt.x - draftObject.x));
      draftObject.h = Math.max(0.025, Math.abs(pt.y - draftObject.y));
    } else if (draftObject.kind === 'line' || draftObject.kind === 'arrow' || draftObject.kind === 'rect' || draftObject.kind === 'circle') {
      draftObject.x2 = pt.x;
      draftObject.y2 = pt.y;
    }
    renderVectorCanvas(canvas, host.getObjects(), host.areVisible(), draftObject, true);
  });

  const endStroke = (e: PointerEvent) => {
    if (!isDrawing || !draftObject) return;
    isDrawing = false;
    host.pushUndo();
    host.setObjects([...host.getObjects(), draftObject]);
    draftObject = null;
    host.commitChange();
    try { if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId); } catch {}
  };
  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);
}
