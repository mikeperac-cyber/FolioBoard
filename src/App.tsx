import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Maximize2,
  Presentation,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AIAuthSession,
  AIProviderId,
  AIProvidersVault,
  AIProviderUserConfig,
  AnchorSide,
  BoardSnapshot,
  BoardTemplate,
  CameraBookmark,
  CanvasBranch,
  CanvasElement,
  ConnectorElement,
  CopiedElementStyle,
  FeatureSettingKey,
  FeatureSettings,
  FrameElement,
  ImageElement,
  MindMapNodeElement,
  RemotePeer,
  StampKind,
  StickyElement,
  StudioCustomizationConfig,
  StudioThemeId,
  TimelineKeyframe,
  ToolType,
  UserProfile,
  Viewport,
  WidgetElement,
  WidgetKind,
  WorkspaceBoardMeta,
  WorkspaceFolder,
} from './types/whiteboard';
import {
  DEFAULT_FEATURE_SETTINGS,
  DESIGN_PALETTE,
} from './data/settingsRegistry';
import { AI_PROVIDERS, createInitialAIVault, isProviderReady } from './data/aiProviders';
import { DESIGNER_WIDGETS } from './data/widgetsRegistry';
import {
  computeConnectorCurve,
  fitBoundsToViewport,
  isConnectableElement,
} from './utils/geometry';
import { parseAtelierDocument } from './utils/exportBoard';
import {
  consumeOAuthRedirectIfPresent,
  loadSavedAuthSession,
  saveAuthSession,
} from './services/aiAuth';
import { runAIDesignAssistant } from './services/aiAssistant';
import type { PanelSlotName, SlotPanelId } from './hooks/useWorkspacePanelSlots';
import { MultiplayerSessionClient, shouldSyncBoardOnPeerJoin } from './services/multiplayer';
import { CanvasStage } from './components/canvas/CanvasStage';
import { MinimapAndHud } from './components/canvas/MinimapAndHud';
import { CanvasContextMenu } from './components/canvas/CanvasContextMenu';
import { TopBar } from './components/topbar/TopBar';
import { BottomDock } from './components/toolbar/BottomDock';
import { DockedPanelRail } from './components/layout/DockedPanelRail';
import { PropertiesInspector, type ElementPatchInput } from './components/inspector/PropertiesInspector';
import { LayersOutlinePanel } from './components/inspector/LayersOutlinePanel';
import { FindReplaceBar } from './components/modals/FindReplaceBar';
import { TimelineScrubberBar } from './components/canvas/TimelineScrubberBar';
import {
  STUDIO_THEMES,
  applyElementStyle,
  extractElementStyle,
  loadCustomizationConfig,
  saveCustomizationConfig,
} from './services/studioCustomization';
import {
  alignElements,
  distributeElements,
  expandSelectionWithGroups,
  filterDeletableIds,
  groupElements,
  matchElementSizes,
  reorderElementsZ,
  tidyGridElements,
  toggleLockElements,
  ungroupElements,
} from './services/layoutOperations';
import { createMindMapChild, createMindMapSibling } from './services/mindMapEngine';
import type { CommandPaletteItem } from './services/commandAndSearch';
import {
  buildLessonSummaryMarkdown,
  buildMeetingMinutesMarkdown,
} from './services/studioWorkflows';
import {
  clusterStickiesByColor,
  convertPenToRecognizedShape,
  createComponentFromSelection,
  flipElements,
  instantiateStudioComponent,
  loadComponentLibrary,
  nudgeElements,
  saveComponentLibrary,
  selectSimilarElements,
  type SavedStudioComponent,
} from './services/premiumStudioEngine';

const WidgetsDrawer = lazy(() =>
  import('./components/modals/WidgetsDrawer').then((m) => ({ default: m.WidgetsDrawer }))
);
const SettingsDrawer = lazy(() =>
  import('./components/modals/SettingsDrawer').then((m) => ({ default: m.SettingsDrawer }))
);
const AIProvidersModal = lazy(() =>
  import('./components/modals/AIProvidersModal').then((m) => ({ default: m.AIProvidersModal }))
);
const ExportModal = lazy(() =>
  import('./components/modals/ExportModal').then((m) => ({ default: m.ExportModal }))
);
const ShareModal = lazy(() =>
  import('./components/modals/ShareModal').then((m) => ({ default: m.ShareModal }))
);
const TemplatesModal = lazy(() =>
  import('./components/modals/TemplatesModal').then((m) => ({ default: m.TemplatesModal }))
);
const AICopilotDrawer = lazy(() =>
  import('./components/modals/AICopilotDrawer').then((m) => ({ default: m.AICopilotDrawer }))
);
const WorkspaceDrawer = lazy(() =>
  import('./components/modals/WorkspaceDrawer').then((m) => ({ default: m.WorkspaceDrawer }))
);
const PrototypePlayerModal = lazy(() =>
  import('./components/modals/PrototypePlayerModal').then((m) => ({
    default: m.PrototypePlayerModal,
  }))
);
const CustomizationStudioModal = lazy(() =>
  import('./components/inspector/CustomizationStudioModal').then((m) => ({
    default: m.CustomizationStudioModal,
  }))
);
const CommandPaletteModal = lazy(() =>
  import('./components/modals/CommandPaletteModal').then((m) => ({
    default: m.CommandPaletteModal,
  }))
);
const ShortcutsAndStatsModal = lazy(() =>
  import('./components/modals/ShortcutsAndStatsModal').then((m) => ({
    default: m.ShortcutsAndStatsModal,
  }))
);
const PersonalNotesDrawer = lazy(() =>
  import('./components/inspector/PersonalNotesDrawer').then((m) => ({
    default: m.PersonalNotesDrawer,
  }))
);
const ComponentLibraryDrawer = lazy(() =>
  import('./components/modals/ComponentLibraryDrawer').then((m) => ({
    default: m.ComponentLibraryDrawer,
  }))
);
const StoreComplianceModal = lazy(() =>
  import('./components/modals/StoreComplianceModal').then((m) => ({
    default: m.StoreComplianceModal,
  }))
);
import {
  createNamedSnapshot,
  createWorkspaceFolder,
  deleteWorkspaceBoard,
  isQuotaExceededError,
  loadBoardElementsFromWorkspace,
  loadSnapshotElementsFromWorkspace,
  loadWorkspaceIndex,
  saveBoardToWorkspace,
} from './services/workspaceStore';
import {
  forkCanvasBranch,
  mergeCanvasBranch,
  recordKeyframe,
} from './services/timeTravel';
import {
  decompileImageToCanvasElements,
  extractCanvasRegionsFromPixelGrid,
} from './services/visionDecompiler';
import { executeAgentPipeline } from './services/agentPipelineRunner';
import { csvToSwimlane } from './services/autoLayoutEngine';
import { extractSlidesFromPdfBytes } from './services/documentDeckEngine';
import {
  parseVoiceCanvasCommand,
  RoomAudioHuddleManager,
} from './services/voiceAndHuddle';

const DESIGNER_NAMES = ['Alex', 'Maya', 'Kai', 'Elena', 'Julian', 'Sora', 'Nora', 'Leo'];

function loadInitialProfile(): UserProfile {
  try {
    const raw = sessionStorage.getItem('atelier_profile_v1');
    if (raw) return JSON.parse(raw);
  } catch {}
  const name = DESIGNER_NAMES[Math.floor(Math.random() * DESIGNER_NAMES.length)];
  const palette = DESIGN_PALETTE.slice(1);
  const color = palette[Math.floor(Math.random() * palette.length)].hex;
  const created: UserProfile = {
    peerId: `peer-${Math.random().toString(36).slice(2, 10)}`,
    name,
    color,
  };
  try {
    sessionStorage.setItem('atelier_profile_v1', JSON.stringify(created));
  } catch {}
  return created;
}

function getRoomFromUrl(): string {
  if (typeof window === 'undefined') return 'atelier-studio';
  const params = new URLSearchParams(window.location.search);
  const existing = params.get('room')?.trim();
  if (existing) return existing.slice(0, 40);
  const defaultRoom = 'atelier-studio';
  const nextUrl = new URL(window.location.href);
  nextUrl.searchParams.set('room', defaultRoom);
  window.history.replaceState({}, '', nextUrl.toString());
  return defaultRoom;
}

function buildStarterElements(): CanvasElement[] {
  const now = Date.now();
  return [
    {
      id: 'welcome-frame-1',
      type: 'frame',
      title: '01 · Collaborative Ideation & AI Flows',
      slideOrder: 1,
      x: 70,
      y: 110,
      width: 575,
      height: 345,
      color: '#6366f1',
      zIndex: 0,
      updatedAt: now,
    },
    {
      id: 'welcome-frame-2',
      type: 'frame',
      title: '02 · Live Design Systems Lab',
      slideOrder: 2,
      x: 680,
      y: 110,
      width: 385,
      height: 585,
      color: '#ec4899',
      zIndex: 0,
      updatedAt: now,
    },
    {
      id: 'welcome-title',
      type: 'shape',
      shape: 'rounded',
      x: 100,
      y: 145,
      width: 345,
      height: 60,
      color: '#6366f1',
      text: 'FolioBoard · Infinite Design, Lesson & Meeting Canvas',
      filled: true,
      zIndex: 2,
      updatedAt: now,
    },
    {
      id: 'welcome-sticky-1',
      type: 'sticky',
      x: 100,
      y: 240,
      width: 225,
      height: 175,
      color: '#fde047',
      text: 'Hover any sticky to drag a magnetic connection wire — or click "Sketch → UI" to build live components!',
      author: 'Magnetic Flow',
      zIndex: 3,
      updatedAt: now,
    },
    {
      id: 'welcome-sticky-2',
      type: 'sticky',
      x: 385,
      y: 240,
      width: 225,
      height: 175,
      color: '#c4b5fd',
      text: 'Sign in on browser (zero API key needed!) or press ⌘K to open AI Design Copilot.',
      author: 'AI Copilot',
      zIndex: 4,
      updatedAt: now,
    },
    {
      id: 'welcome-connector-1',
      type: 'connector',
      fromId: 'welcome-sticky-1',
      toId: 'welcome-sticky-2',
      fromPort: 'right',
      toPort: 'left',
      label: 'Connected',
      x: 325,
      y: 310,
      width: 60,
      height: 36,
      color: '#6366f1',
      strokeWidth: 2.4,
      animatedFlow: true,
      zIndex: 1,
      updatedAt: now,
    },
    {
      id: 'welcome-widget-contrast',
      type: 'widget',
      widgetKind: 'contrast-checker',
      x: 715,
      y: 150,
      width: 315,
      height: 250,
      color: '#6366f1',
      zIndex: 5,
      updatedAt: now,
      data: { fg: '#18181b', bg: '#fde047' },
    },
    {
      id: 'welcome-widget-palette',
      type: 'widget',
      widgetKind: 'palette-generator',
      x: 715,
      y: 420,
      width: 320,
      height: 250,
      color: '#ec4899',
      zIndex: 6,
      updatedAt: now,
      data: { seed: '#6366f1', mode: 'analogous' },
    },
  ];
}

function readImageFileWithDimensions(
  file: File
): Promise<{ src: string; width: number; height: number; name: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        resolve({
          src,
          width: img.naturalWidth || 480,
          height: img.naturalHeight || 320,
          name: file.name,
        });
      };
      img.onerror = () =>
        resolve({ src, width: 480, height: 320, name: file.name || 'Pasted image' });
      img.src = src;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function persistCurrentBoardToWorkspace(
  params: {
    autoSaveLocal: boolean;
    activeBoardId: string;
    roomId: string;
    boardTitle: string;
    elements: CanvasElement[];
    withPreview?: boolean;
  },
  storage?: Storage
): WorkspaceBoardMeta | null {
  if (!params.autoSaveLocal) return null;
  return saveBoardToWorkspace(
    { id: params.activeBoardId, roomId: params.roomId, title: params.boardTitle },
    params.elements,
    storage,
    { skipPreview: !params.withPreview }
  );
}

export function App() {
  const initialWorkspaceRef = useRef<{
    roomId: string;
    index: { folders: WorkspaceFolder[]; boards: WorkspaceBoardMeta[] };
    matchedBoard: WorkspaceBoardMeta | undefined;
  } | null>(null);
  if (initialWorkspaceRef.current === null) {
    const initialRoom = getRoomFromUrl();
    const index = loadWorkspaceIndex();
    const matchedBoard = index.boards.find((b) => b.roomId === initialRoom);
    initialWorkspaceRef.current = { roomId: initialRoom, index, matchedBoard };
  }
  const initialWorkspace = initialWorkspaceRef.current;

  const [roomId, setRoomId] = useState<string>(() => initialWorkspace.roomId);
  const [boardTitle, setBoardTitle] = useState<string>(
    () => initialWorkspace.matchedBoard?.title || 'Product Studio Sprint'
  );
  const [profile, setProfile] = useState<UserProfile>(loadInitialProfile);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 2400);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const [settings, setSettings] = useState<FeatureSettings>(() => {
    try {
      const saved = localStorage.getItem('atelier_settings_v1');
      if (saved) return { ...DEFAULT_FEATURE_SETTINGS, ...JSON.parse(saved) };
    } catch {}
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return {
      ...DEFAULT_FEATURE_SETTINGS,
      reducedMotion: prefersReducedMotion,
    };
  });

  const [aiVault, setAiVault] = useState<AIProvidersVault>(() => {
    const base = createInitialAIVault();
    try {
      const saved = localStorage.getItem('atelier_ai_vault_v1');
      if (saved) return { ...base, ...JSON.parse(saved) };
    } catch {}
    return base;
  });
  const [activeProviderId, setActiveProviderId] = useState<AIProviderId>('openai');
  const handleUpdateProviderConfig = useCallback(
    (id: AIProviderId, patch: Partial<AIProviderUserConfig>) => {
      setAiVault((prev) => ({
        ...prev,
        [id]: { ...prev[id], ...patch },
      }));
    },
    []
  );
  const [authSession, setAuthSession] = useState<AIAuthSession | null>(() =>
    loadSavedAuthSession()
  );

  // Consume OpenRouter OAuth2 PKCE redirect code if present in URL
  useEffect(() => {
    consumeOAuthRedirectIfPresent().then((oauthSess) => {
      if (oauthSess) {
        setAuthSession(oauthSess);
        showToast('Signed in via OpenRouter OAuth!');
      }
    });
  }, [showToast]);

  const handleChangeAuthSession = useCallback(
    (next: AIAuthSession | null) => {
      saveAuthSession(next);
      setAuthSession(next);
      if (next) {
        showToast(`Signed in via ${next.providerBadge} (${next.displayName})`);
      } else {
        showToast('Signed out of AI Studio session');
      }
    },
    [showToast]
  );

  const [elements, setElements] = useState<CanvasElement[]>(() => {
    const initialRoom = initialWorkspace.roomId;
    try {
      const matched = initialWorkspace.matchedBoard;
      if (matched) {
        const wsEls = loadBoardElementsFromWorkspace(matched.id);
        if (Array.isArray(wsEls)) return wsEls;
      }
      const saved = localStorage.getItem(`atelier_board_v2_${initialRoom}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return buildStarterElements();
  });
  const [history, setHistory] = useState<CanvasElement[][]>([]);
  const [redoStack, setRedoStack] = useState<CanvasElement[][]>([]);

  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [activeColor, setActiveColor] = useState<string>('#6366f1');
  const [activeStampKind, setActiveStampKind] = useState<StampKind>('approved');
  const [strokeWidth, setStrokeWidth] = useState<number>(4);
  const [shapeFilled, setShapeFilled] = useState<boolean>(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, zoom: 1 });
  const [renderedCount, setRenderedCount] = useState<number>(elements.length);

  // v4 Customization, Inspector, Layers, Find/Replace, Command Palette & Context Menu
  const [customization, setCustomization] = useState<StudioCustomizationConfig>(() => {
    const loaded = loadCustomizationConfig();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('collab') === '1') {
        return { ...loaded, soloMode: false };
      }
    }
    return loaded;
  });
  const [copiedStyle, setCopiedStyle] = useState<CopiedElementStyle | null>(null);
  const [customizeModalOpen, setCustomizeModalOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [aiCopilotOpen, setAiCopilotOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [widgetsOpen, setWidgetsOpen] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [leftRailTab, setLeftRailTab] = useState<'layers' | 'ai-copilot'>('layers');
  const [rightRailTab, setRightRailTab] = useState<'inspector' | 'notes'>('inspector');
  const [bottomTrayTab, setBottomTrayTab] = useState<'timeline' | 'widgets'>('timeline');
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const stageSizeRef = useRef(stageSize);
  const handleStageResize = useCallback((next: { w: number; h: number }) => {
    stageSizeRef.current = next;
    setStageSize((prev) => (prev.w === next.w && prev.h === next.h ? prev : next));
  }, []);

  const restoreTriggerFocus = useCallback((panel: SlotPanelId) => {
    if (typeof document === 'undefined') return;
    const target = document.querySelector<HTMLElement>(`[data-slot-trigger="${panel}"]`);
    if (!target) return;
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => {
        if (target.isConnected) target.focus({ preventScroll: true });
      });
    } else if (target.isConnected) {
      target.focus({ preventScroll: true });
    }
  }, []);

  const togglePanel = useCallback((panel: SlotPanelId) => {
    switch (panel) {
      case 'layers':
        setLayersOpen((o) => {
          if (!o) setLeftRailTab('layers');
          return !o;
        });
        break;
      case 'aiCopilot':
        setAiCopilotOpen((o) => {
          if (!o) setLeftRailTab('ai-copilot');
          return !o;
        });
        break;
      case 'notes':
        setNotesOpen((o) => {
          if (!o) setRightRailTab('notes');
          return !o;
        });
        break;
      case 'widgets':
        setWidgetsOpen((o) => {
          if (!o) setBottomTrayTab('widgets');
          return !o;
        });
        break;
      case 'timeline':
        setTimelineOpen((o) => {
          if (!o) setBottomTrayTab('timeline');
          return !o;
        });
        break;
    }
  }, []);

  const closePanel = useCallback(
    (panel: SlotPanelId, options?: { restoreFocus?: boolean }) => {
      switch (panel) {
        case 'layers':
          setLayersOpen(false);
          break;
        case 'aiCopilot':
          setAiCopilotOpen(false);
          break;
        case 'notes':
          setNotesOpen(false);
          break;
        case 'widgets':
          setWidgetsOpen(false);
          break;
        case 'timeline':
          setTimelineOpen(false);
          break;
      }
      if (options?.restoreFocus) {
        restoreTriggerFocus(panel);
      }
    },
    [restoreTriggerFocus]
  );

  const closeSlot = useCallback((slot: PanelSlotName) => {
    if (slot === 'left') {
      setLayersOpen(false);
      setAiCopilotOpen(false);
    } else if (slot === 'right') {
      setNotesOpen(false);
    } else {
      setWidgetsOpen(false);
      setTimelineOpen(false);
    }
  }, []);

  const closeAllSlots = useCallback(() => {
    setLayersOpen(false);
    setAiCopilotOpen(false);
    setNotesOpen(false);
    setWidgetsOpen(false);
    setTimelineOpen(false);
  }, []);
  const [focusDurationSec, setFocusDurationSec] = useState<number>(25 * 60);
  const [focusRemainingSec, setFocusRemainingSec] = useState<number>(25 * 60);
  const [focusRunning, setFocusRunning] = useState<boolean>(false);
  const [findBarOpen, setFindBarOpen] = useState(false);
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    open: boolean;
    screenX: number;
    screenY: number;
  }>({ open: false, screenX: 0, screenY: 0 });

  // Modals, Drawers & Presentation / Follow States
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [templatesModalOpen, setTemplatesModalOpen] = useState(false);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [prototypeModalOpen, setPrototypeModalOpen] = useState(false);

  // v5.0 Premium Studio States (Magic Ink, Redlines, Spotlight, Component Library, Backup/Privacy)
  const [magicInkEnabled, setMagicInkEnabled] = useState(false);
  const [redlineMode, setRedlineMode] = useState(false);
  const [spotlightMode, setSpotlightMode] = useState(false);
  const [pendingConnect, setPendingConnect] = useState<{
    fromId: string;
    fromPort: AnchorSide;
  } | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ id: string; nonce: number } | null>(null);
  const [componentsOpen, setComponentsOpen] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [savedComponents, setSavedComponents] = useState<SavedStudioComponent[]>(() =>
    loadComponentLibrary()
  );

  // Pillar 1: Multi-Board Workspace State
  const [activeBoardId, setActiveBoardId] = useState<string>(
    () => initialWorkspace.matchedBoard?.id || `brd-${initialWorkspace.roomId}`
  );
  const [workspaceFolders, setWorkspaceFolders] = useState<WorkspaceFolder[]>(
    () => initialWorkspace.index.folders
  );
  const [workspaceBoards, setWorkspaceBoards] = useState<WorkspaceBoardMeta[]>(
    () => initialWorkspace.index.boards
  );

  // Pillar 2: Time-Travel Replay & Visual Canvas Branching State
  const [keyframes, setKeyframes] = useState<TimelineKeyframe[]>(() =>
    recordKeyframe([], elements, 'Initial session')
  );
  const [activeFrameIndex, setActiveFrameIndex] = useState<number>(0);
  const [branches, setBranches] = useState<CanvasBranch[]>([]);
  const [activeBranchId, setActiveBranchId] = useState<string>('main');
  const [mainHeadElements, setMainHeadElements] = useState<CanvasElement[]>(elements);

  // Pillar 8: Live Room Audio Huddle State
  const [inHuddle, setInHuddle] = useState(false);
  const [huddleMuted, setHuddleMuted] = useState(false);
  const [huddlePeerStates, setHuddlePeerStates] = useState<
    Record<string, { inHuddle: boolean; muted: boolean }>
  >({});
  const huddleManagerRef = useRef<RoomAudioHuddleManager | null>(null);

  const [followingPeerId, setFollowingPeerId] = useState<string | null>(null);
  const [isPresenting, setIsPresenting] = useState(false);
  const [presentSlideIndex, setPresentSlideIndex] = useState(0);

  // Multiplayer & Cursor Chat
  const [peersMap, setPeersMap] = useState<Record<string, RemotePeer>>({});
  const [connectionStatus, setConnectionStatus] = useState<
    'connected' | 'local-tab-sync' | 'connecting'
  >('connecting');
  const [simulatePeer, setSimulatePeer] = useState(false);
  const [cursorChatText, setCursorChatText] = useState('');
  const [isTypingCursorChat, setIsTypingCursorChat] = useState(false);

  const mpRef = useRef<MultiplayerSessionClient | null>(null);
  const lastWorldPointerRef = useRef<{ x: number; y: number }>({ x: 360, y: 280 });
  const elementsRef = useRef(elements);
  elementsRef.current = elements;
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const historyRef = useRef(history);
  historyRef.current = history;
  const redoStackRef = useRef(redoStack);
  redoStackRef.current = redoStack;
  const activeBranchIdRef = useRef(activeBranchId);
  activeBranchIdRef.current = activeBranchId;
  const keyframesRef = useRef(keyframes);
  keyframesRef.current = keyframes;
  const shapeFilledRef = useRef(shapeFilled);
  shapeFilledRef.current = shapeFilled;
  const customizationRef = useRef(customization);
  customizationRef.current = customization;

  useEffect(() => {
    try {
      localStorage.setItem('atelier_settings_v1', JSON.stringify(settings));
    } catch {}
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem('atelier_ai_vault_v1', JSON.stringify(aiVault));
    } catch {}
  }, [aiVault]);

  useEffect(() => {
    saveCustomizationConfig(customization);
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--atelier-accent', customization.accentColor);
    }
  }, [customization]);

  useEffect(() => {
    if (!focusRunning) return;
    const id = window.setInterval(() => {
      setFocusRemainingSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusRunning]);

  useEffect(() => {
    if (focusRunning && focusRemainingSec <= 0) {
      setFocusRunning(false);
      showToast('Focus session complete — take a quick stretch!');
    }
  }, [focusRunning, focusRemainingSec, showToast]);

  const focusTimerLabel = useMemo(() => {
    if (!focusRunning && focusRemainingSec === focusDurationSec) return null;
    const clamped = Math.max(0, Math.floor(focusRemainingSec));
    const m = Math.floor(clamped / 60);
    const s = clamped % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }, [focusRunning, focusRemainingSec, focusDurationSec]);

  const persistCurrentBoardNow = useCallback(
    (withPreview = false): WorkspaceBoardMeta | null => {
      try {
        return persistCurrentBoardToWorkspace({
          autoSaveLocal: settings.autoSaveLocal,
          activeBoardId,
          roomId,
          boardTitle,
          elements: elementsRef.current,
          withPreview,
        });
      } catch (err) {
        if (isQuotaExceededError(err)) {
          showToast('Browser storage quota exceeded — delete unused boards or checkpoints to free space.');
        }
        return null;
      }
    },
    [activeBoardId, roomId, boardTitle, settings.autoSaveLocal, showToast]
  );

  useEffect(() => {
    if (!settings.autoSaveLocal) return;
    const timer = window.setTimeout(() => {
      const savedMeta = persistCurrentBoardNow(false);
      if (!savedMeta) return;
      const { previewSvg: _omitPreview, ...lightweightMeta } = savedMeta;
      setWorkspaceBoards((prev) => {
        const exists = prev.some((b) => b.id === lightweightMeta.id);
        const next = exists
          ? prev.map((b) => (b.id === lightweightMeta.id ? lightweightMeta : b))
          : [lightweightMeta, ...prev];
        return [...next].sort((a, b) => b.updatedAt - a.updatedAt);
      });
    }, 1200);

    const onBeforeUnload = () => {
      persistCurrentBoardNow(false);
    };
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [elements, persistCurrentBoardNow, settings.autoSaveLocal]);

  useEffect(() => {
    const mgr = new RoomAudioHuddleManager(
      (targetPeerId, signal) => mpRef.current?.sendRtcSignal(targetPeerId, signal),
      (joined, muted) => mpRef.current?.sendHuddleState(joined, muted)
    );
    huddleManagerRef.current = mgr;
    return () => {
      mgr.leave();
      huddleManagerRef.current = null;
      setInHuddle(false);
      setHuddleMuted(false);
      setHuddlePeerStates({});
    };
  }, [roomId]);

  useEffect(() => {
    if (customization.soloMode) {
      huddleManagerRef.current?.leave();
      setInHuddle(false);
      setHuddleMuted(false);
      setHuddlePeerStates({});
      mpRef.current?.disconnect();
      mpRef.current = null;
      setPeersMap({});
      setFollowingPeerId(null);
      setSimulatePeer(false);
      setConnectionStatus('local-tab-sync');
      return;
    }

    const syncRemoteToBranchHead = (nextList: CanvasElement[]) => {
      if (activeBranchIdRef.current === 'main') {
        setMainHeadElements(nextList);
      } else {
        const curBranch = activeBranchIdRef.current;
        setBranches((prevB) =>
          prevB.map((b) => (b.id === curBranch ? { ...b, headElements: nextList } : b))
        );
      }
    };

    const client = new MultiplayerSessionClient(roomId, profile, {
      onConnectionChange: (st) => setConnectionStatus(st),
      onInitRoom: (serverElements, serverPeers) => {
        if (serverElements.length > 0) {
          setElements(serverElements);
          syncRemoteToBranchHead(serverElements);
          const validIds = new Set(serverElements.map((e) => e.id));
          setSelectedIds((prev) => prev.filter((id) => validIds.has(id)));
        } else if (elementsRef.current.length > 0) {
          client.sendElementsBatch(elementsRef.current, true);
        }
        const map: Record<string, RemotePeer> = {};
        for (const p of serverPeers) map[p.peerId] = p;
        setPeersMap((prev) => ({ ...prev, ...map }));
      },
      onPeerJoin: (peer, transport) => {
        setPeersMap((prev) => ({ ...prev, [peer.peerId]: peer }));
        if (shouldSyncBoardOnPeerJoin(transport, client.isWebSocketConnected())) {
          client.sendElementsBatch(elementsRef.current, false);
        }
      },
      onPeerLeave: (peerId) => {
        setFollowingPeerId((cur) => (cur === peerId ? null : cur));
        setPeersMap((prev) => {
          const copy = { ...prev };
          delete copy[peerId];
          return copy;
        });
      },
      onRemoteCursor: (peer) => {
        setPeersMap((prev) => ({ ...prev, [peer.peerId]: peer }));
      },
      onElementUpsert: (incoming) => {
        const prev = elementsRef.current;
        const exists = prev.some((e) => e.id === incoming.id);
        const nextList = exists
          ? prev.map((e) => (e.id === incoming.id ? incoming : e))
          : [...prev, incoming];
        setElements(nextList);
        syncRemoteToBranchHead(nextList);
      },
      onElementsBatch: (incomingList, replaceAll) => {
        let nextList: CanvasElement[];
        if (replaceAll) {
          nextList = incomingList;
          const validIds = new Set(incomingList.map((e) => e.id));
          setSelectedIds((prev) => prev.filter((id) => validIds.has(id)));
        } else {
          const byId = new Map(elementsRef.current.map((e) => [e.id, e]));
          for (const el of incomingList) byId.set(el.id, el);
          nextList = Array.from(byId.values());
        }
        setElements(nextList);
        syncRemoteToBranchHead(nextList);
      },
      onElementDelete: (ids) => {
        const delSet = new Set(ids);
        const nextList = elementsRef.current.filter((e) => !delSet.has(e.id));
        setElements(nextList);
        syncRemoteToBranchHead(nextList);
        setSelectedIds((prev) => prev.filter((id) => !delSet.has(id)));
      },
      onRtcSignal: (fromPeerId, signal) => {
        huddleManagerRef.current?.handleSignal(fromPeerId, signal);
      },
      onHuddleState: (peerId, joined, muted) => {
        setHuddlePeerStates((prev) => ({
          ...prev,
          [peerId]: { inHuddle: joined, muted },
        }));
      },
    });

    client.connect();
    mpRef.current = client;

    return () => {
      client.disconnect();
      mpRef.current = null;
    };
  }, [roomId, customization.soloMode]);

  useEffect(() => {
    mpRef.current?.updateProfile(profile);
    try {
      sessionStorage.setItem('atelier_profile_v1', JSON.stringify(profile));
    } catch {}
  }, [profile]);

  // Simulated collaborator with live viewport so Follow Mode can be tested solo or multiplayer
  useEffect(() => {
    const botId = 'demo-bot-sora';
    if (!simulatePeer) {
      setFollowingPeerId((cur) => (cur === botId ? null : cur));
      setPeersMap((prev) => {
        if (!prev[botId]) return prev;
        const copy = { ...prev };
        delete copy[botId];
        return copy;
      });
      return;
    }

    let t = 0;
    const timer = window.setInterval(() => {
      t += 0.05;
      const x = 480 + Math.cos(t) * 240;
      const y = 270 + Math.sin(t * 1.3) * 130;
      const simZoom = 1 + Math.sin(t * 0.35) * 0.08;
      const w = stageSizeRef.current.w;
      const h = stageSizeRef.current.h;
      setPeersMap((prev) => ({
        ...prev,
        [botId]: {
          peerId: botId,
          name: 'Sora · Design Lead',
          color: '#10b981',
          x,
          y,
          viewport: {
            x: w / 2 - x * simZoom,
            y: h / 2 - y * simZoom,
            zoom: simZoom,
          },
          chatText: Math.sin(t * 0.4) > 0.65 ? 'Click my avatar to follow my camera!' : undefined,
          isSimulated: true,
          lastSeen: Date.now(),
        },
      }));
    }, 50);

    return () => clearInterval(timer);
  }, [simulatePeer]);

  // Sync local camera when following a collaborator
  useEffect(() => {
    if (!followingPeerId) return;
    const peer = peersMap[followingPeerId];
    if (!peer) return;
    if (peer.viewport) {
      setViewport(peer.viewport);
    } else {
      const w = stageSizeRef.current.w;
      const h = stageSizeRef.current.h;
      setViewport((v) => ({
        ...v,
        x: w / 2 - peer.x * v.zoom,
        y: h / 2 - peer.y * v.zoom,
      }));
    }
  }, [followingPeerId, peersMap]);

  const lastCommitRef = useRef<{ label: string; at: number }>({ label: '', at: 0 });
  const inspectorPreDragSnapshotRef = useRef<CanvasElement[] | null>(null);

  const syncBranchAndTimeline = useCallback(
    (next: CanvasElement[], actionLabel: string, coalesce = false) => {
      const prevKf = keyframesRef.current;
      let updatedKf: TimelineKeyframe[];
      if (coalesce && prevKf.length > 0) {
        updatedKf = prevKf.slice();
        updatedKf[updatedKf.length - 1] = {
          ...updatedKf[updatedKf.length - 1],
          timestamp: Date.now(),
          elements: structuredClone(next),
        };
      } else {
        updatedKf = recordKeyframe(prevKf, next, actionLabel);
        setActiveFrameIndex(Math.max(0, updatedKf.length - 1));
      }
      keyframesRef.current = updatedKf;
      setKeyframes(updatedKf);

      const curBranch = activeBranchIdRef.current;
      if (curBranch === 'main') {
        setMainHeadElements(next);
      } else {
        setBranches((prevB) =>
          prevB.map((b) => (b.id === curBranch ? { ...b, headElements: next } : b))
        );
      }
    },
    []
  );

  const commitElements = useCallback(
    (
      next: CanvasElement[],
      syncUpserts?: CanvasElement[],
      replaceAllSync = false,
      actionLabel = 'Canvas edit',
      previousSnapshot?: CanvasElement[]
    ) => {
      const now = Date.now();
      const shouldCoalesce =
        actionLabel !== 'Canvas edit' &&
        lastCommitRef.current.label === actionLabel &&
        now - lastCommitRef.current.at < 650;
      lastCommitRef.current = { label: actionLabel, at: now };

      if (!shouldCoalesce) {
        const historyEntry = previousSnapshot ?? elementsRef.current;
        setHistory((h) => [...h.slice(-49), historyEntry]);
      }
      inspectorPreDragSnapshotRef.current = null;
      setRedoStack([]);
      elementsRef.current = next;
      setElements(next);
      syncBranchAndTimeline(next, actionLabel, shouldCoalesce);

      if (replaceAllSync) {
        mpRef.current?.sendElementsBatch(next, true);
      } else if (syncUpserts && syncUpserts.length === 1) {
        mpRef.current?.sendElementUpsert(syncUpserts[0]);
      } else if (syncUpserts && syncUpserts.length > 1) {
        mpRef.current?.sendElementsBatch(syncUpserts, false);
      }
    },
    [syncBranchAndTimeline]
  );

  const liveMutateElements = useCallback(
    (next: CanvasElement[], syncUpsert?: CanvasElement | CanvasElement[]) => {
      elementsRef.current = next;
      setElements(next);
      if (syncUpsert) {
        mpRef.current?.sendElementUpsertLive(syncUpsert);
      }
    },
    []
  );

  const deleteByIds = useCallback(
    (ids: string[]) => {
      const deletable = filterDeletableIds(elementsRef.current, ids);
      if (deletable.length === 0) {
        if (ids.length > 0) showToast('Selected item(s) are locked — unlock first');
        return;
      }
      const idSet = new Set(deletable);
      for (const el of elementsRef.current) {
        if (
          el.type === 'connector' &&
          !el.locked &&
          (idSet.has(el.fromId) || idSet.has(el.toId))
        ) {
          idSet.add(el.id);
        }
      }
      const allDeleted = Array.from(idSet);
      const previousElements = elementsRef.current;
      const next = previousElements.filter((el) => !idSet.has(el.id));
      inspectorPreDragSnapshotRef.current = null;
      setHistory((h) => [...h.slice(-49), previousElements]);
      setRedoStack([]);
      elementsRef.current = next;
      setElements(next);
      syncBranchAndTimeline(next, 'Deleted items');
      setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
      mpRef.current?.sendElementDelete(allDeleted);
    },
    [syncBranchAndTimeline, showToast]
  );

  const applyElementPatch = useCallback(
    (elements: CanvasElement[], ids: string[], patchInput: ElementPatchInput) => {
      const idSet = new Set(ids);
      const changed: CanvasElement[] = [];
      const now = Date.now();
      const next = elements.map((el) => {
        if (!idSet.has(el.id)) return el;
        const patch = typeof patchInput === 'function' ? patchInput(el) : patchInput;
        if (el.locked && patch.locked !== false) return el;
        let updated: CanvasElement;
        if (
          el.type === 'pen' &&
          (typeof patch.x === 'number' ||
            typeof patch.y === 'number' ||
            typeof patch.width === 'number' ||
            typeof patch.height === 'number')
        ) {
          const nextX = typeof patch.x === 'number' ? patch.x : el.x;
          const nextY = typeof patch.y === 'number' ? patch.y : el.y;
          const nextW = typeof patch.width === 'number' ? patch.width : el.width;
          const nextH = typeof patch.height === 'number' ? patch.height : el.height;
          const sx = nextW / Math.max(1, el.width);
          const sy = nextH / Math.max(1, el.height);
          updated = {
            ...el,
            ...patch,
            points: el.points.map((p) => ({
              ...p,
              x: nextX + (p.x - el.x) * sx,
              y: nextY + (p.y - el.y) * sy,
            })),
            updatedAt: now,
          } as CanvasElement;
        } else {
          updated = { ...el, ...patch, updatedAt: now } as CanvasElement;
        }
        changed.push(updated);
        return updated;
      });
      return { next, changed };
    },
    []
  );

  // v4 Pro Layout, Grouping, Locking, Style Painter & Viewport Fit Actions
  const handlePreviewPatchElements = useCallback(
    (ids: string[], patchInput: ElementPatchInput) => {
      const { next, changed } = applyElementPatch(elementsRef.current, ids, patchInput);
      if (changed.length === 0) return;
      if (!inspectorPreDragSnapshotRef.current) {
        inspectorPreDragSnapshotRef.current = elementsRef.current;
      }
      liveMutateElements(next, changed);
    },
    [applyElementPatch, liveMutateElements]
  );

  const handlePatchElements = useCallback(
    (ids: string[], patchInput: ElementPatchInput, actionLabel = 'Inspector edit') => {
      const previousSnapshot = inspectorPreDragSnapshotRef.current ?? undefined;
      inspectorPreDragSnapshotRef.current = null;
      const { next, changed } = applyElementPatch(elementsRef.current, ids, patchInput);
      if (changed.length > 0) commitElements(next, changed, false, actionLabel, previousSnapshot);
    },
    [applyElementPatch, commitElements]
  );

  const handleCopyStyle = useCallback(
    (explicitEl?: CanvasElement) => {
      const source =
        explicitEl ||
        elementsRef.current.find((e) => selectedIds.includes(e.id));
      if (!source) return;
      const style = extractElementStyle(source);
      setCopiedStyle(style);
      setActiveColor(style.color);
      showToast('Copied element style (Alt+V to paste)');
    },
    [selectedIds, showToast]
  );

  const handlePasteStyle = useCallback(() => {
    if (!copiedStyle || selectedIds.length === 0) return;
    const idSet = new Set(selectedIds);
    const changed: CanvasElement[] = [];
    const next = elementsRef.current.map((el) => {
      if (!idSet.has(el.id)) return el;
      const updated = applyElementStyle(el, copiedStyle);
      if (updated !== el) changed.push(updated);
      return updated;
    });
    if (changed.length > 0) {
      commitElements(next, changed);
      showToast(`Applied style to ${changed.length} item(s)`);
    }
  }, [copiedStyle, selectedIds, commitElements, showToast]);

  const handleFitBoard = useCallback(
    (selectionOnly = false) => {
      const pool =
        selectionOnly && selectedIds.length > 0
          ? elementsRef.current.filter((e) => selectedIds.includes(e.id))
          : elementsRef.current;
      const sw = stageSizeRef.current.w;
      const sh = stageSizeRef.current.h;
      setViewport(fitBoundsToViewport(pool, sw, sh));
    },
    [selectedIds]
  );

  const handleAddBookmark = useCallback(
    (name: string) => {
      const bm: CameraBookmark = {
        id: `bm-${Date.now()}`,
        name,
        viewport: { ...viewportRef.current },
        createdAt: Date.now(),
      };
      setCustomization((prev) => ({
        ...prev,
        bookmarks: [...prev.bookmarks, bm],
      }));
      showToast(`Saved bookmark "${name}"`);
    },
    [showToast]
  );

  const handleUndo = useCallback(() => {
    const h = historyRef.current;
    if (h.length === 0) return;
    const previous = h[h.length - 1];
    const nextHistory = h.slice(0, -1);
    const nextRedo = [...redoStackRef.current, elementsRef.current];
    inspectorPreDragSnapshotRef.current = null;
    historyRef.current = nextHistory;
    redoStackRef.current = nextRedo;
    setHistory(nextHistory);
    setRedoStack(nextRedo);
    elementsRef.current = previous;
    setElements(previous);
    const validIds = new Set(previous.map((e) => e.id));
    setSelectedIds((prev) => prev.filter((id) => validIds.has(id)));
    syncBranchAndTimeline(previous, 'Undo');
    mpRef.current?.sendElementsBatch(previous, true);
  }, [syncBranchAndTimeline]);

  const handleRedo = useCallback(() => {
    const r = redoStackRef.current;
    if (r.length === 0) return;
    const restored = r[r.length - 1];
    const nextRedo = r.slice(0, -1);
    const nextHistory = [...historyRef.current, elementsRef.current];
    inspectorPreDragSnapshotRef.current = null;
    redoStackRef.current = nextRedo;
    historyRef.current = nextHistory;
    setRedoStack(nextRedo);
    setHistory(nextHistory);
    elementsRef.current = restored;
    setElements(restored);
    const validIds = new Set(restored.map((e) => e.id));
    setSelectedIds((prev) => prev.filter((id) => validIds.has(id)));
    syncBranchAndTimeline(restored, 'Redo');
    mpRef.current?.sendElementsBatch(restored, true);
  }, [syncBranchAndTimeline]);

  const handleDuplicateSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const maxZ = elementsRef.current.reduce((m, e) => Math.max(m, e.zIndex), 0);
    const clones: CanvasElement[] = [];
    const newIds: string[] = [];
    const groupRemap = new Map<string, string>();
    const now = Date.now();

    elementsRef.current.forEach((el, idx) => {
      if (!selectedIds.includes(el.id) || el.type === 'connector') return;
      const cloneId = `${el.type}-${now}-${idx}`;
      newIds.push(cloneId);
      let nextGroupId: string | undefined;
      if (el.groupId) {
        nextGroupId = groupRemap.get(el.groupId);
        if (!nextGroupId) {
          nextGroupId = `grp-${now}-${Math.random().toString(36).slice(2, 6)}`;
          groupRemap.set(el.groupId, nextGroupId);
        }
      }
      if (el.type === 'pen') {
        clones.push({
          ...structuredClone(el),
          id: cloneId,
          locked: false,
          groupId: nextGroupId,
          x: el.x + 28,
          y: el.y + 28,
          points: el.points.map((p) => ({ ...p, x: p.x + 28, y: p.y + 28 })),
          zIndex: maxZ + idx + 1,
          updatedAt: now,
        });
      } else {
        clones.push({
          ...structuredClone(el),
          id: cloneId,
          locked: false,
          groupId: nextGroupId,
          x: el.x + 28,
          y: el.y + 28,
          zIndex: el.type === 'frame' ? 0 : maxZ + idx + 1,
          updatedAt: now,
        });
      }
    });

    if (clones.length > 0) {
      commitElements([...elementsRef.current, ...clones], clones);
      setSelectedIds(newIds);
    }
  }, [selectedIds, commitElements]);

  const getViewportCenterWorld = useCallback(() => {
    const w = stageSizeRef.current.w;
    const h = stageSizeRef.current.h;
    return {
      x: (w / 2 - viewportRef.current.x) / viewportRef.current.zoom,
      y: (h / 2 - viewportRef.current.y) / viewportRef.current.zoom,
    };
  }, []);

  // Insert Image Files or .atelier Project Files onto Canvas
  const handleInsertFilesAtWorld = useCallback(
    async (files: FileList | File[], worldAnchor?: { x: number; y: number }) => {
      const list = Array.from(files);
      const anchor = worldAnchor || getViewportCenterWorld();

      // Check for .folio or .atelier board file first
      const boardFile = list.find(
        (f) =>
          f.name.endsWith('.folio') ||
          f.name.endsWith('.atelier') ||
          f.name.endsWith('.json')
      );
      if (boardFile) {
        try {
          const raw = await boardFile.text();
          const doc = parseAtelierDocument(raw);
          setBoardTitle(doc.title);
          commitElements(doc.elements, doc.elements, true);
          showToast(`Opened "${doc.title}" (${doc.elements.length} items)`);
          return;
        } catch {
          showToast('Could not parse FolioBoard (.folio / .atelier) file');
          return;
        }
      }

      // Check for PDF Deck file
      const pdfFile = list.find(
        (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
      );
      if (pdfFile) {
        try {
          const bytes = new Uint8Array(await pdfFile.arrayBuffer());
          const maxZ = elementsRef.current.reduce((m, e) => Math.max(m, e.zIndex), 0) + 1;
          const imported = extractSlidesFromPdfBytes(bytes, pdfFile.name, anchor, maxZ);
          commitElements(
            [...elementsRef.current, ...imported],
            imported,
            false,
            `Imported PDF ${pdfFile.name}`
          );
          setSelectedIds(imported.filter((e) => e.type === 'frame').map((e) => e.id));
          showToast(
            `Imported ${imported.filter((e) => e.type === 'frame').length} slide frame(s) from ${pdfFile.name}`
          );
        } catch {
          showToast(`Could not import PDF "${pdfFile.name}"`);
        }
        return;
      }

      // Check for CSV Swimlane file
      const csvFile = list.find(
        (f) => f.type === 'text/csv' || f.name.toLowerCase().endsWith('.csv')
      );
      if (csvFile) {
        try {
          const csvText = await csvFile.text();
          const maxZ = elementsRef.current.reduce((m, e) => Math.max(m, e.zIndex), 0) + 1;
          const { lane, cards } = csvToSwimlane(csvText, anchor, maxZ);
          const batch = [lane, ...cards];
          commitElements(
            [...elementsRef.current, ...batch],
            batch,
            false,
            `Imported CSV ${csvFile.name}`
          );
          setSelectedIds([lane.id]);
          showToast(`Imported CSV Swimlane (${lane.columns.length} columns)`);
        } catch {
          showToast(`Could not import CSV "${csvFile.name}"`);
        }
        return;
      }

      const imageFiles = list.filter((f) => f.type.startsWith('image/'));
      if (imageFiles.length === 0) return;

      const maxZ = elementsRef.current.reduce((m, e) => Math.max(m, e.zIndex), 0);
      const created: ImageElement[] = [];

      for (let i = 0; i < imageFiles.length; i++) {
        try {
          const meta = await readImageFileWithDimensions(imageFiles[i]);
          const scale = Math.min(1, 420 / Math.max(1, meta.width));
          const w = Math.max(120, Math.round(meta.width * scale));
          const h = Math.max(90, Math.round(meta.height * scale));
          created.push({
            id: `img-${Date.now()}-${i}`,
            type: 'image',
            src: meta.src,
            naturalWidth: meta.width,
            naturalHeight: meta.height,
            caption: meta.name,
            x: Math.round(anchor.x - w / 2 + i * 36),
            y: Math.round(anchor.y - h / 2 + i * 36),
            width: w,
            height: h,
            color: '#6366f1',
            zIndex: maxZ + i + 1,
            updatedAt: Date.now(),
          });
        } catch {
          showToast(`Skipped unreadable image "${imageFiles[i].name}"`);
        }
      }

      if (created.length === 0) return;
      commitElements([...elementsRef.current, ...created], created);
      setSelectedIds(created.map((c) => c.id));
      setActiveTool('select');
      showToast(
        `Added ${created.length} reference image${created.length > 1 ? 's' : ''} to canvas`
      );
    },
    [getViewportCenterWorld, commitElements, showToast]
  );

  // Global Clipboard Image Paste (Ctrl+V)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      const imgFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const f = items[i].getAsFile();
          if (f) imgFiles.push(f);
        }
      }
      if (imgFiles.length > 0) {
        e.preventDefault();
        handleInsertFilesAtWorld(imgFiles);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleInsertFilesAtWorld]);

  const handleSelectColor = useCallback(
    (hex: string) => {
      setActiveColor(hex);
      if (selectedIds.length > 0) {
        const changed: CanvasElement[] = [];
        const next = elementsRef.current.map((el) => {
          if (!selectedIds.includes(el.id) || el.locked) return el;
          const updated = { ...el, color: hex, updatedAt: Date.now() };
          changed.push(updated);
          return updated;
        });
        if (changed.length > 0) commitElements(next, changed, false, 'Change color');
      }
    },
    [selectedIds, commitElements]
  );

  const handleSelectStrokeWidth = useCallback(
    (w: number) => {
      setStrokeWidth(w);
      if (selectedIds.length > 0) {
        const changed: CanvasElement[] = [];
        const next = elementsRef.current.map((el) => {
          if (!selectedIds.includes(el.id) || el.locked) return el;
          if (el.type === 'pen' || el.type === 'shape' || el.type === 'connector') {
            const updated = { ...el, strokeWidth: w, updatedAt: Date.now() };
            changed.push(updated);
            return updated;
          }
          return el;
        });
        if (changed.length > 0) commitElements(next, changed, false, 'Change stroke');
      }
    },
    [selectedIds, commitElements]
  );

  const handleToggleShapeFilled = useCallback(() => {
    const nextFilled = !shapeFilledRef.current;
    shapeFilledRef.current = nextFilled;
    setShapeFilled(nextFilled);
    if (selectedIds.length > 0) {
      const changed: CanvasElement[] = [];
      const next = elementsRef.current.map((el) => {
        if (!selectedIds.includes(el.id) || el.type !== 'shape' || el.locked) return el;
        const updated = { ...el, filled: nextFilled, updatedAt: Date.now() };
        changed.push(updated);
        return updated;
      });
      if (changed.length > 0) commitElements(next, changed, false, 'Toggle fill');
    }
  }, [selectedIds, commitElements]);

  const handleConnectSelected = useCallback(() => {
    const nodes = elementsRef.current
      .filter((el) => selectedIds.includes(el.id) && isConnectableElement(el))
      .sort((a, b) => a.x - b.x || a.y - b.y);

    if (nodes.length < 2) return;
    const maxZ = elementsRef.current.reduce((m, e) => Math.max(m, e.zIndex), 0);
    const created: ConnectorElement[] = [];

    for (let i = 0; i < nodes.length - 1; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const already = elementsRef.current.some(
        (c) =>
          c.type === 'connector' &&
          ((c.fromId === a.id && c.toId === b.id) || (c.fromId === b.id && c.toId === a.id))
      );
      if (already) continue;

      const curve = computeConnectorCurve(a, b);
      created.push({
        id: `conn-chain-${Date.now()}-${i}`,
        type: 'connector',
        fromId: a.id,
        toId: b.id,
        fromPort: curve.fromPort,
        toPort: curve.toPort,
        ...curve.bounds,
        color: '#6366f1',
        strokeWidth: 2.4,
        animatedFlow: true,
        zIndex: maxZ + i + 1,
        updatedAt: Date.now(),
      });
    }

    if (created.length > 0) {
      commitElements([...elementsRef.current, ...created], created);
      showToast(`Linked ${nodes.length} notes with magnetic curves`);
    } else {
      showToast('Selected notes are already connected');
    }
  }, [selectedIds, commitElements, showToast]);

  const handleToggleSelectedConnectorFlow = useCallback(() => {
    const changed: CanvasElement[] = [];
    const next = elementsRef.current.map((el) => {
      if (!selectedIds.includes(el.id) || el.type !== 'connector' || el.locked) return el;
      const updated: ConnectorElement = {
        ...el,
        animatedFlow: !el.animatedFlow,
        updatedAt: Date.now(),
      };
      changed.push(updated);
      return updated;
    });
    if (changed.length > 0) commitElements(next, changed, false, 'Toggle flow');
  }, [selectedIds, commitElements]);

  // 1-Click AI Mind-Map Branch from any sticky note / shape
  const handleAIBranchFromElement = useCallback(
    async (targetId?: string) => {
      const idsToUse = targetId ? [targetId] : selectedIds;
      showToast('AI Copilot expanding 4 connected ideas…');
      const res = await runAIDesignAssistant({
        intent: 'branch',
        prompt: '',
        elements: elementsRef.current,
        selectedIds: idsToUse,
        providerId: activeProviderId,
        vault: aiVault,
        authSession,
        anchorWorld: getViewportCenterWorld(),
        authorName: profile.name,
      });

      if (typeof res.updatedCredits === 'number' && authSession) {
        setAuthSession({ ...authSession, creditsRemaining: res.updatedCredits });
      }
      if (res.spawnedElements && res.spawnedElements.length > 0) {
        commitElements(
          [...elementsRef.current, ...res.spawnedElements],
          res.spawnedElements
        );
        const newStickies = res.spawnedElements
          .filter((e) => e.type === 'sticky')
          .map((e) => e.id);
        setSelectedIds(newStickies);
        showToast('Spawned 4 AI mind-map branches');
      }
    },
    [
      selectedIds,
      activeProviderId,
      aiVault,
      authSession,
      getViewportCenterWorld,
      profile.name,
      commitElements,
      showToast,
    ]
  );

  // Pillar 3: 1-Click Vision Photo / Screenshot -> Editable Canvas Decompiler
  const handleDecompileImage = useCallback(
    async (imageId: string) => {
      const imgEl = elementsRef.current.find(
        (el): el is ImageElement => el.id === imageId && el.type === 'image'
      );
      if (!imgEl) return;

      showToast('Vision Decompiler extracting editable canvas nodes…');
      let pixelRegions;
      try {
        const domImg = new Image();
        domImg.crossOrigin = 'anonymous';
        await new Promise<void>((res, rej) => {
          domImg.onload = () => res();
          domImg.onerror = () => rej();
          domImg.src = imgEl.src;
        });
        const sampleW = Math.min(160, Math.max(32, domImg.naturalWidth || 120));
        const sampleH = Math.min(120, Math.max(24, domImg.naturalHeight || 90));
        const offscreen = document.createElement('canvas');
        offscreen.width = sampleW;
        offscreen.height = sampleH;
        const ctx = offscreen.getContext('2d');
        if (ctx) {
          ctx.drawImage(domImg, 0, 0, sampleW, sampleH);
          const imgData = ctx.getImageData(0, 0, sampleW, sampleH);
          pixelRegions = extractCanvasRegionsFromPixelGrid(imgData.data, sampleW, sampleH);
        }
      } catch {
        // Proceed with Vision LLM / heuristic decompile if canvas readback unavailable
      }

      const decompiled = await decompileImageToCanvasElements({
        image: imgEl,
        providerId: activeProviderId,
        vault: aiVault,
        authSession,
        pixelRegions,
      });

      const created = decompiled.elements;
      commitElements(
        [...elementsRef.current, ...created],
        created,
        false,
        `Decompiled ${imgEl.caption || 'image'}`
      );
      const selectableIds = created.filter((e) => e.type !== 'connector').map((e) => e.id);
      setSelectedIds(selectableIds);
      showToast(
        `Decompiled into ${selectableIds.length} editable nodes!`
      );
    },
    [activeProviderId, aiVault, authSession, commitElements, showToast]
  );

  // Pillar 4: Execute Chained AI Agent Pipeline on Canvas
  const handleRunAgentChain = useCallback(
    async (startNodeId: string) => {
      liveMutateElements(
        elementsRef.current.map((el) =>
          el.id === startNodeId && el.type === 'agent-node'
            ? { ...el, status: 'running', updatedAt: Date.now() }
            : el
        )
      );
      showToast('Running chained AI Agent pipeline…');

      const res = await executeAgentPipeline(
        startNodeId,
        elementsRef.current,
        aiVault,
        authSession
      );

      const updatedById = new Map(res.updatedNodes.map((n) => [n.id, n]));
      const merged = elementsRef.current.map((el) => updatedById.get(el.id) || el);
      const finalElements = [...merged, ...res.spawnedOutputs];
      commitElements(
        finalElements,
        [...res.updatedNodes, ...res.spawnedOutputs],
        false,
        'AI Agent Pipeline run'
      );

      if (res.hasCycle) {
        showToast('Cycle detected in Agent Pipeline — loop halted safely');
      } else {
        showToast(
          `Completed ${res.executedOrder.length} AI Agent node(s)${
            res.spawnedOutputs.length > 0
              ? ` · spawned ${res.spawnedOutputs.filter((s) => s.type !== 'connector').length} visuals`
              : ''
          }`
        );
      }
    },
    [aiVault, authSession, liveMutateElements, commitElements, showToast]
  );

  // Pillar 8: Voice-to-Canvas ("Speak to Draw") Dispatcher
  const handleVoiceTranscript = useCallback(
    async (transcript: string) => {
      const parsed = parseVoiceCanvasCommand(transcript);
      if (parsed.toolSwitch) {
        setActiveTool(parsed.toolSwitch);
        showToast(`Voice switched tool → ${parsed.toolSwitch}`);
        return;
      }

      showToast(`Speak-to-Draw: "${parsed.cleanPrompt.slice(0, 40)}"…`);
      const res = await runAIDesignAssistant({
        intent: parsed.intent,
        prompt: parsed.cleanPrompt,
        elements: elementsRef.current,
        selectedIds,
        providerId: activeProviderId,
        vault: aiVault,
        authSession,
        anchorWorld: getViewportCenterWorld(),
        authorName: profile.name,
      });

      if (res.updatedElements && res.updatedElements.length > 0) {
        const byId = new Map(res.updatedElements.map((u) => [u.id, u]));
        const next = elementsRef.current.map((el) => byId.get(el.id) || el);
        commitElements(next, res.updatedElements, false, `Voice: ${parsed.cleanPrompt}`);
        showToast('Applied spoken layout command');
        return;
      }

      if (res.spawnedElements && res.spawnedElements.length > 0) {
        commitElements(
          [...elementsRef.current, ...res.spawnedElements],
          res.spawnedElements,
          false,
          `Voice: ${parsed.cleanPrompt}`
        );
        setSelectedIds(
          res.spawnedElements.filter((s) => s.type !== 'connector').map((s) => s.id)
        );
        showToast('Drew spoken visual onto canvas!');
      } else if (res.reply) {
        showToast(res.reply.replace(/[*#`]/g, '').slice(0, 72));
      }
    },
    [
      selectedIds,
      activeProviderId,
      aiVault,
      authSession,
      getViewportCenterWorld,
      profile.name,
      commitElements,
      showToast,
    ]
  );
  // 1-Click Multimodal Sketch -> Live UI Component Card
  const handleAISketchToUIFromElement = useCallback(
    async (targetId?: string) => {
      const idsToUse = targetId ? [targetId] : selectedIds;
      const res = await runAIDesignAssistant({
        intent: 'sketch-to-ui',
        prompt: '',
        elements: elementsRef.current,
        selectedIds: idsToUse,
        providerId: activeProviderId,
        vault: aiVault,
        authSession,
        anchorWorld: getViewportCenterWorld(),
        authorName: profile.name,
      });

      if (res.spawnedElements && res.spawnedElements.length > 0) {
        commitElements(
          [...elementsRef.current, ...res.spawnedElements],
          res.spawnedElements
        );
        const uiCards = res.spawnedElements
          .filter((e) => e.type === 'ui-preview')
          .map((e) => e.id);
        setSelectedIds(uiCards);
        showToast('Synthesized interactive Live UI component card!');
      }
    },
    [
      selectedIds,
      activeProviderId,
      aiVault,
      authSession,
      getViewportCenterWorld,
      profile.name,
      commitElements,
      showToast,
    ]
  );

  const handleSpawnWidget = useCallback(
    (kind: WidgetKind) => {
      const meta = DESIGNER_WIDGETS.find((w) => w.kind === kind);
      if (!meta) return;
      const center = getViewportCenterWorld();
      const maxZ = elementsRef.current.reduce((m, e) => Math.max(m, e.zIndex), 0);

      const widget: WidgetElement = {
        id: `widget-${kind}-${Date.now()}`,
        type: 'widget',
        widgetKind: kind,
        x: Math.round(center.x - meta.defaultWidth / 2),
        y: Math.round(center.y - meta.defaultHeight / 2),
        width: meta.defaultWidth,
        height: meta.defaultHeight,
        color: meta.accent,
        zIndex: maxZ + 1,
        updatedAt: Date.now(),
        data: structuredClone(meta.defaultData),
      };

      commitElements([...elementsRef.current, widget], [widget]);
      setSelectedIds([widget.id]);
      setActiveTool('select');
    },
    [getViewportCenterWorld, commitElements]
  );

  const handleSpawnStickyCluster = useCallback(
    (notes: string[], anchorX?: number, anchorY?: number, color = '#fde047') => {
      const center = getViewportCenterWorld();
      const baseX = anchorX ?? center.x - 220;
      const baseY = anchorY ?? center.y - 160;
      const maxZ = elementsRef.current.reduce((m, e) => Math.max(m, e.zIndex), 0);

      const created: StickyElement[] = notes.map((txt, idx) => ({
        id: `sticky-ai-${Date.now()}-${idx}`,
        type: 'sticky',
        x: Math.round(baseX + (idx % 2) * 240),
        y: Math.round(baseY + Math.floor(idx / 2) * 185),
        width: 225,
        height: 165,
        color,
        text: txt,
        author: 'AI Studio',
        zIndex: maxZ + idx + 1,
        updatedAt: Date.now(),
      }));

      commitElements([...elementsRef.current, ...created], created);
      setSelectedIds(created.map((c) => c.id));
      showToast(`Added ${created.length} sticky notes`);
    },
    [getViewportCenterWorld, commitElements, showToast]
  );

  const handleSpawnArtboardFrame = useCallback(
    (w: number, h: number, label: string, anchorX: number, anchorY: number) => {
      const existingFrames = elementsRef.current.filter((e) => e.type === 'frame').length;
      const frame: FrameElement = {
        id: `frame-${Date.now()}`,
        type: 'frame',
        title: label,
        slideOrder: existingFrames + 1,
        x: Math.round(anchorX),
        y: Math.round(anchorY),
        width: w,
        height: h,
        color: '#0ea5e9',
        zIndex: 0,
        updatedAt: Date.now(),
      };
      commitElements([...elementsRef.current, frame], [frame]);
      setSelectedIds([frame.id]);
      showToast(`Spawned Section Frame #${frame.slideOrder}`);
    },
    [commitElements, showToast]
  );

  const handleApplyTemplate = useCallback(
    (tpl: BoardTemplate, mode: 'replace' | 'append') => {
      const fresh = tpl.buildElements();
      setIsPresenting(false);
      if (mode === 'replace') {
        setBoardTitle(tpl.name);
        setViewport({ x: 36, y: 28, zoom: 0.88 });
        commitElements(fresh, fresh, true);
      } else {
        const offset = elementsRef.current.length > 0 ? 580 : 0;
        const maxZ = elementsRef.current.reduce((m, e) => Math.max(m, e.zIndex), 0);
        const shifted = fresh.map((el, i) => ({
          ...el,
          x: el.x + offset,
          zIndex: el.type === 'frame' ? 0 : maxZ + i + 1,
        }));
        commitElements([...elementsRef.current, ...shifted], shifted);
      }
      showToast(`Loaded "${tpl.name}"`);
    },
    [commitElements, showToast]
  );

  const setRoomUrlOnly = useCallback((nextRoom: string) => {
    const clean = nextRoom.trim() || 'atelier-studio';
    setRoomId(clean);
    setPeersMap({});
    setFollowingPeerId(null);
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('room', clean);
    window.history.replaceState({}, '', nextUrl.toString());
  }, []);

  const handleSwitchRoom = useCallback(
    (nextRoom: string) => {
      const clean = nextRoom.trim() || 'atelier-studio';
      if (clean === roomId) return;
      persistCurrentBoardNow(false);

      let loaded: CanvasElement[] = [];
      let nextBoardId = `brd-${clean}`;
      let nextTitle =
        clean
          .replace(/[-_]+/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase())
          .trim() || 'Shared Studio';

      try {
        const matched = loadWorkspaceIndex().boards.find((b) => b.roomId === clean);
        if (matched) {
          nextBoardId = matched.id;
          nextTitle = matched.title;
          const wsEls = loadBoardElementsFromWorkspace(matched.id);
          if (Array.isArray(wsEls)) loaded = wsEls;
        } else {
          const saved = localStorage.getItem(`atelier_board_v2_${clean}`);
          if (saved) {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) loaded = parsed;
          }
        }
      } catch {}

      setActiveBoardId(nextBoardId);
      setBoardTitle(nextTitle);
      setRoomUrlOnly(clean);
      setSelectedIds([]);
      setIsPresenting(false);
      setHistory([]);
      setRedoStack([]);
      setBranches([]);
      setActiveBranchId('main');
      setMainHeadElements(loaded);
      setKeyframes(recordKeyframe([], loaded, `Joined room ${clean}`));
      setActiveFrameIndex(0);
      setElements(loaded);
      showToast(`Switched to room "${clean}"`);
    },
    [roomId, persistCurrentBoardNow, setRoomUrlOnly, showToast]
  );

  const handleToggleSoloMode = useCallback(() => {
    const nextSolo = !customizationRef.current.soloMode;
    setCustomization((c) => ({ ...c, soloMode: nextSolo }));
    showToast(
      nextSolo
        ? 'Switched to Solo Studio (quiet 1-person mode)'
        : 'Live Collab active — share room or follow peers'
    );
  }, [showToast]);

  const handleCreateBlankBoard = useCallback(
    (title = 'Personal Scratchpad', folderId: string | null = null, blank = true) => {
      persistCurrentBoardNow(false);
      const slug =
        title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 24) || 'board';
      const newRoom = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
      const newId = `brd-${newRoom}`;
      const starter: CanvasElement[] = blank ? [] : buildStarterElements();
      try {
        saveBoardToWorkspace({ id: newId, roomId: newRoom, title, folderId }, starter);
      } catch (err) {
        if (isQuotaExceededError(err)) {
          showToast('Browser storage quota exceeded — unable to save new board.');
          return;
        }
        throw err;
      }
      const idx = loadWorkspaceIndex();
      setWorkspaceFolders(idx.folders);
      setWorkspaceBoards(idx.boards);
      setActiveBoardId(newId);
      setBoardTitle(title);
      setRoomUrlOnly(newRoom);
      setSelectedIds([]);
      setIsPresenting(false);
      setHistory([]);
      setRedoStack([]);
      setBranches([]);
      setActiveBranchId('main');
      setMainHeadElements(starter);
      setKeyframes(recordKeyframe([], starter, `Created ${title}`));
      setActiveFrameIndex(0);
      setElements(starter);
      setViewport({ x: 0, y: 0, zoom: 1 });
      setWorkspaceOpen(false);
      showToast(`Created ${blank ? 'blank ' : ''}board "${title}"`);
    },
    [persistCurrentBoardNow, setRoomUrlOnly, showToast]
  );

  const handleDropNoteToCanvas = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      const vp = viewportRef.current;
      const sw = stageSizeRef.current.w;
      const sh = stageSizeRef.current.h;
      const worldCx = (sw / 2 - vp.x) / vp.zoom;
      const worldCy = (sh / 2 - vp.y) / vp.zoom;
      const now = Date.now();
      const maxZ = elementsRef.current.reduce((m, e) => Math.max(m, e.zIndex), 0);
      const sticky: StickyElement = {
        id: `sticky-${now}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'sticky',
        x: Math.round(worldCx - 110),
        y: Math.round(worldCy - 85),
        width: 220,
        height: 170,
        color: '#fde047',
        text: clean,
        author: customization.soloMode ? 'Personal Note' : profile.name,
        zIndex: maxZ + 1,
        updatedAt: now,
      };
      const next = [...elementsRef.current, sticky];
      commitElements(next, [sticky], false, 'Dropped note to canvas');
      setSelectedIds([sticky.id]);
      showToast('Note dropped onto canvas');
    },
    [commitElements, customization.soloMode, profile.name, showToast]
  );

  // Sorted Section Frames for Cinematic Presentation Mode
  const sortedFrames = useMemo(
    () =>
      elements
        .filter((el): el is FrameElement => el.type === 'frame')
        .sort((a, b) => a.slideOrder - b.slideOrder || a.x - b.x || a.y - b.y),
    [elements]
  );

  const focusFrameInViewport = useCallback((frame: FrameElement) => {
    const sw = stageSizeRef.current.w;
    const sh = stageSizeRef.current.h;
    const padX = 140;
    const padY = 180;
    const fitZoom = Math.min(
      1.6,
      Math.max(0.32, Math.min((sw - padX) / frame.width, (sh - padY) / frame.height))
    );
    const nextVp: Viewport = {
      zoom: Number(fitZoom.toFixed(3)),
      x: Math.round(sw / 2 - (frame.x + frame.width / 2) * fitZoom),
      y: Math.round(sh / 2 - (frame.y + frame.height / 2) * fitZoom),
    };
    setViewport(nextVp);
    mpRef.current?.sendCursor(
      lastWorldPointerRef.current.x,
      lastWorldPointerRef.current.y,
      undefined,
      [frame.id],
      nextVp
    );
  }, []);

  const handleTogglePresentation = useCallback(() => {
    if (isPresenting) {
      setIsPresenting(false);
      return;
    }
    if (sortedFrames.length === 0) {
      showToast('Press F to draw a Section Frame (or load any Template) to present slides!');
      setActiveTool('frame');
      return;
    }
    setFollowingPeerId(null);
    setIsPresenting(true);
    setPresentSlideIndex(0);
    focusFrameInViewport(sortedFrames[0]);
  }, [isPresenting, sortedFrames, focusFrameInViewport, showToast]);

  const stepSlide = useCallback(
    (delta: number) => {
      if (sortedFrames.length === 0) return;
      const nextIdx =
        (presentSlideIndex + delta + sortedFrames.length) % sortedFrames.length;
      setPresentSlideIndex(nextIdx);
      focusFrameInViewport(sortedFrames[nextIdx]);
    },
    [sortedFrames, presentSlideIndex, focusFrameInViewport]
  );

  // Global Studio Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const lower = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && lower === 'k') {
        e.preventDefault();
        if (e.shiftKey) setCommandPaletteOpen((o) => !o);
        else togglePanel('aiCopilot');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && lower === 'p') {
        e.preventDefault();
        setCommandPaletteOpen((o) => !o);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && lower === 'f') {
        e.preventDefault();
        setFindBarOpen((o) => !o);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && lower === 'o') {
        e.preventDefault();
        togglePanel('layers');
        return;
      }

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }

      if (isPresenting) {
        if (e.key === 'ArrowRight' || e.key === 'PageDown') {
          e.preventDefault();
          stepSlide(1);
          return;
        }
        if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
          e.preventDefault();
          stepSlide(-1);
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          setIsPresenting(false);
          return;
        }
      }

      if (e.key === 'Escape') {
        setPendingConnect(null);
        setContextMenu((m) => (m.open ? { ...m, open: false } : m));
        setSelectedIds([]);
        closeAllSlots();
        setIsTypingCursorChat(false);
        setFollowingPeerId(null);
        setFindBarOpen(false);
        setCommandPaletteOpen(false);
        setShortcutsModalOpen(false);
        setCustomizeModalOpen(false);
        setExportModalOpen(false);
        setWorkspaceOpen(false);
        setSettingsOpen(false);
        setAiModalOpen(false);
        setShareModalOpen(false);
        setTemplatesModalOpen(false);
        setPrototypeModalOpen(false);
        setComponentsOpen(false);
        setPrivacyModalOpen(false);
        setSpotlightMode(false);
        if (customization.zenMode) {
          setCustomization((c) => ({ ...c, zenMode: false }));
        }
        return;
      }

      const anyModalOpen =
        customizeModalOpen ||
        commandPaletteOpen ||
        shortcutsModalOpen ||
        exportModalOpen ||
        workspaceOpen ||
        aiModalOpen ||
        shareModalOpen ||
        templatesModalOpen ||
        prototypeModalOpen ||
        settingsOpen ||
        aiCopilotOpen ||
        notesOpen ||
        componentsOpen ||
        privacyModalOpen;
      if (anyModalOpen) return;

      if ((e.ctrlKey || e.metaKey) && !e.altKey && lower === 'a') {
        e.preventDefault();
        const selectableIds = elementsRef.current
          .filter((el) => el.type !== 'connector')
          .map((el) => el.id);
        setSelectedIds(selectableIds);
        if (selectableIds.length > 0) {
          showToast(`Selected all ${selectableIds.length} elements`);
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && lower === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && lower === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && lower === 'd') {
        e.preventDefault();
        handleDuplicateSelected();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && lower === 'g') {
        e.preventDefault();
        if (e.shiftKey) {
          const res = ungroupElements(elementsRef.current, selectedIds);
          if (res.changed.length > 0) {
            commitElements(res.nextElements, res.changed, false, 'Ungroup');
            showToast('Ungrouped selection');
          }
        } else {
          const res = groupElements(elementsRef.current, selectedIds);
          if (res.changed.length > 0) {
            commitElements(res.nextElements, res.changed, false, 'Group');
            showToast('Grouped selection');
          }
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && lower === 'l') {
        e.preventDefault();
        const res = toggleLockElements(elementsRef.current, selectedIds);
        if (res.changed.length > 0) {
          commitElements(res.nextElements, res.changed, false, 'Toggle Lock');
          showToast(res.locked ? 'Locked selection' : 'Unlocked selection');
        }
        return;
      }

      if (e.altKey && lower === 'c') {
        e.preventDefault();
        handleCopyStyle();
        return;
      }
      if (e.altKey && lower === 'v') {
        e.preventDefault();
        handlePasteStyle();
        return;
      }
      if (e.altKey && lower === 'i') {
        e.preventDefault();
        setActiveTool('stamp');
        return;
      }
      if (e.altKey && lower === 'm') {
        e.preventDefault();
        const next = !redlineMode;
        setRedlineMode(next);
        showToast(next ? 'Design Redline Spacing ON (Alt+M)' : 'Design Redline Spacing OFF');
        return;
      }
      if (e.altKey && lower === 's') {
        e.preventDefault();
        const next = !spotlightMode;
        setSpotlightMode(next);
        showToast(next ? 'Presentation Spotlight ON (Alt+S)' : 'Presentation Spotlight OFF');
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === ']' || e.key === '[')) {
        const ordered = [...elementsRef.current].sort((a, b) => a.zIndex - b.zIndex);
        if (ordered.length > 0) {
          e.preventDefault();
          const curIdx = selectedIds.length > 0
            ? ordered.findIndex((el) => el.id === selectedIds[0])
            : -1;
          const delta = e.key === ']' ? 1 : -1;
          const nextIdx = curIdx === -1
            ? (delta > 0 ? 0 : ordered.length - 1)
            : (curIdx + delta + ordered.length) % ordered.length;
          const nextEl = ordered[nextIdx];
          setSelectedIds(expandSelectionWithGroups(elementsRef.current, [nextEl.id]));
          if (nextEl.type !== 'connector') {
            const sw = typeof window !== 'undefined' ? window.innerWidth : 1280;
            const sh = typeof window !== 'undefined' ? window.innerHeight : 800;
            setViewport((v) => ({
              ...v,
              x: Math.round(sw / 2 - (nextEl.x + nextEl.width / 2) * v.zoom),
              y: Math.round(sh / 2 - (nextEl.y + nextEl.height / 2) * v.zoom),
            }));
          }
          setFocusRequest({ id: nextEl.id, nonce: Date.now() });
        }
        return;
      }

      // Precision Keyboard Nudge (Arrow = 1px, Shift+Arrow = 10px)
      if (
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        selectedIds.length > 0 &&
        (e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight' ||
          e.key === 'ArrowUp' ||
          e.key === 'ArrowDown')
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        const res = nudgeElements(elementsRef.current, selectedIds, dx, dy);
        if (res.changed.length > 0) {
          commitElements(res.nextElements, res.changed, false, 'Nudge');
        }
        return;
      }

      if (
        e.key === 'Tab' &&
        !e.shiftKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        selectedIds.length === 1
      ) {
        const isCanvasScoped =
          target === document.body ||
          target?.getAttribute('data-canvas-stage') === 'true' ||
          target?.getAttribute('data-element-id') === selectedIds[0];
        if (isCanvasScoped) {
          const sel = elementsRef.current.find(
            (el): el is MindMapNodeElement => el.id === selectedIds[0] && el.type === 'mindmap'
          );
          if (sel) {
            e.preventDefault();
            const maxZ = elementsRef.current.reduce((m, el) => Math.max(m, el.zIndex), 0);
            const { node, connector } = createMindMapChild(sel, elementsRef.current, maxZ);
            commitElements([...elementsRef.current, connector, node], [connector, node], false, 'Add Mind-Map Child');
            setSelectedIds([node.id]);
            setFocusRequest({ id: node.id, nonce: Date.now() });
            return;
          }
        }
      }

      if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey && selectedIds.length === 1) {
        const sel = elementsRef.current.find(
          (el): el is MindMapNodeElement => el.id === selectedIds[0] && el.type === 'mindmap'
        );
        if (sel) {
          e.preventDefault();
          const maxZ = elementsRef.current.reduce((m, el) => Math.max(m, el.zIndex), 0);
          const { node, connector } = createMindMapSibling(sel, elementsRef.current, maxZ);
          const created = connector ? [connector, node] : [node];
          commitElements([...elementsRef.current, ...created], created, false, 'Add Mind-Map Sibling');
          setSelectedIds([node.id]);
          return;
        }
      }

      if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === '!' || e.key === '1')) {
        e.preventDefault();
        handleFitBoard(false);
        return;
      }
      if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === '@' || e.key === '2')) {
        e.preventDefault();
        handleFitBoard(true);
        return;
      }
      if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && lower === 'z') {
        e.preventDefault();
        setCustomization((c) => ({ ...c, zenMode: !c.zenMode }));
        return;
      }
      if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && lower === 'r') {
        e.preventDefault();
        setCustomization((c) => ({ ...c, showRulers: !c.showRulers }));
        return;
      }
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey && settings.singleKeyShortcuts) {
        e.preventDefault();
        setShortcutsModalOpen((o) => !o);
        return;
      }
      if ((e.key === '[' || e.key === '{') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        const res = reorderElementsZ(elementsRef.current, selectedIds, e.shiftKey ? 'back' : 'backward');
        if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, 'Z-Order');
        return;
      }
      if ((e.key === ']' || e.key === '}') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        const res = reorderElementsZ(elementsRef.current, selectedIds, e.shiftKey ? 'front' : 'forward');
        if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, 'Z-Order');
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (selectedIds.length > 0) {
          e.preventDefault();
          deleteByIds(selectedIds);
        }
        return;
      }

      if (
        e.key === '/' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        settings.singleKeyShortcuts &&
        settings.cursorChatBubbles
      ) {
        e.preventDefault();
        setIsTypingCursorChat(true);
        return;
      }

      if (!settings.singleKeyShortcuts) {
        return;
      }

      const keyMap: Record<string, ToolType> = {
        v: 'select',
        h: 'hand',
        f: 'frame',
        l: 'connector',
        p: 'pen',
        m: 'highlighter',
        e: 'eraser',
        s: 'sticky',
        r: 'rect',
        c: 'rounded',
        o: 'ellipse',
        d: 'diamond',
        g: 'triangle',
        a: 'arrow',
        t: 'text',
        n: 'agent',
        b: 'swimlane',
        q: 'comment',
        k: 'laser',
        x: 'mindmap',
        j: 'code',
        u: 'embed',
        y: 'eyedropper',
      };
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
        const mapped = keyMap[lower];
        if (mapped) {
          closePanel('widgets');
          setActiveTool(mapped);
        } else if (lower === 'w') {
          togglePanel('widgets');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedIds,
    isPresenting,
    stepSlide,
    settings.cursorChatBubbles,
    settings.singleKeyShortcuts,
    customization.zenMode,
    customizeModalOpen,
    commandPaletteOpen,
    shortcutsModalOpen,
    exportModalOpen,
    workspaceOpen,
    aiModalOpen,
    shareModalOpen,
    templatesModalOpen,
    prototypeModalOpen,
    settingsOpen,
    aiCopilotOpen,
    notesOpen,
    componentsOpen,
    privacyModalOpen,
    redlineMode,
    spotlightMode,
    togglePanel,
    closePanel,
    closeAllSlots,
    handleUndo,
    handleRedo,
    handleDuplicateSelected,
    deleteByIds,
    commitElements,
    handleCopyStyle,
    handlePasteStyle,
    handleFitBoard,
    showToast,
  ]);

  const peersList = useMemo(() => Object.values(peersMap), [peersMap]);
  const followedPeer = followingPeerId ? peersMap[followingPeerId] : undefined;

  const configuredAICount = useMemo(
    () => AI_PROVIDERS.filter((p) => isProviderReady(p.id, aiVault)).length,
    [aiVault]
  );
  const activeSettingsCount = useMemo(
    () => Object.values(settings).filter(Boolean).length,
    [settings]
  );

  const connectableSelectedCount = useMemo(
    () =>
      elements.filter((el) => selectedIds.includes(el.id) && isConnectableElement(el)).length,
    [elements, selectedIds]
  );

  const hasSelectedConnector = useMemo(
    () => elements.some((el) => selectedIds.includes(el.id) && el.type === 'connector'),
    [elements, selectedIds]
  );

  const activeSlide = sortedFrames[presentSlideIndex] || sortedFrames[0];
  const huddlePeerCount = useMemo(
    () =>
      (inHuddle ? 1 : 0) +
      Object.entries(huddlePeerStates).filter(
        ([pid, st]) => pid !== profile.peerId && st.inHuddle && peersMap[pid]
      ).length,
    [inHuddle, huddlePeerStates, profile.peerId, peersMap]
  );

  const activeThemeRaw = STUDIO_THEMES[customization.themeId] || STUDIO_THEMES.alabaster;
  const activeTheme = settings.darkMode
    ? activeThemeRaw.isDark
      ? activeThemeRaw
      : STUDIO_THEMES.obsidian
    : !activeThemeRaw.isDark
    ? activeThemeRaw
    : STUDIO_THEMES.alabaster;
  const effectiveDark = settings.darkMode;

  const selectedElements = useMemo(
    () => elements.filter((el) => selectedIds.includes(el.id)),
    [elements, selectedIds]
  );

  const commandPaletteItems = useMemo<CommandPaletteItem[]>(() => {
    if (!commandPaletteOpen) return [];
    const items: CommandPaletteItem[] = [
      { id: 'cmd-fit', label: 'Fit Entire Board to View', category: 'View', shortcut: '⇧1', run: () => handleFitBoard(false) },
      { id: 'cmd-fit-sel', label: 'Zoom to Selection', category: 'View', shortcut: '⇧2', run: () => handleFitBoard(true) },
      { id: 'cmd-zen', label: 'Toggle Zen Focus Mode', category: 'View', shortcut: '⇧Z', run: () => setCustomization((c) => ({ ...c, zenMode: !c.zenMode })) },
      { id: 'cmd-rulers', label: 'Toggle Precision Pixel Rulers', category: 'View', shortcut: '⇧R', run: () => setCustomization((c) => ({ ...c, showRulers: !c.showRulers })) },
      { id: 'cmd-layers', label: 'Toggle Layers & Bookmarks Outline', category: 'View', shortcut: '⌘⇧O', run: () => togglePanel('layers') },
      { id: 'cmd-find', label: 'Find & Replace Text on Canvas', category: 'Search', shortcut: '⌘F', run: () => setFindBarOpen(true) },
      { id: 'cmd-customize', label: 'Open Customize Studio', category: 'Studio', run: () => setCustomizeModalOpen(true) },
      { id: 'cmd-shortcuts', label: 'Keyboard Shortcuts & Board Analytics', category: 'Studio', shortcut: '?', run: () => setShortcutsModalOpen(true) },
      { id: 'cmd-bookmark', label: 'Save Current Camera Bookmark', category: 'Bookmark', run: () => handleAddBookmark(`View ${customization.bookmarks.length + 1}`) },
      { id: 'cmd-laser', label: 'Tool: Laser Pointer', category: 'Tools', shortcut: 'K', run: () => setActiveTool('laser') },
      { id: 'cmd-mindmap', label: 'Tool: Mind-Map Node', category: 'Tools', shortcut: 'X', run: () => setActiveTool('mindmap') },
      { id: 'cmd-code', label: 'Tool: Syntax Code Block', category: 'Tools', shortcut: 'J', run: () => setActiveTool('code') },
      { id: 'cmd-embed', label: 'Tool: Web Embed & Link Card', category: 'Tools', shortcut: 'U', run: () => setActiveTool('embed') },
      { id: 'cmd-stamp', label: 'Tool: Vector Stamps', category: 'Tools', shortcut: '⌥I', run: () => setActiveTool('stamp') },
      { id: 'cmd-eyedrop', label: 'Tool: Style Eyedropper', category: 'Tools', shortcut: 'Y', run: () => setActiveTool('eyedropper') },
      { id: 'cmd-templates', label: 'Browse 55 Board Templates', category: 'Studio', run: () => setTemplatesModalOpen(true) },
      { id: 'cmd-export', label: 'Open Export Studio (SVG / PNG / PDF / React)', category: 'Studio', run: () => setExportModalOpen(true) },
      { id: 'cmd-design-artboards', label: 'Design: Drop Device Artboard Spawner', category: 'Design', run: () => handleSpawnWidget('device-artboards') },
      { id: 'cmd-design-critique', label: 'Design: Drop Design Critique Scorecard', category: 'Design', run: () => handleSpawnWidget('design-critique') },
      { id: 'cmd-lesson-flashcards', label: 'Lesson: Drop Interactive Flashcards', category: 'Lesson', run: () => handleSpawnWidget('lesson-flashcard') },
      { id: 'cmd-lesson-objectives', label: 'Lesson: Drop Objectives & Rubric Checklist', category: 'Lesson', run: () => handleSpawnWidget('lesson-objectives') },
      {
        id: 'cmd-lesson-md',
        label: 'Lesson: Copy Study Guide (Markdown)',
        category: 'Lesson',
        run: () => {
          const md = buildLessonSummaryMarkdown(boardTitle, elementsRef.current);
          if (!navigator.clipboard?.writeText) {
            showToast('Clipboard unavailable in this context');
            return;
          }
          navigator.clipboard
            .writeText(md)
            .then(() => showToast('Copied Lesson Study Guide (Markdown)'))
            .catch(() => showToast('Could not copy to clipboard'));
        },
      },
      { id: 'cmd-meeting-agenda', label: 'Meeting: Drop Agenda & Timeboxer', category: 'Meeting', run: () => handleSpawnWidget('meeting-agenda') },
      { id: 'cmd-meeting-actions', label: 'Meeting: Drop Action Items & Owners', category: 'Meeting', run: () => handleSpawnWidget('action-items') },
      {
        id: 'cmd-meeting-md',
        label: 'Meeting: Copy Meeting Minutes (Markdown)',
        category: 'Meeting',
        run: () => {
          const md = buildMeetingMinutesMarkdown(boardTitle, elementsRef.current);
          if (!navigator.clipboard?.writeText) {
            showToast('Clipboard unavailable in this context');
            return;
          }
          navigator.clipboard
            .writeText(md)
            .then(() => showToast('Copied Meeting Minutes (Markdown)'))
            .catch(() => showToast('Could not copy to clipboard'));
        },
      },
      {
        id: 'cmd-magic-ink',
        label: `Premium: Toggle Magic Ink Shape Recognition (${magicInkEnabled ? 'ON' : 'OFF'})`,
        category: 'Premium',
        run: () => {
          setMagicInkEnabled((v) => !v);
          showToast(!magicInkEnabled ? 'Magic Ink ON — draw shapes freehand!' : 'Magic Ink OFF');
        },
      },
      {
        id: 'cmd-redline',
        label: `Design: Toggle Redline Spacing & Distance Overlay (${redlineMode ? 'ON' : 'OFF'})`,
        category: 'Design',
        shortcut: '⌥M',
        run: () => setRedlineMode((r) => !r),
      },
      {
        id: 'cmd-spotlight',
        label: `Present: Toggle Presentation Spotlight Dimmer (${spotlightMode ? 'ON' : 'OFF'})`,
        category: 'Lesson',
        shortcut: '⌥S',
        run: () => setSpotlightMode((s) => !s),
      },
      {
        id: 'cmd-components',
        label: 'Design: Open Reusable Component Library',
        category: 'Design',
        run: () => {
          closeSlot('right');
          setComponentsOpen(true);
        },
      },
      {
        id: 'cmd-cluster-stickies',
        label: 'Meeting: Auto-Cluster Stickies by Color',
        category: 'Meeting',
        run: () => {
          const res = clusterStickiesByColor(
            elementsRef.current,
            selectedIds.length >= 2 ? selectedIds : undefined
          );
          if (res.clusterCount > 0) {
            commitElements(res.nextElements, res.changed, false, 'Cluster stickies');
            showToast(`Clustered stickies into ${res.clusterCount} labeled columns`);
          } else {
            showToast('Add at least 2 unlocked sticky notes to auto-cluster');
          }
        },
      },
      {
        id: 'cmd-widget-confidence',
        label: 'Meeting / Lesson: Drop Confidence & Fist-of-Five Poll',
        category: 'Meeting',
        run: () => handleSpawnWidget('confidence-meter'),
      },
      {
        id: 'cmd-widget-math',
        label: 'Lesson: Drop Math & Equation Formula Renderer',
        category: 'Lesson',
        run: () => handleSpawnWidget('math-formula'),
      },
      {
        id: 'cmd-flip-h',
        label: 'Design: Flip Selection Horizontally',
        category: 'Design',
        run: () => {
          const res = flipElements(elementsRef.current, selectedIds, 'horizontal');
          if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, 'Flip H');
        },
      },
      {
        id: 'cmd-flip-v',
        label: 'Design: Flip Selection Vertically',
        category: 'Design',
        run: () => {
          const res = flipElements(elementsRef.current, selectedIds, 'vertical');
          if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, 'Flip V');
        },
      },
      {
        id: 'cmd-privacy-backup',
        label: 'Studio: Full Workspace Backup, Privacy Center & About',
        category: 'Studio',
        run: () => setPrivacyModalOpen(true),
      },
    ];

    for (const id of Object.keys(STUDIO_THEMES) as StudioThemeId[]) {
      const t = STUDIO_THEMES[id];
      items.push({
        id: `theme-${id}`,
        label: `Theme: ${t.name}`,
        category: 'Theme',
        run: () => {
          setCustomization((c) => ({ ...c, themeId: id, accentColor: t.defaultAccent }));
          setSettings((s) => ({ ...s, darkMode: t.isDark }));
        },
      });
    }

    for (const pat of ['dots', 'graph', 'isometric', 'ruled', 'blank'] as const) {
      items.push({
        id: `grid-${pat}`,
        label: `Grid Pattern: ${pat}`,
        category: 'Grid',
        run: () => setCustomization((c) => ({ ...c, gridPattern: pat })),
      });
    }

    for (const bm of customization.bookmarks) {
      items.push({
        id: `bm-${bm.id}`,
        label: `Jump to Bookmark: ${bm.name}`,
        category: 'Bookmark',
        run: () => setViewport(bm.viewport),
      });
    }

    for (const el of elements) {
      if (el.type === 'frame' || el.type === 'sticky' || el.type === 'mindmap' || el.type === 'code-block') {
        const title =
          el.type === 'frame' || el.type === 'code-block'
            ? el.title
            : el.text.slice(0, 36);
        if (!title) continue;
        items.push({
          id: `jump-${el.id}`,
          label: `Jump to ${el.type}: ${title}`,
          category: 'Element',
          run: () => {
            setSelectedIds([el.id]);
            const sw = stageSizeRef.current.w;
            const sh = stageSizeRef.current.h;
            setViewport((v) => ({
              ...v,
              x: Math.round(sw / 2 - (el.x + el.width / 2) * v.zoom),
              y: Math.round(sh / 2 - (el.y + el.height / 2) * v.zoom),
            }));
          },
        });
      }
    }

    return items;
  }, [
    commandPaletteOpen,
    customization.bookmarks,
    elements,
    boardTitle,
    selectedIds,
    magicInkEnabled,
    redlineMode,
    spotlightMode,
    handleAddBookmark,
    handleFitBoard,
    handleSpawnWidget,
    commitElements,
    showToast,
  ]);

  return (
    <MotionConfig reducedMotion={settings.reducedMotion ? 'always' : 'user'}>
      <div
        className={`workspace-grid-shell ${effectiveDark ? 'dark' : ''}`}
        data-reduced-motion={settings.reducedMotion ? 'true' : undefined}
      >
        <a
          href="#canvas-stage"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:px-3 focus:py-2 focus:rounded-xl focus:bg-indigo-600 focus:text-white focus:text-xs focus:font-semibold focus:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        >
          Skip to canvas
        </a>
      {/* Subtle Studio Action Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 pointer-events-none shadow-lg ${
              settings.darkMode
                ? 'bg-zinc-900/95 border-zinc-700 text-zinc-100'
                : 'bg-zinc-900 text-white border-zinc-800'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live Follow-Collaborator Banner */}
      <AnimatePresence>
        {followedPeer && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-semibold flex items-center gap-2 shadow-xl"
          >
            <Eye className="w-3.5 h-3.5 animate-pulse" />
            <span>Following {followedPeer.name}’s camera</span>
            <button
              type="button"
              onClick={() => setFollowingPeerId(null)}
              className="ml-1 px-2 py-0.5 rounded-full bg-white/20 hover:bg-white/30 text-[10px]"
            >
              Stop
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cinematic Frame Presentation Walkthrough HUD */}
      <AnimatePresence>
        {isPresenting && activeSlide && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 px-3 py-1.5 rounded-2xl border shadow-2xl flex items-center gap-2 ${
              settings.darkMode
                ? 'bg-zinc-900/95 border-emerald-500/50 text-zinc-100'
                : 'bg-white/95 border-emerald-500/40 text-zinc-900'
            }`}
          >
            <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-500 text-[10px] font-mono font-bold flex items-center gap-1">
              <Presentation className="w-3 h-3" />
              Slide {presentSlideIndex + 1} / {sortedFrames.length}
            </span>

            <span className="text-xs font-semibold max-w-[240px] truncate px-1">
              {activeSlide.title}
            </span>

            <div className="flex items-center gap-1 pl-1 border-l border-zinc-500/20">
              <button
                type="button"
                onClick={() => stepSlide(-1)}
                title="Previous Frame (←)"
                className="p-1 rounded-lg hover:bg-zinc-500/15 transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => stepSlide(1)}
                title="Next Frame (→)"
                className="p-1 rounded-lg hover:bg-zinc-500/15 transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsPresenting(false)}
                title="Exit Presentation (Esc)"
                className="p-1 rounded-lg hover:bg-rose-500/15 text-rose-500 transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {!customization.zenMode && (
        <TopBar
          boardTitle={boardTitle}
          onChangeBoardTitle={setBoardTitle}
          workspaceBoardCount={Math.max(1, workspaceBoards.length)}
          onOpenWorkspace={() => {
            closeSlot('left');
            setWorkspaceOpen(true);
          }}
          roomId={roomId}
          connectionStatus={connectionStatus}
          profile={profile}
          onUpdateProfile={(patch) => setProfile((prev) => ({ ...prev, ...patch }))}
          peers={peersList}
          followingPeerId={followingPeerId}
          onToggleFollowPeer={(peerId) => {
            setIsPresenting(false);
            setFollowingPeerId((cur) => {
              const next = cur === peerId ? null : peerId;
              if (next && peersMap[next]) {
                showToast(`Following ${peersMap[next].name}`);
              }
              return next;
            });
          }}
          configuredAICount={configuredAICount}
          authSession={authSession}
          frameCount={sortedFrames.length}
          isPresenting={isPresenting}
          onTogglePresentation={handleTogglePresentation}
          onOpenPrototypePlayer={() => setPrototypeModalOpen(true)}
          isTimelineOpen={timelineOpen}
          onToggleTimeline={() => togglePanel('timeline')}
          isLayersOpen={layersOpen}
          onToggleLayers={() => togglePanel('layers')}
          soloMode={customization.soloMode}
          onToggleSoloMode={handleToggleSoloMode}
          isNotesOpen={notesOpen}
          onToggleNotes={() => togglePanel('notes')}
          focusTimerLabel={focusTimerLabel}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          onOpenCustomizeModal={() => setCustomizeModalOpen(true)}
          onOpenShortcutsModal={() => setShortcutsModalOpen(true)}
          onFitBoard={() => handleFitBoard(false)}
          onToggleZenMode={() => setCustomization((c) => ({ ...c, zenMode: !c.zenMode }))}
          inHuddle={inHuddle}
          huddleMuted={huddleMuted}
          huddlePeerCount={huddlePeerCount}
          onVoiceTranscript={handleVoiceTranscript}
          onJoinHuddle={async () => {
            const remoteIds = peersList
              .filter((p) => !p.isSimulated && huddlePeerStates[p.peerId]?.inHuddle)
              .map((p) => p.peerId);
            await huddleManagerRef.current?.join(remoteIds);
            setInHuddle(true);
            setHuddleMuted(false);
            showToast('Joined live Room Audio Huddle');
          }}
          onLeaveHuddle={() => {
            huddleManagerRef.current?.leave();
            setInHuddle(false);
            setHuddleMuted(false);
            showToast('Left Room Audio Huddle');
          }}
          onToggleHuddleMute={() => {
            const nextMuted = huddleManagerRef.current?.toggleMute() ?? !huddleMuted;
            setHuddleMuted(nextMuted);
          }}
          activeSettingsCount={activeSettingsCount}
          isAICopilotOpen={aiCopilotOpen}
          onToggleAICopilot={() => togglePanel('aiCopilot')}
          zoom={viewport.zoom}
          darkMode={effectiveDark}
          glassmorphism={settings.glassmorphism}
          reducedMotion={settings.reducedMotion}
          onZoomIn={() =>
            setViewport((v) => ({ ...v, zoom: Math.min(3.5, v.zoom * 1.18) }))
          }
          onZoomOut={() =>
            setViewport((v) => ({ ...v, zoom: Math.max(0.18, v.zoom / 1.18) }))
          }
          onResetView={() => setViewport({ x: 0, y: 0, zoom: 1 })}
          onOpenTemplates={() => setTemplatesModalOpen(true)}
          onOpenAIModal={() => setAiModalOpen(true)}
          onOpenExportModal={() => setExportModalOpen(true)}
          onOpenShareModal={() => setShareModalOpen(true)}
          onOpenSettings={() => {
            closeSlot('right');
            setSettingsOpen(true);
          }}
          showRulers={customization.showRulers}
        />
      )}

      {customization.zenMode && (
        <button
          type="button"
          onClick={() => setCustomization((c) => ({ ...c, zenMode: false }))}
          className="fixed top-4 right-4 z-50 px-3 py-1.5 rounded-full bg-indigo-600/90 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xl backdrop-blur-md"
        >
          <Maximize2 className="w-3.5 h-3.5" /> Exit Zen Mode (⇧Z)
        </button>
      )}

      {/* Left Docked Rail: Outline & Views + AI Copilot */}
      {!customization.zenMode && (
        <DockedPanelRail
          region="left"
          ariaLabel="Left Studio Sidebar"
          darkMode={effectiveDark}
          activeTabId={leftRailTab}
          onSelectTab={(id) => setLeftRailTab(id as 'layers' | 'ai-copilot')}
          tabs={[
            {
              id: 'layers',
              label: 'Outline & Views',
              isOpen: layersOpen,
              onClose: () => closePanel('layers', { restoreFocus: true }),
              widthClass: 'w-64',
            },
            {
              id: 'ai-copilot',
              label: 'AI Copilot',
              isOpen: aiCopilotOpen,
              onClose: () => closePanel('aiCopilot', { restoreFocus: true }),
              widthClass: 'w-[340px]',
            },
          ]}
          renderPanel={(activeId) =>
            activeId === 'layers' ? (
              <LayersOutlinePanel
                open={layersOpen}
                darkMode={effectiveDark}
                elements={elements}
                selectedIds={selectedIds}
                bookmarks={customization.bookmarks}
                onClose={() => closePanel('layers', { restoreFocus: true })}
                onSelectAndFocus={(el, additive) => {
                  setFollowingPeerId(null);
                  if (additive) {
                    setSelectedIds((prev) =>
                      prev.includes(el.id)
                        ? prev.filter((id) => id !== el.id)
                        : expandSelectionWithGroups(elementsRef.current, [...prev, el.id])
                    );
                    return;
                  }
                  setSelectedIds(expandSelectionWithGroups(elementsRef.current, [el.id]));
                  const sw = stageSizeRef.current.w;
                  const sh = stageSizeRef.current.h;
                  setViewport((v) => ({
                    ...v,
                    x: Math.round(sw / 2 - (el.x + el.width / 2) * v.zoom),
                    y: Math.round(sh / 2 - (el.y + el.height / 2) * v.zoom),
                  }));
                }}
                onToggleLock={(id) => {
                  const res = toggleLockElements(elementsRef.current, [id]);
                  if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, 'Lock');
                }}
                onAddBookmark={handleAddBookmark}
                onJumpBookmark={(bm) => {
                  setFollowingPeerId(null);
                  setViewport(bm.viewport);
                }}
                onDeleteBookmark={(id) =>
                  setCustomization((c) => ({
                    ...c,
                    bookmarks: c.bookmarks.filter((b) => b.id !== id),
                  }))
                }
              />
            ) : (
              <Suspense fallback={null}>
                <AICopilotDrawer
                  open={aiCopilotOpen}
                  onClose={() => closePanel('aiCopilot', { restoreFocus: true })}
                  elements={elements}
                  selectedIds={selectedIds}
                  activeProviderId={activeProviderId}
                  aiVault={aiVault}
                  authSession={authSession}
                  onUpdateAuthCredits={(credits) => {
                    if (authSession) {
                      const updated = { ...authSession, creditsRemaining: credits };
                      saveAuthSession(updated);
                      setAuthSession(updated);
                    }
                  }}
                  onChangeActiveProvider={setActiveProviderId}
                  onUpdateProviderConfig={handleUpdateProviderConfig}
                  onOpenAIKeyVault={() => setAiModalOpen(true)}
                  onSpawnElements={(spawned) => {
                    commitElements([...elementsRef.current, ...spawned], spawned);
                    setSelectedIds(
                      spawned.filter((s) => s.type !== 'connector').map((s) => s.id)
                    );
                    showToast('AI Visual Co-Creator added custom visuals to canvas');
                  }}
                  onUpdateElements={(updatedList) => {
                    const byId = new Map(updatedList.map((u) => [u.id, u]));
                    const next = elementsRef.current.map((el) => byId.get(el.id) || el);
                    commitElements(next, updatedList);
                    showToast(`Updated ${updatedList.length} canvas items`);
                  }}
                  onSpawnSuggestedStickies={(notes) =>
                    handleSpawnStickyCluster(notes, undefined, undefined, '#fde047')
                  }
                  getViewportCenterWorld={getViewportCenterWorld}
                  authorName={profile.name}
                  darkMode={effectiveDark}
                  glassmorphism={settings.glassmorphism}
                  reducedMotion={settings.reducedMotion}
                />
              </Suspense>
            )
          }
        />
      )}

      {/* Center Canvas Stage Grid Cell */}
      <main
        id="canvas-stage"
        tabIndex={-1}
        data-dock-region="stage"
        className="workspace-area-stage relative focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500"
      >
        <h1 className="sr-only">FolioBoard Workspace</h1>
        <CanvasStage
        elements={elements}
        selectedIds={selectedIds}
        onSelectIds={setSelectedIds}
        activeTool={activeTool}
        onSelectTool={setActiveTool}
        activeColor={activeColor}
        onSelectColor={handleSelectColor}
        activeStampKind={activeStampKind}
        strokeWidth={strokeWidth}
        shapeFilled={shapeFilled}
        viewport={viewport}
        onViewportChange={(nextVp) => {
          if (followingPeerId) setFollowingPeerId(null);
          setViewport(nextVp);
          if (!customization.soloMode) {
            mpRef.current?.sendCursor(
              lastWorldPointerRef.current.x,
              lastWorldPointerRef.current.y,
              cursorChatText || undefined,
              selectedIds,
              nextVp
            );
          }
        }}
        settings={settings}
        customization={customization}
        profile={profile}
        peers={peersList}
        cursorChatText={cursorChatText}
        isTypingCursorChat={isTypingCursorChat}
        onChangeCursorChat={(txt) => {
          setCursorChatText(txt);
          if (!customization.soloMode) {
            mpRef.current?.sendCursor(
              lastWorldPointerRef.current.x,
              lastWorldPointerRef.current.y,
              txt || undefined,
              selectedIds,
              viewportRef.current
            );
          }
        }}
        onCloseCursorChat={() => setIsTypingCursorChat(false)}
        onPointerWorldMove={(wx, wy) => {
          lastWorldPointerRef.current = { x: wx, y: wy };
          if (customization.soloMode) return;
          mpRef.current?.sendCursor(
            wx,
            wy,
            cursorChatText || undefined,
            selectedIds,
            viewportRef.current
          );
        }}
        onCommitElements={(next, upserts, prevSnap) =>
          commitElements(next, upserts, false, 'Canvas edit', prevSnap)
        }
        onLiveMutateElements={liveMutateElements}
        onDeleteIds={deleteByIds}
        onSampleStyle={handleCopyStyle}
        onOpenContextMenu={(sx, sy) =>
          setContextMenu({ open: true, screenX: sx, screenY: sy })
        }
        onAIBranchElement={(elId) => handleAIBranchFromElement(elId)}
        onAISketchToUIElement={(elId) => handleAISketchToUIFromElement(elId)}
        onDecompileImage={handleDecompileImage}
        onRunAgentChain={handleRunAgentChain}
        onDropFiles={(files, worldPt) => handleInsertFilesAtWorld(files, worldPt)}
        onNotify={showToast}
        activeProviderId={activeProviderId}
        aiVault={aiVault}
        authSession={authSession}
        onChangeActiveProvider={setActiveProviderId}
        onUpdateProviderConfig={handleUpdateProviderConfig}
        onOpenAIModal={() => setAiModalOpen(true)}
        onSpawnStickyCluster={(notes, ax, ay, col) =>
          handleSpawnStickyCluster(notes, ax, ay, col)
        }
        onSpawnArtboardFrame={handleSpawnArtboardFrame}
        onRenderedCountChange={setRenderedCount}
        onStageResize={handleStageResize}
        magicInkEnabled={magicInkEnabled}
        redlineMode={redlineMode}
        spotlightMode={spotlightMode}
        pendingConnect={pendingConnect}
        onStartConnect={(fromId, fromPort) => {
          setPendingConnect({ fromId, fromPort });
        }}
        onCancelConnect={() => setPendingConnect(null)}
        focusRequest={focusRequest}
      />

      {!customization.zenMode && (
        <MinimapAndHud
          elements={elements}
          renderedCount={renderedCount}
          viewport={viewport}
          stageWidth={stageSize.w}
          stageHeight={stageSize.h}
          onJumpToWorld={(wx, wy) =>
            setViewport((v) => ({
              ...v,
              x: stageSizeRef.current.w / 2 - wx * v.zoom,
              y: stageSizeRef.current.h / 2 - wy * v.zoom,
            }))
          }
          onFitBoard={() => handleFitBoard(false)}
          showMinimap={settings.showMinimap}
          showFps={settings.fpsOverlay}
          darkMode={effectiveDark}
          glassmorphism={settings.glassmorphism}
        />
      )}
      </main>

      {/* Right Docked Rail: Inspector + Personal Notes */}
      {!customization.zenMode && (
        <DockedPanelRail
          region="right"
          ariaLabel="Right Studio Sidebar"
          darkMode={effectiveDark}
          activeTabId={rightRailTab}
          onSelectTab={(id) => setRightRailTab(id as 'inspector' | 'notes')}
          tabs={[
            {
              id: 'inspector',
              label: 'Inspector',
              isOpen: selectedElements.length > 0,
              widthClass: 'w-72',
            },
            {
              id: 'notes',
              label: 'Personal Notes',
              isOpen: notesOpen,
              onClose: () => setNotesOpen(false),
              widthClass: 'w-72',
            },
          ]}
          renderPanel={(activeId) =>
            activeId === 'inspector' ? (
              <PropertiesInspector
                selectedElements={selectedElements}
                darkMode={effectiveDark}
                copiedStyle={copiedStyle}
                onPatchElements={handlePatchElements}
                onPreviewPatchElements={handlePreviewPatchElements}
                onAlign={(mode) => {
                  const res = alignElements(elementsRef.current, selectedIds, mode);
                  if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, `Align ${mode}`);
                }}
                onDistribute={(axis) => {
                  const res = distributeElements(elementsRef.current, selectedIds, axis);
                  if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, `Distribute ${axis}`);
                }}
                onMatchSize={(dim) => {
                  const res = matchElementSizes(elementsRef.current, selectedIds, dim);
                  if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, `Match ${dim}`);
                }}
                onTidyGrid={() => {
                  const res = tidyGridElements(elementsRef.current, selectedIds);
                  if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, 'Tidy grid');
                }}
                onGroup={() => {
                  const res = groupElements(elementsRef.current, selectedIds);
                  if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, 'Group');
                }}
                onUngroup={() => {
                  const res = ungroupElements(elementsRef.current, selectedIds);
                  if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, 'Ungroup');
                }}
                onToggleLock={() => {
                  const res = toggleLockElements(elementsRef.current, selectedIds);
                  if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, 'Lock toggle');
                }}
                onReorderZ={(action) => {
                  const res = reorderElementsZ(elementsRef.current, selectedIds, action);
                  if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, `Z ${action}`);
                }}
                onCopyStyle={() => handleCopyStyle()}
                onPasteStyle={handlePasteStyle}
                onFlip={(axis) => {
                  const res = flipElements(elementsRef.current, selectedIds, axis);
                  if (res.changed.length > 0) {
                    commitElements(res.nextElements, res.changed, false, `Flip ${axis}`);
                  }
                }}
                onBeautifyStroke={() => {
                  const pen = elementsRef.current.find(
                    (e) => e.id === selectedIds[0] && e.type === 'pen' && !e.locked
                  );
                  if (!pen || pen.type !== 'pen') return;
                  const shape = convertPenToRecognizedShape(pen);
                  if (!shape) {
                    showToast('Could not recognize a geometric shape from this stroke');
                    return;
                  }
                  const next = elementsRef.current.map((e) => (e.id === pen.id ? shape : e));
                  commitElements(next, undefined, true, 'Magic Ink beautify');
                  setSelectedIds([shape.id]);
                  showToast(`Converted stroke → ${shape.shape}`);
                }}
                onSaveAsComponent={() => setComponentsOpen(true)}
              />
            ) : (
              <Suspense fallback={null}>
                <PersonalNotesDrawer
                  open={notesOpen}
                  darkMode={effectiveDark}
                  focusDurationSec={focusDurationSec}
                  focusRemainingSec={focusRemainingSec}
                  focusRunning={focusRunning}
                  onSelectFocusPreset={(sec) => {
                    setFocusRunning(false);
                    setFocusDurationSec(sec);
                    setFocusRemainingSec(sec);
                  }}
                  onToggleFocusRunning={() => {
                    if (!focusRunning && focusRemainingSec <= 0) {
                      setFocusRemainingSec(focusDurationSec);
                    }
                    setFocusRunning((r) => !r);
                  }}
                  onResetFocusTimer={() => {
                    setFocusRunning(false);
                    setFocusRemainingSec(focusDurationSec);
                  }}
                  onDropNoteToCanvas={handleDropNoteToCanvas}
                  onNewBlankBoard={() => {
                    handleCreateBlankBoard(`Solo Board ${workspaceBoards.length + 1}`, null, true);
                    setNotesOpen(false);
                  }}
                  onClose={() => setNotesOpen(false)}
                />
              </Suspense>
            )
          }
        />
      )}

      {/* Bottom Docked Tray: Time-Travel Scrubber + Studio Widgets */}
      {!customization.zenMode && (
        <DockedPanelRail
          region="bottom"
          ariaLabel="Bottom Studio Tray"
          darkMode={effectiveDark}
          activeTabId={bottomTrayTab}
          onSelectTab={(id) => setBottomTrayTab(id as 'timeline' | 'widgets')}
          tabs={[
            {
              id: 'timeline',
              label: 'Time-Travel',
              isOpen: timelineOpen,
              onClose: () => setTimelineOpen(false),
            },
            {
              id: 'widgets',
              label: 'Studio Widgets',
              isOpen: widgetsOpen,
              onClose: () => setWidgetsOpen(false),
            },
          ]}
          renderPanel={(activeId) =>
            activeId === 'timeline' ? (
              <TimelineScrubberBar
                open={timelineOpen}
                darkMode={effectiveDark}
                keyframes={keyframes}
                activeFrameIndex={activeFrameIndex}
                branches={branches}
                activeBranchId={activeBranchId}
                mainHeadElements={mainHeadElements}
                onScrubFrame={(idx) => {
                  setActiveFrameIndex(idx);
                  const kf = keyframes[idx];
                  if (kf) {
                    const cloned = structuredClone(kf.elements);
                    setElements(cloned);
                    setSelectedIds([]);
                    mpRef.current?.sendElementsBatch(cloned, true);
                  }
                }}
                onSelectBranch={(branchId) => {
                  setActiveBranchId(branchId);
                  if (branchId === 'main') {
                    const head = structuredClone(mainHeadElements);
                    setElements(head);
                    mpRef.current?.sendElementsBatch(head, true);
                    showToast('Switched to main canvas branch');
                  } else {
                    const found = branches.find((b) => b.id === branchId);
                    if (found) {
                      const head = structuredClone(found.headElements);
                      setElements(head);
                      mpRef.current?.sendElementsBatch(head, true);
                      showToast(`Switched to branch "${found.name}"`);
                    }
                  }
                }}
                onForkFromCurrent={(branchName) => {
                  const baseKf =
                    keyframes[activeFrameIndex] ||
                    recordKeyframe([], elementsRef.current, 'Fork base')[0];
                  const forked = forkCanvasBranch(branchName, activeBranchId, baseKf);
                  setBranches((prev) => [...prev, forked]);
                  setActiveBranchId(forked.id);
                  setElements(structuredClone(forked.headElements));
                  showToast(`Forked visual branch "${forked.name}"`);
                }}
                onMergeActiveBranchIntoMain={() => {
                  const activeBranch = branches.find((b) => b.id === activeBranchId);
                  if (!activeBranch) return;
                  const merged = mergeCanvasBranch(mainHeadElements, activeBranch.headElements);
                  setMainHeadElements(merged);
                  setActiveBranchId('main');
                  commitElements(merged, merged, true, `Merged branch ${activeBranch.name}`);
                  showToast(`Merged "${activeBranch.name}" into main!`);
                }}
                onClose={() => setTimelineOpen(false)}
              />
            ) : (
              <Suspense fallback={null}>
                <WidgetsDrawer
                  open={widgetsOpen}
                  onClose={() => setWidgetsOpen(false)}
                  onSpawnWidget={handleSpawnWidget}
                  darkMode={effectiveDark}
                  reducedMotion={settings.reducedMotion}
                />
              </Suspense>
            )
          }
        />
      )}

      {/* Docked Bottom Toolbar */}
      {!customization.zenMode && (
        <BottomDock
            activeTool={activeTool}
            onSelectTool={setActiveTool}
            onInsertImageFiles={(files) => handleInsertFilesAtWorld(files)}
            activeColor={activeColor}
            onSelectColor={handleSelectColor}
            activeStampKind={activeStampKind}
            onSelectStampKind={setActiveStampKind}
            strokeWidth={strokeWidth}
            onSelectStrokeWidth={handleSelectStrokeWidth}
            shapeFilled={shapeFilled}
            onToggleShapeFilled={handleToggleShapeFilled}
            selectedCount={selectedIds.length}
            connectableSelectedCount={connectableSelectedCount}
            hasSelectedConnector={hasSelectedConnector}
            copiedStyle={copiedStyle}
            onConnectSelected={handleConnectSelected}
            onToggleSelectedConnectorFlow={handleToggleSelectedConnectorFlow}
            onAIBranchSelected={() => handleAIBranchFromElement()}
            onAISketchToUISelected={() => handleAISketchToUIFromElement()}
            onQuickAlignCenter={() => {
              const res = alignElements(elementsRef.current, selectedIds, 'center-h');
              if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, 'Align center');
            }}
            onQuickTidyGrid={() => {
              const res = tidyGridElements(elementsRef.current, selectedIds);
              if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, 'Tidy grid');
            }}
            onGroupSelected={() => {
              const res = groupElements(elementsRef.current, selectedIds);
              if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, 'Group');
            }}
            onToggleLockSelected={() => {
              const res = toggleLockElements(elementsRef.current, selectedIds);
              if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, 'Toggle lock');
            }}
            onCopyStyle={() => handleCopyStyle()}
            onPasteStyle={handlePasteStyle}
            canUndo={history.length > 0}
            canRedo={redoStack.length > 0}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onDuplicateSelected={handleDuplicateSelected}
            onDeleteSelected={() => deleteByIds(selectedIds)}
            isWidgetsOpen={widgetsOpen}
            onToggleWidgetsDrawer={() => togglePanel('widgets')}
            isAICopilotOpen={aiCopilotOpen}
            onToggleAICopilot={() => togglePanel('aiCopilot')}
            pinnedTools={customization.pinnedTools}
            dockPosition={customization.dockPosition}
            dockDensity={customization.dockDensity}
            customPalettes={customization.customPalettes}
            darkMode={effectiveDark}
            glassmorphism={settings.glassmorphism}
            reducedMotion={settings.reducedMotion}
          />
      )}

      <FindReplaceBar
        open={findBarOpen}
        darkMode={effectiveDark}
        elements={elements}
        onClose={() => setFindBarOpen(false)}
        onFocusMatch={(match) => {
          setFollowingPeerId(null);
          setSelectedIds(expandSelectionWithGroups(elementsRef.current, [match.elementId]));
          const sw = stageSizeRef.current.w;
          const sh = stageSizeRef.current.h;
          setViewport((v) => ({
            ...v,
            x: Math.round(sw / 2 - match.worldX * v.zoom),
            y: Math.round(sh / 2 - match.worldY * v.zoom),
          }));
        }}
        onApplyReplace={(nextElements, changed, count) => {
          commitElements(nextElements, changed, false, 'Find & Replace');
          showToast(`Replaced ${count} item(s)`);
        }}
      />

      <CanvasContextMenu
        open={contextMenu.open}
        screenX={contextMenu.screenX}
        screenY={contextMenu.screenY}
        darkMode={effectiveDark}
        selectedCount={selectedIds.length}
        hasGroup={selectedElements.some((e) => Boolean(e.groupId))}
        hasLocked={selectedElements.length > 0 && selectedElements.every((e) => Boolean(e.locked))}
        hasCopiedStyle={Boolean(copiedStyle)}
        onClose={() => setContextMenu((m) => ({ ...m, open: false }))}
        onDuplicate={handleDuplicateSelected}
        onCopyStyle={() => handleCopyStyle()}
        onPasteStyle={handlePasteStyle}
        onGroup={() => {
          const res = groupElements(elementsRef.current, selectedIds);
          if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, 'Group');
        }}
        onUngroup={() => {
          const res = ungroupElements(elementsRef.current, selectedIds);
          if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, 'Ungroup');
        }}
        onToggleLock={() => {
          const res = toggleLockElements(elementsRef.current, selectedIds);
          if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, 'Toggle lock');
        }}
        onBringFront={() => {
          const res = reorderElementsZ(elementsRef.current, selectedIds, 'front');
          if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, 'Front');
        }}
        onSendBack={() => {
          const res = reorderElementsZ(elementsRef.current, selectedIds, 'back');
          if (res.changed.length > 0) commitElements(res.nextElements, res.changed, false, 'Back');
        }}
        onAddBookmark={() => handleAddBookmark(`View ${customization.bookmarks.length + 1}`)}
        onDelete={() => deleteByIds(selectedIds)}
        onSelectSameColor={() => {
          if (!selectedIds[0]) return;
          const ids = selectSimilarElements(elementsRef.current, selectedIds[0], 'same-color');
          if (ids.length > 0) {
            setSelectedIds(ids);
            showToast(`Selected ${ids.length} element(s) with matching color`);
          }
        }}
        onSelectSameType={() => {
          if (!selectedIds[0]) return;
          const ids = selectSimilarElements(elementsRef.current, selectedIds[0], 'same-type');
          if (ids.length > 0) {
            setSelectedIds(ids);
            showToast(`Selected ${ids.length} matching element(s)`);
          }
        }}
        onSaveComponent={() => {
          closeSlot('right');
          setComponentsOpen(true);
        }}
        canConnectFromSelected={
          selectedElements.length === 1 && isConnectableElement(selectedElements[0])
        }
        onStartConnect={() => {
          if (selectedElements.length === 1 && isConnectableElement(selectedElements[0])) {
            setPendingConnect({ fromId: selectedElements[0].id, fromPort: 'right' });
          }
        }}
      />

      {/* Lazy-Loaded Modals */}
      <Suspense fallback={null}>
        {settingsOpen && (
          <SettingsDrawer
            open={settingsOpen}
            onClose={() => {
              setSettingsOpen(false);
              window.requestAnimationFrame(() => {
                document.querySelector<HTMLElement>('[data-slot-trigger="settings"]')?.focus({
                  preventScroll: true,
                });
              });
            }}
            settings={settings}
            onToggleSetting={(key: FeatureSettingKey) => {
              const nextDark = key === 'darkMode' ? !settings.darkMode : settings.darkMode;
              setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
              if (key === 'darkMode') {
                setCustomization((c) => {
                  const curTheme = STUDIO_THEMES[c.themeId] || STUDIO_THEMES.alabaster;
                  if (curTheme.isDark !== nextDark) {
                    const nextId: StudioThemeId = nextDark ? 'obsidian' : 'alabaster';
                    return {
                      ...c,
                      themeId: nextId,
                      accentColor: STUDIO_THEMES[nextId].defaultAccent,
                    };
                  }
                  return c;
                });
              }
            }}
            onApplyPreset={(preset) => {
              setSettings(preset);
              setCustomization((c) => {
                const curTheme = STUDIO_THEMES[c.themeId] || STUDIO_THEMES.alabaster;
                if (curTheme.isDark !== preset.darkMode) {
                  const nextId: StudioThemeId = preset.darkMode ? 'obsidian' : 'alabaster';
                  return {
                    ...c,
                    themeId: nextId,
                    accentColor: STUDIO_THEMES[nextId].defaultAccent,
                  };
                }
                return c;
              });
            }}
          />
        )}

        {aiModalOpen && (
          <AIProvidersModal
            open={aiModalOpen}
            onClose={() => setAiModalOpen(false)}
            vault={aiVault}
            activeProviderId={activeProviderId}
            onSelectActiveProvider={setActiveProviderId}
            onUpdateProviderConfig={handleUpdateProviderConfig}
            authSession={authSession}
            onChangeAuthSession={handleChangeAuthSession}
            defaultUserName={profile.name}
            onSpawnAIStickies={(notes) =>
              handleSpawnStickyCluster(notes, undefined, undefined, '#c4b5fd')
            }
            darkMode={effectiveDark}
            reducedMotion={settings.reducedMotion}
          />
        )}

        {exportModalOpen && (
          <ExportModal
            open={exportModalOpen}
            onClose={() => setExportModalOpen(false)}
            boardTitle={boardTitle}
            elements={elements}
            darkMode={effectiveDark}
            canvasBg={activeTheme.canvasBg}
            reducedMotion={settings.reducedMotion}
            onImportAtelierBoard={(title, importedElements) => {
              setBoardTitle(title);
              commitElements(importedElements, importedElements, true, `Loaded ${title}`);
              showToast(`Loaded "${title}"`);
            }}
            onAppendElements={(spawned) => {
              commitElements(
                [...elementsRef.current, ...spawned],
                spawned,
                false,
                'Imported items'
              );
              setSelectedIds(spawned.filter((s) => s.type !== 'connector').map((s) => s.id));
            }}
            onNotify={showToast}
          />
        )}

        {workspaceOpen && (
          <WorkspaceDrawer
            open={workspaceOpen}
            darkMode={effectiveDark}
            activeBoardId={activeBoardId}
            folders={workspaceFolders}
            boards={workspaceBoards}
            currentElements={elements}
            authorName={profile.name}
            onClose={() => {
              setWorkspaceOpen(false);
              window.requestAnimationFrame(() => {
                document.querySelector<HTMLElement>('[data-slot-trigger="workspace"]')?.focus({
                  preventScroll: true,
                });
              });
            }}
            onSelectBoard={(board) => {
              persistCurrentBoardNow(false);
              const loaded = loadBoardElementsFromWorkspace(board.id) ?? buildStarterElements();
              setActiveBoardId(board.id);
              setBoardTitle(board.title);
              setRoomUrlOnly(board.roomId);
              setSelectedIds([]);
              setIsPresenting(false);
              setHistory([]);
              setRedoStack([]);
              setBranches([]);
              setActiveBranchId('main');
              setMainHeadElements(loaded);
              const initKf = recordKeyframe([], loaded, `Opened ${board.title}`);
              setKeyframes(initKf);
              setActiveFrameIndex(0);
              setElements(loaded);
              setWorkspaceOpen(false);
              showToast(`Switched to "${board.title}"`);
            }}
            onCreateBoard={(title, folderId, blank) =>
              handleCreateBlankBoard(title, folderId, Boolean(blank))
            }
            onCreateFolder={(name, color) => {
              try {
                createWorkspaceFolder(name, color);
                const idx = loadWorkspaceIndex();
                setWorkspaceFolders(idx.folders);
                setWorkspaceBoards(idx.boards);
                showToast(`Created folder "${name}"`);
              } catch (err) {
                if (isQuotaExceededError(err)) {
                  showToast('Browser storage quota exceeded — unable to create folder.');
                }
              }
            }}
            onDeleteBoard={(boardId) => {
              deleteWorkspaceBoard(boardId);
              const idx = loadWorkspaceIndex();
              setWorkspaceFolders(idx.folders);
              setWorkspaceBoards(idx.boards);
              if (boardId === activeBoardId) {
                setSelectedIds([]);
                setIsPresenting(false);
                const nextBoard = idx.boards[0];
                if (nextBoard) {
                  const loaded =
                    loadBoardElementsFromWorkspace(nextBoard.id) ?? buildStarterElements();
                  setActiveBoardId(nextBoard.id);
                  setBoardTitle(nextBoard.title);
                  setRoomUrlOnly(nextBoard.roomId);
                  setHistory([]);
                  setRedoStack([]);
                  setBranches([]);
                  setActiveBranchId('main');
                  setMainHeadElements(loaded);
                  setKeyframes(recordKeyframe([], loaded, `Opened ${nextBoard.title}`));
                  setActiveFrameIndex(0);
                  setElements(loaded);
                } else {
                  const freshRoom = `studio-${Math.random().toString(36).slice(2, 6)}`;
                  const freshId = `brd-${freshRoom}`;
                  const starter = buildStarterElements();
                  setActiveBoardId(freshId);
                  setBoardTitle('Product Studio Sprint');
                  setRoomUrlOnly(freshRoom);
                  setHistory([]);
                  setRedoStack([]);
                  setBranches([]);
                  setActiveBranchId('main');
                  setMainHeadElements(starter);
                  setKeyframes(recordKeyframe([], starter, 'Reset workspace board'));
                  setActiveFrameIndex(0);
                  setElements(starter);
                }
              }
              showToast('Removed board from workspace');
            }}
            onSaveSnapshot={(label) => {
              try {
                saveBoardToWorkspace(
                  { id: activeBoardId, roomId, title: boardTitle },
                  elementsRef.current
                );
                createNamedSnapshot(activeBoardId, label, profile.name, elementsRef.current);
                const idx = loadWorkspaceIndex();
                setWorkspaceFolders(idx.folders);
                setWorkspaceBoards(idx.boards);
                showToast(`Saved snapshot "${label}"`);
              } catch (err) {
                if (isQuotaExceededError(err)) {
                  showToast('Browser storage quota exceeded — unable to save checkpoint.');
                }
              }
            }}
            onRestoreSnapshot={(snap: BoardSnapshot) => {
              const loaded =
                loadSnapshotElementsFromWorkspace(activeBoardId, snap.id) ??
                snap.elements ??
                null;
              if (!loaded) {
                showToast(`Could not load snapshot "${snap.label}"`);
                return;
              }
              const cloned = structuredClone(loaded);
              commitElements(cloned, cloned, true, `Restored snapshot: ${snap.label}`);
              setWorkspaceOpen(false);
              showToast(`Restored snapshot "${snap.label}"`);
            }}
          />
        )}

        {prototypeModalOpen && (
          <PrototypePlayerModal
            open={prototypeModalOpen}
            darkMode={effectiveDark}
            boardTitle={boardTitle}
            elements={elements}
            onClose={() => setPrototypeModalOpen(false)}
          />
        )}

        {shareModalOpen && (
          <ShareModal
            open={shareModalOpen}
            onClose={() => setShareModalOpen(false)}
            roomId={roomId}
            onSwitchRoom={handleSwitchRoom}
            connectionStatus={connectionStatus}
            profile={profile}
            peers={peersList}
            simulatePeer={simulatePeer}
            onToggleSimulatePeer={() => setSimulatePeer((s) => !s)}
            darkMode={effectiveDark}
            reducedMotion={settings.reducedMotion}
          />
        )}

        {templatesModalOpen && (
          <TemplatesModal
            open={templatesModalOpen}
            onClose={() => setTemplatesModalOpen(false)}
            onApplyTemplate={handleApplyTemplate}
            darkMode={effectiveDark}
            reducedMotion={settings.reducedMotion}
          />
        )}

        {customizeModalOpen && (
          <CustomizationStudioModal
            open={customizeModalOpen}
            darkMode={effectiveDark}
            onClose={() => setCustomizeModalOpen(false)}
            config={customization}
            onChangeConfig={setCustomization}
            onSyncDarkMode={(dark) => setSettings((s) => ({ ...s, darkMode: dark }))}
          />
        )}

        {commandPaletteOpen && (
          <CommandPaletteModal
            open={commandPaletteOpen}
            darkMode={effectiveDark}
            commands={commandPaletteItems}
            onClose={() => setCommandPaletteOpen(false)}
          />
        )}

        {shortcutsModalOpen && (
          <ShortcutsAndStatsModal
            open={shortcutsModalOpen}
            darkMode={effectiveDark}
            elements={elements}
            onClose={() => setShortcutsModalOpen(false)}
          />
        )}
        {componentsOpen && (
          <ComponentLibraryDrawer
            open={componentsOpen}
            darkMode={effectiveDark}
            components={savedComponents}
            selectedCount={selectedIds.length}
            onClose={() => setComponentsOpen(false)}
            onSaveSelection={(name, category) => {
              const created = createComponentFromSelection(
                name,
                category,
                selectedIds,
                elementsRef.current
              );
              if (!created) return;
              const next = [created, ...savedComponents];
              setSavedComponents(next);
              saveComponentLibrary(next);
              showToast(`Saved component "${created.name}"`);
            }}
            onInsertComponent={(comp) => {
              const maxZ = elementsRef.current.reduce((m, e) => Math.max(m, e.zIndex), 0);
              const spawned = instantiateStudioComponent(
                comp,
                getViewportCenterWorld(),
                maxZ
              );
              commitElements([...elementsRef.current, ...spawned], spawned, false, `Insert ${comp.name}`);
              setSelectedIds(spawned.filter((s) => s.type !== 'connector').map((s) => s.id));
              showToast(`Inserted "${comp.name}"`);
            }}
            onDeleteComponent={(id) => {
              const next = savedComponents.filter((c) => c.id !== id);
              setSavedComponents(next);
              saveComponentLibrary(next);
            }}
          />
        )}

        {privacyModalOpen && (
          <StoreComplianceModal
            open={privacyModalOpen}
            darkMode={effectiveDark}
            onClose={() => setPrivacyModalOpen(false)}
            onNotify={showToast}
            onAfterRestore={() => {
              const idx = loadWorkspaceIndex();
              setWorkspaceFolders(idx.folders);
              setWorkspaceBoards(idx.boards);
              setSavedComponents(loadComponentLibrary());
              setCustomization(loadCustomizationConfig());
            }}
          />
        )}
      </Suspense>
      </div>
    </MotionConfig>
  );
}

export default App;
