import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AppWindow, GitBranch, Lock, MousePointerClick, Plus, ScanSearch, Unlock } from 'lucide-react';
import type {
  AgentNodeElement,
  AIAuthSession,
  AIProviderId,
  AIProvidersVault,
  AIProviderUserConfig,
  AnchorSide,
  AlignmentGuide,
  CanvasElement,
  CommentPinElement,
  ConnectorElement,
  FeatureSettings,
  FrameElement,
  PenElement,
  Point,
  RemotePeer,
  ShapeElement,
  ShapeKind,
  StickyElement,
  SwimlaneElement,
  ToolType,
  UserProfile,
  Viewport,
} from '../../types/whiteboard';
import {
  ANCHOR_SIDES,
  buildCurveBetweenPortAndPoint,
  computeConnectorCurve,
  computeSmartGuides,
  findNearestMagneticTarget,
  getBoundingBoxFromPoints,
  getChildIdsInsideFrame,
  getContrastRatio,
  getElementPortPoint,
  getPortNormal,
  hasVariableStylusPressure,
  isConnectableElement,
  isElementInViewport,
  pointsToSmoothSvgPath,
  simplifyPoints,
  snapValue,
} from '../../utils/geometry';
import { DesignerWidgetCard } from '../widgets/DesignerWidgetCard';
import { UIPreviewCard } from './UIPreviewCard';
import { AgentNodeCard } from './AgentNodeCard';
import { SwimlaneCard } from './SwimlaneCard';
import { CommentPinMarker } from './CommentPinMarker';
import { createCommentPin } from '../../services/commentThreads';
import { reflowCardsIntoSwimlane, swimlaneToCsv } from '../../services/autoLayoutEngine';
import { triggerBrowserDownload } from '../../utils/exportBoard';

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface CanvasStageProps {
  elements: CanvasElement[];
  selectedIds: string[];
  onSelectIds: (ids: string[]) => void;
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  activeColor: string;
  onSelectColor: (hex: string) => void;
  strokeWidth: number;
  shapeFilled: boolean;
  viewport: Viewport;
  onViewportChange: (next: Viewport) => void;
  settings: FeatureSettings;
  profile: UserProfile;
  peers: RemotePeer[];
  cursorChatText: string;
  isTypingCursorChat: boolean;
  onChangeCursorChat: (txt: string) => void;
  onCloseCursorChat: () => void;
  onPointerWorldMove: (worldX: number, worldY: number) => void;
  onCommitElements: (nextElements: CanvasElement[], syncUpserts?: CanvasElement[]) => void;
  onLiveMutateElements: (nextElements: CanvasElement[], syncUpsert?: CanvasElement) => void;
  onDeleteIds: (ids: string[]) => void;
  onAIBranchElement: (elementId: string) => void;
  onAISketchToUIElement: (elementId: string) => void;
  onDecompileImage: (imageId: string) => void;
  onRunAgentChain: (agentNodeId: string) => void;
  onDropFiles: (files: FileList | File[], worldPt: { x: number; y: number }) => void;
  onNotify: (msg: string) => void;
  activeProviderId: AIProviderId;
  aiVault: AIProvidersVault;
  authSession: AIAuthSession | null;
  onChangeActiveProvider: (id: AIProviderId) => void;
  onUpdateProviderConfig: (id: AIProviderId, patch: Partial<AIProviderUserConfig>) => void;
  onOpenAIModal: () => void;
  onSpawnStickyCluster: (notes: string[], anchorX: number, anchorY: number, color?: string) => void;
  onSpawnArtboardFrame: (w: number, h: number, label: string, anchorX: number, anchorY: number) => void;
  onRenderedCountChange: (count: number) => void;
}

const SHAPE_KINDS: ShapeKind[] = [
  'rect',
  'rounded',
  'ellipse',
  'diamond',
  'triangle',
  'arrow',
  'text',
];

export const CanvasStage: React.FC<CanvasStageProps> = ({
  elements,
  selectedIds,
  onSelectIds,
  activeTool,
  onSelectTool,
  activeColor,
  onSelectColor,
  strokeWidth,
  shapeFilled,
  viewport,
  onViewportChange,
  settings,
  profile,
  peers,
  cursorChatText,
  isTypingCursorChat,
  onChangeCursorChat,
  onCloseCursorChat,
  onPointerWorldMove,
  onCommitElements,
  onLiveMutateElements,
  onDeleteIds,
  onAIBranchElement,
  onAISketchToUIElement,
  onDecompileImage,
  onRunAgentChain,
  onDropFiles,
  onNotify,
  activeProviderId,
  aiVault,
  authSession,
  onChangeActiveProvider,
  onUpdateProviderConfig,
  onOpenAIModal,
  onSpawnStickyCluster,
  onSpawnArtboardFrame,
  onRenderedCountChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [spacePressed, setSpacePressed] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [ownScreenPos, setOwnScreenPos] = useState<{ x: number; y: number } | null>(null);
  const [guides, setGuides] = useState<AlignmentGuide[]>([]);
  const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(
    null
  );
  const [activeResizeBadge, setActiveResizeBadge] = useState<{
    id: string;
    w: number;
    h: number;
  } | null>(null);

  // Live magnetic wire draft while dragging from a sticky/shape port
  const [wireDraft, setWireDraft] = useState<{
    fromId: string;
    fromPort: AnchorSide;
    startPt: Point;
    currentPt: Point;
    snappedTarget: { element: CanvasElement; port: AnchorSide; point: Point } | null;
  } | null>(null);

  const gestureRef = useRef<
    | null
    | { kind: 'pan'; startClientX: number; startClientY: number; origX: number; origY: number }
    | { kind: 'pen'; id: string; isHighlighter: boolean; points: Point[] }
    | {
        kind: 'create-box';
        id: string;
        tool: ShapeKind | 'sticky' | 'frame';
        startX: number;
        startY: number;
      }
    | {
        kind: 'drag-selection';
        startWorldX: number;
        startWorldY: number;
        initialSnapshots: Map<string, CanvasElement>;
        hasMoved: boolean;
      }
    | {
        kind: 'resize';
        id: string;
        handle: ResizeHandle;
        startWorldX: number;
        startWorldY: number;
        initialEl: CanvasElement;
      }
    | {
        kind: 'connect-wire';
        fromId: string;
        fromPort: AnchorSide;
        startPt: Point;
        currentPt: Point;
      }
    | { kind: 'marquee'; startX: number; startY: number }
    | { kind: 'erase' }
  >(null);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') setSpacePressed(true);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const screenToWorld = useCallback(
    (clientX: number, clientY: number): Point => {
      const rect = containerRef.current?.getBoundingClientRect();
      const sx = clientX - (rect?.left || 0);
      const sy = clientY - (rect?.top || 0);
      return {
        x: (sx - viewport.x) / viewport.zoom,
        y: (sy - viewport.y) / viewport.zoom,
      };
    },
    [viewport]
  );

  const elementsById = useMemo(() => {
    const m = new Map<string, CanvasElement>();
    for (const el of elements) m.set(el.id, el);
    return m;
  }, [elements]);

  const connectors = useMemo(
    () => elements.filter((el): el is ConnectorElement => el.type === 'connector'),
    [elements]
  );

  const visibleNodeElements = useMemo(() => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const h = typeof window !== 'undefined' ? window.innerHeight : 900;
    const nonConnectors = elements.filter((el) => el.type !== 'connector');
    const list = settings.viewportCulling
      ? nonConnectors.filter((el) => isElementInViewport(el, viewport, w, h))
      : nonConnectors;
    return [...list].sort((a, b) => a.zIndex - b.zIndex);
  }, [elements, viewport, settings.viewportCulling]);

  useEffect(() => {
    onRenderedCountChange(visibleNodeElements.length + connectors.length);
  }, [visibleNodeElements.length, connectors.length, onRenderedCountChange]);

  const maxZ = useMemo(
    () => elements.reduce((m, e) => Math.max(m, e.zIndex), 0),
    [elements]
  );

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const shouldZoom = settings.wheelZoomWithoutCtrl || e.ctrlKey || e.metaKey;
    if (shouldZoom) {
      const rect = containerRef.current?.getBoundingClientRect();
      const cx = e.clientX - (rect?.left || 0);
      const cy = e.clientY - (rect?.top || 0);
      const factor = e.deltaY < 0 ? 1.09 : 0.91;
      const nextZoom = Math.min(3.5, Math.max(0.18, viewport.zoom * factor));
      const nextX = cx - ((cx - viewport.x) / viewport.zoom) * nextZoom;
      const nextY = cy - ((cy - viewport.y) / viewport.zoom) * nextZoom;
      onViewportChange({ x: nextX, y: nextY, zoom: nextZoom });
    } else {
      onViewportChange({
        ...viewport,
        x: viewport.x - e.deltaX,
        y: viewport.y - e.deltaY,
      });
    }
  };

  // Start dragging a magnetic connection wire from a port
  const startPortWire = (
    e: React.PointerEvent,
    el: CanvasElement,
    port: AnchorSide
  ) => {
    e.stopPropagation();
    const startPt = getElementPortPoint(el, port);
    containerRef.current?.setPointerCapture(e.pointerId);
    gestureRef.current = {
      kind: 'connect-wire',
      fromId: el.id,
      fromPort: port,
      startPt,
      currentPt: startPt,
    };
    setWireDraft({
      fromId: el.id,
      fromPort: port,
      startPt,
      currentPt: startPt,
      snappedTarget: null,
    });
  };

  const handleStagePointerDown = (e: React.PointerEvent) => {
    if (e.button === 1 || spacePressed || activeTool === 'hand') {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      gestureRef.current = {
        kind: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: viewport.x,
        origY: viewport.y,
      };
      return;
    }

    if (e.button !== 0) return;
    setEditingId(null);

    const world = screenToWorld(e.clientX, e.clientY);

    if (activeTool === 'eraser') {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      gestureRef.current = { kind: 'erase' };
      return;
    }

    if (activeTool === 'agent') {
      const sx = snapValue(world.x - 150, settings.snapToGrid);
      const sy = snapValue(world.y - 120, settings.snapToGrid);
      const node: AgentNodeElement = {
        id: `agent-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'agent-node',
        x: sx,
        y: sy,
        width: 300,
        height: 245,
        color: activeColor === '#18181b' ? '#6366f1' : activeColor,
        roleTitle: 'Research Synthesizer',
        providerId: activeProviderId,
        model: aiVault[activeProviderId]?.model || 'gpt-4o-mini',
        systemInstruction: 'Synthesize upstream canvas notes into crisp product insights.',
        promptTemplate: 'Analyze connected notes and propose concrete UX improvements.',
        outputMode: 'markdown',
        status: 'idle',
        zIndex: maxZ + 1,
        updatedAt: Date.now(),
      };
      onCommitElements([...elements, node], [node]);
      onSelectIds([node.id]);
      if (settings.autoToolReset) onSelectTool('select');
      onNotify('Added AI Agent Pipeline Node — wire notes into it and click Run Chain!');
      return;
    }

    if (activeTool === 'swimlane') {
      const sx = snapValue(world.x - 390, settings.snapToGrid);
      const sy = snapValue(world.y - 210, settings.snapToGrid);
      const lane: SwimlaneElement = {
        id: `lane-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'swimlane',
        kind: 'kanban',
        title: 'Sprint Swimlane',
        columns: ['Todo', 'In Progress', 'Done'],
        x: sx,
        y: sy,
        width: 780,
        height: 430,
        color: activeColor === '#18181b' ? '#6366f1' : activeColor,
        zIndex: 1,
        updatedAt: Date.now(),
      };
      onCommitElements([...elements, lane], [lane]);
      onSelectIds([lane.id]);
      if (settings.autoToolReset) onSelectTool('select');
      onNotify('Added Smart Kanban Swimlane — drag stickies inside to auto-snap!');
      return;
    }

    if (activeTool === 'comment') {
      const hitTarget = [...visibleNodeElements]
        .reverse()
        .find(
          (el) =>
            el.type !== 'comment-pin' &&
            world.x >= el.x &&
            world.x <= el.x + el.width &&
            world.y >= el.y &&
            world.y <= el.y + el.height
        );
      const pin: CommentPinElement = createCommentPin({
        x: Math.round(world.x - 18),
        y: Math.round(world.y - 18),
        author: profile.name,
        color: profile.color,
        text: 'New comment…',
        targetElementId: hitTarget?.id,
        zIndex: maxZ + 2,
      });
      onCommitElements([...elements, pin], [pin]);
      onSelectIds([pin.id]);
      onSelectTool('select');
      return;
    }

    if (activeTool === 'pen' || activeTool === 'highlighter') {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      const id = `pen-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const isHighlighter = activeTool === 'highlighter';
      const ptWithPressure: Point = { x: world.x, y: world.y, pressure: e.pressure };
      const newPen: PenElement = {
        id,
        type: 'pen',
        x: world.x - 4,
        y: world.y - 4,
        width: 8,
        height: 8,
        color: activeColor,
        strokeWidth: isHighlighter ? Math.max(14, strokeWidth * 3.5) : strokeWidth,
        isHighlighter,
        points: [ptWithPressure],
        zIndex: maxZ + 1,
        createdBy: profile.name,
        updatedAt: Date.now(),
      };
      gestureRef.current = { kind: 'pen', id, isHighlighter, points: [ptWithPressure] };
      onLiveMutateElements([...elements, newPen], newPen);
      return;
    }

    if (
      activeTool === 'frame' ||
      activeTool === 'sticky' ||
      SHAPE_KINDS.includes(activeTool as ShapeKind)
    ) {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      const sx = snapValue(world.x, settings.snapToGrid);
      const sy = snapValue(world.y, settings.snapToGrid);
      const id = `${activeTool}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const existingFrames = elements.filter((el) => el.type === 'frame').length;

      const created: CanvasElement =
        activeTool === 'frame'
          ? ({
              id,
              type: 'frame',
              title: `${String(existingFrames + 1).padStart(2, '0')} · Section Frame`,
              slideOrder: existingFrames + 1,
              x: sx,
              y: sy,
              width: 24,
              height: 24,
              color: activeColor === '#18181b' ? '#6366f1' : activeColor,
              zIndex: 0,
              updatedAt: Date.now(),
            } satisfies FrameElement)
          : activeTool === 'sticky'
          ? ({
              id,
              type: 'sticky',
              x: sx,
              y: sy,
              width: 12,
              height: 12,
              color: activeColor === '#18181b' ? '#fde047' : activeColor,
              text: '',
              author: profile.name,
              zIndex: maxZ + 1,
              updatedAt: Date.now(),
            } satisfies StickyElement)
          : ({
              id,
              type: 'shape',
              shape: activeTool as ShapeKind,
              x: sx,
              y: sy,
              width: 12,
              height: 12,
              color: activeColor,
              strokeWidth,
              filled: shapeFilled,
              text: activeTool === 'text' ? 'Double-click to edit' : '',
              zIndex: maxZ + 1,
              updatedAt: Date.now(),
            } satisfies ShapeElement);

      gestureRef.current = {
        kind: 'create-box',
        id,
        tool: activeTool as ShapeKind | 'sticky' | 'frame',
        startX: sx,
        startY: sy,
      };
      onSelectIds([id]);
      onLiveMutateElements([...elements, created], created);
      return;
    }

    // Select or Connector tool on empty canvas -> Marquee
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    onSelectIds([]);
    gestureRef.current = { kind: 'marquee', startX: world.x, startY: world.y };
    setMarquee({ x1: world.x, y1: world.y, x2: world.x, y2: world.y });
  };

  const handleElementPointerDown = (e: React.PointerEvent, el: CanvasElement) => {
    if (spacePressed || activeTool === 'hand' || e.button === 1) return;
    e.stopPropagation();

    if (activeTool === 'eraser') {
      onDeleteIds([el.id]);
      return;
    }

    // If Connector tool (L) is active and user drags directly from a sticky/shape body, start wire from nearest port!
    if (activeTool === 'connector' && isConnectableElement(el)) {
      const world = screenToWorld(e.clientX, e.clientY);
      let nearestSide: AnchorSide = 'right';
      let minDist = Infinity;
      for (const s of ANCHOR_SIDES) {
        const pt = getElementPortPoint(el, s);
        const d = Math.hypot(world.x - pt.x, world.y - pt.y);
        if (d < minDist) {
          minDist = d;
          nearestSide = s;
        }
      }
      startPortWire(e, el, nearestSide);
      return;
    }

    if (activeTool !== 'select') return;

    let nextSelection = selectedIds;
    if (e.shiftKey) {
      nextSelection = selectedIds.includes(el.id)
        ? selectedIds.filter((id) => id !== el.id)
        : [...selectedIds, el.id];
      onSelectIds(nextSelection);
    } else if (!selectedIds.includes(el.id)) {
      nextSelection = [el.id];
      onSelectIds(nextSelection);
    }

    const world = screenToWorld(e.clientX, e.clientY);

    // Locked frame cannot be dragged accidentally
    if (el.type === 'frame' && el.locked) {
      return;
    }

    const snapshots = new Map<string, CanvasElement>();
    const idsToMove = new Set<string>(nextSelection);

    // Dragging a Section Frame also moves all child elements contained inside it!
    for (const selId of nextSelection) {
      const candidate = elementsById.get(selId);
      if (candidate?.type === 'frame' && !candidate.locked) {
        for (const childId of getChildIdsInsideFrame(candidate, elements)) {
          idsToMove.add(childId);
        }
      }
    }

    for (const item of elements) {
      if (idsToMove.has(item.id) && item.type !== 'connector') {
        snapshots.set(item.id, structuredClone(item));
      }
    }

    containerRef.current?.setPointerCapture(e.pointerId);
    gestureRef.current = {
      kind: 'drag-selection',
      startWorldX: world.x,
      startWorldY: world.y,
      initialSnapshots: snapshots,
      hasMoved: false,
    };
  };

  const handleResizePointerDown = (
    e: React.PointerEvent,
    el: CanvasElement,
    handle: ResizeHandle
  ) => {
    e.stopPropagation();
    if (el.type === 'frame' && el.locked) return;
    const world = screenToWorld(e.clientX, e.clientY);
    containerRef.current?.setPointerCapture(e.pointerId);
    gestureRef.current = {
      kind: 'resize',
      id: el.id,
      handle,
      startWorldX: world.x,
      startWorldY: world.y,
      initialEl: structuredClone(el),
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    setOwnScreenPos({
      x: e.clientX - (rect?.left || 0),
      y: e.clientY - (rect?.top || 0),
    });

    const world = screenToWorld(e.clientX, e.clientY);
    onPointerWorldMove(world.x, world.y);

    const g = gestureRef.current;
    if (!g) return;

    if (g.kind === 'pan') {
      onViewportChange({
        ...viewport,
        x: g.origX + (e.clientX - g.startClientX),
        y: g.origY + (e.clientY - g.startClientY),
      });
      return;
    }

    if (g.kind === 'connect-wire') {
      g.currentPt = world;
      const snappedTarget = findNearestMagneticTarget(world, elements, g.fromId, 48);
      setWireDraft({
        fromId: g.fromId,
        fromPort: g.fromPort,
        startPt: g.startPt,
        currentPt: world,
        snappedTarget,
      });
      return;
    }

    if (g.kind === 'erase') {
      const hit = visibleNodeElements.find(
        (el) =>
          world.x >= el.x &&
          world.x <= el.x + el.width &&
          world.y >= el.y &&
          world.y <= el.y + el.height
      );
      if (hit) onDeleteIds([hit.id]);
      return;
    }

    if (g.kind === 'pen') {
      g.points.push({ x: world.x, y: world.y, pressure: e.pressure });
      const box = getBoundingBoxFromPoints(g.points);
      let updatedPen: PenElement | undefined;
      const next = elements.map((el) => {
        if (el.id !== g.id || el.type !== 'pen') return el;
        updatedPen = {
          ...el,
          ...box,
          points: [...g.points],
          updatedAt: Date.now(),
        };
        return updatedPen;
      });
      onLiveMutateElements(next, updatedPen);
      return;
    }

    if (g.kind === 'create-box') {
      const wx = snapValue(world.x, settings.snapToGrid);
      const wy = snapValue(world.y, settings.snapToGrid);
      const x = Math.min(g.startX, wx);
      const y = Math.min(g.startY, wy);
      let width = Math.max(16, Math.abs(wx - g.startX));
      let height = Math.max(16, Math.abs(wy - g.startY));
      if (e.shiftKey || settings.lockAspectByDefault) {
        const side = Math.max(width, height);
        width = side;
        height = side;
      }

      let updatedEl: CanvasElement | undefined;
      const next = elements.map((el) => {
        if (el.id !== g.id) return el;
        updatedEl = { ...el, x, y, width, height, updatedAt: Date.now() };
        return updatedEl;
      });
      setActiveResizeBadge({ id: g.id, w: Math.round(width), h: Math.round(height) });
      onLiveMutateElements(next, updatedEl);
      return;
    }

    if (g.kind === 'drag-selection') {
      const dx = world.x - g.startWorldX;
      const dy = world.y - g.startWorldY;
      if (Math.hypot(dx, dy) > 1.5) g.hasMoved = true;

      let snapDx = dx;
      let snapDy = dy;

      if (g.initialSnapshots.size === 1) {
        const [only] = Array.from(g.initialSnapshots.values());
        let targetX = snapValue(only.x + dx, settings.snapToGrid);
        let targetY = snapValue(only.y + dy, settings.snapToGrid);

        if (settings.smartAlignmentGuides) {
          const others = elements.filter((item) => !g.initialSnapshots.has(item.id));
          const solved = computeSmartGuides(
            { x: targetX, y: targetY, width: only.width, height: only.height },
            others
          );
          targetX = solved.x;
          targetY = solved.y;
          setGuides(solved.guides);
        } else {
          setGuides([]);
        }
        snapDx = targetX - only.x;
        snapDy = targetY - only.y;
      }

      let singleSynced: CanvasElement | undefined;
      const next = elements.map((el) => {
        const init = g.initialSnapshots.get(el.id);
        if (!init) return el;
        if (init.type === 'pen') {
          const moved: PenElement = {
            ...init,
            x: init.x + snapDx,
            y: init.y + snapDy,
            points: init.points.map((p) => ({ x: p.x + snapDx, y: p.y + snapDy })),
            updatedAt: Date.now(),
          };
          singleSynced = moved;
          return moved;
        }
        const moved = {
          ...init,
          x: init.x + snapDx,
          y: init.y + snapDy,
          updatedAt: Date.now(),
        };
        singleSynced = moved;
        return moved;
      });

      onLiveMutateElements(next, g.initialSnapshots.size === 1 ? singleSynced : undefined);
      return;
    }

    if (g.kind === 'resize') {
      const dx = world.x - g.startWorldX;
      const dy = world.y - g.startWorldY;
      const init = g.initialEl;

      let nx = init.x;
      let ny = init.y;
      let nw = init.width;
      let nh = init.height;

      const minW = init.type === 'widget' ? 250 : 36;
      const minH = init.type === 'widget' ? 210 : 32;

      if (g.handle.includes('e')) nw = Math.max(minW, snapValue(init.width + dx, settings.snapToGrid));
      if (g.handle.includes('s')) nh = Math.max(minH, snapValue(init.height + dy, settings.snapToGrid));
      if (g.handle.includes('w')) {
        const candidateW = Math.max(minW, snapValue(init.width - dx, settings.snapToGrid));
        nx = init.x + (init.width - candidateW);
        nw = candidateW;
      }
      if (g.handle.includes('n')) {
        const candidateH = Math.max(minH, snapValue(init.height - dy, settings.snapToGrid));
        ny = init.y + (init.height - candidateH);
        nh = candidateH;
      }

      if ((e.shiftKey || settings.lockAspectByDefault) && init.width > 0 && init.height > 0) {
        const aspect = init.width / init.height;
        nh = Math.max(minH, Math.round(nw / aspect));
      }

      let updated: CanvasElement | undefined;
      const next = elements.map((el) => {
        if (el.id !== g.id) return el;
        if (init.type === 'pen') {
          const sx = nw / Math.max(1, init.width);
          const sy = nh / Math.max(1, init.height);
          updated = {
            ...init,
            x: nx,
            y: ny,
            width: nw,
            height: nh,
            points: init.points.map((pt) => ({
              x: nx + (pt.x - init.x) * sx,
              y: ny + (pt.y - init.y) * sy,
            })),
            updatedAt: Date.now(),
          };
          return updated;
        }
        updated = { ...el, x: nx, y: ny, width: nw, height: nh, updatedAt: Date.now() };
        return updated;
      });

      setActiveResizeBadge({ id: g.id, w: Math.round(nw), h: Math.round(nh) });
      onLiveMutateElements(next, updated);
      return;
    }

    if (g.kind === 'marquee') {
      const m = { x1: g.startX, y1: g.startY, x2: world.x, y2: world.y };
      setMarquee(m);
      const minX = Math.min(m.x1, m.x2);
      const maxX = Math.max(m.x1, m.x2);
      const minY = Math.min(m.y1, m.y2);
      const maxY = Math.max(m.y1, m.y2);
      const hits = elements
        .filter(
          (el) =>
            el.type !== 'connector' &&
            el.x + el.width >= minX &&
            el.x <= maxX &&
            el.y + el.height >= minY &&
            el.y <= maxY
        )
        .map((el) => el.id);
      onSelectIds(hits);
    }
  };

  const handleStagePointerUp = () => {
    const g = gestureRef.current;
    gestureRef.current = null;
    setGuides([]);
    setMarquee(null);
    setActiveResizeBadge(null);

    if (!g) return;

    // Finalize magnetic wire connection OR Quick-Branch a new connected sticky!
    if (g.kind === 'connect-wire') {
      setWireDraft(null);
      const sourceEl = elementsById.get(g.fromId);
      if (!sourceEl) return;

      const dragDist = Math.hypot(g.currentPt.x - g.startPt.x, g.currentPt.y - g.startPt.y);
      const snapped = findNearestMagneticTarget(g.currentPt, elements, g.fromId, 48);

      if (snapped) {
        // Avoid duplicate identical connector
        const duplicate = connectors.some(
          (c) =>
            (c.fromId === g.fromId && c.toId === snapped.element.id) ||
            (c.fromId === snapped.element.id && c.toId === g.fromId)
        );
        if (duplicate) {
          onNotify('Already connected!');
          return;
        }

        const curve = computeConnectorCurve(
          sourceEl,
          snapped.element,
          g.fromPort,
          snapped.port
        );
        const conn: ConnectorElement = {
          id: `conn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: 'connector',
          fromId: g.fromId,
          toId: snapped.element.id,
          fromPort: g.fromPort,
          toPort: snapped.port,
          ...curve.bounds,
          color: activeColor === '#18181b' ? '#6366f1' : activeColor,
          strokeWidth: Math.max(2, Math.min(5, strokeWidth)),
          animatedFlow: true,
          zIndex: maxZ + 1,
          updatedAt: Date.now(),
        };
        onCommitElements([...elements, conn], [conn]);
        onSelectIds([conn.id]);
        onNotify('Magnetic connection linked');
        if (settings.autoToolReset && activeTool === 'connector') {
          onSelectTool('select');
        }
        return;
      }

      // Quick-Branch: either a single click on port (< 8px) or a drag into empty space (>= 42px)
      if (dragDist < 8 || dragDist >= 42) {
        const normal = getPortNormal(g.fromPort);
        const stickyW = 220;
        const stickyH = 165;

        const newX =
          dragDist < 8
            ? Math.round(
                sourceEl.x +
                  (normal.x !== 0
                    ? normal.x * (sourceEl.width + 110)
                    : (sourceEl.width - stickyW) / 2)
              )
            : Math.round(
                g.fromPort === 'left'
                  ? g.currentPt.x - stickyW
                  : g.fromPort === 'right'
                  ? g.currentPt.x
                  : g.currentPt.x - stickyW / 2
              );

        const newY =
          dragDist < 8
            ? Math.round(
                sourceEl.y +
                  (normal.y !== 0
                    ? normal.y * (sourceEl.height + 95)
                    : (sourceEl.height - stickyH) / 2)
              )
            : Math.round(
                g.fromPort === 'top'
                  ? g.currentPt.y - stickyH
                  : g.fromPort === 'bottom'
                  ? g.currentPt.y
                  : g.currentPt.y - stickyH / 2
              );

        const newStickyId = `sticky-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const branchedSticky: StickyElement = {
          id: newStickyId,
          type: 'sticky',
          x: snapValue(newX, settings.snapToGrid),
          y: snapValue(newY, settings.snapToGrid),
          width: stickyW,
          height: stickyH,
          color: sourceEl.type === 'sticky' ? sourceEl.color : '#fde047',
          text: '',
          author: profile.name,
          zIndex: maxZ + 2,
          updatedAt: Date.now(),
        };

        const oppositePort: Record<AnchorSide, AnchorSide> = {
          right: 'left',
          left: 'right',
          bottom: 'top',
          top: 'bottom',
        };
        const curve = computeConnectorCurve(
          sourceEl,
          branchedSticky,
          g.fromPort,
          oppositePort[g.fromPort]
        );
        const conn: ConnectorElement = {
          id: `conn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: 'connector',
          fromId: g.fromId,
          toId: newStickyId,
          fromPort: g.fromPort,
          toPort: oppositePort[g.fromPort],
          ...curve.bounds,
          color: '#6366f1',
          strokeWidth: 2.4,
          animatedFlow: true,
          zIndex: maxZ + 1,
          updatedAt: Date.now(),
        };

        onCommitElements([...elements, conn, branchedSticky], [conn, branchedSticky]);
        onSelectIds([newStickyId]);
        setEditingId(newStickyId);
        onSelectTool('select');
        onNotify('Branched connected sticky note');
      }
      return;
    }

    if (g.kind === 'pen') {
      const finalPoints = settings.strokeSimplification
        ? simplifyPoints(g.points, 2.8)
        : g.points;
      const box = getBoundingBoxFromPoints(finalPoints);
      let committed: PenElement | undefined;
      const next = elements.map((el) => {
        if (el.id !== g.id || el.type !== 'pen') return el;
        committed = { ...el, ...box, points: finalPoints, updatedAt: Date.now() };
        return committed;
      });
      onCommitElements(next, committed ? [committed] : undefined);
      return;
    }

    if (g.kind === 'create-box') {
      let committed: CanvasElement | undefined;
      const next = elements.map((el) => {
        if (el.id !== g.id) return el;
        if (el.width < 28 && el.height < 28) {
          const defW =
            g.tool === 'frame'
              ? 680
              : g.tool === 'sticky'
              ? 225
              : g.tool === 'text'
              ? 260
              : g.tool === 'arrow'
              ? 180
              : 190;
          const defH =
            g.tool === 'frame'
              ? 440
              : g.tool === 'sticky'
              ? 175
              : g.tool === 'text'
              ? 56
              : g.tool === 'arrow'
              ? 42
              : 130;
          committed = { ...el, width: defW, height: defH, updatedAt: Date.now() };
          return committed;
        }
        committed = el;
        return el;
      });
      onCommitElements(next, committed ? [committed] : undefined);

      if (g.tool === 'sticky' || g.tool === 'text') {
        setEditingId(g.id);
      }
      if (settings.autoToolReset) {
        onSelectTool('select');
      }
      return;
    }

    if (g.kind === 'drag-selection' && g.hasMoved) {
      let finalElements = elements;
      const changedMap = new Map<string, CanvasElement>();
      for (const el of elements) {
        if (g.initialSnapshots.has(el.id)) changedMap.set(el.id, el);
      }

      // Auto-reflow any Kanban swimlane that contains a newly moved card
      const kanbanLanes = finalElements.filter(
        (el): el is SwimlaneElement => el.type === 'swimlane' && el.kind === 'kanban'
      );
      for (const lane of kanbanLanes) {
        const movedInsideLane = Array.from(changedMap.values()).some((m) => {
          if (m.id === lane.id || m.type === 'swimlane' || m.type === 'frame' || m.type === 'connector') {
            return false;
          }
          const cx = m.x + m.width / 2;
          const cy = m.y + m.height / 2;
          return cx >= lane.x && cx <= lane.x + lane.width && cy >= lane.y && cy <= lane.y + lane.height;
        });
        if (movedInsideLane) {
          const { updatedLane, updatedCards } = reflowCardsIntoSwimlane(lane, finalElements);
          if (updatedCards.length > 0) {
            const byId = new Map<string, CanvasElement>(updatedCards.map((c) => [c.id, c]));
            if (updatedLane.height !== lane.height) {
              byId.set(updatedLane.id, updatedLane);
              changedMap.set(updatedLane.id, updatedLane);
            }
            finalElements = finalElements.map((item) => byId.get(item.id) || item);
            for (const c of updatedCards) changedMap.set(c.id, c);
          }
        }
      }

      onCommitElements(finalElements, Array.from(changedMap.values()));
      return;
    }

    if (g.kind === 'resize') {
      const resized = elements.find((el) => el.id === g.id);
      onCommitElements(elements, resized ? [resized] : undefined);
    }
  };

  const updateSingleElement = useCallback(
    (id: string, updater: (el: CanvasElement) => CanvasElement) => {
      let updated: CanvasElement | undefined;
      const next = elements.map((el) => {
        if (el.id !== id) return el;
        updated = updater(el);
        return updated;
      });
      onCommitElements(next, updated ? [updated] : undefined);
    },
    [elements, onCommitElements]
  );

  const cursorStyle =
    spacePressed || activeTool === 'hand'
      ? gestureRef.current?.kind === 'pan'
        ? 'cursor-grabbing'
        : 'cursor-grab'
      : activeTool === 'select'
      ? 'cursor-default'
      : 'cursor-crosshair';

  const gridSize = 24 * viewport.zoom;
  const dotColor = settings.darkMode ? 'rgba(255,255,255,0.11)' : 'rgba(15,23,42,0.12)';

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handleStagePointerDown}
      onPointerMove={handleStagePointerMove}
      onPointerUp={handleStagePointerUp}
      onPointerLeave={() => setOwnScreenPos(null)}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }}
      onDrop={(e) => {
        e.preventDefault();
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          const worldPt = screenToWorld(e.clientX, e.clientY);
          onDropFiles(e.dataTransfer.files, worldPt);
        }
      }}
      className={`relative w-screen h-screen overflow-hidden touch-none ${cursorStyle} transition-colors duration-200 ${
        settings.darkMode ? 'bg-[#0b0b0e]' : 'bg-[#f7f8fb]'
      }`}
      style={
        settings.canvasGrid
          ? {
              backgroundImage: `radial-gradient(${dotColor} 1.25px, transparent 1.25px)`,
              backgroundSize: `${Math.max(8, gridSize)}px ${Math.max(8, gridSize)}px`,
              backgroundPosition: `${viewport.x}px ${viewport.y}px`,
            }
          : undefined
      }
    >
      {/* Infinite World Transform Stage */}
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{
          transform: `translate3d(${viewport.x}px, ${viewport.y}px, 0) scale(${viewport.zoom})`,
          willChange: settings.hardwareAcceleration ? 'transform' : 'auto',
        }}
      >
        {/* LAYER 1: Live Magnetic Sticky Note & Node Connectors */}
        <svg className="absolute top-0 left-0 overflow-visible pointer-events-none z-[2]">
          {connectors.map((conn) => {
            const fromEl = elementsById.get(conn.fromId);
            const toEl = elementsById.get(conn.toId);
            if (!fromEl || !toEl) return null;

            const curve = computeConnectorCurve(fromEl, toEl, conn.fromPort, conn.toPort);
            const isSelected = selectedIds.includes(conn.id);
            const sw = conn.strokeWidth || 2.4;

            return (
              <g key={conn.id} className="pointer-events-auto">
                {/* Wide invisible hit target for effortless clicking */}
                <path
                  d={curve.path}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={18}
                  className="cursor-pointer"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (activeTool === 'eraser') {
                      onDeleteIds([conn.id]);
                      return;
                    }
                    onSelectIds([conn.id]);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    setEditingId(conn.id);
                  }}
                />

                {/* Selection glow halo */}
                {isSelected && (
                  <path
                    d={curve.path}
                    fill="none"
                    stroke="#6366f1"
                    strokeWidth={sw + 5}
                    strokeOpacity={0.22}
                    strokeLinecap="round"
                  />
                )}

                {/* Base solid or dashed curve */}
                <path
                  d={curve.path}
                  fill="none"
                  stroke={conn.color}
                  strokeWidth={sw}
                  strokeLinecap="round"
                  strokeDasharray={conn.dashed ? '6 5' : undefined}
                  strokeOpacity={conn.animatedFlow && !conn.dashed ? 0.35 : 0.92}
                  className="pointer-events-none"
                />

                {/* Animated directional flow pulse overlay */}
                {conn.animatedFlow && !conn.dashed && !settings.reducedMotion && (
                  <path
                    d={curve.path}
                    fill="none"
                    stroke={conn.color}
                    strokeWidth={sw}
                    strokeLinecap="round"
                    className="atelier-flow-dash pointer-events-none"
                  />
                )}

                {/* Source anchor dot */}
                <circle
                  cx={curve.start.x}
                  cy={curve.start.y}
                  r={3.6}
                  fill="#ffffff"
                  stroke={conn.color}
                  strokeWidth={2}
                  className="pointer-events-none"
                />

                {/* Crisp directional arrowhead at target port */}
                <g
                  transform={`translate(${curve.end.x}, ${curve.end.y}) rotate(${curve.endAngleDeg})`}
                  className="pointer-events-none"
                >
                  <path
                    d="M -10 -5.2 L 0 0 L -10 5.2"
                    fill="none"
                    stroke={conn.color}
                    strokeWidth={sw}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>

                {/* Inline Connector Label Pill & Prototype Hotspot Trigger */}
                {(conn.label || conn.hotspotTrigger || editingId === conn.id || isSelected) && (
                  <foreignObject
                    x={curve.mid.x - 95}
                    y={curve.mid.y - 15}
                    width={190}
                    height={30}
                    className="overflow-visible pointer-events-auto"
                  >
                    <div className="flex items-center justify-center gap-1">
                      {editingId === conn.id ? (
                        <input
                          autoFocus
                          type="text"
                          maxLength={24}
                          value={conn.label || ''}
                          placeholder="Label…"
                          onPointerDown={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            updateSingleElement(conn.id, (prev) =>
                              prev.type === 'connector'
                                ? { ...prev, label: e.target.value, updatedAt: Date.now() }
                                : prev
                            )
                          }
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === 'Enter' || e.key === 'Escape') {
                              setEditingId(null);
                            }
                          }}
                          onBlur={() => setEditingId(null)}
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border shadow-sm outline-none text-center w-28 ${
                            settings.darkMode
                              ? 'bg-zinc-900 border-indigo-500 text-white'
                              : 'bg-white border-indigo-500 text-zinc-900'
                          }`}
                        />
                      ) : conn.label ? (
                        <span
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            setEditingId(conn.id);
                          }}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border shadow-xs cursor-pointer select-none whitespace-nowrap ${
                            settings.darkMode
                              ? 'bg-zinc-900/95 border-zinc-700 text-zinc-200'
                              : 'bg-white/95 border-zinc-200 text-zinc-700'
                          }`}
                        >
                          {conn.label}
                        </span>
                      ) : isSelected ? (
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingId(conn.id);
                          }}
                          className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-indigo-600 text-white shadow-xs hover:bg-indigo-500"
                        >
                          + Label
                        </button>
                      ) : null}

                      {(isSelected || conn.hotspotTrigger) && (
                        <button
                          type="button"
                          title="Cycle Prototype Hotspot Trigger (click → primary-cta → secondary-cta)"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            const order: Array<'click' | 'primary-cta' | 'secondary-cta'> = [
                              'click',
                              'primary-cta',
                              'secondary-cta',
                            ];
                            const cur = conn.hotspotTrigger || 'click';
                            const nextTrig = order[(order.indexOf(cur) + 1) % order.length];
                            updateSingleElement(conn.id, (prev) =>
                              prev.type === 'connector'
                                ? { ...prev, hotspotTrigger: nextTrig, updatedAt: Date.now() }
                                : prev
                            );
                          }}
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-mono font-semibold bg-fuchsia-600 text-white shadow-xs hover:bg-fuchsia-500 whitespace-nowrap"
                        >
                          <MousePointerClick className="w-2.5 h-2.5" />
                          {conn.hotspotTrigger || 'click'}
                        </button>
                      )}
                    </div>
                  </foreignObject>
                )}
              </g>
            );
          })}

          {/* Live Magnetic Wire Preview while dragging from a sticky/shape port */}
          {wireDraft && (() => {
            const endPt = wireDraft.snappedTarget
              ? wireDraft.snappedTarget.point
              : wireDraft.currentPt;
            const draftCurve = buildCurveBetweenPortAndPoint(
              wireDraft.startPt,
              wireDraft.fromPort,
              endPt,
              wireDraft.snappedTarget?.port
            );
            return (
              <g className="pointer-events-none">
                <path
                  d={draftCurve.path}
                  fill="none"
                  stroke="#6366f1"
                  strokeWidth={2.6}
                  strokeDasharray="6 5"
                  strokeLinecap="round"
                />
                <circle
                  cx={draftCurve.start.x}
                  cy={draftCurve.start.y}
                  r={4.5}
                  fill="#6366f1"
                />
                <circle
                  cx={endPt.x}
                  cy={endPt.y}
                  r={wireDraft.snappedTarget ? 7 : 4.5}
                  fill={wireDraft.snappedTarget ? '#10b981' : '#6366f1'}
                  fillOpacity={wireDraft.snappedTarget ? 0.3 : 1}
                  stroke={wireDraft.snappedTarget ? '#10b981' : '#ffffff'}
                  strokeWidth={2}
                />
              </g>
            );
          })()}
        </svg>

        {/* Ghost Quick-Branch Hint when dragging a wire over open canvas */}
        {wireDraft &&
          !wireDraft.snappedTarget &&
          Math.hypot(
            wireDraft.currentPt.x - wireDraft.startPt.x,
            wireDraft.currentPt.y - wireDraft.startPt.y
          ) >= 42 && (
            <div
              style={{
                position: 'absolute',
                left: wireDraft.currentPt.x + 12,
                top: wireDraft.currentPt.y - 14,
                zIndex: 9999,
              }}
              className="px-2.5 py-1 rounded-full bg-indigo-600 text-white text-[10px] font-semibold shadow-md pointer-events-none whitespace-nowrap"
            >
              + Release to branch new sticky
            </div>
          )}

        {/* LAYER 2: Node Canvas Elements */}
        {visibleNodeElements.map((el) => {
          const isSelected = selectedIds.includes(el.id);
          const isHovered = hoveredId === el.id;
          const isSnapTarget = wireDraft?.snappedTarget?.element.id === el.id;
          const peerSelecting = peers.find((p) => p.selectedIds?.includes(el.id));
          const showPorts =
            isConnectableElement(el) &&
            (isHovered || isSelected || activeTool === 'connector' || isSnapTarget);

          return (
            <div
              key={el.id}
              onPointerEnter={() => setHoveredId(el.id)}
              onPointerLeave={() => setHoveredId((prev) => (prev === el.id ? null : prev))}
              onPointerDown={(e) => handleElementPointerDown(e, el)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (el.type === 'sticky' || el.type === 'shape' || el.type === 'frame') {
                  setEditingId(el.id);
                }
              }}
              style={{
                position: 'absolute',
                left: el.x,
                top: el.y,
                width: el.width,
                height: el.height,
                zIndex:
                  el.type === 'frame'
                    ? 1
                    : el.type === 'swimlane'
                    ? 2
                    : el.type === 'comment-pin'
                    ? el.zIndex + 60
                    : el.zIndex + 10,
                transform:
                  settings.sketchyHandDrawn && el.type === 'sticky'
                    ? `rotate(${((el.id.charCodeAt(el.id.length - 1) % 5) - 2) * 0.7}deg)`
                    : undefined,
              }}
              className="group select-none"
            >
              {/* 0. Section Frame (Slide Container) */}
              {el.type === 'frame' && (
                <div
                  className="relative w-full h-full rounded-3xl border-2 border-dashed transition-colors"
                  style={{
                    borderColor: el.color,
                    backgroundColor: settings.darkMode
                      ? 'rgba(255,255,255,0.018)'
                      : 'rgba(255,255,255,0.52)',
                  }}
                >
                  {/* Frame Top Title Pill */}
                  <div
                    onPointerDown={(ev) => ev.stopPropagation()}
                    className={`pointer-events-auto absolute -top-9 left-0 flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-semibold shadow-xs ${
                      settings.darkMode
                        ? 'bg-zinc-900/95 border-zinc-700 text-zinc-100'
                        : 'bg-white/95 border-zinc-200 text-zinc-800'
                    }`}
                  >
                    <span
                      className="px-1.5 py-0.2 rounded-md text-[10px] font-mono font-bold text-white"
                      style={{ backgroundColor: el.color }}
                    >
                      #{el.slideOrder}
                    </span>

                    {editingId === el.id ? (
                      <input
                        autoFocus
                        type="text"
                        value={el.title}
                        onChange={(ev) =>
                          updateSingleElement(el.id, (prev) =>
                            prev.type === 'frame'
                              ? { ...prev, title: ev.target.value, updatedAt: Date.now() }
                              : prev
                          )
                        }
                        onKeyDown={(ev) => {
                          ev.stopPropagation();
                          if (ev.key === 'Enter' || ev.key === 'Escape') setEditingId(null);
                        }}
                        onBlur={() => setEditingId(null)}
                        className="bg-transparent outline-none text-xs font-semibold w-48"
                      />
                    ) : (
                      <span
                        onDoubleClick={() => setEditingId(el.id)}
                        className="truncate max-w-[240px] cursor-text"
                        title="Double-click to rename section frame"
                      >
                        {el.title}
                      </span>
                    )}

                    <button
                      type="button"
                      title={el.locked ? 'Unlock Frame' : 'Lock Frame position'}
                      onClick={() =>
                        updateSingleElement(el.id, (prev) =>
                          prev.type === 'frame'
                            ? { ...prev, locked: !prev.locked, updatedAt: Date.now() }
                            : prev
                        )
                      }
                      className="p-0.5 rounded hover:bg-zinc-500/15 text-zinc-400 hover:text-zinc-700 dark:hover:text-white"
                    >
                      {el.locked ? (
                        <Lock className="w-3 h-3 text-amber-500" />
                      ) : (
                        <Unlock className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* 1. Freehand Pen / Highlighter (with Windows Ink / Stylus Pressure support) */}
              {el.type === 'pen' && (
                <svg
                  width={el.width}
                  height={el.height}
                  className="overflow-visible pointer-events-auto"
                >
                  {!el.isHighlighter && hasVariableStylusPressure(el.points) ? (
                    <g>
                      {el.points.slice(1).map((pt, idx) => {
                        const prev = el.points[idx];
                        const p = ((prev.pressure ?? 0.5) + (pt.pressure ?? 0.5)) / 2;
                        const dynamicW = Math.max(1.2, el.strokeWidth * (0.45 + p * 1.35));
                        return (
                          <line
                            key={idx}
                            x1={prev.x - el.x}
                            y1={prev.y - el.y}
                            x2={pt.x - el.x}
                            y2={pt.y - el.y}
                            stroke={el.color}
                            strokeWidth={dynamicW}
                            strokeLinecap="round"
                          />
                        );
                      })}
                    </g>
                  ) : (
                    <path
                      d={pointsToSmoothSvgPath(el.points, el.x, el.y)}
                      fill="none"
                      stroke={el.color}
                      strokeWidth={el.strokeWidth}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeOpacity={el.isHighlighter ? 0.42 : 1}
                      style={
                        el.isHighlighter
                          ? { mixBlendMode: settings.darkMode ? 'screen' : 'multiply' }
                          : undefined
                      }
                    />
                  )}
                </svg>
              )}

              {/* 2. Polished Sticky Note */}
              {el.type === 'sticky' && (() => {
                const useLightText = getContrastRatio('#ffffff', el.color) >= 4.2;
                const inkColor = useLightText ? '#ffffff' : '#18181b';
                return (
                  <div
                    className={`relative w-full h-full rounded-2xl p-4 flex flex-col justify-between overflow-hidden transition-shadow ${
                      settings.dropShadows
                        ? 'shadow-[0_14px_30px_-8px_rgba(15,23,42,0.18),0_2px_6px_rgba(15,23,42,0.06)]'
                        : ''
                    }`}
                    style={{
                      backgroundColor: el.color,
                      backgroundImage:
                        'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 38%)',
                      color: inkColor,
                      boxShadow: settings.dropShadows
                        ? undefined
                        : 'inset 0 0 0 1px rgba(0,0,0,0.08)',
                      border: '1px solid rgba(0,0,0,0.07)',
                      fontFamily: settings.sketchyHandDrawn
                        ? '"Caveat", cursive'
                        : 'Inter, system-ui, sans-serif',
                    }}
                  >
                    {editingId === el.id ? (
                      <textarea
                        autoFocus
                        value={el.text}
                        placeholder="Write an idea…"
                        onPointerDown={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          updateSingleElement(el.id, (prev) =>
                            prev.type === 'sticky'
                              ? { ...prev, text: e.target.value, updatedAt: Date.now() }
                              : prev
                          )
                        }
                        onBlur={() => setEditingId(null)}
                        className="w-full h-full bg-transparent resize-none outline-none leading-relaxed"
                        style={{
                          fontSize: settings.sketchyHandDrawn ? '21px' : '14px',
                          fontWeight: 500,
                        }}
                      />
                    ) : (
                      <div
                        className="w-full flex-1 whitespace-pre-wrap break-words overflow-hidden leading-relaxed"
                        style={{
                          fontSize: settings.sketchyHandDrawn ? '21px' : '14px',
                          fontWeight: 500,
                        }}
                      >
                        {el.text || (
                          <span className="opacity-45">Double-click to write…</span>
                        )}
                      </div>
                    )}

                    <div className="pt-2 flex items-center justify-between text-[10px] font-sans opacity-65 border-t border-black/[0.06]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="w-3.5 h-3.5 rounded-full bg-black/15 flex items-center justify-center text-[8px] font-bold shrink-0">
                          {(el.author || 'S').slice(0, 1).toUpperCase()}
                        </span>
                        <span className="truncate font-semibold">
                          {el.author || 'Studio'}
                        </span>
                      </div>
                      <span className="font-mono text-[9px] uppercase tracking-wider">
                        Note
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* 3. Shapes */}
              {el.type === 'shape' && (() => {
                const sw = el.strokeWidth || 2.5;
                const filled = el.filled !== false;
                const textContrastWhite = getContrastRatio('#ffffff', el.color) >= 3.8;
                const labelColor =
                  el.shape === 'text'
                    ? el.color
                    : filled
                    ? textContrastWhite
                      ? '#ffffff'
                      : '#18181b'
                    : el.color;

                return (
                  <div
                    className={`relative w-full h-full flex items-center justify-center ${
                      settings.dropShadows && el.shape !== 'text' && el.shape !== 'arrow'
                        ? 'drop-shadow-[0_10px_22px_rgba(15,23,42,0.11)]'
                        : ''
                    }`}
                  >
                    {el.shape !== 'text' && (
                      <svg
                        width={el.width}
                        height={el.height}
                        className="absolute inset-0 overflow-visible"
                      >
                        {el.shape === 'rect' && (
                          <rect
                            x={sw / 2}
                            y={sw / 2}
                            width={Math.max(2, el.width - sw)}
                            height={Math.max(2, el.height - sw)}
                            rx={6}
                            fill={filled ? el.color : 'transparent'}
                            stroke={el.color}
                            strokeWidth={sw}
                          />
                        )}
                        {el.shape === 'rounded' && (
                          <rect
                            x={sw / 2}
                            y={sw / 2}
                            width={Math.max(2, el.width - sw)}
                            height={Math.max(2, el.height - sw)}
                            rx={18}
                            fill={filled ? el.color : 'transparent'}
                            stroke={el.color}
                            strokeWidth={sw}
                          />
                        )}
                        {el.shape === 'ellipse' && (
                          <ellipse
                            cx={el.width / 2}
                            cy={el.height / 2}
                            rx={Math.max(2, (el.width - sw) / 2)}
                            ry={Math.max(2, (el.height - sw) / 2)}
                            fill={filled ? el.color : 'transparent'}
                            stroke={el.color}
                            strokeWidth={sw}
                          />
                        )}
                        {el.shape === 'diamond' && (
                          <polygon
                            points={`${el.width / 2},${sw} ${el.width - sw},${el.height / 2} ${el.width / 2},${el.height - sw} ${sw},${el.height / 2}`}
                            fill={filled ? el.color : 'transparent'}
                            stroke={el.color}
                            strokeWidth={sw}
                            strokeLinejoin="round"
                          />
                        )}
                        {el.shape === 'triangle' && (
                          <polygon
                            points={`${el.width / 2},${sw} ${el.width - sw},${el.height - sw} ${sw},${el.height - sw}`}
                            fill={filled ? el.color : 'transparent'}
                            stroke={el.color}
                            strokeWidth={sw}
                            strokeLinejoin="round"
                          />
                        )}
                        {el.shape === 'arrow' && (
                          <g
                            stroke={el.color}
                            fill="none"
                            strokeWidth={Math.max(2.5, sw)}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <line
                              x1={6}
                              y1={el.height / 2}
                              x2={Math.max(12, el.width - 8)}
                              y2={el.height / 2}
                            />
                            <polyline
                              points={`${Math.max(6, el.width - 20)},${el.height / 2 - 10} ${Math.max(12, el.width - 6)},${el.height / 2} ${Math.max(6, el.width - 20)},${el.height / 2 + 10}`}
                            />
                          </g>
                        )}
                      </svg>
                    )}

                    {el.shape !== 'arrow' && (
                      <div className="relative z-10 w-full px-3 text-center">
                        {editingId === el.id ? (
                          <textarea
                            autoFocus
                            rows={2}
                            value={el.text || ''}
                            onPointerDown={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              updateSingleElement(el.id, (prev) =>
                                prev.type === 'shape'
                                  ? { ...prev, text: e.target.value, updatedAt: Date.now() }
                                  : prev
                              )
                            }
                            onBlur={() => setEditingId(null)}
                            className="w-full bg-transparent text-center resize-none outline-none font-semibold"
                            style={{
                              color: labelColor,
                              fontSize: el.shape === 'text' ? '22px' : '13px',
                            }}
                          />
                        ) : (
                          el.text && (
                            <div
                              className="whitespace-pre-wrap break-words font-semibold tracking-tight leading-snug"
                              style={{
                                color: labelColor,
                                fontSize: el.shape === 'text' ? '22px' : '13px',
                              }}
                            >
                              {el.text}
                            </div>
                          )
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 4. Interactive Designer Widget */}
              {el.type === 'widget' && (
                <div
                  className={`w-full h-full ${
                    settings.dropShadows
                      ? 'shadow-[0_18px_38px_-10px_rgba(15,23,42,0.18)]'
                      : ''
                  } rounded-2xl`}
                >
                  <DesignerWidgetCard
                    element={el}
                    darkMode={settings.darkMode}
                    activeProviderId={activeProviderId}
                    aiVault={aiVault}
                    authSession={authSession}
                    onChangeActiveProvider={onChangeActiveProvider}
                    onUpdateProviderConfig={onUpdateProviderConfig}
                    onOpenAIModal={onOpenAIModal}
                    onUpdateData={(wid, patch) =>
                      updateSingleElement(wid, (prev) =>
                        prev.type === 'widget'
                          ? {
                              ...prev,
                              data: { ...prev.data, ...patch },
                              updatedAt: Date.now(),
                            }
                          : prev
                      )
                    }
                    onSelectColor={onSelectColor}
                    onSpawnStickyCluster={onSpawnStickyCluster}
                    onSpawnArtboardFrame={onSpawnArtboardFrame}
                  />
                </div>
              )}

              {/* 5. Dropped / Pasted Reference Image */}
              {el.type === 'image' && (
                <div
                  className={`w-full h-full rounded-2xl overflow-hidden border flex flex-col ${
                    settings.darkMode
                      ? 'bg-zinc-900 border-zinc-700'
                      : 'bg-white border-zinc-200'
                  } ${
                    settings.dropShadows
                      ? 'shadow-[0_16px_34px_-10px_rgba(15,23,42,0.22)]'
                      : ''
                  }`}
                >
                  <img
                    src={el.src}
                    alt={el.caption || 'Reference image'}
                    draggable={false}
                    className="w-full flex-1 object-cover pointer-events-none select-none"
                  />
                  {el.caption && (
                    <div className="px-3 py-1.5 text-[10px] font-medium truncate border-t border-zinc-500/15 opacity-80">
                      {el.caption}
                    </div>
                  )}
                </div>
              )}

              {/* 6. Multimodal Sketch -> Live UI Component Card */}
              {el.type === 'ui-preview' && (
                <div
                  className={`w-full h-full rounded-2xl ${
                    settings.dropShadows
                      ? 'shadow-[0_18px_40px_-10px_rgba(15,23,42,0.22)]'
                      : ''
                  }`}
                >
                  <UIPreviewCard element={el} darkMode={settings.darkMode} />
                </div>
              )}

              {/* 7. Chained AI Agent Pipeline Node */}
              {el.type === 'agent-node' && (
                <div
                  className={`w-full h-full rounded-2xl ${
                    settings.dropShadows
                      ? 'shadow-[0_18px_38px_-10px_rgba(15,23,42,0.22)]'
                      : ''
                  }`}
                >
                  <AgentNodeCard
                    element={el}
                    darkMode={settings.darkMode}
                    onChange={(patch) =>
                      updateSingleElement(el.id, (prev) =>
                        prev.type === 'agent-node'
                          ? { ...prev, ...patch, updatedAt: Date.now() }
                          : prev
                      )
                    }
                    onRunChain={() => onRunAgentChain(el.id)}
                  />
                </div>
              )}

              {/* 8. Smart Kanban Swimlane / Data Table */}
              {el.type === 'swimlane' && (
                <div
                  className={`w-full h-full rounded-2xl ${
                    settings.dropShadows
                      ? 'shadow-[0_14px_32px_-10px_rgba(15,23,42,0.16)]'
                      : ''
                  }`}
                >
                  <SwimlaneCard
                    element={el}
                    darkMode={settings.darkMode}
                    onChange={(patch) =>
                      updateSingleElement(el.id, (prev) =>
                        prev.type === 'swimlane'
                          ? { ...prev, ...patch, updatedAt: Date.now() }
                          : prev
                      )
                    }
                    onAddKanbanCard={(colIdx) => {
                      const colCount = Math.max(1, el.columns.length);
                      const colW = (el.width - 32) / colCount;
                      const card: StickyElement = {
                        id: `sticky-lane-${Date.now()}`,
                        type: 'sticky',
                        x: Math.round(el.x + 20 + colIdx * colW),
                        y: Math.round(el.y + 92),
                        width: Math.max(150, Math.round(colW - 20)),
                        height: 135,
                        color: colIdx % 2 === 0 ? '#fde047' : '#93c5fd',
                        text: `New ${el.columns[colIdx] || 'Task'} card`,
                        author: profile.name,
                        zIndex: maxZ + 1,
                        updatedAt: Date.now(),
                      };
                      const seeded = [...elements, card];
                      const { updatedLane, updatedCards } = reflowCardsIntoSwimlane(el, seeded);
                      const byId = new Map<string, CanvasElement>(updatedCards.map((c) => [c.id, c]));
                      const syncList: CanvasElement[] = updatedCards.length > 0 ? [...updatedCards] : [card];
                      if (updatedLane.height !== el.height) {
                        byId.set(updatedLane.id, updatedLane);
                        syncList.push(updatedLane);
                      }
                      const finalList = seeded.map((item) => byId.get(item.id) || item);
                      onCommitElements(finalList, syncList);
                    }}
                    onReflowCards={() => {
                      const { updatedLane, updatedCards } = reflowCardsIntoSwimlane(el, elements);
                      if (updatedCards.length > 0) {
                        const byId = new Map<string, CanvasElement>(updatedCards.map((c) => [c.id, c]));
                        const syncList: CanvasElement[] = [...updatedCards];
                        if (updatedLane.height !== el.height) {
                          byId.set(updatedLane.id, updatedLane);
                          syncList.push(updatedLane);
                        }
                        onCommitElements(
                          elements.map((item) => byId.get(item.id) || item),
                          syncList
                        );
                        onNotify(`Reflowed ${updatedCards.length} card(s) into "${el.title}"`);
                      } else {
                        onNotify('Drag sticky notes into this swimlane to reflow columns');
                      }
                    }}
                    onExportCsv={() => {
                      const csv = swimlaneToCsv(el, elements);
                      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      triggerBrowserDownload(`${el.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'swimlane'}.csv`, url);
                      setTimeout(() => URL.revokeObjectURL(url), 2000);
                      onNotify(`Exported "${el.title}" as CSV`);
                    }}
                  />
                </div>
              )}

              {/* 9. Spatial Pin Comment, @Mentions, Emoji Stamps & Voice Notes */}
              {el.type === 'comment-pin' && (
                <CommentPinMarker
                  element={el}
                  darkMode={settings.darkMode}
                  currentAuthor={profile.name}
                  currentColor={profile.color}
                  onUpdate={(nextPin) => updateSingleElement(el.id, () => nextPin)}
                />
              )}

              {/* Magnetic Snap Target Ring */}
              {isSnapTarget && (
                <div className="absolute -inset-2 rounded-2xl border-2 border-emerald-500 bg-emerald-500/5 pointer-events-none animate-pulse" />
              )}

              {/* 4-Side Magnetic Sticky/Shape Connection Ports */}
              {showPorts &&
                ANCHOR_SIDES.map((side) => {
                  const posMap: Record<AnchorSide, string> = {
                    top: '-top-3.5 left-1/2 -translate-x-1/2',
                    right: 'top-1/2 -right-3.5 -translate-y-1/2',
                    bottom: '-bottom-3.5 left-1/2 -translate-x-1/2',
                    left: 'top-1/2 -left-3.5 -translate-y-1/2',
                  };
                  const isSnappedPort =
                    isSnapTarget && wireDraft?.snappedTarget?.port === side;
                  return (
                    <button
                      key={side}
                      type="button"
                      title="Drag to connect — or click to quick-branch a linked sticky!"
                      onPointerDown={(ev) => startPortWire(ev, el, side)}
                      className={`pointer-events-auto absolute w-4 h-4 rounded-full flex items-center justify-center transition-transform z-30 ${posMap[side]} ${
                        isSnappedPort
                          ? 'bg-emerald-500 text-white scale-135 ring-4 ring-emerald-500/30'
                          : 'bg-indigo-600 text-white hover:scale-125 shadow-sm ring-2 ring-white dark:ring-zinc-900'
                      }`}
                    >
                      <Plus className="w-2.5 h-2.5 stroke-[2.8]" />
                    </button>
                  );
                })}

              {/* Floating Quick AI Action Pill above single selected Image */}
              {isSelected &&
                selectedIds.length === 1 &&
                el.type === 'image' && (
                  <div
                    onPointerDown={(ev) => ev.stopPropagation()}
                    className={`pointer-events-auto absolute -top-10 left-1/2 -translate-x-1/2 px-2 py-1 rounded-full border shadow-md flex items-center gap-1.5 whitespace-nowrap z-40 ${
                      settings.darkMode
                        ? 'bg-zinc-900 border-zinc-700 text-zinc-100'
                        : 'bg-white border-zinc-200 text-zinc-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onDecompileImage(el.id)}
                      className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-95 text-white text-[10px] font-semibold flex items-center gap-1"
                    >
                      <ScanSearch className="w-3 h-3" /> Decompile → Editable Nodes
                    </button>
                    <button
                      type="button"
                      onClick={() => onAISketchToUIElement(el.id)}
                      className="px-2 py-0.5 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:opacity-95 text-white text-[10px] font-semibold flex items-center gap-1"
                    >
                      <AppWindow className="w-3 h-3" /> Sketch → UI
                    </button>
                  </div>
                )}

              {/* Floating Quick AI Action Pill above single selected Sticky/Shape */}
              {isSelected &&
                selectedIds.length === 1 &&
                editingId !== el.id &&
                (el.type === 'sticky' || (el.type === 'shape' && el.shape !== 'arrow')) && (
                  <div
                    onPointerDown={(ev) => ev.stopPropagation()}
                    className={`pointer-events-auto absolute -top-10 left-1/2 -translate-x-1/2 px-2 py-1 rounded-full border shadow-md flex items-center gap-1.5 whitespace-nowrap z-40 ${
                      settings.darkMode
                        ? 'bg-zinc-900 border-zinc-700 text-zinc-100'
                        : 'bg-white border-zinc-200 text-zinc-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onAIBranchElement(el.id)}
                      className="px-2 py-0.5 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95 text-white text-[10px] font-semibold flex items-center gap-1"
                    >
                      <GitBranch className="w-3 h-3" /> AI Mind-Map (4)
                    </button>
                    <button
                      type="button"
                      onClick={() => onAISketchToUIElement(el.id)}
                      className="px-2 py-0.5 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:opacity-95 text-white text-[10px] font-semibold flex items-center gap-1"
                    >
                      <AppWindow className="w-3 h-3" /> Sketch → UI
                    </button>
                  </div>
                )}

              {/* Remote Collaborator Selection Ring */}
              {peerSelecting && !isSelected && (
                <div
                  className="absolute -inset-1.5 rounded-2xl border-2 pointer-events-none"
                  style={{ borderColor: peerSelecting.color }}
                >
                  <span
                    className="absolute -top-5 left-0 px-1.5 py-0.5 rounded text-[9px] font-semibold text-white"
                    style={{ backgroundColor: peerSelecting.color }}
                  >
                    {peerSelecting.name}
                  </span>
                </div>
              )}

              {/* Selection Frame & 8-Way Resize Handles */}
              {isSelected && el.type !== 'comment-pin' && (
                <div className="absolute -inset-1.5 rounded-2xl border-[1.5px] border-indigo-500 pointer-events-none">
                  {(['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as ResizeHandle[]).map(
                    (h) => {
                      const posCls: Record<ResizeHandle, string> = {
                        nw: '-top-1.5 -left-1.5 cursor-nwse-resize',
                        n: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize',
                        ne: '-top-1.5 -right-1.5 cursor-nesw-resize',
                        e: 'top-1/2 -right-1.5 -translate-y-1/2 cursor-ew-resize',
                        se: '-bottom-1.5 -right-1.5 cursor-nwse-resize',
                        s: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize',
                        sw: '-bottom-1.5 -left-1.5 cursor-nesw-resize',
                        w: 'top-1/2 -left-1.5 -translate-y-1/2 cursor-ew-resize',
                      };
                      return (
                        <div
                          key={h}
                          onPointerDown={(ev) => handleResizePointerDown(ev, el, h)}
                          className={`pointer-events-auto absolute w-3 h-3 rounded-full bg-white border-2 border-indigo-600 shadow-xs hover:scale-125 transition-transform ${posCls[h]}`}
                        />
                      );
                    }
                  )}

                  {(activeResizeBadge?.id === el.id || selectedIds.length === 1) && (
                    <div className="absolute -bottom-7 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] font-mono whitespace-nowrap shadow-xs">
                      {Math.round(el.width)} × {Math.round(el.height)}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Smart Alignment Guides */}
        {guides.length > 0 && (
          <svg className="absolute top-0 left-0 overflow-visible pointer-events-none z-[9998]">
            {guides.map((g, idx) =>
              g.orientation === 'vertical' ? (
                <line
                  key={idx}
                  x1={g.position}
                  y1={g.start}
                  x2={g.position}
                  y2={g.end}
                  stroke="#6366f1"
                  strokeWidth={1.5 / viewport.zoom}
                  strokeDasharray={`${4 / viewport.zoom} ${3 / viewport.zoom}`}
                />
              ) : (
                <line
                  key={idx}
                  x1={g.start}
                  y1={g.position}
                  x2={g.end}
                  y2={g.position}
                  stroke="#6366f1"
                  strokeWidth={1.5 / viewport.zoom}
                  strokeDasharray={`${4 / viewport.zoom} ${3 / viewport.zoom}`}
                />
              )
            )}
          </svg>
        )}

        {/* Rubber-band Selection Marquee */}
        {marquee && (
          <div
            className="absolute border border-indigo-500 bg-indigo-500/10 rounded-md pointer-events-none z-[9999]"
            style={{
              left: Math.min(marquee.x1, marquee.x2),
              top: Math.min(marquee.y1, marquee.y2),
              width: Math.abs(marquee.x2 - marquee.x1),
              height: Math.abs(marquee.y2 - marquee.y1),
            }}
          />
        )}

        {/* Remote Collaborator Named Cursors */}
        {settings.showCollaboratorCursors &&
          peers.map((peer) => (
            <motion.div
              key={peer.peerId}
              animate={{ x: peer.x, y: peer.y }}
              transition={
                settings.reducedMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 360, damping: 30, mass: 0.4 }
              }
              style={{ scale: 1 / viewport.zoom, transformOrigin: '0 0' }}
              className="absolute top-0 left-0 z-[10000] pointer-events-none"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill={peer.color}
                className="drop-shadow-md"
              >
                <path
                  d="M4 3L20 11L12.5 13.5L9.5 21L4 3Z"
                  stroke="#ffffff"
                  strokeWidth="1.75"
                  strokeLinejoin="round"
                />
              </svg>
              <div
                className="ml-3.5 -mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-white whitespace-nowrap shadow-md"
                style={{ backgroundColor: peer.color }}
              >
                {peer.name}
              </div>
              {peer.chatText && (
                <div
                  className="ml-3.5 mt-1 px-3 py-1.5 rounded-2xl rounded-tl-xs text-xs text-white max-w-[220px] shadow-lg"
                  style={{ backgroundColor: peer.color }}
                >
                  {peer.chatText}
                </div>
              )}
            </motion.div>
          ))}
      </div>

      {/* Own Named Cursor Badge & Slash (/) Chat Input Overlay */}
      {(settings.showOwnNamedCursor || isTypingCursorChat || cursorChatText) && ownScreenPos && (
        <div
          className="fixed z-30 pointer-events-none"
          style={{
            left: ownScreenPos.x + 14,
            top: ownScreenPos.y + 14,
          }}
        >
          <div
            className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-white shadow-md flex items-center gap-1.5 whitespace-nowrap"
            style={{ backgroundColor: profile.color }}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-white/90" />
            <span>{profile.name}</span>
          </div>

          {(isTypingCursorChat || cursorChatText) && (
            <div
              className="mt-1.5 pointer-events-auto rounded-2xl rounded-tl-xs px-3 py-1.5 shadow-xl text-white text-xs min-w-[180px]"
              style={{ backgroundColor: profile.color }}
            >
              {isTypingCursorChat ? (
                <input
                  autoFocus
                  type="text"
                  maxLength={90}
                  value={cursorChatText}
                  onChange={(e) => onChangeCursorChat(e.target.value)}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter' || e.key === 'Escape') {
                      if (e.key === 'Escape') onChangeCursorChat('');
                      onCloseCursorChat();
                    }
                  }}
                  placeholder="Say something live..."
                  className="bg-transparent outline-none placeholder:text-white/70 text-white w-full"
                />
              ) : (
                <span>{cursorChatText}</span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
