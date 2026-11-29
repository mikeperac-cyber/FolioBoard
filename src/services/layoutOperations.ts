import type { CanvasElement } from '../types/whiteboard';

export type AlignMode = 'left' | 'center-h' | 'right' | 'top' | 'middle-v' | 'bottom';
export type DistributeAxis = 'horizontal' | 'vertical';
export type MatchSizeMode = 'width' | 'height' | 'both';
export type ZOrderAction = 'front' | 'forward' | 'backward' | 'back';

function isTransformable(el: CanvasElement, idSet: Set<string>): boolean {
  return idSet.has(el.id) && el.type !== 'connector' && !el.locked;
}

function shiftElement(el: CanvasElement, dx: number, dy: number): CanvasElement {
  const now = Date.now();
  if (el.type === 'pen') {
    return {
      ...el,
      x: el.x + dx,
      y: el.y + dy,
      points: el.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
      updatedAt: now,
    };
  }
  return { ...el, x: el.x + dx, y: el.y + dy, updatedAt: now };
}

export function alignElements(
  elements: CanvasElement[],
  selectedIds: string[],
  mode: AlignMode
): { nextElements: CanvasElement[]; changed: CanvasElement[] } {
  const idSet = new Set(selectedIds);
  const targets = elements.filter((el) => isTransformable(el, idSet));
  if (targets.length < 2) return { nextElements: elements, changed: [] };

  const minX = Math.min(...targets.map((e) => e.x));
  const maxX = Math.max(...targets.map((e) => e.x + e.width));
  const midX = (minX + maxX) / 2;
  const minY = Math.min(...targets.map((e) => e.y));
  const maxY = Math.max(...targets.map((e) => e.y + e.height));
  const midY = (minY + maxY) / 2;

  const changedMap = new Map<string, CanvasElement>();
  for (const el of targets) {
    let nx = el.x;
    let ny = el.y;
    switch (mode) {
      case 'left':
        nx = minX;
        break;
      case 'center-h':
        nx = midX - el.width / 2;
        break;
      case 'right':
        nx = maxX - el.width;
        break;
      case 'top':
        ny = minY;
        break;
      case 'middle-v':
        ny = midY - el.height / 2;
        break;
      case 'bottom':
        ny = maxY - el.height;
        break;
    }
    const dx = Math.round(nx) - el.x;
    const dy = Math.round(ny) - el.y;
    if (dx !== 0 || dy !== 0) {
      changedMap.set(el.id, shiftElement(el, dx, dy));
    }
  }

  return {
    nextElements: elements.map((el) => changedMap.get(el.id) || el),
    changed: Array.from(changedMap.values()),
  };
}

export function distributeElements(
  elements: CanvasElement[],
  selectedIds: string[],
  axis: DistributeAxis
): { nextElements: CanvasElement[]; changed: CanvasElement[] } {
  const idSet = new Set(selectedIds);
  const targets = elements.filter((el) => isTransformable(el, idSet));
  if (targets.length < 3) return { nextElements: elements, changed: [] };

  const sorted = [...targets].sort((a, b) =>
    axis === 'horizontal' ? a.x - b.x : a.y - b.y
  );

  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const totalSpan =
    axis === 'horizontal'
      ? last.x + last.width - first.x
      : last.y + last.height - first.y;
  const sumSize = sorted.reduce(
    (sum, e) => sum + (axis === 'horizontal' ? e.width : e.height),
    0
  );
  const gap = (totalSpan - sumSize) / (sorted.length - 1);

  const changedMap = new Map<string, CanvasElement>();
  let cursor = axis === 'horizontal' ? first.x : first.y;

  for (const el of sorted) {
    const targetPos = Math.round(cursor);
    const dx = axis === 'horizontal' ? targetPos - el.x : 0;
    const dy = axis === 'vertical' ? targetPos - el.y : 0;
    if (dx !== 0 || dy !== 0) {
      changedMap.set(el.id, shiftElement(el, dx, dy));
    }
    cursor += (axis === 'horizontal' ? el.width : el.height) + gap;
  }

  return {
    nextElements: elements.map((el) => changedMap.get(el.id) || el),
    changed: Array.from(changedMap.values()),
  };
}

export function matchElementSizes(
  elements: CanvasElement[],
  selectedIds: string[],
  dim: MatchSizeMode
): { nextElements: CanvasElement[]; changed: CanvasElement[] } {
  const idSet = new Set(selectedIds);
  const targets = elements.filter(
    (el) => isTransformable(el, idSet) && el.type !== 'pen'
  );
  if (targets.length < 2) return { nextElements: elements, changed: [] };

  const ref = targets[0];
  const now = Date.now();
  const changedMap = new Map<string, CanvasElement>();

  for (const el of targets.slice(1)) {
    const nw = dim === 'width' || dim === 'both' ? ref.width : el.width;
    const nh = dim === 'height' || dim === 'both' ? ref.height : el.height;
    if (nw !== el.width || nh !== el.height) {
      changedMap.set(el.id, { ...el, width: nw, height: nh, updatedAt: now });
    }
  }

  return {
    nextElements: elements.map((el) => changedMap.get(el.id) || el),
    changed: Array.from(changedMap.values()),
  };
}

export function tidyGridElements(
  elements: CanvasElement[],
  selectedIds: string[],
  gap = 28
): { nextElements: CanvasElement[]; changed: CanvasElement[] } {
  const idSet = new Set(selectedIds);
  const targets = elements
    .filter((el) => isTransformable(el, idSet))
    .sort((a, b) => a.y - b.y || a.x - b.x);
  if (targets.length < 2) return { nextElements: elements, changed: [] };

  const cols = Math.ceil(Math.sqrt(targets.length));
  const originX = Math.min(...targets.map((e) => e.x));
  const originY = Math.min(...targets.map((e) => e.y));
  const cellW = Math.max(...targets.map((e) => e.width));
  const cellH = Math.max(...targets.map((e) => e.height));

  const changedMap = new Map<string, CanvasElement>();
  targets.forEach((el, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const nx = Math.round(originX + col * (cellW + gap));
    const ny = Math.round(originY + row * (cellH + gap));
    const dx = nx - el.x;
    const dy = ny - el.y;
    if (dx !== 0 || dy !== 0) {
      changedMap.set(el.id, shiftElement(el, dx, dy));
    }
  });

  return {
    nextElements: elements.map((el) => changedMap.get(el.id) || el),
    changed: Array.from(changedMap.values()),
  };
}

export function groupElements(
  elements: CanvasElement[],
  selectedIds: string[]
): { nextElements: CanvasElement[]; changed: CanvasElement[]; groupId: string | null } {
  const idSet = new Set(selectedIds);
  const targets = elements.filter(
    (el) => idSet.has(el.id) && el.type !== 'connector' && !el.locked
  );
  if (targets.length < 2) return { nextElements: elements, changed: [], groupId: null };

  const groupId = `grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const now = Date.now();
  const changed: CanvasElement[] = [];
  const nextElements = elements.map((el) => {
    if (!idSet.has(el.id) || el.type === 'connector' || el.locked) return el;
    const updated = { ...el, groupId, updatedAt: now };
    changed.push(updated);
    return updated;
  });
  return { nextElements, changed, groupId };
}

export function ungroupElements(
  elements: CanvasElement[],
  selectedIds: string[]
): { nextElements: CanvasElement[]; changed: CanvasElement[] } {
  const idSet = new Set(selectedIds);
  const groupIds = new Set(
    elements
      .filter((el) => idSet.has(el.id) && el.groupId && !el.locked)
      .map((el) => el.groupId!)
  );
  if (groupIds.size === 0) return { nextElements: elements, changed: [] };

  const now = Date.now();
  const changed: CanvasElement[] = [];
  const nextElements = elements.map((el) => {
    if (!el.groupId || !groupIds.has(el.groupId) || el.locked) return el;
    const updated = { ...el, groupId: undefined, updatedAt: now };
    changed.push(updated);
    return updated;
  });
  return { nextElements, changed };
}

export function expandSelectionWithGroups(
  elements: CanvasElement[],
  selectedIds: string[]
): string[] {
  const idSet = new Set(selectedIds);
  const groupIds = new Set(
    elements.filter((el) => idSet.has(el.id) && el.groupId).map((el) => el.groupId!)
  );
  if (groupIds.size === 0) return selectedIds;

  const out = new Set(selectedIds);
  for (const el of elements) {
    if (el.groupId && groupIds.has(el.groupId)) {
      out.add(el.id);
    }
  }
  return Array.from(out);
}

export function toggleLockElements(
  elements: CanvasElement[],
  selectedIds: string[],
  forceLock?: boolean
): { nextElements: CanvasElement[]; changed: CanvasElement[]; locked: boolean } {
  const idSet = new Set(selectedIds);
  const targets = elements.filter((el) => idSet.has(el.id));
  if (targets.length === 0) {
    return { nextElements: elements, changed: [], locked: false };
  }
  const allCurrentlyLocked = targets.every((el) => Boolean(el.locked));
  const nextLocked = typeof forceLock === 'boolean' ? forceLock : !allCurrentlyLocked;
  const now = Date.now();
  const changed: CanvasElement[] = [];
  const nextElements = elements.map((el) => {
    if (!idSet.has(el.id)) return el;
    const updated = { ...el, locked: nextLocked, updatedAt: now };
    changed.push(updated);
    return updated;
  });
  return { nextElements, changed, locked: nextLocked };
}

export function filterDeletableIds(
  elements: CanvasElement[],
  ids: string[]
): string[] {
  const lockedIds = new Set(elements.filter((e) => e.locked).map((e) => e.id));
  return ids.filter((id) => !lockedIds.has(id));
}

export function reorderElementsZ(
  elements: CanvasElement[],
  selectedIds: string[],
  action: ZOrderAction
): { nextElements: CanvasElement[]; changed: CanvasElement[] } {
  const idSet = new Set(selectedIds);
  const targets = elements.filter(
    (el) => idSet.has(el.id) && el.type !== 'frame' && !el.locked
  );
  if (targets.length === 0) return { nextElements: elements, changed: [] };

  const targetIds = new Set(targets.map((t) => t.id));
  const sortedTargets = [...targets].sort((a, b) => a.zIndex - b.zIndex);
  const nonFramePeers = elements.filter(
    (e) => e.type !== 'frame' && !targetIds.has(e.id)
  );
  const minPeerZ =
    nonFramePeers.length > 0
      ? nonFramePeers.reduce((m, e) => Math.min(m, e.zIndex), Infinity)
      : 1;
  const maxZ = elements.reduce((m, e) => Math.max(m, e.zIndex), 1);
  const now = Date.now();
  const changed: CanvasElement[] = [];

  if (action === 'front') {
    const targetNewZ = new Map<string, number>();
    sortedTargets.forEach((t, idx) => {
      targetNewZ.set(t.id, maxZ + 1 + idx);
    });
    const nextElements = elements.map((el) => {
      const nz = targetNewZ.get(el.id);
      if (nz === undefined || nz === el.zIndex) return el;
      const updated = { ...el, zIndex: nz, updatedAt: now };
      changed.push(updated);
      return updated;
    });
    return { nextElements, changed };
  }

  if (action === 'back') {
    const neededSpan = sortedTargets.length;
    if (minPeerZ <= neededSpan) {
      const shift = neededSpan + 1 - minPeerZ;
      const targetNewZ = new Map<string, number>();
      sortedTargets.forEach((t, idx) => {
        targetNewZ.set(t.id, 1 + idx);
      });
      const nextElements = elements.map((el) => {
        if (el.type === 'frame' || el.locked) return el;
        const nz = targetNewZ.get(el.id);
        if (nz !== undefined) {
          if (el.zIndex !== nz) {
            const updated = { ...el, zIndex: nz, updatedAt: now };
            changed.push(updated);
            return updated;
          }
          return el;
        }
        const shiftedZ = el.zIndex + shift;
        const updated = { ...el, zIndex: shiftedZ, updatedAt: now };
        changed.push(updated);
        return updated;
      });
      return { nextElements, changed };
    }

    const baseZ = Math.max(1, minPeerZ - neededSpan);
    const targetNewZ = new Map<string, number>();
    sortedTargets.forEach((t, idx) => {
      targetNewZ.set(t.id, baseZ + idx);
    });
    const nextElements = elements.map((el) => {
      const nz = targetNewZ.get(el.id);
      if (nz === undefined || nz === el.zIndex) return el;
      const updated = { ...el, zIndex: nz, updatedAt: now };
      changed.push(updated);
      return updated;
    });
    return { nextElements, changed };
  }

  const peerZs = nonFramePeers.map((e) => e.zIndex).sort((a, b) => a - b);
  const nextElements = elements.map((el) => {
    if (!targetIds.has(el.id)) return el;
    let nz = el.zIndex;
    if (action === 'forward') {
      const nextHigher = peerZs.find((z) => z > el.zIndex);
      nz = nextHigher !== undefined ? nextHigher + 1 : el.zIndex + 1;
    } else if (action === 'backward') {
      let prevLower: number | undefined;
      for (let i = peerZs.length - 1; i >= 0; i--) {
        if (peerZs[i] < el.zIndex) {
          prevLower = peerZs[i];
          break;
        }
      }
      nz = prevLower !== undefined ? Math.max(1, prevLower - 1) : Math.max(1, el.zIndex - 1);
    }
    if (nz !== el.zIndex) {
      const updated = { ...el, zIndex: nz, updatedAt: now };
      changed.push(updated);
      return updated;
    }
    return el;
  });

  return { nextElements, changed };
}
