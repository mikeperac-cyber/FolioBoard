import type {
  AnchorSide,
  AlignmentGuide,
  CanvasElement,
  ConnectorElement,
  ConnectorRouting,
  FrameElement,
  Point,
  Viewport,
} from '../types/whiteboard';

export function snapValue(val: number, enabled: boolean, grid = 16): number {
  if (!enabled) return Math.round(val * 10) / 10;
  return Math.round(val / grid) * grid;
}

export function simplifyPoints(points: Point[], minDistance = 3.2): Point[] {
  if (points.length <= 2) return points;
  const result: Point[] = [points[0]];
  let prev = points[0];
  for (let i = 1; i < points.length - 1; i++) {
    const pt = points[i];
    const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
    if (dist >= minDistance) {
      result.push(pt);
      prev = pt;
    }
  }
  result.push(points[points.length - 1]);
  return result;
}

export function pointsToSmoothSvgPath(points: Point[], offsetX = 0, offsetY = 0): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const x = (points[0].x - offsetX).toFixed(1);
    const y = (points[0].y - offsetY).toFixed(1);
    return `M ${x} ${y} L ${x} ${y}`;
  }

  let d = `M ${(points[0].x - offsetX).toFixed(1)} ${(points[0].y - offsetY).toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const midX = ((curr.x + next.x) / 2 - offsetX).toFixed(1);
    const midY = ((curr.y + next.y) / 2 - offsetY).toFixed(1);
    d += ` Q ${(curr.x - offsetX).toFixed(1)} ${(curr.y - offsetY).toFixed(1)}, ${midX} ${midY}`;
  }
  const last = points[points.length - 1];
  d += ` L ${(last.x - offsetX).toFixed(1)} ${(last.y - offsetY).toFixed(1)}`;
  return d;
}

/**
 * Windows Ink / Surface Stylus variable-pressure ribbon segments when hardware pressure is present
 */
export function hasVariableStylusPressure(points: Point[]): boolean {
  if (points.length < 3) return false;
  let minP = 1;
  let maxP = 0;
  for (const p of points) {
    if (typeof p.pressure === 'number' && p.pressure > 0 && p.pressure !== 0.5) {
      minP = Math.min(minP, p.pressure);
      maxP = Math.max(maxP, p.pressure);
    }
  }
  return maxP - minP > 0.08;
}

export function getBoundingBoxFromPoints(points: Point[], padding = 8) {
  if (points.length === 0) return { x: 0, y: 0, width: 1, height: 1 };
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    x: minX - padding,
    y: minY - padding,
    width: Math.max(12, maxX - minX + padding * 2),
    height: Math.max(12, maxY - minY + padding * 2),
  };
}

export const ANCHOR_SIDES: AnchorSide[] = ['top', 'right', 'bottom', 'left'];

export function getPortNormal(side: AnchorSide): Point {
  switch (side) {
    case 'top':
      return { x: 0, y: -1 };
    case 'right':
      return { x: 1, y: 0 };
    case 'bottom':
      return { x: 0, y: 1 };
    case 'left':
      return { x: -1, y: 0 };
  }
}

export function getElementPortPoint(
  el: Pick<CanvasElement, 'x' | 'y' | 'width' | 'height' | 'rotation'>,
  side: AnchorSide
): Point {
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  let px = cx;
  let py = cy;
  switch (side) {
    case 'top':
      py = el.y;
      break;
    case 'right':
      px = el.x + el.width;
      break;
    case 'bottom':
      py = el.y + el.height;
      break;
    case 'left':
      px = el.x;
      break;
  }
  const rot = el.rotation || 0;
  if (rot === 0) return { x: px, y: py };
  const rad = (rot * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = px - cx;
  const dy = py - cy;
  return {
    x: cx + dx * cos - dy * sin,
    y: cy + dx * sin + dy * cos,
  };
}

export function chooseOptimalFacingPorts(
  fromEl: Pick<CanvasElement, 'x' | 'y' | 'width' | 'height'>,
  toEl: Pick<CanvasElement, 'x' | 'y' | 'width' | 'height'>,
  preferredFrom?: AnchorSide,
  preferredTo?: AnchorSide
): { fromPort: AnchorSide; toPort: AnchorSide } {
  const fcx = fromEl.x + fromEl.width / 2;
  const fcy = fromEl.y + fromEl.height / 2;
  const tcx = toEl.x + toEl.width / 2;
  const tcy = toEl.y + toEl.height / 2;

  const dx = tcx - fcx;
  const dy = tcy - fcy;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;

  const autoFrom: AnchorSide =
    Math.abs(dx) >= Math.abs(dy) * 0.85
      ? dx >= 0
        ? 'right'
        : 'left'
      : dy >= 0
      ? 'bottom'
      : 'top';

  const autoTo: AnchorSide =
    Math.abs(dx) >= Math.abs(dy) * 0.85
      ? dx >= 0
        ? 'left'
        : 'right'
      : dy >= 0
      ? 'top'
      : 'bottom';

  let fromPort = autoFrom;
  if (preferredFrom) {
    const n = getPortNormal(preferredFrom);
    if (n.x * ux + n.y * uy > -0.1) {
      fromPort = preferredFrom;
    }
  }

  let toPort = autoTo;
  if (preferredTo) {
    const n = getPortNormal(preferredTo);
    if (n.x * -ux + n.y * -uy > -0.1) {
      toPort = preferredTo;
    }
  }

  return { fromPort, toPort };
}

export interface ComputedConnectorCurve {
  path: string;
  start: Point;
  end: Point;
  mid: Point;
  endAngleDeg: number;
  fromPort: AnchorSide;
  toPort: AnchorSide;
  bounds: { x: number; y: number; width: number; height: number };
}

export function computeConnectorCurve(
  fromEl: Pick<CanvasElement, 'x' | 'y' | 'width' | 'height' | 'rotation'>,
  toEl: Pick<CanvasElement, 'x' | 'y' | 'width' | 'height' | 'rotation'>,
  preferredFrom?: AnchorSide,
  preferredTo?: AnchorSide,
  routing: ConnectorRouting = 'curved'
): ComputedConnectorCurve {
  const { fromPort, toPort } = chooseOptimalFacingPorts(
    fromEl,
    toEl,
    preferredFrom,
    preferredTo
  );
  const start = getElementPortPoint(fromEl, fromPort);
  const end = getElementPortPoint(toEl, toPort);
  return buildCurveBetweenPortAndPoint(start, fromPort, end, toPort, routing);
}

export function buildCurveBetweenPortAndPoint(
  start: Point,
  fromPort: AnchorSide,
  end: Point,
  toPort?: AnchorSide,
  routing: ConnectorRouting = 'curved'
): ComputedConnectorCurve {
  const resolvedToPort: AnchorSide =
    toPort ||
    (Math.abs(end.x - start.x) >= Math.abs(end.y - start.y)
      ? end.x >= start.x
        ? 'left'
        : 'right'
      : end.y >= start.y
      ? 'top'
      : 'bottom');

  if (routing === 'straight') {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const endAngleDeg =
      Math.hypot(dx, dy) > 0.5 ? (Math.atan2(dy, dx) * 180) / Math.PI : 0;
    const mid = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
    const minX = Math.min(start.x, end.x) - 16;
    const minY = Math.min(start.y, end.y) - 16;
    const maxX = Math.max(start.x, end.x) + 16;
    const maxY = Math.max(start.y, end.y) + 16;
    return {
      path: `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} L ${end.x.toFixed(1)} ${end.y.toFixed(1)}`,
      start,
      end,
      mid,
      endAngleDeg,
      fromPort,
      toPort: resolvedToPort,
      bounds: {
        x: minX,
        y: minY,
        width: Math.max(24, maxX - minX),
        height: Math.max(24, maxY - minY),
      },
    };
  }

  if (routing === 'elbow') {
    const n1 = getPortNormal(fromPort);
    const n2 = getPortNormal(resolvedToPort);
    const stub = 24;
    const p1 = { x: start.x + n1.x * stub, y: start.y + n1.y * stub };
    const p2 = { x: end.x + n2.x * stub, y: end.y + n2.y * stub };
    const horizStart = fromPort === 'left' || fromPort === 'right';
    const horizEnd = resolvedToPort === 'left' || resolvedToPort === 'right';

    const pts: Point[] = [start, p1];
    if (horizStart && horizEnd) {
      const midX = (p1.x + p2.x) / 2;
      pts.push({ x: midX, y: p1.y }, { x: midX, y: p2.y });
    } else if (!horizStart && !horizEnd) {
      const midY = (p1.y + p2.y) / 2;
      pts.push({ x: p1.x, y: midY }, { x: p2.x, y: midY });
    } else if (horizStart) {
      pts.push({ x: p2.x, y: p1.y });
    } else {
      pts.push({ x: p1.x, y: p2.y });
    }
    pts.push(p2, end);

    const path = pts
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
    const midIdx = Math.floor(pts.length / 2);
    const a = pts[midIdx - 1] || start;
    const b = pts[midIdx] || end;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };

    const tx = end.x - p2.x;
    const ty = end.y - p2.y;
    const endAngleDeg =
      Math.hypot(tx, ty) > 0.5
        ? (Math.atan2(ty, tx) * 180) / Math.PI
        : 0;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const pt of pts) {
      minX = Math.min(minX, pt.x);
      minY = Math.min(minY, pt.y);
      maxX = Math.max(maxX, pt.x);
      maxY = Math.max(maxY, pt.y);
    }

    return {
      path,
      start,
      end,
      mid,
      endAngleDeg,
      fromPort,
      toPort: resolvedToPort,
      bounds: {
        x: minX - 16,
        y: minY - 16,
        width: Math.max(24, maxX - minX + 32),
        height: Math.max(24, maxY - minY + 32),
      },
    };
  }

  const n1 = getPortNormal(fromPort);
  const n2 = getPortNormal(resolvedToPort);
  const dist = Math.hypot(end.x - start.x, end.y - start.y);
  const handleLen = Math.min(180, Math.max(38, dist * 0.44));

  const cp1 = {
    x: start.x + n1.x * handleLen,
    y: start.y + n1.y * handleLen,
  };
  const cp2 = {
    x: end.x + n2.x * handleLen,
    y: end.y + n2.y * handleLen,
  };

  const mid = {
    x: 0.125 * start.x + 0.375 * cp1.x + 0.375 * cp2.x + 0.125 * end.x,
    y: 0.125 * start.y + 0.375 * cp1.y + 0.375 * cp2.y + 0.125 * end.y,
  };

  const tx = end.x - cp2.x;
  const ty = end.y - cp2.y;
  const endAngleDeg =
    Math.hypot(tx, ty) > 0.5
      ? (Math.atan2(ty, tx) * 180) / Math.PI
      : Math.hypot(end.x - start.x, end.y - start.y) > 0.5
      ? (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI
      : 0;

  const path = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} C ${cp1.x.toFixed(1)} ${cp1.y.toFixed(1)}, ${cp2.x.toFixed(1)} ${cp2.y.toFixed(1)}, ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;

  const minX = Math.min(start.x, end.x, cp1.x, cp2.x) - 16;
  const minY = Math.min(start.y, end.y, cp1.y, cp2.y) - 16;
  const maxX = Math.max(start.x, end.x, cp1.x, cp2.x) + 16;
  const maxY = Math.max(start.y, end.y, cp1.y, cp2.y) + 16;

  return {
    path,
    start,
    end,
    mid,
    endAngleDeg,
    fromPort,
    toPort: resolvedToPort,
    bounds: {
      x: minX,
      y: minY,
      width: Math.max(24, maxX - minX),
      height: Math.max(24, maxY - minY),
    },
  };
}

export function isConnectableElement(el: CanvasElement): boolean {
  return (
    el.type === 'sticky' ||
    (el.type === 'shape' && el.shape !== 'arrow') ||
    el.type === 'widget' ||
    el.type === 'image' ||
    el.type === 'ui-preview' ||
    el.type === 'agent-node' ||
    el.type === 'frame' ||
    el.type === 'mindmap' ||
    el.type === 'code-block' ||
    el.type === 'embed-card'
  );
}

/**
 * Returns IDs of child elements whose centers lie inside a given Section Frame
 */
export function getChildIdsInsideFrame(
  frame: FrameElement,
  elements: CanvasElement[]
): string[] {
  const ids: string[] = [];
  for (const el of elements) {
    if (el.id === frame.id || el.type === 'frame' || el.type === 'connector') continue;
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    if (
      cx >= frame.x &&
      cx <= frame.x + frame.width &&
      cy >= frame.y &&
      cy <= frame.y + frame.height
    ) {
      ids.push(el.id);
    }
  }
  return ids;
}

export function findNearestMagneticTarget(
  worldPt: Point,
  elements: CanvasElement[],
  excludeId: string,
  snapRadius = 44
): { element: CanvasElement; port: AnchorSide; point: Point } | null {
  let best: { element: CanvasElement; port: AnchorSide; point: Point; dist: number } | null =
    null;

  for (const el of elements) {
    if (el.id === excludeId || !isConnectableElement(el)) continue;

    const insideBody =
      worldPt.x >= el.x - 14 &&
      worldPt.x <= el.x + el.width + 14 &&
      worldPt.y >= el.y - 14 &&
      worldPt.y <= el.y + el.height + 14;

    for (const side of ANCHOR_SIDES) {
      const pt = getElementPortPoint(el, side);
      const d = Math.hypot(worldPt.x - pt.x, worldPt.y - pt.y);
      if ((d <= snapRadius || insideBody) && (!best || d < best.dist)) {
        best = { element: el, port: side, point: pt, dist: d };
      }
    }
  }

  return best ? { element: best.element, port: best.port, point: best.point } : null;
}

export function isElementInViewport(
  el: CanvasElement,
  viewport: Viewport,
  screenWidth: number,
  screenHeight: number,
  margin = 280
): boolean {
  if (el.type === 'connector') return true;
  const minWorldX = (-viewport.x - margin) / viewport.zoom;
  const minWorldY = (-viewport.y - margin) / viewport.zoom;
  const maxWorldX = (screenWidth - viewport.x + margin) / viewport.zoom;
  const maxWorldY = (screenHeight - viewport.y + margin) / viewport.zoom;

  const rot = el.rotation || 0;
  let elMinX = Math.min(el.x, el.x + el.width);
  let elMaxX = Math.max(el.x, el.x + el.width);
  let elMinY = Math.min(el.y, el.y + el.height);
  let elMaxY = Math.max(el.y, el.y + el.height);

  if (rot !== 0) {
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    const rad = (rot * Math.PI) / 180;
    const absCos = Math.abs(Math.cos(rad));
    const absSin = Math.abs(Math.sin(rad));
    const halfW = (Math.abs(el.width) * absCos + Math.abs(el.height) * absSin) / 2;
    const halfH = (Math.abs(el.width) * absSin + Math.abs(el.height) * absCos) / 2;
    elMinX = cx - halfW;
    elMaxX = cx + halfW;
    elMinY = cy - halfH;
    elMaxY = cy + halfH;
  }

  return !(elMaxX < minWorldX || elMinX > maxWorldX || elMaxY < minWorldY || elMinY > maxWorldY);
}

export function isConnectorInViewport(
  _conn: ConnectorElement,
  fromEl: CanvasElement,
  toEl: CanvasElement,
  viewport: Viewport,
  screenWidth: number,
  screenHeight: number,
  margin = 340
): boolean {
  const minWorldX = (-viewport.x - margin) / viewport.zoom;
  const minWorldY = (-viewport.y - margin) / viewport.zoom;
  const maxWorldX = (screenWidth - viewport.x + margin) / viewport.zoom;
  const maxWorldY = (screenHeight - viewport.y + margin) / viewport.zoom;

  // Include Bezier handle bulge (up to 180 world units) so curves never pop out at high zoom
  const curvePad = 190;
  const minX = Math.min(fromEl.x, toEl.x) - curvePad;
  const minY = Math.min(fromEl.y, toEl.y) - curvePad;
  const maxX = Math.max(fromEl.x + fromEl.width, toEl.x + toEl.width) + curvePad;
  const maxY = Math.max(fromEl.y + fromEl.height, toEl.y + toEl.height) + curvePad;

  return !(maxX < minWorldX || minX > maxWorldX || maxY < minWorldY || minY > maxWorldY);
}

export function fitBoundsToViewport(
  elements: CanvasElement[],
  screenWidth: number,
  screenHeight: number,
  padding = 96
): Viewport {
  const nodes = elements.filter((e) => e.type !== 'connector');
  const sw = Math.max(320, screenWidth || 1280);
  const sh = Math.max(240, screenHeight || 800);
  if (nodes.length === 0) {
    return { x: 0, y: 0, zoom: 1 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of nodes) {
    minX = Math.min(minX, el.x);
    minY = Math.min(minY, el.y);
    maxX = Math.max(maxX, el.x + Math.max(24, el.width));
    maxY = Math.max(maxY, el.y + Math.max(24, el.height));
  }
  const spanW = Math.max(80, maxX - minX);
  const spanH = Math.max(80, maxY - minY);
  const availW = Math.max(120, sw - padding * 2);
  const availH = Math.max(120, sh - padding * 2);
  const rawZoom = Math.min(availW / spanW, availH / spanH);
  const zoom = Number(Math.min(1.6, Math.max(0.18, rawZoom)).toFixed(3));
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return {
    zoom,
    x: Math.round(sw / 2 - cx * zoom),
    y: Math.round(sh / 2 - cy * zoom),
  };
}

export function computeDynamicMinimapBounds(
  elements: CanvasElement[],
  viewport: Viewport,
  screenWidth: number,
  screenHeight: number
): { originX: number; originY: number; spanX: number; spanY: number } {
  const camX = -viewport.x / Math.max(0.1, viewport.zoom);
  const camY = -viewport.y / Math.max(0.1, viewport.zoom);
  const camW = Math.max(320, screenWidth) / Math.max(0.1, viewport.zoom);
  const camH = Math.max(240, screenHeight) / Math.max(0.1, viewport.zoom);

  let minX = camX;
  let minY = camY;
  let maxX = camX + camW;
  let maxY = camY + camH;

  for (const el of elements) {
    if (el.type === 'connector') continue;
    minX = Math.min(minX, el.x);
    minY = Math.min(minY, el.y);
    maxX = Math.max(maxX, el.x + Math.max(20, el.width));
    maxY = Math.max(maxY, el.y + Math.max(20, el.height));
  }

  const pad = 260;
  return {
    originX: minX - pad,
    originY: minY - pad,
    spanX: Math.max(800, maxX - minX + pad * 2),
    spanY: Math.max(540, maxY - minY + pad * 2),
  };
}

export function snapRotationAngle(deg: number, shiftKey: boolean): number {
  let normalized = ((deg + 180) % 360 + 360) % 360 - 180;
  if (shiftKey) {
    normalized = Math.round(normalized / 15) * 15;
  }
  return Math.round(normalized);
}

export function computeSmartGuides(
  movingBounds: { x: number; y: number; width: number; height: number },
  others: CanvasElement[],
  threshold = 6
): { x: number; y: number; guides: AlignmentGuide[] } {
  let snappedX = movingBounds.x;
  let snappedY = movingBounds.y;
  const guides: AlignmentGuide[] = [];

  const mLeft = movingBounds.x;
  const mCenterX = movingBounds.x + movingBounds.width / 2;
  const mRight = movingBounds.x + movingBounds.width;

  const mTop = movingBounds.y;
  const mCenterY = movingBounds.y + movingBounds.height / 2;
  const mBottom = movingBounds.y + movingBounds.height;

  let bestDx = threshold + 1;
  let bestDy = threshold + 1;
  let vGuide: AlignmentGuide | null = null;
  let hGuide: AlignmentGuide | null = null;

  for (const other of others) {
    if (other.type === 'connector') continue;
    const oLeft = other.x;
    const oCenterX = other.x + other.width / 2;
    const oRight = other.x + other.width;
    const oTop = other.y;
    const oCenterY = other.y + other.height / 2;
    const oBottom = other.y + other.height;

    const xPairs = [
      { m: mLeft, o: oLeft, offset: 0 },
      { m: mCenterX, o: oCenterX, offset: -movingBounds.width / 2 },
      { m: mRight, o: oRight, offset: -movingBounds.width },
      { m: mLeft, o: oRight, offset: 0 },
      { m: mRight, o: oLeft, offset: -movingBounds.width },
    ];

    for (const pair of xPairs) {
      const diff = Math.abs(pair.m - pair.o);
      if (diff < bestDx && diff <= threshold) {
        bestDx = diff;
        snappedX = pair.o + pair.offset;
        vGuide = {
          orientation: 'vertical',
          position: pair.o,
          start: Math.min(mTop, oTop) - 24,
          end: Math.max(mBottom, oBottom) + 24,
        };
      }
    }

    const yPairs = [
      { m: mTop, o: oTop, offset: 0 },
      { m: mCenterY, o: oCenterY, offset: -movingBounds.height / 2 },
      { m: mBottom, o: oBottom, offset: -movingBounds.height },
      { m: mTop, o: oBottom, offset: 0 },
      { m: mBottom, o: oTop, offset: -movingBounds.height },
    ];

    for (const pair of yPairs) {
      const diff = Math.abs(pair.m - pair.o);
      if (diff < bestDy && diff <= threshold) {
        bestDy = diff;
        snappedY = pair.o + pair.offset;
        hGuide = {
          orientation: 'horizontal',
          position: pair.o,
          start: Math.min(mLeft, oLeft) - 24,
          end: Math.max(mRight, oRight) + 24,
        };
      }
    }
  }

  if (vGuide) guides.push(vGuide);
  if (hGuide) guides.push(hGuide);

  return { x: snappedX, y: snappedY, guides };
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function getContrastRatio(fgHex: string, bgHex: string): number {
  const fg = hexToRgb(fgHex) || { r: 24, g: 24, b: 27 };
  const bg = hexToRgb(bgHex) || { r: 255, g: 255, b: 255 };

  const lum = ({ r, g, b }: { r: number; g: number; b: number }) => {
    const a = [r, g, b].map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
  };

  const l1 = lum(fg);
  const l2 = lum(bg);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return Number(((bright + 0.05) / (dark + 0.05)).toFixed(2));
}

export function hslToHex(h: number, s: number, l: number): string {
  const normH = ((h % 360) + 360) % 360;
  const normS = Math.max(0, Math.min(100, s)) / 100;
  const normL = Math.max(0, Math.min(100, l)) / 100;
  const a = normS * Math.min(normL, 1 - normL);
  const f = (n: number) => {
    const k = (n + normH / 30) % 12;
    const color = normL - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const rgb = hexToRgb(hex) || { r: 99, g: 102, b: 241 };
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function generateHarmonyPalette(
  seedHex: string,
  mode: 'analogous' | 'complementary' | 'triadic' | 'monochromatic' | 'pastel'
): string[] {
  const { h, s, l } = hexToHsl(seedHex);
  switch (mode) {
    case 'analogous':
      return [
        hslToHex(h - 36, s, l),
        hslToHex(h - 18, s, Math.min(82, l + 6)),
        hslToHex(h, s, l),
        hslToHex(h + 18, s, Math.max(28, l - 6)),
        hslToHex(h + 36, s, l),
      ];
    case 'complementary':
      return [
        hslToHex(h, s, Math.max(25, l - 15)),
        hslToHex(h, s, l),
        hslToHex(h, Math.max(25, s - 25), Math.min(88, l + 22)),
        hslToHex(h + 180, s, l),
        hslToHex(h + 180, s, Math.max(28, l - 14)),
      ];
    case 'triadic':
      return [
        hslToHex(h, s, l),
        hslToHex(h, Math.max(30, s - 20), Math.min(85, l + 20)),
        hslToHex(h + 120, s, l),
        hslToHex(h + 240, s, l),
        hslToHex(h + 240, s, Math.max(26, l - 14)),
      ];
    case 'pastel':
      return [
        hslToHex(h, 70, 84),
        hslToHex(h + 45, 72, 85),
        hslToHex(h + 130, 65, 84),
        hslToHex(h + 210, 74, 85),
        hslToHex(h + 300, 68, 86),
      ];
    case 'monochromatic':
    default:
      return [
        hslToHex(h, s, 22),
        hslToHex(h, s, 38),
        hslToHex(h, s, 54),
        hslToHex(h, Math.max(35, s - 10), 72),
        hslToHex(h, Math.max(25, s - 15), 88),
      ];
  }
}

export interface RectLike {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

/**
 * Computes the viewport pan delta (dx, dy) needed to bring a focused canvas
 * element completely inside the visible CanvasStage bounds (avoiding rulers
 * and optional stage HUD like the minimap).
 */
export function computeFocusPanDelta(
  targetRect: RectLike,
  stageRect: RectLike,
  options?: {
    padTop?: number;
    padRight?: number;
    padBottom?: number;
    padLeft?: number;
    avoidRect?: RectLike | null;
  }
): { dx: number; dy: number } {
  const padTop = options?.padTop ?? 28;
  const padRight = options?.padRight ?? 28;
  const padBottom = options?.padBottom ?? 28;
  const padLeft = options?.padLeft ?? 28;

  const safeLeft = stageRect.left + padLeft;
  const safeRight = stageRect.right - padRight;
  const safeTop = stageRect.top + padTop;
  const safeBottom = stageRect.bottom - padBottom;

  let dx = 0;
  let dy = 0;

  if (targetRect.left < safeLeft) {
    dx = safeLeft - targetRect.left;
  } else if (targetRect.right > safeRight) {
    dx = safeRight - targetRect.right;
  }

  if (targetRect.top < safeTop) {
    dy = safeTop - targetRect.top;
  } else if (targetRect.bottom > safeBottom) {
    dy = safeBottom - targetRect.bottom;
  }

  if (options?.avoidRect) {
    const a = options.avoidRect;
    const nextLeft = targetRect.left + dx;
    const nextRight = targetRect.right + dx;
    const nextTop = targetRect.top + dy;
    const nextBottom = targetRect.bottom + dy;
    const overlapsX = nextLeft < a.right && nextRight > a.left;
    const overlapsY = nextTop < a.bottom && nextBottom > a.top;
    if (overlapsX && overlapsY) {
      const nudgeUp = a.top - 16 - nextBottom;
      if (nextTop + nudgeUp >= safeTop) {
        dy += nudgeUp;
      } else {
        dx += a.left - 16 - nextRight;
      }
    }
  }

  return { dx: Math.round(dx), dy: Math.round(dy) };
}

