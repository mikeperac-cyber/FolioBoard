import type {
  AnchorSide,
  CanvasElement,
  ShapeKind,
  UIPreviewElement,
  WidgetKind,
} from '../types/whiteboard';

export const tplUid = (prefix: string) =>
  `${prefix}-${Math.random().toString(36).slice(2, 9)}`;

export interface SidecarSpec {
  frameTitle: string;
  frameColor: string;
  widgets?: Array<{
    kind: WidgetKind;
    color: string;
    data: Record<string, any>;
    height?: number;
  }>;
  stickies?: Array<{
    text: string;
    color: string;
    author: string;
  }>;
  uiCard?: Omit<
    UIPreviewElement,
    'id' | 'type' | 'x' | 'y' | 'width' | 'height' | 'zIndex' | 'updatedAt'
  >;
}

function appendSidecarFrame(
  elements: CanvasElement[],
  startX: number,
  startY: number,
  slideOrder: number,
  sidecar: SidecarSpec,
  now: number,
  connectFrom?: { id: string; port?: AnchorSide; label?: string; color?: string }
) {
  const frameId = tplUid('frame');
  const frameW = 395;
  let cursorY = startY + 52;
  const childElements: CanvasElement[] = [];
  let firstConnectTargetId: string | null = null;
  let z = elements.length + 2;

  if (sidecar.uiCard) {
    const uiId = tplUid('ui-preview');
    firstConnectTargetId = firstConnectTargetId || uiId;
    childElements.push({
      id: uiId,
      type: 'ui-preview',
      x: startX + 22,
      y: cursorY,
      width: 350,
      height: 275,
      zIndex: z++,
      updatedAt: now,
      ...sidecar.uiCard,
    });
    cursorY += 295;
  }

  for (const w of sidecar.widgets || []) {
    const wid = tplUid('widget');
    firstConnectTargetId = firstConnectTargetId || wid;
    const h = w.height || 260;
    childElements.push({
      id: wid,
      type: 'widget',
      widgetKind: w.kind,
      x: startX + 32,
      y: cursorY,
      width: 330,
      height: h,
      color: w.color,
      data: w.data,
      zIndex: z++,
      updatedAt: now,
    });
    cursorY += h + 20;
  }

  for (const st of sidecar.stickies || []) {
    const sid = tplUid('sticky');
    firstConnectTargetId = firstConnectTargetId || sid;
    childElements.push({
      id: sid,
      type: 'sticky',
      x: startX + 45,
      y: cursorY,
      width: 305,
      height: 158,
      color: st.color,
      text: st.text,
      author: st.author,
      zIndex: z++,
      updatedAt: now,
    });
    cursorY += 176;
  }

  const frameH = Math.max(380, cursorY - startY + 24);
  elements.push({
    id: frameId,
    type: 'frame',
    title: sidecar.frameTitle,
    slideOrder,
    x: startX,
    y: startY,
    width: frameW,
    height: frameH,
    color: sidecar.frameColor,
    zIndex: 0,
    updatedAt: now,
  });

  elements.push(...childElements);

  if (connectFrom && firstConnectTargetId) {
    elements.push({
      id: tplUid('conn'),
      type: 'connector',
      fromId: connectFrom.id,
      toId: firstConnectTargetId,
      fromPort: connectFrom.port || 'right',
      toPort: 'left',
      label: connectFrom.label || 'Feeds',
      x: startX - 60,
      y: startY + 180,
      width: 90,
      height: 40,
      color: connectFrom.color || sidecar.frameColor,
      strokeWidth: 2.2,
      animatedFlow: true,
      zIndex: z++,
      updatedAt: now,
    });
  }
}

/**
 * Archetype 1: Multi-Column / Kanban / Roadmap / Workshop Board
 */
export function buildColumnsWorkshopBoard(cfg: {
  mainFrameTitle: string;
  mainFrameColor: string;
  columns: Array<{
    header: string;
    headerColor: string;
    notes: Array<{ text: string; color: string; author: string }>;
  }>;
  linkAcrossRow0Labels?: string[];
  sidecar: SidecarSpec;
}): CanvasElement[] {
  const now = Date.now();
  const elements: CanvasElement[] = [];
  const colW = 248;
  const colGap = 36;
  const padX = 36;
  const startX = 50;
  const startY = 60;
  const numCols = cfg.columns.length;
  const maxNotes = Math.max(...cfg.columns.map((c) => c.notes.length), 2);
  const frameW = padX * 2 + numCols * colW + (numCols - 1) * colGap;
  const frameH = 135 + maxNotes * 182 + 25;

  elements.push({
    id: tplUid('frame'),
    type: 'frame',
    title: cfg.mainFrameTitle,
    slideOrder: 1,
    x: startX,
    y: startY,
    width: frameW,
    height: frameH,
    color: cfg.mainFrameColor,
    zIndex: 0,
    updatedAt: now,
  });

  let z = 2;
  const topRowStickyIds: string[] = [];

  cfg.columns.forEach((col, cIdx) => {
    const cx = startX + padX + cIdx * (colW + colGap);
    elements.push({
      id: tplUid('shape'),
      type: 'shape',
      shape: 'rounded',
      x: cx,
      y: startY + 42,
      width: colW,
      height: 52,
      color: col.headerColor,
      text: col.header,
      filled: true,
      zIndex: z++,
      updatedAt: now,
    });

    col.notes.forEach((note, nIdx) => {
      const sid = tplUid('sticky');
      if (nIdx === 0) topRowStickyIds.push(sid);
      elements.push({
        id: sid,
        type: 'sticky',
        x: cx + 8,
        y: startY + 118 + nIdx * 182,
        width: colW - 16,
        height: 162,
        color: note.color,
        text: note.text,
        author: note.author,
        zIndex: z++,
        updatedAt: now,
      });
    });
  });

  for (let i = 0; i < topRowStickyIds.length - 1; i++) {
    const label = cfg.linkAcrossRow0Labels?.[i] || 'Next';
    elements.push({
      id: tplUid('conn'),
      type: 'connector',
      fromId: topRowStickyIds[i],
      toId: topRowStickyIds[i + 1],
      fromPort: 'right',
      toPort: 'left',
      label,
      x: startX + 280 + i * (colW + colGap),
      y: startY + 190,
      width: 52,
      height: 36,
      color: cfg.columns[i + 1]?.headerColor || cfg.mainFrameColor,
      strokeWidth: 2.2,
      animatedFlow: true,
      zIndex: z++,
      updatedAt: now,
    });
  }

  appendSidecarFrame(
    elements,
    startX + frameW + 48,
    startY,
    2,
    cfg.sidecar,
    now,
    topRowStickyIds.length > 0
      ? {
          id: topRowStickyIds[topRowStickyIds.length - 1],
          port: 'right',
          label: 'Outcomes',
          color: cfg.sidecar.frameColor,
        }
      : undefined
  );

  return elements;
}

/**
 * Archetype 2: 4-Quadrant 2x2 Matrix Board (+ optional Slide 5 Sidecar)
 */
export function buildQuadrantMatrixBoard(cfg: {
  quadrants: [
    { title: string; color: string; notes: Array<{ text: string; color: string; author: string }> },
    { title: string; color: string; notes: Array<{ text: string; color: string; author: string }> },
    { title: string; color: string; notes: Array<{ text: string; color: string; author: string }> },
    { title: string; color: string; notes: Array<{ text: string; color: string; author: string }> }
  ];
  crossLinkLabel?: string;
  sidecar?: SidecarSpec;
}): CanvasElement[] {
  const now = Date.now();
  const elements: CanvasElement[] = [];
  const qW = 460;
  const qH = 275;
  const gapX = 44;
  const gapY = 46;
  const startX = 55;
  const startY = 60;

  let z = 2;
  const firstNotePerQuad: string[] = [];

  cfg.quadrants.forEach((q, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const fx = startX + col * (qW + gapX);
    const fy = startY + row * (qH + gapY);

    elements.push({
      id: tplUid('frame'),
      type: 'frame',
      title: q.title,
      slideOrder: idx + 1,
      x: fx,
      y: fy,
      width: qW,
      height: qH,
      color: q.color,
      zIndex: 0,
      updatedAt: now,
    });

    q.notes.slice(0, 2).forEach((note, nIdx) => {
      const sid = tplUid('sticky');
      if (nIdx === 0) firstNotePerQuad[idx] = sid;
      elements.push({
        id: sid,
        type: 'sticky',
        x: fx + 24 + nIdx * 212,
        y: fy + 58,
        width: 198,
        height: 185,
        color: note.color,
        text: note.text,
        author: note.author,
        zIndex: z++,
        updatedAt: now,
      });
    });
  });

  if (firstNotePerQuad[0] && firstNotePerQuad[1]) {
    elements.push({
      id: tplUid('conn'),
      type: 'connector',
      fromId: firstNotePerQuad[0],
      toId: firstNotePerQuad[1],
      fromPort: 'right',
      toPort: 'left',
      label: cfg.crossLinkLabel || 'Informs',
      x: startX + qW,
      y: startY + 140,
      width: gapX,
      height: 36,
      color: cfg.quadrants[1].color,
      strokeWidth: 2.2,
      animatedFlow: true,
      zIndex: z++,
      updatedAt: now,
    });
  }

  if (firstNotePerQuad[2] && firstNotePerQuad[3]) {
    elements.push({
      id: tplUid('conn'),
      type: 'connector',
      fromId: firstNotePerQuad[2],
      toId: firstNotePerQuad[3],
      fromPort: 'right',
      toPort: 'left',
      label: 'Action Plan',
      x: startX + qW,
      y: startY + qH + gapY + 140,
      width: gapX,
      height: 36,
      color: cfg.quadrants[3].color,
      strokeWidth: 2.2,
      animatedFlow: true,
      zIndex: z++,
      updatedAt: now,
    });
  }

  if (cfg.sidecar) {
    appendSidecarFrame(
      elements,
      startX + 2 * qW + gapX + 48,
      startY,
      5,
      cfg.sidecar,
      now,
      firstNotePerQuad[1]
        ? {
            id: firstNotePerQuad[1],
            port: 'right',
            label: 'Prioritize',
            color: cfg.sidecar.frameColor,
          }
        : undefined
    );
  }

  return elements;
}

/**
 * Archetype 3: Architectural Process Flow & Branching Diagram
 */
export function buildProcessFlowBoard(cfg: {
  mainFrameTitle: string;
  mainFrameColor: string;
  steps: Array<{
    label: string;
    shape: ShapeKind;
    color: string;
    edgeLabel?: string;
    annotation?: { text: string; color: string; author: string };
  }>;
  sidecar: SidecarSpec;
}): CanvasElement[] {
  const now = Date.now();
  const elements: CanvasElement[] = [];
  const stepW = 195;
  const gapX = 78;
  const padX = 42;
  const startX = 50;
  const startY = 65;
  const count = cfg.steps.length;
  const frameW = padX * 2 + count * stepW + (count - 1) * gapX;
  const frameH = 490;

  elements.push({
    id: tplUid('frame'),
    type: 'frame',
    title: cfg.mainFrameTitle,
    slideOrder: 1,
    x: startX,
    y: startY,
    width: frameW,
    height: frameH,
    color: cfg.mainFrameColor,
    zIndex: 0,
    updatedAt: now,
  });

  let z = 2;
  const stepIds: string[] = [];

  cfg.steps.forEach((step, idx) => {
    const sx = startX + padX + idx * (stepW + gapX);
    const isDiamond = step.shape === 'diamond';
    const sy = isDiamond ? startY + 92 : startY + 112;
    const sh = isDiamond ? 132 : 92;
    const nid = tplUid('shape');
    stepIds.push(nid);

    elements.push({
      id: nid,
      type: 'shape',
      shape: step.shape,
      x: sx,
      y: sy,
      width: stepW,
      height: sh,
      color: step.color,
      text: step.label,
      filled: true,
      zIndex: z++,
      updatedAt: now,
    });

    if (step.annotation) {
      const aid = tplUid('sticky');
      elements.push({
        id: aid,
        type: 'sticky',
        x: sx - 6,
        y: startY + 292,
        width: stepW + 12,
        height: 162,
        color: step.annotation.color,
        text: step.annotation.text,
        author: step.annotation.author,
        zIndex: z++,
        updatedAt: now,
      });
      elements.push({
        id: tplUid('conn'),
        type: 'connector',
        fromId: aid,
        toId: nid,
        fromPort: 'top',
        toPort: 'bottom',
        dashed: true,
        label: 'Note',
        x: sx + 70,
        y: startY + 245,
        width: 40,
        height: 45,
        color: step.color,
        strokeWidth: 2,
        zIndex: z++,
        updatedAt: now,
      });
    }
  });

  for (let i = 0; i < stepIds.length - 1; i++) {
    elements.push({
      id: tplUid('conn'),
      type: 'connector',
      fromId: stepIds[i],
      toId: stepIds[i + 1],
      fromPort: 'right',
      toPort: 'left',
      label: cfg.steps[i].edgeLabel || 'Flows to',
      x: startX + padX + (i + 1) * stepW + i * gapX,
      y: startY + 148,
      width: gapX,
      height: 36,
      color: cfg.steps[i + 1].color,
      strokeWidth: 2.5,
      animatedFlow: true,
      zIndex: z++,
      updatedAt: now,
    });
  }

  appendSidecarFrame(
    elements,
    startX + frameW + 48,
    startY,
    2,
    cfg.sidecar,
    now,
    stepIds.length > 0
      ? {
          id: stepIds[stepIds.length - 1],
          port: 'right',
          label: 'Output',
          color: cfg.sidecar.frameColor,
        }
      : undefined
  );

  return elements;
}

/**
 * Archetype 4: Radial Hub & Spokes Mind-Map / Framework Board
 */
export function buildRadialHubBoard(cfg: {
  mainFrameTitle: string;
  mainFrameColor: string;
  centerHub: { title: string; color: string; shape?: ShapeKind };
  spokes: [
    { label: string; text: string; color: string; author: string }, // Top-Left
    { label: string; text: string; color: string; author: string }, // Top-Right
    { label: string; text: string; color: string; author: string }, // Bottom-Left
    { label: string; text: string; color: string; author: string }, // Bottom-Right
    { label: string; text: string; color: string; author: string }?, // Optional Top-Center
    { label: string; text: string; color: string; author: string }?  // Optional Bottom-Center
  ];
  sidecar: SidecarSpec;
}): CanvasElement[] {
  const now = Date.now();
  const elements: CanvasElement[] = [];
  const startX = 50;
  const startY = 60;
  const frameW = 940;
  const frameH = 600;

  elements.push({
    id: tplUid('frame'),
    type: 'frame',
    title: cfg.mainFrameTitle,
    slideOrder: 1,
    x: startX,
    y: startY,
    width: frameW,
    height: frameH,
    color: cfg.mainFrameColor,
    zIndex: 0,
    updatedAt: now,
  });

  let z = 2;
  const hubId = tplUid('shape');
  elements.push({
    id: hubId,
    type: 'shape',
    shape: cfg.centerHub.shape || 'rounded',
    x: startX + 350,
    y: startY + 250,
    width: 240,
    height: 100,
    color: cfg.centerHub.color,
    text: cfg.centerHub.title,
    filled: true,
    zIndex: z++,
    updatedAt: now,
  });

  const positions: Array<{
    x: number;
    y: number;
    fromPort: AnchorSide;
    toPort: AnchorSide;
  }> = [
    { x: startX + 45, y: startY + 70, fromPort: 'left', toPort: 'right' },
    { x: startX + 675, y: startY + 70, fromPort: 'right', toPort: 'left' },
    { x: startX + 45, y: startY + 395, fromPort: 'left', toPort: 'right' },
    { x: startX + 675, y: startY + 395, fromPort: 'right', toPort: 'left' },
    { x: startX + 360, y: startY + 52, fromPort: 'top', toPort: 'bottom' },
    { x: startX + 360, y: startY + 412, fromPort: 'bottom', toPort: 'top' },
  ];

  let lastSpokeId = hubId;
  cfg.spokes.forEach((sp, idx) => {
    if (!sp) return;
    const pos = positions[idx];
    const sid = tplUid('sticky');
    if (idx === 1) lastSpokeId = sid;

    elements.push({
      id: sid,
      type: 'sticky',
      x: pos.x,
      y: pos.y,
      width: 220,
      height: 162,
      color: sp.color,
      text: sp.text,
      author: sp.author,
      zIndex: z++,
      updatedAt: now,
    });

    elements.push({
      id: tplUid('conn'),
      type: 'connector',
      fromId: hubId,
      toId: sid,
      fromPort: pos.fromPort,
      toPort: pos.toPort,
      label: sp.label,
      x: (startX + 470 + pos.x + 110) / 2,
      y: (startY + 300 + pos.y + 80) / 2,
      width: 80,
      height: 40,
      color: cfg.centerHub.color,
      strokeWidth: 2.2,
      animatedFlow: true,
      zIndex: z++,
      updatedAt: now,
    });
  });

  appendSidecarFrame(elements, startX + frameW + 48, startY, 2, cfg.sidecar, now, {
    id: lastSpokeId,
    port: 'right',
    label: 'Synthesize',
    color: cfg.sidecar.frameColor,
  });

  return elements;
}

/**
 * Archetype 5: Top-Down Hierarchy / Org Chart / OKR Cascade / ERD Tree
 */
export function buildHierarchyTreeBoard(cfg: {
  mainFrameTitle: string;
  mainFrameColor: string;
  rootNode: { label: string; color: string };
  branches: Array<{
    pillarLabel: string;
    pillarColor: string;
    edgeLabel?: string;
    leafNote: { text: string; color: string; author: string };
  }>;
  sidecar: SidecarSpec;
}): CanvasElement[] {
  const now = Date.now();
  const elements: CanvasElement[] = [];
  const startX = 50;
  const startY = 60;
  const colW = 225;
  const gapX = 34;
  const padX = 40;
  const count = cfg.branches.length;
  const frameW = padX * 2 + count * colW + (count - 1) * gapX;
  const frameH = 560;

  elements.push({
    id: tplUid('frame'),
    type: 'frame',
    title: cfg.mainFrameTitle,
    slideOrder: 1,
    x: startX,
    y: startY,
    width: frameW,
    height: frameH,
    color: cfg.mainFrameColor,
    zIndex: 0,
    updatedAt: now,
  });

  let z = 2;
  const rootId = tplUid('shape');
  const rootW = 280;
  elements.push({
    id: rootId,
    type: 'shape',
    shape: 'rounded',
    x: startX + (frameW - rootW) / 2,
    y: startY + 52,
    width: rootW,
    height: 76,
    color: cfg.rootNode.color,
    text: cfg.rootNode.label,
    filled: true,
    zIndex: z++,
    updatedAt: now,
  });

  let rightmostLeafId = rootId;

  cfg.branches.forEach((b, idx) => {
    const bx = startX + padX + idx * (colW + gapX);
    const pid = tplUid('shape');
    const lid = tplUid('sticky');
    rightmostLeafId = lid;

    elements.push({
      id: pid,
      type: 'shape',
      shape: 'rounded',
      x: bx,
      y: startY + 195,
      width: colW,
      height: 68,
      color: b.pillarColor,
      text: b.pillarLabel,
      filled: true,
      zIndex: z++,
      updatedAt: now,
    });

    elements.push({
      id: lid,
      type: 'sticky',
      x: bx + 6,
      y: startY + 335,
      width: colW - 12,
      height: 185,
      color: b.leafNote.color,
      text: b.leafNote.text,
      author: b.leafNote.author,
      zIndex: z++,
      updatedAt: now,
    });

    elements.push({
      id: tplUid('conn'),
      type: 'connector',
      fromId: rootId,
      toId: pid,
      fromPort: 'bottom',
      toPort: 'top',
      label: b.edgeLabel,
      x: bx + colW / 2,
      y: startY + 150,
      width: 60,
      height: 40,
      color: b.pillarColor,
      strokeWidth: 2.2,
      animatedFlow: true,
      zIndex: z++,
      updatedAt: now,
    });

    elements.push({
      id: tplUid('conn'),
      type: 'connector',
      fromId: pid,
      toId: lid,
      fromPort: 'bottom',
      toPort: 'top',
      x: bx + colW / 2,
      y: startY + 290,
      width: 40,
      height: 40,
      color: b.pillarColor,
      strokeWidth: 2,
      zIndex: z++,
      updatedAt: now,
    });
  });

  appendSidecarFrame(elements, startX + frameW + 48, startY, 2, cfg.sidecar, now, {
    id: rightmostLeafId,
    port: 'right',
    label: 'Aligns',
    color: cfg.sidecar.frameColor,
  });

  return elements;
}

/**
 * Archetype 6: Decision / Trade-Off / Debate / Synthesis Board
 */
export function buildDebateDecisionBoard(cfg: {
  mainFrameTitle: string;
  mainFrameColor: string;
  thesisBanner: { text: string; color: string };
  leftTrack: { header: string; color: string; notes: [string, string]; author: string; stickyColor: string };
  rightTrack: { header: string; color: string; notes: [string, string]; author: string; stickyColor: string };
  verdictSticky: { text: string; color: string; author: string };
  sidecar: SidecarSpec;
}): CanvasElement[] {
  const now = Date.now();
  const elements: CanvasElement[] = [];
  const startX = 50;
  const startY = 60;
  const frameW = 910;
  const frameH = 590;

  elements.push({
    id: tplUid('frame'),
    type: 'frame',
    title: cfg.mainFrameTitle,
    slideOrder: 1,
    x: startX,
    y: startY,
    width: frameW,
    height: frameH,
    color: cfg.mainFrameColor,
    zIndex: 0,
    updatedAt: now,
  });

  let z = 2;
  const bannerId = tplUid('shape');
  elements.push({
    id: bannerId,
    type: 'shape',
    shape: 'rounded',
    x: startX + 215,
    y: startY + 46,
    width: 480,
    height: 64,
    color: cfg.thesisBanner.color,
    text: cfg.thesisBanner.text,
    filled: true,
    zIndex: z++,
    updatedAt: now,
  });

  const leftHeaderId = tplUid('shape');
  const rightHeaderId = tplUid('shape');

  elements.push({
    id: leftHeaderId,
    type: 'shape',
    shape: 'rounded',
    x: startX + 45,
    y: startY + 150,
    width: 255,
    height: 50,
    color: cfg.leftTrack.color,
    text: cfg.leftTrack.header,
    filled: true,
    zIndex: z++,
    updatedAt: now,
  });

  elements.push({
    id: rightHeaderId,
    type: 'shape',
    shape: 'rounded',
    x: startX + 335,
    y: startY + 150,
    width: 255,
    height: 50,
    color: cfg.rightTrack.color,
    text: cfg.rightTrack.header,
    filled: true,
    zIndex: z++,
    updatedAt: now,
  });

  const l1 = tplUid('sticky');
  const r1 = tplUid('sticky');
  const verdictId = tplUid('sticky');

  elements.push(
    {
      id: l1,
      type: 'sticky',
      x: startX + 52,
      y: startY + 222,
      width: 240,
      height: 158,
      color: cfg.leftTrack.stickyColor,
      text: cfg.leftTrack.notes[0],
      author: cfg.leftTrack.author,
      zIndex: z++,
      updatedAt: now,
    },
    {
      id: tplUid('sticky'),
      type: 'sticky',
      x: startX + 52,
      y: startY + 398,
      width: 240,
      height: 158,
      color: cfg.leftTrack.stickyColor,
      text: cfg.leftTrack.notes[1],
      author: cfg.leftTrack.author,
      zIndex: z++,
      updatedAt: now,
    },
    {
      id: r1,
      type: 'sticky',
      x: startX + 342,
      y: startY + 222,
      width: 240,
      height: 158,
      color: cfg.rightTrack.stickyColor,
      text: cfg.rightTrack.notes[0],
      author: cfg.rightTrack.author,
      zIndex: z++,
      updatedAt: now,
    },
    {
      id: tplUid('sticky'),
      type: 'sticky',
      x: startX + 342,
      y: startY + 398,
      width: 240,
      height: 158,
      color: cfg.rightTrack.stickyColor,
      text: cfg.rightTrack.notes[1],
      author: cfg.rightTrack.author,
      zIndex: z++,
      updatedAt: now,
    },
    {
      id: verdictId,
      type: 'sticky',
      x: startX + 635,
      y: startY + 222,
      width: 235,
      height: 220,
      color: cfg.verdictSticky.color,
      text: cfg.verdictSticky.text,
      author: cfg.verdictSticky.author,
      zIndex: z++,
      updatedAt: now,
    }
  );

  elements.push(
    {
      id: tplUid('conn'),
      type: 'connector',
      fromId: bannerId,
      toId: leftHeaderId,
      fromPort: 'bottom',
      toPort: 'top',
      x: startX + 180,
      y: startY + 125,
      width: 50,
      height: 30,
      color: cfg.leftTrack.color,
      strokeWidth: 2,
      zIndex: z++,
      updatedAt: now,
    },
    {
      id: tplUid('conn'),
      type: 'connector',
      fromId: bannerId,
      toId: rightHeaderId,
      fromPort: 'bottom',
      toPort: 'top',
      x: startX + 460,
      y: startY + 125,
      width: 50,
      height: 30,
      color: cfg.rightTrack.color,
      strokeWidth: 2,
      zIndex: z++,
      updatedAt: now,
    },
    {
      id: tplUid('conn'),
      type: 'connector',
      fromId: r1,
      toId: verdictId,
      fromPort: 'right',
      toPort: 'left',
      label: 'Synthesizes',
      x: startX + 590,
      y: startY + 295,
      width: 45,
      height: 36,
      color: cfg.mainFrameColor,
      strokeWidth: 2.3,
      animatedFlow: true,
      zIndex: z++,
      updatedAt: now,
    }
  );

  appendSidecarFrame(elements, startX + frameW + 48, startY, 2, cfg.sidecar, now, {
    id: verdictId,
    port: 'right',
    label: 'Commit',
    color: cfg.sidecar.frameColor,
  });

  return elements;
}
