import type {
  CanvasElement,
  ConnectorElement,
  FrameElement,
  PenElement,
  Point,
  ShapeElement,
  ShapeKind,
  StickyElement,
} from '../types/whiteboard';
import { getChildIdsInsideFrame } from '../utils/geometry';
import { invalidateWorkspaceIndexCache } from './workspaceStore';

/* ============================================================================
 * 1. MAGIC INK — Freehand Pen Stroke to Crisp Vector Shape Recognition
 * ========================================================================== */

export interface RecognizedShapeResult {
  shape: ShapeKind;
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
}

export function recognizeHandDrawnShape(
  points: Point[]
): RecognizedShapeResult | null {
  if (!points || points.length < 6) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let pathLen = 0;

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
    if (i > 0) {
      pathLen += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
    }
  }

  const width = maxX - minX;
  const height = maxY - minY;
  const diag = Math.hypot(width, height);
  if (diag < 28 || pathLen < 32) return null;

  const first = points[0];
  const last = points[points.length - 1];
  const endToEnd = Math.hypot(last.x - first.x, last.y - first.y);

  // Straight line / arrow detection (open stroke whose path length ≈ end-to-end distance)
  if (endToEnd / pathLen > 0.88 && width > 24) {
    return {
      shape: 'arrow',
      x: Math.round(minX),
      y: Math.round(minY - Math.max(0, (36 - height) / 2)),
      width: Math.max(64, Math.round(width)),
      height: Math.max(36, Math.round(height)),
      confidence: Number((endToEnd / pathLen).toFixed(2)),
    };
  }

  // Must be roughly closed for polygon/ellipse recognition
  const isClosed = endToEnd <= Math.max(42, diag * 0.36);
  if (!isClosed || width < 22 || height < 22) return null;

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const rx = Math.max(1, width / 2);
  const ry = Math.max(1, height / 2);

  // Measure fit against an ellipse: (dx/rx)^2 + (dy/ry)^2 ≈ 1
  let ellipseErrSum = 0;
  // Measure fit against a rectangle border
  let rectErrSum = 0;
  // Measure fit against a diamond: |dx/rx| + |dy/ry| ≈ 1
  let diamondErrSum = 0;
  // Measure fit against an upright triangle
  let topClusterCount = 0;
  let bottomSpreadWidth = 0;
  let bottomMinX = Infinity;
  let bottomMaxX = -Infinity;

  for (const p of points) {
    const nx = (p.x - cx) / rx;
    const ny = (p.y - cy) / ry;

    const eDist = Math.abs(Math.hypot(nx, ny) - 1);
    ellipseErrSum += eDist;

    const rDist = Math.min(Math.abs(Math.abs(nx) - 1), Math.abs(Math.abs(ny) - 1));
    rectErrSum += rDist;

    const dDist = Math.abs(Math.abs(nx) + Math.abs(ny) - 1);
    diamondErrSum += dDist;

    if (ny < -0.55 && Math.abs(nx) < 0.4) topClusterCount++;
    if (ny > 0.55) {
      bottomMinX = Math.min(bottomMinX, p.x);
      bottomMaxX = Math.max(bottomMaxX, p.x);
    }
  }

  const n = points.length;
  const ellipseErr = ellipseErrSum / n;
  const rectErr = rectErrSum / n;
  const diamondErr = diamondErrSum / n;

  if (bottomMaxX > bottomMinX) {
    bottomSpreadWidth = bottomMaxX - bottomMinX;
  }

  // Check upright triangle heuristic: narrow apex at top, wide base at bottom, and poor rect/ellipse fit
  const isTriangle =
    topClusterCount >= Math.max(2, Math.floor(n * 0.05)) &&
    bottomSpreadWidth >= width * 0.65 &&
    rectErr > 0.14 &&
    ellipseErr > 0.14 &&
    diamondErr > 0.14;

  if (isTriangle) {
    return {
      shape: 'triangle',
      x: Math.round(minX),
      y: Math.round(minY),
      width: Math.round(width),
      height: Math.round(height),
      confidence: 0.82,
    };
  }

  const candidates: Array<{ shape: ShapeKind; err: number }> = [
    { shape: 'ellipse', err: ellipseErr },
    { shape: 'rect', err: rectErr },
    { shape: 'diamond', err: diamondErr },
  ];
  candidates.sort((a, b) => a.err - b.err);

  const best = candidates[0];
  if (best.err > 0.28) return null;

  return {
    shape: best.shape,
    x: Math.round(minX),
    y: Math.round(minY),
    width: Math.round(width),
    height: Math.round(height),
    confidence: Number(Math.max(0.5, 1 - best.err).toFixed(2)),
  };
}

export function convertPenToRecognizedShape(pen: PenElement): ShapeElement | null {
  const recognized = recognizeHandDrawnShape(pen.points);
  if (!recognized) return null;
  return {
    id: `shape-magic-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'shape',
    shape: recognized.shape,
    x: recognized.x,
    y: recognized.y,
    width: recognized.width,
    height: recognized.height,
    color: pen.color,
    strokeWidth: Math.max(2, Math.min(8, pen.strokeWidth || 3)),
    filled: false,
    text: '',
    opacity: pen.opacity,
    borderStyle: pen.borderStyle,
    shadowPreset: pen.shadowPreset,
    zIndex: pen.zIndex,
    updatedAt: Date.now(),
  };
}

/* ============================================================================
 * 2. DESIGN REDLINE SPACING & DISTANCE MEASUREMENTS
 * ========================================================================== */

export interface RedlineMeasurement {
  id: string;
  orientation: 'horizontal' | 'vertical';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  distancePx: number;
}

export function computeRedlineMeasurements(
  selected: CanvasElement[],
  allElements: CanvasElement[]
): RedlineMeasurement[] {
  const nodes = selected.filter((e) => e.type !== 'connector');
  if (nodes.length === 0) return [];

  const target = nodes[0];
  const selIds = new Set(nodes.map((n) => n.id));
  const pool =
    nodes.length >= 2
      ? nodes.slice(1)
      : allElements.filter(
          (e) =>
            e.type !== 'connector' &&
            e.type !== 'frame' &&
            !selIds.has(e.id)
        );

  const measurements: RedlineMeasurement[] = [];
  let bestRight: { el: CanvasElement; gap: number } | null = null;
  let bestLeft: { el: CanvasElement; gap: number } | null = null;
  let bestBottom: { el: CanvasElement; gap: number } | null = null;
  let bestTop: { el: CanvasElement; gap: number } | null = null;

  for (const other of pool) {
    const vOverlap =
      Math.min(target.y + target.height, other.y + other.height) -
      Math.max(target.y, other.y);
    const hOverlap =
      Math.min(target.x + target.width, other.x + other.width) -
      Math.max(target.x, other.x);

    if (vOverlap > -24) {
      const gapR = other.x - (target.x + target.width);
      if (gapR > 0 && (!bestRight || gapR < bestRight.gap)) {
        bestRight = { el: other, gap: gapR };
      }
      const gapL = target.x - (other.x + other.width);
      if (gapL > 0 && (!bestLeft || gapL < bestLeft.gap)) {
        bestLeft = { el: other, gap: gapL };
      }
    }

    if (hOverlap > -24) {
      const gapB = other.y - (target.y + target.height);
      if (gapB > 0 && (!bestBottom || gapB < bestBottom.gap)) {
        bestBottom = { el: other, gap: gapB };
      }
      const gapT = target.y - (other.y + other.height);
      if (gapT > 0 && (!bestTop || gapT < bestTop.gap)) {
        bestTop = { el: other, gap: gapT };
      }
    }
  }

  const tMidY = target.y + target.height / 2;
  const tMidX = target.x + target.width / 2;

  if (bestRight && bestRight.gap <= 1200) {
    measurements.push({
      id: `rl-r-${bestRight.el.id}`,
      orientation: 'horizontal',
      x1: target.x + target.width,
      y1: tMidY,
      x2: bestRight.el.x,
      y2: tMidY,
      distancePx: Math.round(bestRight.gap),
    });
  }
  if (bestLeft && bestLeft.gap <= 1200) {
    measurements.push({
      id: `rl-l-${bestLeft.el.id}`,
      orientation: 'horizontal',
      x1: bestLeft.el.x + bestLeft.el.width,
      y1: tMidY,
      x2: target.x,
      y2: tMidY,
      distancePx: Math.round(bestLeft.gap),
    });
  }
  if (bestBottom && bestBottom.gap <= 1200) {
    measurements.push({
      id: `rl-b-${bestBottom.el.id}`,
      orientation: 'vertical',
      x1: tMidX,
      y1: target.y + target.height,
      x2: tMidX,
      y2: bestBottom.el.y,
      distancePx: Math.round(bestBottom.gap),
    });
  }
  if (bestTop && bestTop.gap <= 1200) {
    measurements.push({
      id: `rl-t-${bestTop.el.id}`,
      orientation: 'vertical',
      x1: tMidX,
      y1: bestTop.el.y + bestTop.el.height,
      x2: tMidX,
      y2: target.y,
      distancePx: Math.round(bestTop.gap),
    });
  }

  return measurements;
}

/* ============================================================================
 * 3. REUSABLE COMPONENT LIBRARY (SAVE & INSTANTIATE MULTI-ELEMENT SYMBOLS)
 * ========================================================================== */

export interface SavedStudioComponent {
  id: string;
  name: string;
  category: string;
  createdAt: number;
  width: number;
  height: number;
  elements: CanvasElement[];
}

const COMPONENTS_STORAGE_KEY = 'atelier_component_library_v5';

export function loadComponentLibrary(storage?: Storage): SavedStudioComponent[] {
  const store =
    storage || (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return [];
  try {
    const raw = store.getItem(COMPONENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveComponentLibrary(
  items: SavedStudioComponent[],
  storage?: Storage
): void {
  const store =
    storage || (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return;
  try {
    store.setItem(COMPONENTS_STORAGE_KEY, JSON.stringify(items.slice(0, 60)));
  } catch {
    // Ignore storage quota
  }
}

export function createComponentFromSelection(
  name: string,
  category: string,
  selectedIds: string[],
  allElements: CanvasElement[]
): SavedStudioComponent | null {
  const idSet = new Set(selectedIds);
  const selectedNodes = allElements.filter(
    (e) => idSet.has(e.id) && e.type !== 'connector'
  );
  if (selectedNodes.length === 0) return null;

  const internalConnectors = allElements.filter(
    (e): e is ConnectorElement =>
      e.type === 'connector' && idSet.has(e.fromId) && idSet.has(e.toId)
  );

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of selectedNodes) {
    minX = Math.min(minX, el.x);
    minY = Math.min(minY, el.y);
    maxX = Math.max(maxX, el.x + el.width);
    maxY = Math.max(maxY, el.y + el.height);
  }

  const normalized: CanvasElement[] = [
    ...selectedNodes.map((el) => {
      const clone = structuredClone(el);
      clone.locked = false;
      clone.x = Math.round(clone.x - minX);
      clone.y = Math.round(clone.y - minY);
      if (clone.type === 'pen') {
        clone.points = clone.points.map((p) => ({
          ...p,
          x: Math.round((p.x - minX) * 10) / 10,
          y: Math.round((p.y - minY) * 10) / 10,
        }));
      }
      return clone;
    }),
    ...internalConnectors.map((c) => {
      const clone = structuredClone(c);
      clone.locked = false;
      clone.x = Math.round(clone.x - minX);
      clone.y = Math.round(clone.y - minY);
      return clone;
    }),
  ];

  return {
    id: `comp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || 'Untitled Component',
    category: category.trim() || 'Custom',
    createdAt: Date.now(),
    width: Math.max(40, Math.round(maxX - minX)),
    height: Math.max(40, Math.round(maxY - minY)),
    elements: normalized,
  };
}

export function instantiateStudioComponent(
  component: SavedStudioComponent,
  anchorWorld: { x: number; y: number },
  startZ: number
): CanvasElement[] {
  const now = Date.now();
  const idMap = new Map<string, string>();
  const originX = Math.round(anchorWorld.x - component.width / 2);
  const originY = Math.round(anchorWorld.y - component.height / 2);
  const groupId =
    component.elements.filter((e) => e.type !== 'connector').length > 1
      ? `grp-comp-${now}-${Math.random().toString(36).slice(2, 5)}`
      : undefined;

  component.elements.forEach((el, idx) => {
    idMap.set(el.id, `${el.type}-${now}-${idx}-${Math.random().toString(36).slice(2, 5)}`);
  });

  return component.elements.map((el, idx) => {
    const clone = structuredClone(el);
    clone.id = idMap.get(el.id)!;
    clone.locked = false;
    clone.updatedAt = now + idx;
    clone.zIndex = clone.type === 'frame' ? 0 : startZ + idx + 1;
    clone.x = Math.round(clone.x + originX);
    clone.y = Math.round(clone.y + originY);
    if (clone.type !== 'connector' && groupId) {
      clone.groupId = groupId;
    }
    if (clone.type === 'pen') {
      clone.points = clone.points.map((p) => ({
        ...p,
        x: p.x + originX,
        y: p.y + originY,
      }));
    } else if (clone.type === 'connector') {
      clone.fromId = idMap.get(clone.fromId) || clone.fromId;
      clone.toId = idMap.get(clone.toId) || clone.toId;
    }
    return clone;
  });
}

/* ============================================================================
 * 4. SMART STICKY CLUSTERING BY COLOR THEME
 * ========================================================================== */

const COLOR_CLUSTER_NAMES: Record<string, string> = {
  '#fde047': 'Ideas & Highlights',
  '#fef08a': 'Ideas & Highlights',
  '#fda4af': 'Risks & Blockers',
  '#f43f5e': 'Risks & Blockers',
  '#93c5fd': 'Research & Insights',
  '#bae6fd': 'Research & Insights',
  '#86efac': 'Wins & Decisions',
  '#6ee7b7': 'Wins & Decisions',
  '#c4b5fd': 'Action Items',
  '#f5d0fe': 'Design Critique',
  '#fdba74': 'Follow-Ups',
};

export function clusterStickiesByColor(
  elements: CanvasElement[],
  targetIds?: string[]
): { nextElements: CanvasElement[]; changed: CanvasElement[]; clusterCount: number } {
  const idFilter = targetIds && targetIds.length > 0 ? new Set(targetIds) : null;
  const stickies = elements.filter(
    (e): e is StickyElement =>
      e.type === 'sticky' && !e.locked && (!idFilter || idFilter.has(e.id))
  );
  if (stickies.length < 2) {
    return { nextElements: elements, changed: [], clusterCount: 0 };
  }

  const groups = new Map<string, StickyElement[]>();
  for (const s of stickies) {
    const key = (s.color || '#fde047').toLowerCase();
    const list = groups.get(key) || [];
    list.push(s);
    groups.set(key, list);
  }

  const originX = Math.min(...stickies.map((s) => s.x));
  const originY = Math.min(...stickies.map((s) => s.y));
  const now = Date.now();
  const maxZ = elements.reduce((m, e) => Math.max(m, e.zIndex), 0);

  const updatedById = new Map<string, CanvasElement>();
  const headers: ShapeElement[] = [];
  let colIndex = 0;

  for (const [colorHex, bucket] of groups.entries()) {
    const colX = Math.round(originX + colIndex * 268);
    const headerTitle =
      COLOR_CLUSTER_NAMES[colorHex] || `Cluster ${colIndex + 1}`;
    const header: ShapeElement = {
      id: `cluster-hdr-${now}-${colIndex}`,
      type: 'shape',
      shape: 'rounded',
      x: colX,
      y: Math.round(originY - 58),
      width: 232,
      height: 42,
      color: colorHex === '#fde047' || colorHex === '#fef08a' ? '#d97706' : colorHex,
      text: `${headerTitle} (${bucket.length})`,
      filled: true,
      cornerRadius: 12,
      zIndex: maxZ + colIndex + 1,
      updatedAt: now,
    };
    headers.push(header);

    bucket.forEach((sticky, rowIdx) => {
      const moved: StickyElement = {
        ...sticky,
        x: colX,
        y: Math.round(originY + rowIdx * (Math.max(150, sticky.height) + 18)),
        updatedAt: now,
      };
      updatedById.set(sticky.id, moved);
    });
    colIndex += 1;
  }

  const nextElements = [
    ...elements.map((e) => updatedById.get(e.id) || e),
    ...headers,
  ];
  const changed = [...Array.from(updatedById.values()), ...headers];
  return { nextElements, changed, clusterCount: groups.size };
}

/* ============================================================================
 * 5. PRECISION KEYBOARD NUDGE & FLIP HORIZONTAL / VERTICAL
 * ========================================================================== */

export function nudgeElements(
  elements: CanvasElement[],
  selectedIds: string[],
  dx: number,
  dy: number
): { nextElements: CanvasElement[]; changed: CanvasElement[] } {
  if (dx === 0 && dy === 0) return { nextElements: elements, changed: [] };
  const idSet = new Set(selectedIds);
  const now = Date.now();
  const changed: CanvasElement[] = [];

  const nextElements = elements.map((el) => {
    if (!idSet.has(el.id) || el.type === 'connector' || el.locked) return el;
    const updated: CanvasElement =
      el.type === 'pen'
        ? {
            ...el,
            x: el.x + dx,
            y: el.y + dy,
            points: el.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
            updatedAt: now,
          }
        : { ...el, x: el.x + dx, y: el.y + dy, updatedAt: now };
    changed.push(updated);
    return updated;
  });

  return { nextElements, changed };
}

export function flipElements(
  elements: CanvasElement[],
  selectedIds: string[],
  axis: 'horizontal' | 'vertical'
): { nextElements: CanvasElement[]; changed: CanvasElement[] } {
  const idSet = new Set(selectedIds);
  const targets = elements.filter(
    (e) => idSet.has(e.id) && e.type !== 'connector' && !e.locked
  );
  if (targets.length === 0) return { nextElements: elements, changed: [] };

  const minX = Math.min(...targets.map((e) => e.x));
  const maxX = Math.max(...targets.map((e) => e.x + e.width));
  const minY = Math.min(...targets.map((e) => e.y));
  const maxY = Math.max(...targets.map((e) => e.y + e.height));
  const now = Date.now();
  const changedMap = new Map<string, CanvasElement>();

  for (const el of targets) {
    if (axis === 'horizontal') {
      const nx = Math.round(minX + maxX - (el.x + el.width));
      const rot = el.rotation ? -el.rotation : el.rotation;
      if (el.type === 'pen') {
        const flippedPts = el.points.map((p) => ({
          ...p,
          x: minX + maxX - p.x,
        }));
        changedMap.set(el.id, {
          ...el,
          x: nx,
          rotation: rot,
          points: flippedPts,
          updatedAt: now,
        });
      } else {
        changedMap.set(el.id, { ...el, x: nx, rotation: rot, updatedAt: now });
      }
    } else {
      const ny = Math.round(minY + maxY - (el.y + el.height));
      const rot = el.rotation ? -el.rotation : el.rotation;
      if (el.type === 'pen') {
        const flippedPts = el.points.map((p) => ({
          ...p,
          y: minY + maxY - p.y,
        }));
        changedMap.set(el.id, {
          ...el,
          y: ny,
          rotation: rot,
          points: flippedPts,
          updatedAt: now,
        });
      } else {
        changedMap.set(el.id, { ...el, y: ny, rotation: rot, updatedAt: now });
      }
    }
  }

  return {
    nextElements: elements.map((e) => changedMap.get(e.id) || e),
    changed: Array.from(changedMap.values()),
  };
}

/* ============================================================================
 * 6. SMART SELECTION FILTERS (SAME COLOR / SAME TYPE / INSIDE FRAME)
 * ========================================================================== */

export function selectSimilarElements(
  elements: CanvasElement[],
  referenceId: string,
  mode: 'same-color' | 'same-type' | 'inside-frame'
): string[] {
  const ref = elements.find((e) => e.id === referenceId);
  if (!ref) return [];

  if (mode === 'inside-frame' && ref.type === 'frame') {
    return [ref.id, ...getChildIdsInsideFrame(ref as FrameElement, elements)];
  }
  if (mode === 'same-color') {
    const targetColor = (ref.color || '').toLowerCase();
    return elements
      .filter((e) => (e.color || '').toLowerCase() === targetColor)
      .map((e) => e.id);
  }
  return elements.filter((e) => e.type === ref.type).map((e) => e.id);
}

/* ============================================================================
 * 7. MATH / FORMULA PRETTY PRINTER (ZERO-DEPENDENCY EQUATION RENDERER)
 * ========================================================================== */

const SUPERSCRIPTS: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
  '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', 'n': 'ⁿ', 'i': 'ⁱ', 'x': 'ˣ',
};

const SUBSCRIPTS: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
  '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎', 'i': 'ᵢ', 'n': 'ₙ', 'x': 'ₓ',
};

export const MATH_PRESETS: Array<{ label: string; expr: string }> = [
  { label: 'Quadratic', expr: 'x = (-b +- \\sqrt{b^2 - 4ac}) / (2a)' },
  { label: 'Pythagorean', expr: 'a^2 + b^2 = c^2' },
  { label: 'Euler Identity', expr: 'e^(i\\pi) + 1 = 0' },
  { label: 'Summation', expr: '\\sum_{i=1}^{n} x_i = n \\cdot \\mu' },
  { label: 'Big-O Log', expr: 'T(n) = O(n log_2 n)' },
];

export function formatMathExpression(raw: string): string {
  let out = String(raw || '').trim();
  if (!out) return 'f(x) = ?';

  // Fractions: \frac{a}{b} -> (a) / (b)
  out = out.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1) / ($2)');
  // Square root: \sqrt{x} -> √(x)
  out = out.replace(/\\sqrt\{([^{}]+)\}/g, '√($1)');

  const symbolMap: Array<[RegExp, string]> = [
    [/\\alpha(?![a-zA-Z])/g, 'α'],
    [/\\beta(?![a-zA-Z])/g, 'β'],
    [/\\gamma(?![a-zA-Z])/g, 'γ'],
    [/\\delta(?![a-zA-Z])/g, 'δ'],
    [/\\theta(?![a-zA-Z])/g, 'θ'],
    [/\\lambda(?![a-zA-Z])/g, 'λ'],
    [/\\mu(?![a-zA-Z])/g, 'μ'],
    [/\\pi(?![a-zA-Z])/g, 'π'],
    [/\\sigma(?![a-zA-Z])/g, 'σ'],
    [/\\omega(?![a-zA-Z])/g, 'ω'],
    [/\\Delta(?![a-zA-Z])/g, 'Δ'],
    [/\\Sigma(?![a-zA-Z])/g, 'Σ'],
    [/\\Omega(?![a-zA-Z])/g, 'Ω'],
    [/\\sum(?![a-zA-Z])/g, '∑'],
    [/\\int(?![a-zA-Z])/g, '∫'],
    [/\\infty(?![a-zA-Z])/g, '∞'],
    [/\\cdot(?![a-zA-Z])/g, '·'],
    [/\\times(?![a-zA-Z])/g, '×'],
    [/\\approx(?![a-zA-Z])/g, '≈'],
    [/\+-/g, '±'],
    [/<=/g, '≤'],
    [/>=/g, '≥'],
    [/!=/g, '≠'],
    [/->/g, '→'],
  ];
  for (const [re, rep] of symbolMap) {
    out = out.replace(re, rep);
  }

  // Braced superscripts/subscripts: ^{...}, _{...}
  out = out.replace(/\^\{([^{}]+)\}/g, (_m, inner: string) =>
    inner
      .split('')
      .map((ch) => SUPERSCRIPTS[ch] || ch)
      .join('')
  );
  out = out.replace(/_\{([^{}]+)\}/g, (_m, inner: string) =>
    inner
      .split('')
      .map((ch) => SUBSCRIPTS[ch] || ch)
      .join('')
  );

  // Single-char superscripts/subscripts: ^2, _i
  out = out.replace(/\^([0-9nxi+\-])/g, (_m, ch: string) => SUPERSCRIPTS[ch] || `^${ch}`);
  out = out.replace(/_([0-9nxi+\-])/g, (_m, ch: string) => SUBSCRIPTS[ch] || `_${ch}`);

  return out;
}

/* ============================================================================
 * 8. FULL WORKSPACE BACKUP & RESTORE (MICROSOFT STORE LOCAL-FIRST DATA PORTABILITY)
 * ========================================================================== */

export interface FullStudioBackupArchive {
  format: 'atelier-studio-backup-v5';
  exportedAt: string;
  entries: Record<string, string>;
}

const BACKUP_KEY_PREFIXES = [
  'atelier_workspace_',
  'atelier_board_',
  'atelier_settings_',
  'atelier_customization_',
  'atelier_personal_notes_',
  'atelier_component_library_',
];

export function exportFullWorkspaceBackup(storage?: Storage): FullStudioBackupArchive {
  const store =
    storage || (typeof window !== 'undefined' ? window.localStorage : undefined);
  const entries: Record<string, string> = {};
  if (store) {
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (!key) continue;
      if (BACKUP_KEY_PREFIXES.some((p) => key.startsWith(p))) {
        const val = store.getItem(key);
        if (val !== null) entries[key] = val;
      }
    }
  }
  return {
    format: 'atelier-studio-backup-v5',
    exportedAt: new Date().toISOString(),
    entries,
  };
}

export function restoreFullWorkspaceBackup(
  rawJson: string,
  storage?: Storage
): { restoredKeys: number } {
  const parsed = JSON.parse(rawJson) as Partial<FullStudioBackupArchive>;
  if (
    !parsed ||
    parsed.format !== 'atelier-studio-backup-v5' ||
    !parsed.entries ||
    typeof parsed.entries !== 'object'
  ) {
    throw new Error('Invalid Atelier Studio backup archive');
  }
  const store =
    storage || (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return { restoredKeys: 0 };

  let restoredKeys = 0;
  for (const [key, val] of Object.entries(parsed.entries)) {
    if (
      typeof val === 'string' &&
      BACKUP_KEY_PREFIXES.some((p) => key.startsWith(p))
    ) {
      store.setItem(key, val);
      restoredKeys += 1;
    }
  }
  invalidateWorkspaceIndexCache(store);
  return { restoredKeys };
}

export function computeLocalStorageFootprintBytes(storage?: Storage): {
  totalBytes: number;
  keyCount: number;
} {
  const store =
    storage || (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return { totalBytes: 0, keyCount: 0 };
  let totalBytes = 0;
  let keyCount = 0;
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (!key || !key.startsWith('atelier_')) continue;
    const val = store.getItem(key) || '';
    totalBytes += (key.length + val.length) * 2;
    keyCount += 1;
  }
  return { totalBytes, keyCount };
}
