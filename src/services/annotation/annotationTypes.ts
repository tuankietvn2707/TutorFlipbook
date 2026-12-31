export interface NormPoint {
  x: number; // 0..1 relative to PDF page frame width
  y: number; // 0..1 relative to PDF page frame height
}

export interface StrokeObject {
  id: string;
  kind: 'pencil' | 'highlighter';
  color: string;
  width: number; // normalized stroke width (px / 1000)
  points: NormPoint[];
}

export interface ShapeObject {
  id: string;
  kind: 'line' | 'arrow' | 'rect' | 'circle';
  color: string;
  width: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface TextBoxObject {
  id: string;
  kind: 'text';
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  fontSize: number;
  color: string;
  bgColor: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
}

export interface StickyNoteObject {
  id: string;
  kind: 'sticky';
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  bgColor: string;
}

export interface AnswerRevealObject {
  id: string;
  kind: 'reveal';
  x: number;
  y: number;
  w: number;
  h: number;
  index: number;
  color: string;
  revealed: boolean;
}

export type AnnotationObject =
  | StrokeObject
  | ShapeObject
  | TextBoxObject
  | StickyNoteObject
  | AnswerRevealObject;

export interface PageAnnotationRecord {
  id: string; // bookId::sessionId::pageIndex
  bookId: string;
  sessionId: string;
  pageIndex: number;
  objects: AnnotationObject[];
  updatedAt: number;
  version: number;
  cloudRevision?: number;
}

export function makeAnnotationId(bookId: string, sessionId: string, pageIndex: number): string {
  return `${bookId}::${sessionId}::${pageIndex}`;
}
