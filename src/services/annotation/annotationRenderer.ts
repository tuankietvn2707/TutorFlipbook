import { AnnotationObject, NormPoint, ShapeObject, StrokeObject } from './annotationTypes';

export interface FrameRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Computes the actual rendered PDF book bounding rect relative to the annotation canvas.
 * Ensures normalized (0..1) coordinates stay locked to the PDF page during zoom, pan, Split View, and resize.
 */
export function getPageFrameRect(canvas: HTMLCanvasElement): FrameRect {
  const canvasRect = canvas.getBoundingClientRect();
  const bookEl = document.getElementById('flipbook-book');
  if (bookEl) {
    const br = bookEl.getBoundingClientRect();
    if (br.width > 40 && br.height > 40) {
      return {
        left: br.left - canvasRect.left,
        top: br.top - canvasRect.top,
        width: br.width,
        height: br.height
      };
    }
  }
  return { left: 0, top: 0, width: canvas.width || 1, height: canvas.height || 1 };
}

export function clientToNormalized(canvas: HTMLCanvasElement, clientX: number, clientY: number): NormPoint {
  const cRect = canvas.getBoundingClientRect();
  const frame = getPageFrameRect(canvas);
  const localX = clientX - cRect.left - frame.left;
  const localY = clientY - cRect.top - frame.top;
  return {
    x: Math.max(0, Math.min(1, localX / Math.max(1, frame.width))),
    y: Math.max(0, Math.min(1, localY / Math.max(1, frame.height)))
  };
}

function drawArrowhead(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, size: number): void {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const headLen = Math.max(10, size * 4);
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
  ctx.stroke();
}

function renderStroke(ctx: CanvasRenderingContext2D, s: StrokeObject, f: FrameRect): void {
  if (!s.points.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const pxWidth = Math.max(1.5, (s.width / 1000) * f.width);
  if (s.kind === 'highlighter') {
    ctx.strokeStyle = s.color || 'rgba(250, 204, 21, 0.42)';
    ctx.lineWidth = pxWidth * 5;
  } else {
    ctx.strokeStyle = s.color || '#0284C7';
    ctx.lineWidth = pxWidth;
  }
  ctx.beginPath();
  const p0 = s.points[0];
  ctx.moveTo(f.left + p0.x * f.width, f.top + p0.y * f.height);
  for (let i = 1; i < s.points.length; i++) {
    ctx.lineTo(f.left + s.points[i].x * f.width, f.top + s.points[i].y * f.height);
  }
  if (s.points.length === 1) {
    ctx.lineTo(f.left + p0.x * f.width + 0.5, f.top + p0.y * f.height + 0.5);
  }
  ctx.stroke();
  ctx.restore();
}

function renderShape(ctx: CanvasRenderingContext2D, sh: ShapeObject, f: FrameRect): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const pxWidth = Math.max(1.5, (sh.width / 1000) * f.width);
  ctx.strokeStyle = sh.color || '#0284C7';
  ctx.lineWidth = pxWidth;

  const x1 = f.left + sh.x1 * f.width;
  const y1 = f.top + sh.y1 * f.height;
  const x2 = f.left + sh.x2 * f.width;
  const y2 = f.top + sh.y2 * f.height;

  ctx.beginPath();
  if (sh.kind === 'line' || sh.kind === 'arrow') {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    if (sh.kind === 'arrow') drawArrowhead(ctx, x1, y1, x2, y2, pxWidth);
  } else if (sh.kind === 'rect') {
    ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
  } else if (sh.kind === 'circle') {
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    const rx = Math.abs(x2 - x1) / 2;
    const ry = Math.abs(y2 - y1) / 2;
    ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function renderVectorCanvas(
  canvas: HTMLCanvasElement,
  objects: AnnotationObject[],
  visible: boolean,
  preview?: AnnotationObject | null,
  renderRevealBoxesOnCanvas = false
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!visible) return;

  const f = getPageFrameRect(canvas);
  const list = preview ? [...objects, preview] : objects;

  for (const obj of list) {
    if (obj.kind === 'pencil' || obj.kind === 'highlighter') {
      renderStroke(ctx, obj, f);
    } else if (obj.kind === 'line' || obj.kind === 'arrow' || obj.kind === 'rect' || obj.kind === 'circle') {
      renderShape(ctx, obj, f);
    } else if (renderRevealBoxesOnCanvas && obj.kind === 'reveal' && !obj.revealed) {
      ctx.save();
      ctx.fillStyle = obj.color || '#1E293B';
      const rx = f.left + obj.x * f.width;
      const ry = f.top + obj.y * f.height;
      const rw = obj.w * f.width;
      const rh = obj.h * f.height;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`#${obj.index}`, rx + rw / 2, ry + rh / 2);
      ctx.restore();
    }
  }
}

export function hitTestVectorObject(objects: AnnotationObject[], pt: NormPoint, tolerance = 0.025): string | null {
  for (let i = objects.length - 1; i >= 0; i--) {
    const o = objects[i];
    if (o.kind === 'pencil' || o.kind === 'highlighter') {
      for (const p of o.points) {
        if (Math.hypot(p.x - pt.x, p.y - pt.y) <= tolerance) return o.id;
      }
    } else if (o.kind === 'line' || o.kind === 'arrow' || o.kind === 'rect' || o.kind === 'circle') {
      const minX = Math.min(o.x1, o.x2) - tolerance;
      const maxX = Math.max(o.x1, o.x2) + tolerance;
      const minY = Math.min(o.y1, o.y2) - tolerance;
      const maxY = Math.max(o.y1, o.y2) + tolerance;
      if (pt.x >= minX && pt.x <= maxX && pt.y >= minY && pt.y <= maxY) return o.id;
    } else if (o.kind === 'text' || o.kind === 'sticky' || o.kind === 'reveal') {
      if (pt.x >= o.x && pt.x <= o.x + o.w && pt.y >= o.y && pt.y <= o.y + o.h) return o.id;
    }
  }
  return null;
}
