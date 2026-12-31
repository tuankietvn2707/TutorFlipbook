import { savePageAnnotations } from './annotationDbService';
import { AnnotationObject, makeAnnotationId } from './annotationTypes';
import { enqueueStudioSync } from '../firebase/studioSyncQueue';
import { showToast } from '../../utils/toast';

export interface AnnotationContext {
  bookId: string;
  sessionId: string;
  pageIndex: number;
}

const DEBOUNCE_MS = 200;
const pendingTimers = new Map<string, number>();
const pendingSnapshots = new Map<string, { ctx: AnnotationContext; objects: AnnotationObject[] }>();
const saveQueues = new Map<string, Promise<boolean>>();

function cloneObjects(list: AnnotationObject[]): AnnotationObject[] {
  return JSON.parse(JSON.stringify(list));
}

function ctxKey(ctx: AnnotationContext): string {
  return makeAnnotationId(ctx.bookId, ctx.sessionId, ctx.pageIndex);
}

export function enqueueContextSave(ctx: AnnotationContext, objects: AnnotationObject[]): Promise<boolean> {
  const key = ctxKey(ctx);
  const frozenCtx: AnnotationContext = { ...ctx };
  const frozenObjs = cloneObjects(objects);
  pendingSnapshots.delete(key);

  const prev = saveQueues.get(key) || Promise.resolve(true);
  const next = prev.catch(() => false).then(async (): Promise<boolean> => {
    try {
      const saved = await savePageAnnotations(frozenCtx.bookId, frozenCtx.sessionId, frozenCtx.pageIndex, frozenObjs);
      void enqueueStudioSync({
        kind: 'annotation',
        id: saved.id,
        bookId: saved.bookId,
        sessionId: saved.sessionId,
        pageIndex: saved.pageIndex
      });
      return true;
    } catch (err: any) {
      showToast(`⚠️ Lỗi lưu chú thích trang ${frozenCtx.pageIndex + 1}: ${err?.message || 'Thử lại sau'}`);
      return false;
    }
  });
  saveQueues.set(key, next);
  return next;
}

export function scheduleContextSave(ctx: AnnotationContext, objects: AnnotationObject[]): void {
  if (!ctx.bookId || !ctx.sessionId) return;
  const frozenCtx: AnnotationContext = { ...ctx };
  const key = ctxKey(frozenCtx);
  pendingSnapshots.set(key, { ctx: frozenCtx, objects: cloneObjects(objects) });

  const oldTimer = pendingTimers.get(key);
  if (oldTimer !== undefined) window.clearTimeout(oldTimer);
  pendingTimers.set(key, window.setTimeout(() => {
    pendingTimers.delete(key);
    const snap = pendingSnapshots.get(key);
    if (snap) void enqueueContextSave(snap.ctx, snap.objects);
  }, DEBOUNCE_MS));
}

export async function flushAnnotationContext(ctx: AnnotationContext | null): Promise<boolean> {
  if (!ctx) return true;
  const key = ctxKey(ctx);
  const timer = pendingTimers.get(key);
  if (timer !== undefined) {
    window.clearTimeout(timer);
    pendingTimers.delete(key);
  }
  const snap = pendingSnapshots.get(key);
  if (snap) return enqueueContextSave(snap.ctx, snap.objects);
  return (await saveQueues.get(key)) ?? true;
}

export async function flushAllPendingAnnotationSaves(): Promise<boolean> {
  const keys = Array.from(new Set([...pendingTimers.keys(), ...pendingSnapshots.keys(), ...saveQueues.keys()]));
  const results = await Promise.all(
    keys.map(k => {
      const timer = pendingTimers.get(k);
      if (timer !== undefined) { window.clearTimeout(timer); pendingTimers.delete(k); }
      const snap = pendingSnapshots.get(k);
      if (snap) return enqueueContextSave(snap.ctx, snap.objects);
      return saveQueues.get(k) || Promise.resolve(true);
    })
  );
  return results.every(Boolean);
}
