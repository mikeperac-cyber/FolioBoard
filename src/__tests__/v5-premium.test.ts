import { describe, expect, it } from 'vitest';
import type {
  CanvasElement,
  ConnectorElement,
  FrameElement,
  PenElement,
  Point,
  ShapeElement,
  StickyElement,
} from '../types/whiteboard';
import {
  clusterStickiesByColor,
  computeLocalStorageFootprintBytes,
  computeRedlineMeasurements,
  convertPenToRecognizedShape,
  createComponentFromSelection,
  exportFullWorkspaceBackup,
  flipElements,
  formatMathExpression,
  instantiateStudioComponent,
  nudgeElements,
  recognizeHandDrawnShape,
  restoreFullWorkspaceBackup,
  selectSimilarElements,
} from '../services/premiumStudioEngine';
import { DESIGNER_WIDGETS } from '../data/widgetsRegistry';

function makeCircleStroke(cx: number, cy: number, r: number, steps = 36): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return pts;
}

function makeRectStroke(x: number, y: number, w: number, h: number): Point[] {
  const pts: Point[] = [];
  const seg = (x1: number, y1: number, x2: number, y2: number, n = 8) => {
    for (let i = 0; i < n; i++) {
      const t = i / n;
      pts.push({ x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t });
    }
  };
  seg(x, y, x + w, y);
  seg(x + w, y, x + w, y + h);
  seg(x + w, y + h, x, y + h);
  seg(x, y + h, x, y);
  pts.push({ x, y });
  return pts;
}

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe('Atelier Studio v5.0 — 10 Premium Features Suite', () => {
  it('1. Magic Ink recognizes hand-drawn ellipses, rectangles, and straight arrows', () => {
    const circleRes = recognizeHandDrawnShape(makeCircleStroke(200, 200, 60));
    expect(circleRes?.shape).toBe('ellipse');

    const rectRes = recognizeHandDrawnShape(makeRectStroke(100, 100, 180, 110));
    expect(rectRes?.shape).toBe('rect');

    const linePts: Point[] = Array.from({ length: 12 }, (_, i) => ({
      x: 50 + i * 16,
      y: 120,
    }));
    const arrowRes = recognizeHandDrawnShape(linePts);
    expect(arrowRes?.shape).toBe('arrow');

    const pen: PenElement = {
      id: 'pen-1',
      type: 'pen',
      x: 140,
      y: 140,
      width: 120,
      height: 120,
      color: '#6366f1',
      strokeWidth: 4,
      points: makeCircleStroke(200, 200, 60),
      zIndex: 5,
      updatedAt: 1,
    };
    const converted = convertPenToRecognizedShape(pen);
    expect(converted?.type).toBe('shape');
    expect(converted?.shape).toBe('ellipse');
  });

  it('2. Design Redline Spacing computes exact horizontal & vertical pixel gaps', () => {
    const a: ShapeElement = {
      id: 'a',
      type: 'shape',
      shape: 'rect',
      x: 100,
      y: 100,
      width: 120,
      height: 80,
      color: '#6366f1',
      zIndex: 1,
      updatedAt: 1,
    };
    const b: ShapeElement = { ...a, id: 'b', x: 268, y: 100 }; // 48px to the right
    const c: ShapeElement = { ...a, id: 'c', x: 100, y: 212 }; // 32px below

    const lines = computeRedlineMeasurements([a], [a, b, c]);
    expect(lines.find((l) => l.orientation === 'horizontal')?.distancePx).toBe(48);
    expect(lines.find((l) => l.orientation === 'vertical')?.distancePx).toBe(32);
  });

  it('3. Reusable Component Library saves normalized elements + internal connectors and instantiates cleanly', () => {
    const s1: StickyElement = {
      id: 'st-1',
      type: 'sticky',
      x: 300,
      y: 200,
      width: 200,
      height: 150,
      color: '#fde047',
      text: 'Card A',
      zIndex: 1,
      updatedAt: 1,
    };
    const s2: StickyElement = { ...s1, id: 'st-2', x: 560, y: 200, text: 'Card B' };
    const conn: ConnectorElement = {
      id: 'c-1',
      type: 'connector',
      fromId: 'st-1',
      toId: 'st-2',
      x: 500,
      y: 250,
      width: 60,
      height: 20,
      color: '#6366f1',
      zIndex: 2,
      updatedAt: 1,
    };

    const comp = createComponentFromSelection('Flow Pair', 'UI Kit', ['st-1', 'st-2'], [s1, s2, conn]);
    expect(comp).not.toBeNull();
    expect(comp!.elements).toHaveLength(3);
    expect(comp!.width).toBe(460);

    const instance = instantiateStudioComponent(comp!, { x: 1000, y: 500 }, 10);
    expect(instance).toHaveLength(3);
    const newConn = instance.find((e) => e.type === 'connector') as ConnectorElement;
    const newStickies = instance.filter((e) => e.type === 'sticky');
    expect(newConn.fromId).toBe(newStickies[0].id);
    expect(newConn.toId).toBe(newStickies[1].id);
    expect(newStickies[0].id).not.toBe('st-1');
  });

  it('4. Smart Sticky Clustering arranges stickies into labeled color columns and skips locked stickies', () => {
    const s1: StickyElement = {
      id: 's1',
      type: 'sticky',
      x: 40,
      y: 80,
      width: 200,
      height: 150,
      color: '#fde047',
      text: 'Idea 1',
      zIndex: 1,
      updatedAt: 1,
    };
    const s2: StickyElement = { ...s1, id: 's2', x: 500, y: 400, color: '#fde047', text: 'Idea 2' };
    const s3: StickyElement = { ...s1, id: 's3', x: 900, y: 120, color: '#86efac', text: 'Decision 1' };
    const locked: StickyElement = { ...s1, id: 's4', x: 1200, y: 600, color: '#86efac', locked: true };

    const res = clusterStickiesByColor([s1, s2, s3, locked]);
    expect(res.clusterCount).toBe(2);
    expect(res.nextElements.filter((e) => e.type === 'shape')).toHaveLength(2);
    expect(res.nextElements.find((e) => e.id === 's4')?.x).toBe(1200);
  });

  it('5. Precision Keyboard Nudge & Flip H/V transform unlocked elements and pen points', () => {
    const pen: PenElement = {
      id: 'p1',
      type: 'pen',
      x: 10,
      y: 20,
      width: 40,
      height: 20,
      color: '#111',
      strokeWidth: 3,
      points: [
        { x: 10, y: 20, pressure: 0.7 },
        { x: 50, y: 40, pressure: 0.8 },
      ],
      zIndex: 1,
      updatedAt: 1,
    };
    const nudged = nudgeElements([pen], ['p1'], 10, -5);
    const np = nudged.nextElements[0] as PenElement;
    expect(np.x).toBe(20);
    expect(np.y).toBe(15);
    expect(np.points[0].x).toBe(20);
    expect(np.points[0].pressure).toBe(0.7);

    const flipped = flipElements([pen], ['p1'], 'horizontal');
    const fp = flipped.nextElements[0] as PenElement;
    expect(fp.points[0].x).toBe(50);
    expect(fp.points[1].x).toBe(10);
  });

  it('6. Select Similar filters by same-color, same-type, and inside-frame', () => {
    const frame: FrameElement = {
      id: 'f1',
      type: 'frame',
      title: 'Hero',
      slideOrder: 1,
      x: 0,
      y: 0,
      width: 500,
      height: 400,
      color: '#6366f1',
      zIndex: 0,
      updatedAt: 1,
    };
    const inside: StickyElement = {
      id: 'in1',
      type: 'sticky',
      x: 50,
      y: 50,
      width: 100,
      height: 100,
      color: '#fde047',
      text: 'Inside',
      zIndex: 1,
      updatedAt: 1,
    };
    const outside: StickyElement = {
      ...inside,
      id: 'out1',
      x: 800,
      y: 50,
      color: '#6366f1',
    };
    const board: CanvasElement[] = [frame, inside, outside];

    expect(selectSimilarElements(board, 'f1', 'same-color')).toEqual(['f1', 'out1']);
    expect(selectSimilarElements(board, 'in1', 'same-type')).toEqual(['in1', 'out1']);
    expect(selectSimilarElements(board, 'f1', 'inside-frame')).toEqual(['f1', 'in1']);
  });

  it('7. Math Formula pretty printer & 18 interactive widgets (including Confidence Meter & Math Formula)', () => {
    expect(DESIGNER_WIDGETS.some((w) => w.kind === 'confidence-meter')).toBe(true);
    expect(DESIGNER_WIDGETS.some((w) => w.kind === 'math-formula')).toBe(true);

    expect(formatMathExpression('a^2 + b^2 = c^2')).toBe('a² + b² = c²');
    expect(formatMathExpression('\\sqrt{x^2 + 1} <= \\infty')).toBe('√(x² + 1) ≤ ∞');
    expect(formatMathExpression('\\sum_{i=1}^{n} x_i')).toBe('∑ᵢ₌₁ⁿ xᵢ');
    expect(formatMathExpression('\\frac{a}{b} != 0')).toBe('(a) / (b) ≠ 0');
  });

  it('8. Full Workspace Backup & Restore exports/restores only Atelier keys safely', () => {
    const store = createMemoryStorage();
    store.setItem('atelier_board_v2_main', '[{"id":"1"}]');
    store.setItem('atelier_component_library_v5', '[{"id":"c1"}]');
    store.setItem('unrelated_secret', 'do-not-export');

    const backup = exportFullWorkspaceBackup(store);
    expect(backup.format).toBe('atelier-studio-backup-v5');
    expect(Object.keys(backup.entries)).toEqual([
      'atelier_board_v2_main',
      'atelier_component_library_v5',
    ]);

    const dest = createMemoryStorage();
    const restored = restoreFullWorkspaceBackup(JSON.stringify(backup), dest);
    expect(restored.restoredKeys).toBe(2);
    expect(dest.getItem('atelier_board_v2_main')).toBe('[{"id":"1"}]');
    expect(computeLocalStorageFootprintBytes(dest).keyCount).toBe(2);
  });
});
