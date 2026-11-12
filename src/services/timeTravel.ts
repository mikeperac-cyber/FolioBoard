import type {
  BranchDiffSummary,
  CanvasBranch,
  CanvasElement,
  TimelineKeyframe,
} from '../types/whiteboard';

export function recordKeyframe(
  log: TimelineKeyframe[],
  elements: CanvasElement[],
  label: string,
  maxFrames = 100
): TimelineKeyframe[] {
  const serialized = JSON.stringify(elements);
  if (log.length > 0 && JSON.stringify(log[log.length - 1].elements) === serialized) {
    return log;
  }

  const nextFrame: TimelineKeyframe = {
    id: `kf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: label.trim() || 'Canvas update',
    timestamp: Date.now(),
    elements: structuredClone(elements),
  };

  const combined = [...log, nextFrame];
  if (combined.length <= maxFrames) return combined;
  return combined.slice(combined.length - maxFrames);
}

export function forkCanvasBranch(
  name: string,
  parentBranchId: string | null,
  baseKeyframe: TimelineKeyframe
): CanvasBranch {
  return {
    id: `branch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || 'Option B',
    parentBranchId,
    baseKeyframeId: baseKeyframe.id,
    createdAt: Date.now(),
    headElements: structuredClone(baseKeyframe.elements),
  };
}

export function diffCanvasBranches(
  baseElements: CanvasElement[],
  branchElements: CanvasElement[]
): BranchDiffSummary {
  const baseMap = new Map(baseElements.map((e) => [e.id, e]));
  const branchMap = new Map(branchElements.map((e) => [e.id, e]));

  const addedIds: string[] = [];
  const modifiedIds: string[] = [];
  const removedIds: string[] = [];

  for (const el of branchElements) {
    const base = baseMap.get(el.id);
    if (!base) {
      addedIds.push(el.id);
    } else if (JSON.stringify(base) !== JSON.stringify(el)) {
      modifiedIds.push(el.id);
    }
  }

  for (const el of baseElements) {
    if (!branchMap.has(el.id)) {
      removedIds.push(el.id);
    }
  }

  return { addedIds, modifiedIds, removedIds };
}

export function mergeCanvasBranch(
  baseElements: CanvasElement[],
  branchElements: CanvasElement[]
): CanvasElement[] {
  const baseMap = new Map(baseElements.map((e) => [e.id, e]));
  const branchMap = new Map(branchElements.map((e) => [e.id, e]));
  const orderedIds: string[] = [];
  const seen = new Set<string>();

  for (const el of baseElements) {
    if (!seen.has(el.id)) {
      seen.add(el.id);
      orderedIds.push(el.id);
    }
  }
  for (const el of branchElements) {
    if (!seen.has(el.id)) {
      seen.add(el.id);
      orderedIds.push(el.id);
    }
  }

  const merged: CanvasElement[] = [];
  for (const id of orderedIds) {
    const baseEl = baseMap.get(id);
    const branchEl = branchMap.get(id);
    if (baseEl && branchEl) {
      const winner = branchEl.updatedAt >= baseEl.updatedAt ? branchEl : baseEl;
      merged.push(structuredClone(winner));
    } else if (branchEl) {
      merged.push(structuredClone(branchEl));
    } else if (baseEl) {
      merged.push(structuredClone(baseEl));
    }
  }

  return merged.sort((a, b) => a.zIndex - b.zIndex);
}
