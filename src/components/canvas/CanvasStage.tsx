import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AppWindow,
  GitBranch,
  Lock,
  MousePointerClick,
  Plus,
  RotateCw,
  ScanSearch,
  Unlock,
} from 'lucide-react';
import type {
  AgentNodeElement,
  AIAuthSession,
  AIProviderId,
  AIProvidersVault,
  AIProviderUserConfig,
  AnchorSide,
  AlignmentGuide,
  CanvasElement,
  CodeBlockElement,
  CommentPinElement,
  ConnectorElement,
  EmbedCardElement,
  FeatureSettings,
  FrameElement,
  MindMapNodeElement,
  PenElement,
  Point,
  RemotePeer,
  ShapeElement,
  ShapeKind,
  StampElement,
  StampKind,
  StickyElement,
  StudioCustomizationConfig,
  SwimlaneElement,
  ToolType,
  UserProfile,
  Viewport,
} from '../../types/whiteboard';
import {
  ANCHOR_SIDES,
  buildCurveBetweenPortAndPoint,
  computeConnectorCurve,
  computeFocusPanDelta,
  computeSmartGuides,
  findNearestMagneticTarget,
  getBoundingBoxFromPoints,
  getChildIdsInsideFrame,
  getContrastRatio,
  getElementPortPoint,
  getPortNormal,
  hasVariableStylusPressure,
  isConnectableElement,
  isConnectorInViewport,
  isElementInViewport,
  pointsToSmoothSvgPath,
  simplifyPoints,
  snapRotationAngle,
  snapValue,
} from '../../utils/geometry';
import { DesignerWidgetCard } from '../widgets/DesignerWidgetCard';
import { UIPreviewCard } from './UIPreviewCard';
import { AgentNodeCard } from './AgentNodeCard';
import { SwimlaneCard } from './SwimlaneCard';
import { CommentPinMarker } from './CommentPinMarker';
import { MindMapNodeCard } from './MindMapNodeCard';
import { CodeBlockCard } from './CodeBlockCard';
import { EmbedCard } from './EmbedCard';
import { StampBadgeCard } from './StampBadgeCard';
import { ErrorBoundary } from '../ErrorBoundary';
import { CanvasRulers } from './CanvasRulers';
import { createCommentPin } from '../../services/commentThreads';
import { reflowCardsIntoSwimlane, swimlaneToCsv } from '../../services/autoLayoutEngine';
import { triggerBrowserDownload } from '../../utils/exportBoard';
import { expandSelectionWithGroups } from '../../services/layoutOperations';
import { createMindMapChild, tidyMindMapTree } from '../../services/mindMapEngine';
import { STUDIO_THEMES, getShadowPresetCss } from '../../services/studioCustomization';
import { getStampDefinition } from '../../services/embedAndCodeEngine';
import {
  computeRedlineMeasurements,
  convertPenToRecognizedShape,
} from '../../services/premiumStudioEngine';

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

const RESIZE_HANDLE_LABELS: Record<ResizeHandle, string> = {
  nw: 'top-left corner',
  n: 'top edge',
  ne: 'top-right corner',
  e: 'right edge',
  se: 'bottom-right corner',
  s: 'bottom edge',
  sw: 'bottom-left corner',
  w: 'left edge',
};

export function getAccessibleElementName(el: CanvasElement): string {
  switch (el.type) {
    case 'sticky':
      return `Sticky note${el.text?.trim() ? `: ${el.text.trim().slice(0, 40)}` : ''}`;
    case 'shape':
      return `${el.shape} shape${el.text?.trim() ? `: ${el.text.trim().slice(0, 40)}` : ''}`;
    case 'frame':
      return `Frame: ${el.title || 'Section'}`;
    case 'mindmap':
      return `Mind-map node: ${el.text?.trim().slice(0, 40) || 'Topic'}`;
    case 'code-block':
      return `Code block: ${el.title || el.language}`;
    case 'embed-card':
      return `Embed card: ${el.title || el.url}`;
    case 'stamp':
      return `Stamp: ${el.label || el.stampKind}`;
    case 'agent-node':
      return `AI agent node: ${el.roleTitle}`;
    case 'swimlane':
      return `Swimlane: ${el.title}`;
    case 'ui-preview':
      return `UI preview: ${el.title}`;
    case 'widget':
      return `Widget: ${el.widgetKind}`;
    case 'image':
      return `Image${el.caption ? `: ${el.caption}` : ''}`;
    case 'comment-pin':
      return `Comment thread (${el.thread.length} replies)`;
    case 'pen':
      return el.isHighlighter ? 'Highlighter stroke' : 'Freehand stroke';
    case 'connector':
      return el.label ? `Connector: ${el.label}` : 'Connector';
  }
}

interface CanvasStageProps {
  elements: CanvasElement[];
  selectedIds: string[];
  onSelectIds: (ids: string[]) => void;
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  activeColor: string;
  onSelectColor: (hex: string) => void;
  activeStampKind: StampKind;
  strokeWidth: number;
  shapeFilled: boolean;
  viewport: Viewport;
  onViewportChange: (next: Viewport) => void;
  settings: FeatureSettings;
  customization: StudioCustomizationConfig;
  profile: UserProfile;
  peers: RemotePeer[];
  cursorChatText: string;
  isTypingCursorChat: boolean;
  onChangeCursorChat: (txt: string) => void;
  onCloseCursorChat: () => void;
  onPointerWorldMove: (worldX: number, worldY: number) => void;
  onCommitElements: (
    nextElements: CanvasElement[],
    syncUpserts?: CanvasElement[],
    previousSnapshot?: CanvasElement[]
  ) => void;
  onLiveMutateElements: (
    nextElements: CanvasElement[],
    syncUpsert?: CanvasElement | CanvasElement[]
  ) => void;
  onDeleteIds: (ids: string[]) => void;
  onSampleStyle: (el: CanvasElement) => void;
  onOpenContextMenu: (screenX: number, screenY: number, elementId?: string) => void;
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
  onStageResize?: (size: { w: number; h: number }) => void;
  magicInkEnabled?: boolean;
  redlineMode?: boolean;
  spotlightMode?: boolean;
  pendingConnect?: { fromId: string; fromPort: AnchorSide } | null;
  onStartConnect?: (fromId: string, fromPort: AnchorSide) => void;
  onCancelConnect?: () => void;
  focusRequest?: { id: string; nonce: number } | null;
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

export const CanvasStage: React.FC<CanvasStageProps> = React.memo(({
  elements,
  selectedIds,
  onSelectIds,
  activeTool,
  onSelectTool,
  activeColor,
  onSelectColor,
  activeStampKind,
  strokeWidth,
  shapeFilled,
  viewport,
  onViewportChange,
  settings,
  customization,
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
  onSampleStyle,
  onOpenContextMenu,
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
  onStageResize,
  magicInkEnabled = false,
  redlineMode = false,
  spotlightMode = false,
  pendingConnect = null,
  onStartConnect,
  onCancelConnect,
  focusRequest = null,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const worldStageRef = useRef<HTMLDivElement | null>(null);
  const liveStrokePathRef = useRef<SVGPathElement | null>(null);
  const ownCursorRef = useRef<HTMLDivElement | null>(null);
  const hairlineXRef = useRef<HTMLDivElement | null>(null);
  const hairlineYRef = useRef<HTMLDivElement | null>(null);
  const elementDomRefs = useRef<Map<string, HTMLElement | SVGElement>>(new Map());
  const isFocusInsideStageRef = useRef(false);
  const [activeFocusId, setActiveFocusId] = useState<string | null>(null);
  const [focusedConnectorId, setFocusedConnectorId] = useState<string | null>(null);
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const elementsRef = useRef(elements);
  elementsRef.current = elements;
  const editStartElementsRef = useRef<CanvasElement[] | null>(null);
  const wheelZoomWithoutCtrlRef = useRef(settings.wheelZoomWithoutCtrl);
  wheelZoomWithoutCtrlRef.current = settings.wheelZoomWithoutCtrl;
  const onViewportChangeRef = useRef(onViewportChange);
  onViewportChangeRef.current = onViewportChange;
  const pendingMoveRafRef = useRef<number | null>(null);
  const pendingPanRafRef = useRef<number | null>(null);
  const pendingPanVpRef = useRef<Viewport | null>(null);
  const [spacePressed, setSpacePressed] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [guides, setGuides] = useState<AlignmentGuide[]>([]);
  const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(
    null
  );
  const [activeResizeBadge, setActiveResizeBadge] = useState<{
    id: string;
    w: number;
    h: number;
  } | null>(null);
  const [activeRotateBadge, setActiveRotateBadge] = useState<{
    id: string;
    deg: number;
  } | null>(null);
  const [laserPoints, setLaserPoints] = useState<{ x: number; y: number; t: number }[]>([]);

  const activeThemeRaw = STUDIO_THEMES[customization.themeId] || STUDIO_THEMES.alabaster;
  const activeTheme = settings.darkMode
    ? activeThemeRaw.isDark
      ? activeThemeRaw
      : STUDIO_THEMES.obsidian
    : !activeThemeRaw.isDark
    ? activeThemeRaw
    : STUDIO_THEMES.alabaster;
  const effectiveDark = settings.darkMode;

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
    | {
        kind: 'pen';
        id: string;
        color: string;
        strokeWidth: number;
        isHighlighter: boolean;
        points: Point[];
      }
    | {
        kind: 'create-box';
        id: string;
        tool: ShapeKind | 'sticky' | 'frame';
        startX: number;
        startY: number;
        prevElements: CanvasElement[];
      }
    | {
        kind: 'drag-selection';
        startWorldX: number;
        startWorldY: number;
        initialSnapshots: Map<string, CanvasElement>;
        prevElements: CanvasElement[];
        hasMoved: boolean;
        pointerId: number;
        captured?: boolean;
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
        kind: 'rotate';
        id: string;
        cx: number;
        cy: number;
        prevElements: CanvasElement[];
      }
    | {
        kind: 'laser';
      }
    | {
        kind: 'connect-wire';
        fromId: string;
        fromPort: AnchorSide;
        startPt: Point;
        currentPt: Point;
      }
    | { kind: 'marquee'; startX: number; startY: number }
    | { kind: 'erase'; erasedIds: Set<string> }
  >(null);

  useEffect(() => {
    return () => {
      if (pendingMoveRafRef.current !== null) cancelAnimationFrame(pendingMoveRafRef.current);
      if (pendingPanRafRef.current !== null) cancelAnimationFrame(pendingPanRafRef.current);
    };
  }, []);

  const [stageSize, setStageSize] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const onStageResizeRef = useRef(onStageResize);
  onStageResizeRef.current = onStageResize;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let rafId: number | null = null;
    const commitSize = (rawW: number, rawH: number) => {
      const w = Math.max(1, Math.round(rawW));
      const h = Math.max(1, Math.round(rawH));
      setStageSize((prev) => {
        if (prev.w === w && prev.h === h) return prev;
        return { w, h };
      });
      onStageResizeRef.current?.({ w, h });
    };

    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      commitSize(rect.width, rect.height);
    }

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const { width, height } = entry.contentRect;
        if (rafId !== null) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          rafId = null;
          commitSize(width, height);
        });
      });
      ro.observe(el);
      return () => {
        if (rafId !== null) cancelAnimationFrame(rafId);
        ro.disconnect();
      };
    }

    const onResize = () => {
      const r = el.getBoundingClientRect();
      commitSize(r.width || window.innerWidth, r.height || window.innerHeight);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // WCAG 2.2 SC 2.4.11: auto-pan the canvas viewport when a canvas control receives keyboard focus
  useEffect(() => {
    const stageEl = containerRef.current;
    if (!stageEl) return;

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || !worldStageRef.current?.contains(target)) return;

      const stageRect = stageEl.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      if (
        stageRect.width <= 0 ||
        stageRect.height <= 0 ||
        (targetRect.width === 0 && targetRect.height === 0)
      ) {
        return;
      }

      const minimapEl = stageEl.parentElement?.querySelector<HTMLElement>(
        '[data-stage-minimap="true"]'
      );
      const avoidRect = minimapEl ? minimapEl.getBoundingClientRect() : null;

      const padTop = customization.showRulers ? 44 : 28;
      const padLeft = customization.showRulers ? 44 : 28;
      const { dx, dy } = computeFocusPanDelta(targetRect, stageRect, {
        padTop,
        padLeft,
        padRight: 28,
        padBottom: 28,
        avoidRect: avoidRect && avoidRect.width > 0 && avoidRect.height > 0 ? avoidRect : null,
      });

      if (dx !== 0 || dy !== 0) {
        const vp = viewportRef.current;
        onViewportChangeRef.current({
          ...vp,
          x: Math.round(vp.x + dx),
          y: Math.round(vp.y + dy),
        });
      }
    };

    stageEl.addEventListener('focusin', handleFocusIn);
    return () => stageEl.removeEventListener('focusin', handleFocusIn);
  }, [customization.showRulers]);

  // Decay ephemeral laser pointer points automatically (~900ms)
  const hasLaserPoints = laserPoints.length > 0;
  useEffect(() => {
    if (!hasLaserPoints) return;
    const timer = window.setInterval(() => {
      const cutoff = Date.now() - 900;
      setLaserPoints((prev) => {
        const next = prev.filter((p) => p.t >= cutoff);
        return next.length === prev.length ? prev : next;
      });
    }, 60);
    return () => window.clearInterval(timer);
  }, [hasLaserPoints]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        tag === 'BUTTON' ||
        target?.isContentEditable ||
        target?.getAttribute('data-canvas-stage') === 'true' ||
        target?.hasAttribute('data-element-id')
      ) {
        return;
      }
      if (e.code === 'Space') setSpacePressed(true);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    const onBlur = () => setSpacePressed(false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', onBlur);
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

  const connectors = useMemo(() => {
    const all = elements.filter((el): el is ConnectorElement => el.type === 'connector');
    if (!settings.viewportCulling) return all;
    return all.filter((conn) => {
      const f = elementsById.get(conn.fromId);
      const t = elementsById.get(conn.toId);
      return f && t ? isConnectorInViewport(conn, f, t, viewport, stageSize.w, stageSize.h) : false;
    });
  }, [elements, elementsById, viewport, settings.viewportCulling, stageSize]);

  const visibleNodeElements = useMemo(() => {
    const nonConnectors = elements.filter((el) => el.type !== 'connector');
    const list = settings.viewportCulling
      ? nonConnectors.filter((el) => isElementInViewport(el, viewport, stageSize.w, stageSize.h))
      : nonConnectors;
    return [...list].sort((a, b) => a.zIndex - b.zIndex);
  }, [elements, viewport, settings.viewportCulling, stageSize]);

  const visibleFocusableIds = useMemo(
    () => [...visibleNodeElements.map((e) => e.id), ...connectors.map((c) => c.id)],
    [visibleNodeElements, connectors]
  );

  const effectiveFocusId = useMemo(() => {
    if (activeFocusId && visibleFocusableIds.includes(activeFocusId)) return activeFocusId;
    if (selectedIds.length > 0 && visibleFocusableIds.includes(selectedIds[0])) return selectedIds[0];
    return visibleFocusableIds[0] ?? null;
  }, [activeFocusId, selectedIds, visibleFocusableIds]);

  const registerFocusableRef = useCallback((id: string, node: HTMLElement | SVGElement | null) => {
    if (node) elementDomRefs.current.set(id, node);
    else elementDomRefs.current.delete(id);
  }, []);

  const focusCanvasItem = useCallback((id: string | null) => {
    setActiveFocusId(id);
    if (id) {
      const node = elementDomRefs.current.get(id);
      if (node && typeof (node as HTMLElement).focus === 'function') {
        (node as HTMLElement).focus();
        return;
      }
    }
    containerRef.current?.focus();
  }, []);

  // Keep roving tabIndex synchronized when viewportCulling unmounts the focused element
  useEffect(() => {
    if (activeFocusId && !visibleFocusableIds.includes(activeFocusId)) {
      setActiveFocusId(effectiveFocusId);
    }
    if (
      isFocusInsideStageRef.current &&
      (!containerRef.current?.contains(document.activeElement) ||
        document.activeElement === document.body)
    ) {
      if (effectiveFocusId) {
        const node = elementDomRefs.current.get(effectiveFocusId);
        if (node && typeof (node as HTMLElement).focus === 'function') {
          (node as HTMLElement).focus();
          return;
        }
      }
      containerRef.current?.focus();
    }
  }, [activeFocusId, visibleFocusableIds, effectiveFocusId]);

  useEffect(() => {
    if (!focusRequest) return;
    setActiveFocusId(focusRequest.id);
    const raf = requestAnimationFrame(() => {
      const node = elementDomRefs.current.get(focusRequest.id);
      if (node && typeof (node as HTMLElement).focus === 'function') {
        (node as HTMLElement).focus();
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [focusRequest]);

  useEffect(() => {
    if (!settings.fpsOverlay) return;
    onRenderedCountChange(visibleNodeElements.length + connectors.length);
  }, [settings.fpsOverlay, visibleNodeElements.length, connectors.length, onRenderedCountChange]);

  const maxZ = useMemo(
    () => elements.reduce((m, e) => Math.max(m, e.zIndex), 0),
    [elements]
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const vp = viewportRef.current;
      const shouldZoom = wheelZoomWithoutCtrlRef.current || e.ctrlKey || e.metaKey;
      if (shouldZoom) {
        const rect = el.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;
        const factor = e.deltaY < 0 ? 1.09 : 0.91;
        const nextZoom = Math.min(3.5, Math.max(0.18, vp.zoom * factor));
        const nextX = cx - ((cx - vp.x) / vp.zoom) * nextZoom;
        const nextY = cy - ((cy - vp.y) / vp.zoom) * nextZoom;
        onViewportChangeRef.current({ x: nextX, y: nextY, zoom: nextZoom });
      } else {
        onViewportChangeRef.current({
          ...vp,
          x: vp.x - e.deltaX,
          y: vp.y - e.deltaY,
        });
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const completeTwoStepConnect = useCallback(
    (fromId: string, fromPort: AnchorSide, targetEl: CanvasElement, targetPort?: AnchorSide) => {
      const sourceEl = elementsById.get(fromId);
      if (!sourceEl || sourceEl.id === targetEl.id || !isConnectableElement(targetEl)) return;

      const duplicate = elements.some(
        (c) =>
          c.type === 'connector' &&
          ((c.fromId === fromId && c.toId === targetEl.id) ||
            (c.fromId === targetEl.id && c.toId === fromId))
      );
      if (duplicate) {
        onNotify('Already connected!');
        onCancelConnect?.();
        return;
      }

      const curve = computeConnectorCurve(sourceEl, targetEl, fromPort, targetPort);
      const conn: ConnectorElement = {
        id: `conn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'connector',
        fromId,
        toId: targetEl.id,
        fromPort,
        toPort: targetPort,
        ...curve.bounds,
        color: activeColor === '#18181b' ? '#6366f1' : activeColor,
        strokeWidth: Math.max(2, Math.min(5, strokeWidth)),
        animatedFlow: true,
        zIndex: maxZ + 1,
        updatedAt: Date.now(),
      };
      onCommitElements([...elements, conn], [conn]);
      onSelectIds([conn.id]);
      setActiveFocusId(conn.id);
      onCancelConnect?.();
      onNotify('Magnetic connection linked');
      if (settings.autoToolReset && activeTool === 'connector') {
        onSelectTool('select');
      }
    },
    [
      elementsById,
      elements,
      activeColor,
      strokeWidth,
      maxZ,
      onCommitElements,
      onSelectIds,
      onCancelConnect,
      onNotify,
      settings.autoToolReset,
      activeTool,
      onSelectTool,
    ]
  );

  const quickBranchFromPort = useCallback(
    (fromId: string, fromPort: AnchorSide) => {
      const sourceEl = elementsById.get(fromId);
      if (!sourceEl) return;
      const normal = getPortNormal(fromPort);
      const stickyW = 220;
      const stickyH = 165;
      const newX = Math.round(
        sourceEl.x +
          (normal.x !== 0
            ? normal.x * (sourceEl.width + 110)
            : (sourceEl.width - stickyW) / 2)
      );
      const newY = Math.round(
        sourceEl.y +
          (normal.y !== 0
            ? normal.y * (sourceEl.height + 95)
            : (sourceEl.height - stickyH) / 2)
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
      const curve = computeConnectorCurve(sourceEl, branchedSticky, fromPort, oppositePort[fromPort]);
      const conn: ConnectorElement = {
        id: `conn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'connector',
        fromId,
        toId: newStickyId,
        fromPort,
        toPort: oppositePort[fromPort],
        ...curve.bounds,
        color: '#6366f1',
        strokeWidth: 2.4,
        animatedFlow: true,
        zIndex: maxZ + 1,
        updatedAt: Date.now(),
      };
      onCommitElements([...elements, conn, branchedSticky], [conn, branchedSticky]);
      onSelectIds([newStickyId]);
      setActiveFocusId(newStickyId);
      setEditingId(newStickyId);
      onCancelConnect?.();
      onNotify('Quick-branched connected sticky note!');
    },
    [elementsById, elements, maxZ, profile.name, settings.snapToGrid, onCommitElements, onSelectIds, onCancelConnect, onNotify]
  );

  // Place active tool element at a world point (used by keyboard Enter/Space placement on stage)
  const placeActiveToolAtWorld = useCallback(
    (world: Point): boolean => {
      const now = Date.now();
      const rand = Math.random().toString(36).slice(2, 6);

      if (activeTool === 'mindmap') {
        const node: MindMapNodeElement = {
          id: `mind-${now}-${rand}`,
          type: 'mindmap',
          x: snapValue(world.x - 105, settings.snapToGrid),
          y: snapValue(world.y - 32, settings.snapToGrid),
          width: 210,
          height: 64,
          color: customization.accentColor || activeColor,
          text: 'Central Topic',
          level: 0,
          zIndex: maxZ + 1,
          updatedAt: now,
        };
        onCommitElements([...elements, node], [node]);
        onSelectIds([node.id]);
        setActiveFocusId(node.id);
        if (settings.autoToolReset) onSelectTool('select');
        onNotify('Placed Mind-Map Hub at viewport center');
        return true;
      }

      if (activeTool === 'code') {
        const block: CodeBlockElement = {
          id: `code-${now}-${rand}`,
          type: 'code-block',
          x: snapValue(world.x - 170, settings.snapToGrid),
          y: snapValue(world.y - 110, settings.snapToGrid),
          width: 340,
          height: 220,
          color: customization.accentColor || activeColor,
          title: 'Component.tsx',
          language: 'typescript',
          code: `export function HeroBanner() {\n  return <section className="p-6 rounded-2xl">Atelier</section>;\n}`,
          theme: 'dark',
          zIndex: maxZ + 1,
          updatedAt: now,
        };
        onCommitElements([...elements, block], [block]);
        onSelectIds([block.id]);
        setActiveFocusId(block.id);
        if (settings.autoToolReset) onSelectTool('select');
        onNotify('Placed Syntax Code Block at viewport center');
        return true;
      }

      if (activeTool === 'embed') {
        const embed: EmbedCardElement = {
          id: `embed-${now}-${rand}`,
          type: 'embed-card',
          x: snapValue(world.x - 155, settings.snapToGrid),
          y: snapValue(world.y - 105, settings.snapToGrid),
          width: 310,
          height: 210,
          color: customization.accentColor || activeColor,
          url: 'https://www.figma.com/community',
          title: 'Web Reference',
          notes: 'Paste any YouTube, Figma, Loom, CodePen, or HTTPS link above.',
          showIframe: false,
          zIndex: maxZ + 1,
          updatedAt: now,
        };
        onCommitElements([...elements, embed], [embed]);
        onSelectIds([embed.id]);
        setActiveFocusId(embed.id);
        if (settings.autoToolReset) onSelectTool('select');
        onNotify('Placed Web Embed Card at viewport center');
        return true;
      }

      if (activeTool === 'stamp') {
        const def = getStampDefinition(activeStampKind);
        const stamp: StampElement = {
          id: `stamp-${now}-${rand}`,
          type: 'stamp',
          x: snapValue(world.x - 75, settings.snapToGrid),
          y: snapValue(world.y - 23, settings.snapToGrid),
          width: 150,
          height: 46,
          color: def.border,
          stampKind: activeStampKind,
          label: def.label,
          zIndex: maxZ + 2,
          updatedAt: now,
        };
        onCommitElements([...elements, stamp], [stamp]);
        onSelectIds([stamp.id]);
        setActiveFocusId(stamp.id);
        onNotify(`Stamped "${def.label}" at viewport center`);
        return true;
      }

      if (activeTool === 'agent') {
        const node: AgentNodeElement = {
          id: `agent-${now}-${rand}`,
          type: 'agent-node',
          x: snapValue(world.x - 150, settings.snapToGrid),
          y: snapValue(world.y - 122, settings.snapToGrid),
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
          updatedAt: now,
        };
        onCommitElements([...elements, node], [node]);
        onSelectIds([node.id]);
        setActiveFocusId(node.id);
        if (settings.autoToolReset) onSelectTool('select');
        onNotify('Placed AI Agent Node at viewport center');
        return true;
      }

      if (activeTool === 'swimlane') {
        const lane: SwimlaneElement = {
          id: `lane-${now}-${rand}`,
          type: 'swimlane',
          kind: 'kanban',
          title: 'Sprint Swimlane',
          columns: ['Todo', 'In Progress', 'Done'],
          x: snapValue(world.x - 390, settings.snapToGrid),
          y: snapValue(world.y - 215, settings.snapToGrid),
          width: 780,
          height: 430,
          color: activeColor === '#18181b' ? '#6366f1' : activeColor,
          zIndex: 1,
          updatedAt: now,
        };
        onCommitElements([...elements, lane], [lane]);
        onSelectIds([lane.id]);
        setActiveFocusId(lane.id);
        if (settings.autoToolReset) onSelectTool('select');
        onNotify('Placed Smart Kanban Swimlane at viewport center');
        return true;
      }

      if (activeTool === 'comment') {
        const pin: CommentPinElement = createCommentPin({
          x: Math.round(world.x - 18),
          y: Math.round(world.y - 18),
          author: profile.name,
          color: profile.color,
          text: 'New comment…',
          zIndex: maxZ + 2,
        });
        onCommitElements([...elements, pin], [pin]);
        onSelectIds([pin.id]);
        setActiveFocusId(pin.id);
        onSelectTool('select');
        onNotify('Placed Comment Pin at viewport center');
        return true;
      }

      if (activeTool === 'frame') {
        const existingFrames = elements.filter((el) => el.type === 'frame').length;
        const w = 480;
        const h = 320;
        const frame: FrameElement = {
          id: `frame-${now}-${rand}`,
          type: 'frame',
          title: `${String(existingFrames + 1).padStart(2, '0')} · Section Frame`,
          slideOrder: existingFrames + 1,
          x: snapValue(world.x - w / 2, settings.snapToGrid),
          y: snapValue(world.y - h / 2, settings.snapToGrid),
          width: w,
          height: h,
          color: activeColor === '#18181b' ? '#6366f1' : activeColor,
          zIndex: 0,
          updatedAt: now,
        };
        onCommitElements([...elements, frame], [frame]);
        onSelectIds([frame.id]);
        setActiveFocusId(frame.id);
        if (settings.autoToolReset) onSelectTool('select');
        onNotify('Placed Section Frame at viewport center');
        return true;
      }

      if (activeTool === 'sticky') {
        const w = 220;
        const h = 165;
        const sticky: StickyElement = {
          id: `sticky-${now}-${rand}`,
          type: 'sticky',
          x: snapValue(world.x - w / 2, settings.snapToGrid),
          y: snapValue(world.y - h / 2, settings.snapToGrid),
          width: w,
          height: h,
          color: activeColor === '#18181b' ? '#fde047' : activeColor,
          text: '',
          author: profile.name,
          zIndex: maxZ + 1,
          updatedAt: now,
        };
        onCommitElements([...elements, sticky], [sticky]);
        onSelectIds([sticky.id]);
        setActiveFocusId(sticky.id);
        if (settings.autoToolReset) onSelectTool('select');
        onNotify('Placed Sticky Note at viewport center');
        return true;
      }

      if (SHAPE_KINDS.includes(activeTool as ShapeKind)) {
        const w = activeTool === 'text' ? 220 : 180;
        const h = activeTool === 'text' ? 52 : 120;
        const shape: ShapeElement = {
          id: `${activeTool}-${now}-${rand}`,
          type: 'shape',
          shape: activeTool as ShapeKind,
          x: snapValue(world.x - w / 2, settings.snapToGrid),
          y: snapValue(world.y - h / 2, settings.snapToGrid),
          width: w,
          height: h,
          color: activeColor,
          strokeWidth,
          filled: shapeFilled,
          text: activeTool === 'text' ? 'Double-click or press Enter to edit' : '',
          zIndex: maxZ + 1,
          updatedAt: now,
        };
        onCommitElements([...elements, shape], [shape]);
        onSelectIds([shape.id]);
        setActiveFocusId(shape.id);
        if (settings.autoToolReset) onSelectTool('select');
        onNotify(`Placed ${activeTool} shape at viewport center`);
        return true;
      }

      return false;
    },
    [
      activeTool,
      activeColor,
      activeStampKind,
      activeProviderId,
      aiVault,
      customization.accentColor,
      elements,
      maxZ,
      onCommitElements,
      onNotify,
      onSelectIds,
      onSelectTool,
      profile.color,
      profile.name,
      settings.autoToolReset,
      settings.snapToGrid,
      shapeFilled,
      strokeWidth,
    ]
  );

  // Start dragging a magnetic connection wire from a port
  const startPortWire = (
    e: React.PointerEvent,
    el: CanvasElement,
    port: AnchorSide
  ) => {
    if (e.button !== 0) return;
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
    if (pendingConnect) {
      onCancelConnect?.();
      return;
    }
    if (editingId) {
      commitElementNow(editingId);
      setEditingId(null);
    }

    const world = screenToWorld(e.clientX, e.clientY);

    if (activeTool === 'eraser') {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      gestureRef.current = { kind: 'erase', erasedIds: new Set() };
      return;
    }

    if (activeTool === 'laser') {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      gestureRef.current = { kind: 'laser' };
      setLaserPoints([{ x: world.x, y: world.y, t: Date.now() }]);
      return;
    }

    if (activeTool === 'mindmap') {
      const sx = snapValue(world.x - 105, settings.snapToGrid);
      const sy = snapValue(world.y - 32, settings.snapToGrid);
      const node: MindMapNodeElement = {
        id: `mind-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'mindmap',
        x: sx,
        y: sy,
        width: 210,
        height: 64,
        color: customization.accentColor || activeColor,
        text: 'Central Topic',
        level: 0,
        zIndex: maxZ + 1,
        updatedAt: Date.now(),
      };
      onCommitElements([...elements, node], [node]);
      onSelectIds([node.id]);
      setEditingId(node.id);
      if (settings.autoToolReset) onSelectTool('select');
      onNotify('Added Mind-Map Hub — press Tab to branch children!');
      return;
    }

    if (activeTool === 'code') {
      const sx = snapValue(world.x - 170, settings.snapToGrid);
      const sy = snapValue(world.y - 110, settings.snapToGrid);
      const block: CodeBlockElement = {
        id: `code-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'code-block',
        x: sx,
        y: sy,
        width: 340,
        height: 220,
        color: customization.accentColor || activeColor,
        title: 'Component.tsx',
        language: 'typescript',
        code: `export function HeroBanner() {\n  return <section className="p-6 rounded-2xl">Atelier</section>;\n}`,
        theme: 'dark',
        zIndex: maxZ + 1,
        updatedAt: Date.now(),
      };
      onCommitElements([...elements, block], [block]);
      onSelectIds([block.id]);
      if (settings.autoToolReset) onSelectTool('select');
      onNotify('Added Syntax Code Block — double-click to edit');
      return;
    }

    if (activeTool === 'embed') {
      const sx = snapValue(world.x - 150, settings.snapToGrid);
      const sy = snapValue(world.y - 100, settings.snapToGrid);
      const embed: EmbedCardElement = {
        id: `embed-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'embed-card',
        x: sx,
        y: sy,
        width: 310,
        height: 210,
        color: customization.accentColor || activeColor,
        url: 'https://www.figma.com/community',
        title: 'Web Reference',
        notes: 'Paste any YouTube, Figma, Loom, CodePen, or HTTPS link above.',
        showIframe: false,
        zIndex: maxZ + 1,
        updatedAt: Date.now(),
      };
      onCommitElements([...elements, embed], [embed]);
      onSelectIds([embed.id]);
      if (settings.autoToolReset) onSelectTool('select');
      onNotify('Added Web Embed & Link Card');
      return;
    }

    if (activeTool === 'stamp') {
      const def = getStampDefinition(activeStampKind);
      const sx = snapValue(world.x - 75, settings.snapToGrid);
      const sy = snapValue(world.y - 23, settings.snapToGrid);
      const stamp: StampElement = {
        id: `stamp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'stamp',
        x: sx,
        y: sy,
        width: 150,
        height: 46,
        color: def.border,
        stampKind: activeStampKind,
        label: def.label,
        zIndex: maxZ + 2,
        updatedAt: Date.now(),
      };
      onCommitElements([...elements, stamp], [stamp]);
      onSelectIds([stamp.id]);
      onNotify(`Stamped "${def.label}"`);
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
      const sw = isHighlighter ? Math.max(14, strokeWidth * 3.5) : strokeWidth;
      const ptWithPressure: Point = { x: world.x, y: world.y, pressure: e.pressure };
      const points = [ptWithPressure];
      gestureRef.current = {
        kind: 'pen',
        id,
        color: activeColor,
        strokeWidth: sw,
        isHighlighter,
        points,
      };
      if (liveStrokePathRef.current) {
        liveStrokePathRef.current.setAttribute('stroke', activeColor);
        liveStrokePathRef.current.setAttribute('stroke-width', String(sw));
        liveStrokePathRef.current.setAttribute('stroke-opacity', isHighlighter ? '0.42' : '1');
        liveStrokePathRef.current.setAttribute('d', pointsToSmoothSvgPath(points, 0, 0));
      }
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
        prevElements: elements,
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
    // Allow drawing, creation, laser, stamp, and comment tools to pass through to stage
    if (
      activeTool !== 'select' &&
      activeTool !== 'eraser' &&
      activeTool !== 'eyedropper' &&
      activeTool !== 'connector'
    ) {
      return;
    }
    if (e.button !== 0) return;
    e.stopPropagation();
    if (pendingConnect && isConnectableElement(el) && el.id !== pendingConnect.fromId) {
      completeTwoStepConnect(pendingConnect.fromId, pendingConnect.fromPort, el);
      return;
    }
    if (editingId && editingId !== el.id) {
      commitElementNow(editingId);
      setEditingId(null);
    }

    if (activeTool === 'eraser') {
      containerRef.current?.setPointerCapture(e.pointerId);
      const erasedIds = new Set<string>();
      if (el.locked) {
        onNotify('Element is locked — unlock before deleting');
      } else {
        erasedIds.add(el.id);
        onDeleteIds([el.id]);
      }
      gestureRef.current = { kind: 'erase', erasedIds };
      return;
    }

    if (activeTool === 'eyedropper') {
      onSampleStyle(el);
      onSelectTool('select');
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

    if (
      !e.shiftKey &&
      e.detail >= 2 &&
      !el.locked &&
      (el.type === 'sticky' || el.type === 'shape' || el.type === 'frame')
    ) {
      onSelectIds([el.id]);
      setEditingId(el.id);
      return;
    }

    let nextSelection = selectedIds;
    if (e.shiftKey) {
      if (selectedIds.includes(el.id)) {
        const removeIds = new Set<string>([el.id]);
        if (el.groupId) {
          for (const item of elements) {
            if (item.groupId === el.groupId) removeIds.add(item.id);
          }
        }
        nextSelection = selectedIds.filter((id) => !removeIds.has(id));
      } else {
        nextSelection = expandSelectionWithGroups(elements, [...selectedIds, el.id]);
      }
      onSelectIds(nextSelection);
    } else if (!selectedIds.includes(el.id)) {
      nextSelection = expandSelectionWithGroups(elements, [el.id]);
      onSelectIds(nextSelection);
    }

    const world = screenToWorld(e.clientX, e.clientY);

    // Locked element cannot be dragged accidentally
    if (el.locked) {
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
      if (idsToMove.has(item.id) && item.type !== 'connector' && !item.locked) {
        snapshots.set(item.id, structuredClone(item));
      }
    }

    gestureRef.current = {
      kind: 'drag-selection',
      startWorldX: world.x,
      startWorldY: world.y,
      initialSnapshots: snapshots,
      prevElements: elements,
      hasMoved: false,
      pointerId: e.pointerId,
      captured: false,
    };
  };

  const handleResizePointerDown = (
    e: React.PointerEvent,
    el: CanvasElement,
    handle: ResizeHandle
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    if (el.locked) return;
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

  const handleRotatePointerDown = (e: React.PointerEvent, el: CanvasElement) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    if (el.locked) return;
    containerRef.current?.setPointerCapture(e.pointerId);
    gestureRef.current = {
      kind: 'rotate',
      id: el.id,
      cx: el.x + el.width / 2,
      cy: el.y + el.height / 2,
      prevElements: elements,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    const sx = e.clientX - (rect?.left || 0);
    const sy = e.clientY - (rect?.top || 0);
    const vp = viewportRef.current;
    const world = {
      x: (sx - vp.x) / vp.zoom,
      y: (sy - vp.y) / vp.zoom,
    };
    if (ownCursorRef.current) {
      ownCursorRef.current.style.opacity = '1';
      ownCursorRef.current.style.transform = `translate3d(${sx + 14}px, ${sy + 14}px, 0)`;
    }
    if (hairlineXRef.current) {
      hairlineXRef.current.style.transform = `translate3d(${sx - 20}px, 0, 0)`;
    }
    if (hairlineYRef.current) {
      hairlineYRef.current.style.transform = `translate3d(0, ${sy - 20}px, 0)`;
    }

    if (!customization.soloMode) {
      onPointerWorldMove(world.x, world.y);
    }

    const g = gestureRef.current;
    if (!g) return;

    if (g.kind === 'pen') {
      const lastPt = g.points[g.points.length - 1];
      if (!lastPt || Math.hypot(world.x - lastPt.x, world.y - lastPt.y) >= 1.5) {
        g.points.push({ x: world.x, y: world.y, pressure: e.pressure });
        if (liveStrokePathRef.current) {
          liveStrokePathRef.current.setAttribute('d', pointsToSmoothSvgPath(g.points, 0, 0));
        }
      }
      return;
    }

    if (g.kind === 'pan') {
      const nextVp: Viewport = {
        ...viewportRef.current,
        x: g.origX + (e.clientX - g.startClientX),
        y: g.origY + (e.clientY - g.startClientY),
      };
      if (worldStageRef.current) {
        worldStageRef.current.style.transform = `translate3d(${nextVp.x}px, ${nextVp.y}px, 0) scale(${nextVp.zoom})`;
      }
      if (containerRef.current && settings.canvasGrid) {
        containerRef.current.style.backgroundPosition = `${nextVp.x}px ${nextVp.y}px`;
      }
      pendingPanVpRef.current = nextVp;
      if (pendingPanRafRef.current === null) {
        pendingPanRafRef.current = requestAnimationFrame(() => {
          pendingPanRafRef.current = null;
          if (pendingPanVpRef.current) {
            onViewportChange(pendingPanVpRef.current);
          }
        });
      }
      return;
    }

    if (g.kind === 'laser') {
      const now = Date.now();
      setLaserPoints((prev) => [...prev.slice(-64), { x: world.x, y: world.y, t: now }]);
      return;
    }

    if (g.kind === 'erase') {
      let hit: CanvasElement | undefined;
      for (let i = visibleNodeElements.length - 1; i >= 0; i--) {
        const el = visibleNodeElements[i];
        if (
          !el.locked &&
          !g.erasedIds.has(el.id) &&
          world.x >= el.x &&
          world.x <= el.x + el.width &&
          world.y >= el.y &&
          world.y <= el.y + el.height
        ) {
          hit = el;
          break;
        }
      }
      if (hit) {
        g.erasedIds.add(hit.id);
        onDeleteIds([hit.id]);
      }
      return;
    }

    const clientX = e.clientX;
    const clientY = e.clientY;
    const shiftKey = e.shiftKey;
    if (pendingMoveRafRef.current !== null) {
      cancelAnimationFrame(pendingMoveRafRef.current);
    }
    pendingMoveRafRef.current = requestAnimationFrame(() => {
      pendingMoveRafRef.current = null;
      const curG = gestureRef.current;
      if (!curG) return;
      const curElements = elementsRef.current;
      const w = screenToWorld(clientX, clientY);

      if (curG.kind === 'rotate') {
        const rawDeg = (Math.atan2(w.y - curG.cy, w.x - curG.cx) * 180) / Math.PI + 90;
        const deg = snapRotationAngle(rawDeg, shiftKey);
        let updated: CanvasElement | undefined;
        const next = curElements.map((el) => {
          if (el.id !== curG.id) return el;
          updated = { ...el, rotation: deg, updatedAt: Date.now() };
          return updated;
        });
        setActiveRotateBadge({ id: curG.id, deg });
        onLiveMutateElements(next, updated);
        return;
      }

      if (curG.kind === 'connect-wire') {
        curG.currentPt = w;
        const snappedTarget = findNearestMagneticTarget(w, curElements, curG.fromId, 48);
        setWireDraft({
          fromId: curG.fromId,
          fromPort: curG.fromPort,
          startPt: curG.startPt,
          currentPt: w,
          snappedTarget,
        });
        return;
      }

      if (curG.kind === 'create-box') {
        const wx = snapValue(w.x, settings.snapToGrid);
        const wy = snapValue(w.y, settings.snapToGrid);
        let width = Math.max(16, Math.abs(wx - curG.startX));
        let height = Math.max(16, Math.abs(wy - curG.startY));
        if (shiftKey || settings.lockAspectByDefault) {
          const side = Math.max(width, height);
          width = side;
          height = side;
        }
        const x = wx < curG.startX ? curG.startX - width : curG.startX;
        const y = wy < curG.startY ? curG.startY - height : curG.startY;

        let updatedEl: CanvasElement | undefined;
        const next = curElements.map((el) => {
          if (el.id !== curG.id) return el;
          updatedEl = { ...el, x, y, width, height, updatedAt: Date.now() };
          return updatedEl;
        });
        setActiveResizeBadge({ id: curG.id, w: Math.round(width), h: Math.round(height) });
        onLiveMutateElements(next, updatedEl);
        return;
      }

      if (curG.kind === 'drag-selection') {
        const dx = w.x - curG.startWorldX;
        const dy = w.y - curG.startWorldY;
        if (Math.hypot(dx, dy) > 2.5) {
          curG.hasMoved = true;
          if (!curG.captured) {
            curG.captured = true;
            try {
              containerRef.current?.setPointerCapture(curG.pointerId);
            } catch {}
          }
        }
        if (!curG.hasMoved) return;

        let snapDx = dx;
        let snapDy = dy;

        if (curG.initialSnapshots.size === 1) {
          const [only] = Array.from(curG.initialSnapshots.values());
          let targetX = snapValue(only.x + dx, settings.snapToGrid);
          let targetY = snapValue(only.y + dy, settings.snapToGrid);

          if (settings.smartAlignmentGuides) {
            const others = curElements.filter((item) => !curG.initialSnapshots.has(item.id));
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
        const next = curElements.map((el) => {
          const init = curG.initialSnapshots.get(el.id);
          if (!init) return el;
          if (init.type === 'pen') {
            const moved: PenElement = {
              ...init,
              x: init.x + snapDx,
              y: init.y + snapDy,
              points: init.points.map((p) => ({ ...p, x: p.x + snapDx, y: p.y + snapDy })),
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

        onLiveMutateElements(next, curG.initialSnapshots.size === 1 ? singleSynced : undefined);
        return;
      }

      if (curG.kind === 'resize') {
        const dx = w.x - curG.startWorldX;
        const dy = w.y - curG.startWorldY;
        const init = curG.initialEl;

        let nx = init.x;
        let ny = init.y;
        let nw = init.width;
        let nh = init.height;

        const minW = init.type === 'widget' ? 250 : 36;
        const minH = init.type === 'widget' ? 210 : 32;

        if (curG.handle.includes('e')) nw = Math.max(minW, snapValue(init.width + dx, settings.snapToGrid));
        if (curG.handle.includes('s')) nh = Math.max(minH, snapValue(init.height + dy, settings.snapToGrid));
        if (curG.handle.includes('w')) {
          const candidateW = Math.max(minW, snapValue(init.width - dx, settings.snapToGrid));
          nx = init.x + (init.width - candidateW);
          nw = candidateW;
        }
        if (curG.handle.includes('n')) {
          const candidateH = Math.max(minH, snapValue(init.height - dy, settings.snapToGrid));
          ny = init.y + (init.height - candidateH);
          nh = candidateH;
        }

        if ((shiftKey || settings.lockAspectByDefault) && init.width > 0 && init.height > 0) {
          const aspect = init.width / init.height;
          const isVerticalOnly = curG.handle === 'n' || curG.handle === 's';
          if (isVerticalOnly) {
            nw = Math.max(minW, Math.round(nh * aspect));
          } else {
            nh = Math.max(minH, Math.round(nw / aspect));
            if (curG.handle.includes('n')) {
              ny = init.y + (init.height - nh);
            }
          }
        }

        let updated: CanvasElement | undefined;
        const next = curElements.map((el) => {
          if (el.id !== curG.id) return el;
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
                ...pt,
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

        setActiveResizeBadge({ id: curG.id, w: Math.round(nw), h: Math.round(nh) });
        onLiveMutateElements(next, updated);
        return;
      }

      if (curG.kind === 'marquee') {
        const m = { x1: curG.startX, y1: curG.startY, x2: w.x, y2: w.y };
        setMarquee(m);
        const minX = Math.min(m.x1, m.x2);
        const maxX = Math.max(m.x1, m.x2);
        const minY = Math.min(m.y1, m.y2);
        const maxY = Math.max(m.y1, m.y2);
        const hits = curElements
          .filter(
            (el) =>
              el.type !== 'connector' &&
              el.x + el.width >= minX &&
              el.x <= maxX &&
              el.y + el.height >= minY &&
              el.y <= maxY
          )
          .map((el) => el.id);
        onSelectIds(expandSelectionWithGroups(curElements, hits));
      }
    });
  };

  const handleStagePointerUp = (e?: React.PointerEvent) => {
    if (pendingMoveRafRef.current !== null) {
      cancelAnimationFrame(pendingMoveRafRef.current);
      pendingMoveRafRef.current = null;
    }
    if (pendingPanRafRef.current !== null) {
      cancelAnimationFrame(pendingPanRafRef.current);
      pendingPanRafRef.current = null;
    }
    if (e && containerRef.current?.hasPointerCapture(e.pointerId)) {
      try {
        containerRef.current.releasePointerCapture(e.pointerId);
      } catch {}
    }

    const g = gestureRef.current;
    gestureRef.current = null;
    setGuides([]);
    setMarquee(null);
    setActiveResizeBadge(null);
    setActiveRotateBadge(null);

    if (!g) return;

    if (g.kind === 'pan') {
      if (pendingPanVpRef.current) {
        onViewportChange(pendingPanVpRef.current);
        pendingPanVpRef.current = null;
      }
      return;
    }

    if (g.kind === 'laser') {
      return;
    }

    if (g.kind === 'rotate') {
      const rotated = elements.find((el) => el.id === g.id);
      onCommitElements(elements, rotated ? [rotated] : undefined, g.prevElements);
      return;
    }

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

      // Single-click on port (< 8px): toggle or complete two-step click-to-connect (SC 2.5.7)
      if (dragDist < 8) {
        if (pendingConnect && pendingConnect.fromId !== g.fromId) {
          completeTwoStepConnect(pendingConnect.fromId, pendingConnect.fromPort, sourceEl, g.fromPort);
        } else if (
          pendingConnect &&
          pendingConnect.fromId === g.fromId &&
          pendingConnect.fromPort === g.fromPort
        ) {
          onCancelConnect?.();
        } else if (onStartConnect) {
          onStartConnect(g.fromId, g.fromPort);
        } else {
          quickBranchFromPort(g.fromId, g.fromPort);
        }
        return;
      }

      // Quick-Branch: drag into empty space (>= 42px)
      if (dragDist >= 42) {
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
      if (liveStrokePathRef.current) {
        liveStrokePathRef.current.setAttribute('d', '');
      }
      if (g.points.length === 0) return;
      const finalPoints = settings.strokeSimplification
        ? simplifyPoints(g.points, 2.8)
        : g.points;
      const box = getBoundingBoxFromPoints(finalPoints);
      const committed: PenElement = {
        id: g.id,
        type: 'pen',
        ...box,
        color: g.color,
        strokeWidth: g.strokeWidth,
        isHighlighter: g.isHighlighter,
        points: finalPoints,
        zIndex: maxZ + 1,
        createdBy: profile.name,
        updatedAt: Date.now(),
      };
      if (magicInkEnabled && !g.isHighlighter) {
        const recognized = convertPenToRecognizedShape(committed);
        if (recognized) {
          onCommitElements([...elementsRef.current, recognized], [recognized]);
          onSelectIds([recognized.id]);
          onNotify(`Magic Ink converted stroke → ${recognized.shape}`);
          return;
        }
      }
      onCommitElements([...elementsRef.current, committed], [committed]);
      return;
    }

    if (g.kind === 'create-box') {
      let committed: CanvasElement | undefined;
      const next = elements.map((el) => {
        if (el.id !== g.id) return el;
        if (el.width < 44 && el.height < 44) {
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
      onCommitElements(next, committed ? [committed] : undefined, g.prevElements);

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

      onCommitElements(finalElements, Array.from(changedMap.values()), g.prevElements);
      return;
    }

    if (g.kind === 'resize') {
      const resized = elements.find((el) => el.id === g.id);
      const prevSnap = elements.map((el) => (el.id === g.id ? g.initialEl : el));
      onCommitElements(elements, resized ? [resized] : undefined, prevSnap);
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
      : activeTool === 'laser'
      ? 'cursor-none'
      : 'cursor-crosshair';

  const spacing = (customization.gridSpacing || 24) * viewport.zoom;
  const dotColor = activeTheme.gridDotColor;
  const gridOpacity = customization.gridOpacity ?? 0.16;

  const gridStyle: React.CSSProperties | undefined = useMemo(() => {
    if (!settings.canvasGrid || customization.gridPattern === 'blank') return undefined;
    const step = Math.max(8, spacing);
    const pos = `${viewport.x}px ${viewport.y}px`;
    const lineColor = effectiveDark
      ? `rgba(255,255,255,${(gridOpacity * 0.55).toFixed(2)})`
      : `rgba(15,23,42,${(gridOpacity * 0.55).toFixed(2)})`;

    switch (customization.gridPattern) {
      case 'graph':
        return {
          backgroundImage: `linear-gradient(to right, ${lineColor} 1px, transparent 1px), linear-gradient(to bottom, ${lineColor} 1px, transparent 1px)`,
          backgroundSize: `${step}px ${step}px`,
          backgroundPosition: pos,
        };
      case 'isometric':
        return {
          backgroundImage: `linear-gradient(30deg, ${lineColor} 1px, transparent 1px), linear-gradient(150deg, ${lineColor} 1px, transparent 1px)`,
          backgroundSize: `${step}px ${Math.round(step * 1.732)}px`,
          backgroundPosition: pos,
        };
      case 'ruled':
        return {
          backgroundImage: `linear-gradient(to bottom, ${lineColor} 1px, transparent 1px)`,
          backgroundSize: `${step}px ${step}px`,
          backgroundPosition: pos,
        };
      case 'dots':
      default:
        return {
          backgroundImage: `radial-gradient(${dotColor} 1.3px, transparent 1.3px)`,
          backgroundSize: `${step}px ${step}px`,
          backgroundPosition: pos,
        };
    }
  }, [
    settings.canvasGrid,
    customization.gridPattern,
    spacing,
    viewport.x,
    viewport.y,
    effectiveDark,
    gridOpacity,
    dotColor,
  ]);

  const liveSingleElement = useCallback(
    (id: string, updater: (el: CanvasElement) => CanvasElement) => {
      if (!editStartElementsRef.current) {
        editStartElementsRef.current = elementsRef.current;
      }
      let updated: CanvasElement | undefined;
      const next = elementsRef.current.map((el) => {
        if (el.id !== id) return el;
        updated = updater(el);
        return updated;
      });
      onLiveMutateElements(next, updated);
    },
    [onLiveMutateElements]
  );

  const commitElementNow = useCallback(
    (id: string) => {
      const prevSnap = editStartElementsRef.current;
      editStartElementsRef.current = null;
      if (!prevSnap) return;
      const el = elementsRef.current.find((item) => item.id === id);
      onCommitElements(elementsRef.current, el ? [el] : undefined, prevSnap);
    },
    [onCommitElements]
  );

  const handleResizeKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, el: CanvasElement, handle: ResizeHandle) => {
      if (el.locked) return;
      if (
        e.key !== 'ArrowLeft' &&
        e.key !== 'ArrowRight' &&
        e.key !== 'ArrowUp' &&
        e.key !== 'ArrowDown'
      ) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      const step = e.shiftKey ? 24 : settings.snapToGrid ? 16 : 8;
      const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
      const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;

      let nx = el.x;
      let ny = el.y;
      let nw = el.width;
      let nh = el.height;
      const minW = el.type === 'widget' ? 250 : 36;
      const minH = el.type === 'widget' ? 210 : 32;

      if (handle.includes('e')) nw = Math.max(minW, Math.round(el.width + dx));
      if (handle.includes('s')) nh = Math.max(minH, Math.round(el.height + dy));
      if (handle.includes('w')) {
        const candidateW = Math.max(minW, Math.round(el.width - dx));
        nx = Math.round(el.x + (el.width - candidateW));
        nw = candidateW;
      }
      if (handle.includes('n')) {
        const candidateH = Math.max(minH, Math.round(el.height - dy));
        ny = Math.round(el.y + (el.height - candidateH));
        nh = candidateH;
      }

      if (nx === el.x && ny === el.y && nw === el.width && nh === el.height) return;
      let updated: CanvasElement | undefined;
      const next = elementsRef.current.map((item) => {
        if (item.id !== el.id) return item;
        if (item.type === 'pen') {
          const sx = nw / Math.max(1, item.width);
          const sy = nh / Math.max(1, item.height);
          updated = {
            ...item,
            x: nx,
            y: ny,
            width: nw,
            height: nh,
            points: item.points.map((pt) => ({
              ...pt,
              x: nx + (pt.x - item.x) * sx,
              y: ny + (pt.y - item.y) * sy,
            })),
            updatedAt: Date.now(),
          };
          return updated;
        }
        updated = { ...item, x: nx, y: ny, width: nw, height: nh, updatedAt: Date.now() };
        return updated;
      });
      onCommitElements(next, updated ? [updated] : undefined, elementsRef.current);
    },
    [onCommitElements, settings.snapToGrid]
  );

  const handleRotateKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, el: CanvasElement) => {
      if (el.locked) return;
      let nextRot: number | null = null;
      const step = e.shiftKey ? 15 : 5;
      const cur = el.rotation ?? 0;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        const raw = cur + step;
        nextRot = Math.round((((raw + 180) % 360) + 360) % 360 - 180);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        const raw = cur - step;
        nextRot = Math.round((((raw + 180) % 360) + 360) % 360 - 180);
      } else if (e.key === '0' || e.key === 'Home') {
        nextRot = 0;
      }
      if (nextRot === null) return;
      e.preventDefault();
      e.stopPropagation();
      let updated: CanvasElement | undefined;
      const next = elementsRef.current.map((item) => {
        if (item.id !== el.id) return item;
        updated = { ...item, rotation: nextRot!, updatedAt: Date.now() };
        return updated;
      });
      onCommitElements(next, updated ? [updated] : undefined, elementsRef.current);
    },
    [onCommitElements]
  );

  const handleStageKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.target !== e.currentTarget) return;
      if (e.key === 'Enter' || e.key === ' ') {
        const rect = containerRef.current?.getBoundingClientRect();
        const cx = (rect && rect.width > 0 ? rect.width : stageSize.w) / 2;
        const cy = (rect && rect.height > 0 ? rect.height : stageSize.h) / 2;
        const centerWorld = {
          x: (cx - viewport.x) / viewport.zoom,
          y: (cy - viewport.y) / viewport.zoom,
        };
        if (placeActiveToolAtWorld(centerWorld)) {
          e.preventDefault();
          return;
        }
        if (effectiveFocusId) {
          e.preventDefault();
          focusCanvasItem(effectiveFocusId);
        }
        return;
      }
      if (
        (e.key === 'ArrowRight' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowUp') &&
        effectiveFocusId
      ) {
        e.preventDefault();
        focusCanvasItem(effectiveFocusId);
      }
    },
    [effectiveFocusId, focusCanvasItem, placeActiveToolAtWorld, stageSize, viewport]
  );

  const handleCanvasItemKeyDown = useCallback(
    (e: React.KeyboardEvent, el: CanvasElement) => {
      if (e.target !== e.currentTarget) return;

      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        if (pendingConnect && isConnectableElement(el) && el.id !== pendingConnect.fromId) {
          completeTwoStepConnect(pendingConnect.fromId, pendingConnect.fromPort, el);
          return;
        }
        if (e.shiftKey) {
          const exists = selectedIds.includes(el.id);
          const nextIds = exists
            ? selectedIds.filter((id) => id !== el.id)
            : expandSelectionWithGroups(elements, [...selectedIds, el.id]);
          onSelectIds(nextIds);
          return;
        }
        const alreadySelected = selectedIds.includes(el.id);
        if (
          alreadySelected &&
          e.key === 'Enter' &&
          !el.locked &&
          (el.type === 'sticky' ||
            el.type === 'shape' ||
            el.type === 'frame' ||
            el.type === 'connector')
        ) {
          setEditingId(el.id);
          return;
        }
        onSelectIds(expandSelectionWithGroups(elements, [el.id]));
        return;
      }

      if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
        e.preventDefault();
        e.stopPropagation();
        if (!selectedIds.includes(el.id)) {
          onSelectIds(expandSelectionWithGroups(elements, [el.id]));
        }
        const rect = (e.currentTarget as Element).getBoundingClientRect();
        onOpenContextMenu(rect.left + rect.width / 2, rect.top + rect.height / 2, el.id);
        return;
      }

      if (e.key === 'Home' && visibleFocusableIds.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        focusCanvasItem(visibleFocusableIds[0]);
        return;
      }
      if (e.key === 'End' && visibleFocusableIds.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        focusCanvasItem(visibleFocusableIds[visibleFocusableIds.length - 1]);
        return;
      }

      const isForward = e.key === 'ArrowRight' || e.key === 'ArrowDown' || (e.key === ']' && !e.shiftKey && selectedIds.length === 0);
      const isBackward = e.key === 'ArrowLeft' || e.key === 'ArrowUp' || (e.key === '[' && !e.shiftKey && selectedIds.length === 0);
      if ((isForward || isBackward) && visibleFocusableIds.length > 1) {
        const isSelected = selectedIds.includes(el.id);
        // Move roving focus if item is not selected or Alt is held; otherwise let App.tsx nudge selected items
        if (!isSelected || e.altKey || e.key === '[' || e.key === ']') {
          e.preventDefault();
          e.stopPropagation();
          const idx = visibleFocusableIds.indexOf(el.id);
          if (idx !== -1) {
            const nextIdx =
              (idx + (isForward ? 1 : -1) + visibleFocusableIds.length) %
              visibleFocusableIds.length;
            focusCanvasItem(visibleFocusableIds[nextIdx]);
          }
        }
      }
    },
    [
      completeTwoStepConnect,
      elements,
      focusCanvasItem,
      onOpenContextMenu,
      onSelectIds,
      pendingConnect,
      selectedIds,
      visibleFocusableIds,
    ]
  );

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      role="region"
      aria-label="Interactive whiteboard canvas"
      data-canvas-stage="true"
      onKeyDown={handleStageKeyDown}
      onFocusCapture={() => {
        isFocusInsideStageRef.current = true;
      }}
      onBlurCapture={(e) => {
        if (e.relatedTarget && !containerRef.current?.contains(e.relatedTarget as Node)) {
          isFocusInsideStageRef.current = false;
        }
      }}
      onPointerDown={handleStagePointerDown}
      onPointerMove={handleStagePointerMove}
      onPointerUp={handleStagePointerUp}
      onPointerCancel={handleStagePointerUp}
      onPointerLeave={() => {
        if (ownCursorRef.current) ownCursorRef.current.style.opacity = '0';
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        const world = screenToWorld(e.clientX, e.clientY);
        const hit = [...visibleNodeElements]
          .reverse()
          .find(
            (el) =>
              world.x >= el.x &&
              world.x <= el.x + el.width &&
              world.y >= el.y &&
              world.y <= el.y + el.height
          );
        if (hit && !selectedIds.includes(hit.id)) {
          onSelectIds(expandSelectionWithGroups(elements, [hit.id]));
        }
        onOpenContextMenu(e.clientX, e.clientY, hit?.id);
      }}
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
      className={`relative w-full h-full overflow-hidden touch-none ${cursorStyle} transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-indigo-500 focus-visible:-outline-offset-2`}
      style={{
        backgroundColor: activeTheme.canvasBg,
        color: activeTheme.textColor,
        ...gridStyle,
      }}
    >
      <CanvasRulers
        visible={customization.showRulers}
        viewport={viewport}
        stageWidth={stageSize.w}
        stageHeight={stageSize.h}
        darkMode={effectiveDark}
        accentColor={customization.accentColor}
        hairlineXRef={hairlineXRef}
        hairlineYRef={hairlineYRef}
      />
      {/* Infinite World Transform Stage */}
      <div
        ref={worldStageRef}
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

            const curve = computeConnectorCurve(
              fromEl,
              toEl,
              conn.fromPort,
              conn.toPort,
              conn.routing || 'curved'
            );
            const isSelected = selectedIds.includes(conn.id);
            const isFocused = focusedConnectorId === conn.id;
            const sw = conn.strokeWidth || 2.4;
            const startCap = conn.startCap || 'dot';
            const endCap = conn.endCap || 'arrow';
            const connLabel = `Connector from ${getAccessibleElementName(fromEl)} to ${getAccessibleElementName(toEl)}${conn.label ? ` (${conn.label})` : ''}`;

            return (
              <g key={conn.id} className="pointer-events-auto">
                {/* Wide invisible hit target for effortless clicking & keyboard roving focus */}
                <path
                  ref={(node) => registerFocusableRef(conn.id, node)}
                  d={curve.path}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={18}
                  role="button"
                  tabIndex={effectiveFocusId === conn.id ? 0 : -1}
                  aria-label={connLabel}
                  aria-pressed={isSelected}
                  data-element-id={conn.id}
                  className="cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)]"
                  onFocus={() => {
                    setActiveFocusId(conn.id);
                    setFocusedConnectorId(conn.id);
                  }}
                  onBlur={() => setFocusedConnectorId((cur) => (cur === conn.id ? null : cur))}
                  onKeyDown={(e) => handleCanvasItemKeyDown(e, conn)}
                  onPointerDown={(e) => {
                    if (spacePressed || activeTool === 'hand' || e.button === 1) return;
                    if (e.button !== 0) return;
                    e.stopPropagation();
                    if (activeTool === 'eraser') {
                      if (conn.locked) {
                        onNotify('Element is locked — unlock before deleting');
                        return;
                      }
                      onDeleteIds([conn.id]);
                      return;
                    }
                    if (activeTool === 'eyedropper') {
                      onSampleStyle(conn);
                      onSelectTool('select');
                      return;
                    }
                    onSelectIds([conn.id]);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (!conn.locked) setEditingId(conn.id);
                  }}
                />

                {/* Selection or focus glow halo */}
                {(isSelected || isFocused) && (
                  <path
                    d={curve.path}
                    fill="none"
                    stroke="#6366f1"
                    strokeWidth={sw + (isFocused ? 7 : 5)}
                    strokeOpacity={isFocused ? 0.42 : 0.22}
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

                {/* Source anchor cap */}
                {startCap === 'dot' && (
                  <circle
                    cx={curve.start.x}
                    cy={curve.start.y}
                    r={3.6}
                    fill="#ffffff"
                    stroke={conn.color}
                    strokeWidth={2}
                    className="pointer-events-none"
                  />
                )}
                {startCap === 'arrow' && (
                  <circle
                    cx={curve.start.x}
                    cy={curve.start.y}
                    r={4.2}
                    fill={conn.color}
                    className="pointer-events-none"
                  />
                )}

                {/* Target end cap */}
                {endCap === 'arrow' && (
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
                )}
                {endCap === 'diamond' && (
                  <g
                    transform={`translate(${curve.end.x}, ${curve.end.y}) rotate(${curve.endAngleDeg})`}
                    className="pointer-events-none"
                  >
                    <polygon points="0,0 -8,-5 -16,0 -8,5" fill={conn.color} />
                  </g>
                )}
                {endCap === 'dot' && (
                  <circle
                    cx={curve.end.x}
                    cy={curve.end.y}
                    r={4.5}
                    fill={conn.color}
                    className="pointer-events-none"
                  />
                )}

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
                            liveSingleElement(conn.id, (prev) =>
                              prev.type === 'connector'
                                ? { ...prev, label: e.target.value, updatedAt: Date.now() }
                                : prev
                            )
                          }
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === 'Enter' || e.key === 'Escape') {
                              commitElementNow(conn.id);
                              setEditingId(null);
                            }
                          }}
                          onBlur={() => {
                            commitElementNow(conn.id);
                            setEditingId(null);
                          }}
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] text-center w-28 ${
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
          const isSnapTarget = wireDraft?.snappedTarget?.element.id === el.id;
          const connectable = isConnectableElement(el);
          const isConnectTargetCandidate =
            Boolean(pendingConnect) && connectable && pendingConnect?.fromId !== el.id;
          const peerSelecting = peers.find((p) => p.selectedIds?.includes(el.id));
          const forceShowPorts =
            isSelected ||
            activeTool === 'connector' ||
            isSnapTarget ||
            Boolean(pendingConnect);
          const accessibleName = getAccessibleElementName(el);

          return (
            <div
              key={el.id}
              ref={(node) => registerFocusableRef(el.id, node)}
              role="group"
              aria-roledescription="canvas element"
              aria-label={accessibleName}
              data-element-id={el.id}
              tabIndex={effectiveFocusId === el.id ? 0 : -1}
              onFocus={(e) => {
                if (e.target === e.currentTarget) setActiveFocusId(el.id);
              }}
              onKeyDown={(e) => handleCanvasItemKeyDown(e, el)}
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
                opacity: typeof el.opacity === 'number' ? el.opacity : 1,
                zIndex:
                  el.type === 'frame'
                    ? 1
                    : el.type === 'swimlane'
                    ? 2
                    : el.type === 'comment-pin'
                    ? el.zIndex + 60
                    : el.zIndex + 10,
                transform:
                  (el.rotation || (settings.sketchyHandDrawn && el.type === 'sticky'))
                    ? `rotate(${
                        el.rotation ??
                        ((el.id.charCodeAt(el.id.length - 1) % 5) - 2) * 0.7
                      }deg)`
                    : undefined,
                boxShadow:
                  el.type !== 'pen' && el.type !== 'frame' && el.type !== 'comment-pin'
                    ? getShadowPresetCss(el.shadowPreset, settings.dropShadows, customization.accentColor)
                    : undefined,
              }}
              className={`group select-none rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
                isConnectTargetCandidate ? 'ring-2 ring-emerald-500/60 ring-offset-2 cursor-crosshair' : ''
              }`}
            >
              <ErrorBoundary variant="element" resetKey={el.updatedAt}>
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
                          liveSingleElement(el.id, (prev) =>
                            prev.type === 'frame'
                              ? { ...prev, title: ev.target.value, updatedAt: Date.now() }
                              : prev
                          )
                        }
                        onKeyDown={(ev) => {
                          ev.stopPropagation();
                          if (ev.key === 'Enter' || ev.key === 'Escape') {
                            commitElementNow(el.id);
                            setEditingId(null);
                          }
                        }}
                        onBlur={() => {
                          commitElementNow(el.id);
                          setEditingId(null);
                        }}
                        className="bg-transparent focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] text-xs font-semibold w-48"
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
                      borderRadius: el.cornerRadius ?? 16,
                      boxShadow: settings.dropShadows
                        ? undefined
                        : 'inset 0 0 0 1px rgba(0,0,0,0.08)',
                      border: `1.5px ${el.borderStyle || 'solid'} rgba(0,0,0,0.09)`,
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
                          liveSingleElement(el.id, (prev) =>
                            prev.type === 'sticky'
                              ? { ...prev, text: e.target.value, updatedAt: Date.now() }
                              : prev
                          )
                        }
                        onBlur={() => {
                          commitElementNow(el.id);
                          setEditingId(null);
                        }}
                        className="w-full h-full bg-transparent resize-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] leading-relaxed"
                        style={{
                          fontSize: `${el.fontSize || (settings.sketchyHandDrawn ? 21 : 14)}px`,
                          fontWeight: 500,
                        }}
                      />
                    ) : (
                      <div
                        className="w-full flex-1 whitespace-pre-wrap break-words overflow-hidden leading-relaxed"
                        style={{
                          fontSize: `${el.fontSize || (settings.sketchyHandDrawn ? 21 : 14)}px`,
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
                            rx={el.cornerRadius ?? 6}
                            fill={filled ? el.color : 'transparent'}
                            stroke={el.color}
                            strokeWidth={sw}
                            strokeDasharray={
                              el.borderStyle === 'dashed'
                                ? '8 5'
                                : el.borderStyle === 'dotted'
                                ? '2 4'
                                : undefined
                            }
                          />
                        )}
                        {el.shape === 'rounded' && (
                          <rect
                            x={sw / 2}
                            y={sw / 2}
                            width={Math.max(2, el.width - sw)}
                            height={Math.max(2, el.height - sw)}
                            rx={el.cornerRadius ?? 18}
                            fill={filled ? el.color : 'transparent'}
                            stroke={el.color}
                            strokeWidth={sw}
                            strokeDasharray={
                              el.borderStyle === 'dashed'
                                ? '8 5'
                                : el.borderStyle === 'dotted'
                                ? '2 4'
                                : undefined
                            }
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
                              liveSingleElement(el.id, (prev) =>
                                prev.type === 'shape'
                                  ? { ...prev, text: e.target.value, updatedAt: Date.now() }
                                  : prev
                              )
                            }
                            onBlur={() => {
                              commitElementNow(el.id);
                              setEditingId(null);
                            }}
                            className="w-full bg-transparent text-center resize-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] font-semibold"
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
                    onUpdateData={(wid, patch) => {
                      if (el.locked) return;
                      updateSingleElement(wid, (prev) =>
                        prev.type === 'widget' && !prev.locked
                          ? {
                              ...prev,
                              data: { ...prev.data, ...patch },
                              updatedAt: Date.now(),
                            }
                          : prev
                      );
                    }}
                    onLiveUpdateData={(wid, patch) => {
                      if (el.locked) return;
                      liveSingleElement(wid, (prev) =>
                        prev.type === 'widget' && !prev.locked
                          ? {
                              ...prev,
                              data: { ...prev.data, ...patch },
                              updatedAt: Date.now(),
                            }
                          : prev
                      );
                    }}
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
                      const safeColumns =
                        Array.isArray(el.columns) && el.columns.length > 0
                          ? el.columns
                          : ['Todo', 'Doing', 'Done'];
                      const colCount = Math.max(1, safeColumns.length);
                      const colW = (el.width - 32) / colCount;
                      const card: StickyElement = {
                        id: `sticky-lane-${Date.now()}`,
                        type: 'sticky',
                        x: Math.round(el.x + 20 + colIdx * colW),
                        y: Math.round(el.y + 92),
                        width: Math.max(150, Math.round(colW - 20)),
                        height: 135,
                        color: colIdx % 2 === 0 ? '#fde047' : '#93c5fd',
                        text: `New ${safeColumns[colIdx] || 'Task'} card`,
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
                  darkMode={effectiveDark}
                  currentAuthor={profile.name}
                  currentColor={profile.color}
                  onUpdate={(nextPin) => updateSingleElement(el.id, () => nextPin)}
                />
              )}

              {/* 10. Mind-Map Tree Node */}
              {el.type === 'mindmap' && (
                <MindMapNodeCard
                  element={el}
                  darkMode={effectiveDark}
                  isEditing={editingId === el.id}
                  onStartEdit={() => {
                    if (!el.locked) setEditingId(el.id);
                  }}
                  onStopEdit={() => {
                    commitElementNow(el.id);
                    setEditingId(null);
                  }}
                  onChangeText={(txt) =>
                    liveSingleElement(el.id, (prev) =>
                      prev.type === 'mindmap' ? { ...prev, text: txt, updatedAt: Date.now() } : prev
                    )
                  }
                  onAddChild={() => {
                    const { node, connector } = createMindMapChild(el, elements, maxZ);
                    onCommitElements([...elements, connector, node], [connector, node]);
                    onSelectIds([node.id]);
                    setEditingId(node.id);
                  }}
                  onTidyTree={() => {
                    const { nextElements, updatedNodes } = tidyMindMapTree(el.id, elements);
                    if (updatedNodes.length > 0) {
                      onCommitElements(nextElements, updatedNodes);
                      onNotify(`Tidied ${updatedNodes.length} mind-map nodes`);
                    }
                  }}
                />
              )}

              {/* 11. Syntax-Highlighted Code Block Card */}
              {el.type === 'code-block' && (
                <CodeBlockCard
                  element={el}
                  darkMode={effectiveDark}
                  onChange={(patch) =>
                    updateSingleElement(el.id, (prev) =>
                      prev.type === 'code-block'
                        ? { ...prev, ...patch, updatedAt: Date.now() }
                        : prev
                    )
                  }
                />
              )}

              {/* 12. Web Embed & Bookmark Card */}
              {el.type === 'embed-card' && (
                <EmbedCard
                  element={el}
                  darkMode={effectiveDark}
                  onChange={(patch) =>
                    updateSingleElement(el.id, (prev) =>
                      prev.type === 'embed-card'
                        ? { ...prev, ...patch, updatedAt: Date.now() }
                        : prev
                    )
                  }
                />
              )}

              {/* 13. Vector Stamp & Reaction Badge */}
              {el.type === 'stamp' && <StampBadgeCard element={el} />}
              </ErrorBoundary>

              {/* Lock Indicator Pill */}
              {el.locked && (
                <div className="absolute -top-3 -right-2 w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center shadow-sm pointer-events-none z-30">
                  <Lock className="w-2.5 h-2.5" />
                </div>
              )}

              {/* Magnetic Snap Target Ring */}
              {isSnapTarget && (
                <div className="absolute -inset-2 rounded-2xl border-2 border-emerald-500 bg-emerald-500/5 pointer-events-none animate-pulse" />
              )}

              {/* 4-Side Magnetic Sticky/Shape Connection Ports (pure CSS hover, zero React re-renders) */}
              {connectable &&
                ANCHOR_SIDES.map((side) => {
                  const posMap: Record<AnchorSide, string> = {
                    top: '-top-3.5 left-1/2 -translate-x-1/2',
                    right: 'top-1/2 -right-3.5 -translate-y-1/2',
                    bottom: '-bottom-3.5 left-1/2 -translate-x-1/2',
                    left: 'top-1/2 -left-3.5 -translate-y-1/2',
                  };
                  const isSnappedPort =
                    isSnapTarget && wireDraft?.snappedTarget?.port === side;
                  const isPendingSourcePort =
                    pendingConnect?.fromId === el.id && pendingConnect?.fromPort === side;
                  return (
                    <button
                      key={side}
                      type="button"
                      tabIndex={forceShowPorts ? 0 : -1}
                      aria-label={
                        pendingConnect && pendingConnect.fromId !== el.id
                          ? `Connect to ${side} port of ${accessibleName}`
                          : `Connect from ${side} port of ${accessibleName}`
                      }
                      aria-pressed={isPendingSourcePort}
                      title="Drag to connect, or click/Enter to start two-step connection"
                      onPointerDown={(ev) => startPortWire(ev, el, side)}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        // Keyboard activation (detail === 0); pointer clicks are handled in pointerUp
                        if (ev.detail !== 0) return;
                        if (pendingConnect && pendingConnect.fromId !== el.id) {
                          completeTwoStepConnect(pendingConnect.fromId, pendingConnect.fromPort, el, side);
                        } else if (isPendingSourcePort) {
                          onCancelConnect?.();
                        } else if (onStartConnect) {
                          onStartConnect(el.id, side);
                        } else {
                          quickBranchFromPort(el.id, side);
                        }
                      }}
                      className={`absolute w-4 h-4 rounded-full flex items-center justify-center transition-all z-30 focus-visible:opacity-100 focus-visible:pointer-events-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:scale-125 ${posMap[side]} ${
                        forceShowPorts
                          ? 'opacity-100 pointer-events-auto'
                          : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto'
                      } ${
                        isSnappedPort || isPendingSourcePort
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

              {/* Selection Frame, Rotation Handle & 8-Way Resize Handles */}
              {isSelected && el.type !== 'comment-pin' && (
                <div className="absolute -inset-1.5 rounded-2xl border-[1.5px] border-indigo-500 pointer-events-none">
                  {/* Top Rotation Handle */}
                  {selectedIds.length === 1 && !el.locked && (
                    <button
                      type="button"
                      aria-label={`Rotate ${accessibleName} (${Math.round(el.rotation ?? 0)}°)`}
                      onPointerDown={(ev) => handleRotatePointerDown(ev, el)}
                      onKeyDown={(ev) => handleRotateKeyDown(ev, el)}
                      title="Drag or use Arrow keys to rotate (Shift for 15° snap, 0 to reset)"
                      className="pointer-events-auto absolute -top-7 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-white border-2 border-indigo-600 text-indigo-600 flex items-center justify-center shadow-xs cursor-grab hover:scale-115 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:scale-125 transition-transform"
                    >
                      <RotateCw className="w-2.5 h-2.5" />
                    </button>
                  )}

                  {!el.locked &&
                    (['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as ResizeHandle[]).map(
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
                          <button
                            key={h}
                            type="button"
                            aria-label={`Resize ${RESIZE_HANDLE_LABELS[h]} of ${accessibleName}`}
                            title={`Drag or use Arrow keys to resize ${RESIZE_HANDLE_LABELS[h]} (Shift for larger step)`}
                            onPointerDown={(ev) => handleResizePointerDown(ev, el, h)}
                            onKeyDown={(ev) => handleResizeKeyDown(ev, el, h)}
                            className={`pointer-events-auto absolute w-3 h-3 rounded-full bg-white border-2 border-indigo-600 shadow-xs hover:scale-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:scale-135 transition-transform ${posCls[h]}`}
                          />
                        );
                      }
                    )}

                  {activeRotateBadge?.id === el.id ? (
                    <div className="absolute -bottom-7 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-md bg-violet-600 text-white text-[10px] font-mono whitespace-nowrap shadow-xs">
                      {activeRotateBadge.deg}°
                    </div>
                  ) : (
                    (activeResizeBadge?.id === el.id || selectedIds.length === 1) && (
                      <div className="absolute -bottom-7 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] font-mono whitespace-nowrap shadow-xs">
                        {Math.round(el.width)} × {Math.round(el.height)}
                        {el.rotation ? ` · ${el.rotation}°` : ''}
                      </div>
                    )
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

        {/* Direct-DOM Live Freehand Stroke Overlay (zero React renders during draw) */}
        <svg className="absolute top-0 left-0 overflow-visible pointer-events-none z-[10000]">
          <path
            ref={liveStrokePathRef}
            d=""
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        {/* Ephemeral Laser Pointer Trail */}
        {laserPoints.length >= 2 && (
          <svg className="absolute top-0 left-0 overflow-visible pointer-events-none z-[10001]">
            <path
              d={pointsToSmoothSvgPath(laserPoints, 0, 0)}
              fill="none"
              stroke="#f43f5e"
              strokeWidth={10 / Math.max(0.4, viewport.zoom)}
              strokeOpacity={0.28}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={pointsToSmoothSvgPath(laserPoints, 0, 0)}
              fill="none"
              stroke="#fb7185"
              strokeWidth={4 / Math.max(0.4, viewport.zoom)}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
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
                {typeof peer.name === 'string' ? peer.name : 'Peer'}
              </div>
              {typeof peer.chatText === 'string' && peer.chatText.length > 0 && (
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

      {/* Design Redline Spacing Overlay (Alt+M) */}
      {redlineMode && selectedIds.length > 0 && (() => {
        const selEls = elements.filter((e) => selectedIds.includes(e.id) && e.type !== 'connector');
        const primary = selEls[0];
        if (!primary) return null;
        const lines = computeRedlineMeasurements(selEls, visibleNodeElements);
        return (
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none z-[25] overflow-visible"
            aria-hidden="true"
          >
            {/* Primary Dimension Pill */}
            <g
              transform={`translate(${(primary.x + primary.width / 2) * viewport.zoom + viewport.x}, ${
                primary.y * viewport.zoom + viewport.y - 16
              })`}
            >
              <rect x={-38} y={-11} width={76} height={20} rx={6} fill="#ec4899" />
              <text
                textAnchor="middle"
                y={3}
                fill="#ffffff"
                fontSize={10}
                fontFamily="monospace"
                fontWeight="700"
              >
                {Math.round(primary.width)}×{Math.round(primary.height)}
              </text>
            </g>
            {lines.map((m) => {
              const sx1 = m.x1 * viewport.zoom + viewport.x;
              const sy1 = m.y1 * viewport.zoom + viewport.y;
              const sx2 = m.x2 * viewport.zoom + viewport.x;
              const sy2 = m.y2 * viewport.zoom + viewport.y;
              const mx = (sx1 + sx2) / 2;
              const my = (sy1 + sy2) / 2;
              return (
                <g key={m.id}>
                  <line
                    x1={sx1}
                    y1={sy1}
                    x2={sx2}
                    y2={sy2}
                    stroke="#ec4899"
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                  />
                  <rect x={mx - 20} y={my - 9} width={40} height={18} rx={5} fill="#ec4899" />
                  <text
                    x={mx}
                    y={my + 3}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize={9}
                    fontFamily="monospace"
                    fontWeight="700"
                  >
                    {m.distancePx}px
                  </text>
                </g>
              );
            })}
          </svg>
        );
      })()}

      {/* Spatial Presentation Spotlight Dimmer (Alt+S) */}
      {spotlightMode && selectedIds.length > 0 && (() => {
        const selEls = elements.filter((e) => selectedIds.includes(e.id) && e.type !== 'connector');
        if (selEls.length === 0) return null;
        const pad = 18;
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (const el of selEls) {
          minX = Math.min(minX, el.x * viewport.zoom + viewport.x);
          minY = Math.min(minY, el.y * viewport.zoom + viewport.y);
          maxX = Math.max(maxX, (el.x + el.width) * viewport.zoom + viewport.x);
          maxY = Math.max(maxY, (el.y + el.height) * viewport.zoom + viewport.y);
        }
        const holeX = minX - pad;
        const holeY = minY - pad;
        const holeW = Math.max(40, maxX - minX + pad * 2);
        const holeH = Math.max(40, maxY - minY + pad * 2);
        return (
          <svg
            className="fixed inset-0 w-screen h-screen pointer-events-none z-[24]"
            aria-hidden="true"
          >
            <defs>
              <mask id="atelier-spotlight-mask">
                <rect x="0" y="0" width="100%" height="100%" fill="white" />
                <rect x={holeX} y={holeY} width={holeW} height={holeH} rx={20} fill="black" />
              </mask>
            </defs>
            <rect
              x="0"
              y="0"
              width="100%"
              height="100%"
              fill="rgba(9, 9, 11, 0.58)"
              mask="url(#atelier-spotlight-mask)"
            />
            <rect
              x={holeX}
              y={holeY}
              width={holeW}
              height={holeH}
              rx={20}
              fill="none"
              stroke="#6366f1"
              strokeWidth={2}
              strokeOpacity={0.85}
            />
          </svg>
        );
      })()}

      {/* Two-Step Connect Mode Banner (SC 2.1.1 / SC 2.5.7) */}
      {pendingConnect && (() => {
        const sourceEl = elementsById.get(pendingConnect.fromId);
        if (!sourceEl) return null;
        return (
          <div
            role="status"
            aria-live="polite"
            onPointerDown={(e) => e.stopPropagation()}
            className={`fixed top-20 left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 rounded-2xl border shadow-xl backdrop-blur-md flex items-center gap-2.5 text-xs ${
              effectiveDark
                ? 'bg-zinc-900/95 border-emerald-500/50 text-zinc-100'
                : 'bg-white/95 border-emerald-500/50 text-zinc-900'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span className="font-medium">
              Connecting from <strong>{getAccessibleElementName(sourceEl)}</strong> ({pendingConnect.fromPort}) — click or press Enter on a target element
            </span>
            <button
              type="button"
              onClick={() => quickBranchFromPort(pendingConnect.fromId, pendingConnect.fromPort)}
              className="px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold shrink-0"
            >
              + Branch Note
            </button>
            <button
              type="button"
              onClick={() => onCancelConnect?.()}
              className={`px-2 py-1 rounded-lg border text-[11px] font-semibold shrink-0 ${
                effectiveDark
                  ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-300'
                  : 'border-zinc-200 hover:bg-zinc-100 text-zinc-700'
              }`}
            >
              Cancel (Esc)
            </button>
          </div>
        );
      })()}

      {/* Own Named Cursor Badge & Slash (/) Chat Input Overlay (hidden in Solo Mode) */}
      {(!customization.soloMode &&
        (settings.showOwnNamedCursor || isTypingCursorChat || cursorChatText)) && (
        <div
          ref={ownCursorRef}
          className="fixed top-0 left-0 z-30 pointer-events-none opacity-0"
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
                  className="bg-transparent focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] placeholder:text-white/70 text-white w-full"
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
});
