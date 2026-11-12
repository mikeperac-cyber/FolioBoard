import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Presentation,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AIAuthSession,
  AIProviderId,
  AIProvidersVault,
  AIProviderUserConfig,
  BoardSnapshot,
  BoardTemplate,
  CanvasBranch,
  CanvasElement,
  ConnectorElement,
  FeatureSettingKey,
  FeatureSettings,
  FrameElement,
  ImageElement,
  RemotePeer,
  StickyElement,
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
import { computeConnectorCurve, isConnectableElement } from './utils/geometry';
import { parseAtelierDocument } from './utils/exportBoard';
import {
  consumeOAuthRedirectIfPresent,
  loadSavedAuthSession,
  saveAuthSession,
} from './services/aiAuth';
import { runAIDesignAssistant } from './services/aiAssistant';
import { MultiplayerSessionClient } from './services/multiplayer';
import { CanvasStage } from './components/canvas/CanvasStage';
import { MinimapAndHud } from './components/canvas/MinimapAndHud';
import { TopBar } from './components/topbar/TopBar';
import { BottomDock } from './components/toolbar/BottomDock';
import { WidgetsDrawer } from './components/modals/WidgetsDrawer';
import { SettingsDrawer } from './components/modals/SettingsDrawer';
import { AIProvidersModal } from './components/modals/AIProvidersModal';
import { ExportModal } from './components/modals/ExportModal';
import { ShareModal } from './components/modals/ShareModal';
import { TemplatesModal } from './components/modals/TemplatesModal';
import { AICopilotDrawer } from './components/modals/AICopilotDrawer';
import { WorkspaceDrawer } from './components/modals/WorkspaceDrawer';
import { PrototypePlayerModal } from './components/modals/PrototypePlayerModal';
import { TimelineScrubberBar } from './components/canvas/TimelineScrubberBar';
import {
  createNamedSnapshot,
  createWorkspaceFolder,
  deleteWorkspaceBoard,
  loadBoardElementsFromWorkspace,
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
      y: 65,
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
      y: 65,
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
      y: 100,
      width: 345,
      height: 60,
      color: '#6366f1',
      text: 'Atelier · Collaborative Design Space',
      filled: true,
      zIndex: 2,
      updatedAt: now,
    },
    {
      id: 'welcome-sticky-1',
      type: 'sticky',
      x: 100,
      y: 195,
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
      y: 195,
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
      y: 265,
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
      y: 105,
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
      y: 375,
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

export function App() {
  const [roomId, setRoomId] = useState<string>(getRoomFromUrl);
  const [boardTitle, setBoardTitle] = useState<string>(() => {
    const idx = loadWorkspaceIndex();
    return (
      idx.boards.find((b) => b.roomId === getRoomFromUrl())?.title ||
      'Product Studio Sprint'
    );
  });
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
    return DEFAULT_FEATURE_SETTINGS;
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
    const initialRoom = getRoomFromUrl();
    try {
      const saved = localStorage.getItem(`atelier_board_v2_${initialRoom}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      const matched = loadWorkspaceIndex().boards.find((b) => b.roomId === initialRoom);
      if (matched) {
        const wsEls = loadBoardElementsFromWorkspace(matched.id);
        if (wsEls && wsEls.length > 0) return wsEls;
      }
    } catch {}
    return buildStarterElements();
  });
  const [history, setHistory] = useState<CanvasElement[][]>([]);
  const [redoStack, setRedoStack] = useState<CanvasElement[][]>([]);

  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [activeColor, setActiveColor] = useState<string>('#6366f1');
  const [strokeWidth, setStrokeWidth] = useState<number>(4);
  const [shapeFilled, setShapeFilled] = useState<boolean>(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, zoom: 1 });
  const [renderedCount, setRenderedCount] = useState<number>(elements.length);

  // Modals, Drawers & Presentation / Follow States
  const [widgetsOpen, setWidgetsOpen] = useState(false);
  const [aiCopilotOpen, setAiCopilotOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [templatesModalOpen, setTemplatesModalOpen] = useState(false);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [prototypeModalOpen, setPrototypeModalOpen] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);

  // Pillar 1: Multi-Board Workspace State
  const [activeBoardId, setActiveBoardId] = useState<string>(() => {
    const initialRoom = getRoomFromUrl();
    return (
      loadWorkspaceIndex().boards.find((b) => b.roomId === initialRoom)?.id ||
      `brd-${initialRoom}`
    );
  });
  const [workspaceFolders, setWorkspaceFolders] = useState<WorkspaceFolder[]>(
    () => loadWorkspaceIndex().folders
  );
  const [workspaceBoards, setWorkspaceBoards] = useState<WorkspaceBoardMeta[]>(
    () => loadWorkspaceIndex().boards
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
    if (!settings.autoSaveLocal) return;
    try {
      localStorage.setItem(`atelier_board_v2_${roomId}`, JSON.stringify(elements));
    } catch {}
    const timer = window.setTimeout(() => {
      saveBoardToWorkspace(
        { id: activeBoardId, roomId, title: boardTitle },
        elements
      );
      const idx = loadWorkspaceIndex();
      setWorkspaceFolders(idx.folders);
      setWorkspaceBoards(idx.boards);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [elements, roomId, boardTitle, activeBoardId, settings.autoSaveLocal]);

  useEffect(() => {
    const mgr = new RoomAudioHuddleManager(
      (targetPeerId, signal) => mpRef.current?.sendRtcSignal(targetPeerId, signal),
      (joined, muted) => mpRef.current?.sendHuddleState(joined, muted)
    );
    huddleManagerRef.current = mgr;
    return () => {
      mgr.leave();
      huddleManagerRef.current = null;
    };
  }, [roomId]);

  useEffect(() => {
    const client = new MultiplayerSessionClient(roomId, profile, {
      onConnectionChange: (st) => setConnectionStatus(st),
      onInitRoom: (serverElements, serverPeers) => {
        if (serverElements.length > 0) {
          setElements(serverElements);
        } else if (elementsRef.current.length > 0) {
          client.sendElementsBatch(elementsRef.current, true);
        }
        const map: Record<string, RemotePeer> = {};
        for (const p of serverPeers) map[p.peerId] = p;
        setPeersMap((prev) => ({ ...prev, ...map }));
      },
      onPeerJoin: (peer) => {
        setPeersMap((prev) => ({ ...prev, [peer.peerId]: peer }));
        client.sendElementsBatch(elementsRef.current, false);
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
        setElements((prev) => {
          const exists = prev.some((e) => e.id === incoming.id);
          if (exists) return prev.map((e) => (e.id === incoming.id ? incoming : e));
          return [...prev, incoming];
        });
      },
      onElementsBatch: (incomingList, replaceAll) => {
        setElements((prev) => {
          if (replaceAll) return incomingList;
          const byId = new Map(prev.map((e) => [e.id, e]));
          for (const el of incomingList) byId.set(el.id, el);
          return Array.from(byId.values());
        });
      },
      onElementDelete: (ids) => {
        setElements((prev) => prev.filter((e) => !ids.includes(e.id)));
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
  }, [roomId]);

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
      const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const h = typeof window !== 'undefined' ? window.innerHeight : 800;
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
      const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const h = typeof window !== 'undefined' ? window.innerHeight : 800;
      setViewport((v) => ({
        ...v,
        x: w / 2 - peer.x * v.zoom,
        y: h / 2 - peer.y * v.zoom,
      }));
    }
  }, [followingPeerId, peersMap]);

  const syncBranchAndTimeline = useCallback(
    (next: CanvasElement[], actionLabel: string) => {
      setKeyframes((prevKf) => {
        const updatedKf = recordKeyframe(prevKf, next, actionLabel);
        setActiveFrameIndex(Math.max(0, updatedKf.length - 1));
        return updatedKf;
      });

      setActiveBranchId((curBranch) => {
        if (curBranch === 'main') {
          setMainHeadElements(next);
        } else {
          setBranches((prevB) =>
            prevB.map((b) => (b.id === curBranch ? { ...b, headElements: next } : b))
          );
        }
        return curBranch;
      });
    },
    []
  );

  const commitElements = useCallback(
    (
      next: CanvasElement[],
      syncUpserts?: CanvasElement[],
      replaceAllSync = false,
      actionLabel = 'Canvas edit'
    ) => {
      setHistory((h) => [...h.slice(-49), elementsRef.current]);
      setRedoStack([]);
      setElements(next);
      syncBranchAndTimeline(next, actionLabel);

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
    (next: CanvasElement[], syncUpsert?: CanvasElement) => {
      setElements(next);
      if (syncUpsert) {
        mpRef.current?.sendElementUpsert(syncUpsert);
      }
    },
    []
  );

  const deleteByIds = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      for (const el of elementsRef.current) {
        if (el.type === 'connector' && (idSet.has(el.fromId) || idSet.has(el.toId))) {
          idSet.add(el.id);
        }
      }
      const allDeleted = Array.from(idSet);
      const next = elementsRef.current.filter((el) => !idSet.has(el.id));
      setHistory((h) => [...h.slice(-49), elementsRef.current]);
      setRedoStack([]);
      setElements(next);
      syncBranchAndTimeline(next, 'Deleted items');
      setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
      mpRef.current?.sendElementDelete(allDeleted);
    },
    [syncBranchAndTimeline]
  );

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const previous = h[h.length - 1];
      setRedoStack((r) => [...r, elementsRef.current]);
      setElements(previous);
      syncBranchAndTimeline(previous, 'Undo');
      mpRef.current?.sendElementsBatch(previous, true);
      return h.slice(0, -1);
    });
  }, [syncBranchAndTimeline]);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const restored = r[r.length - 1];
      setHistory((h) => [...h, elementsRef.current]);
      setElements(restored);
      syncBranchAndTimeline(restored, 'Redo');
      mpRef.current?.sendElementsBatch(restored, true);
      return r.slice(0, -1);
    });
  }, [syncBranchAndTimeline]);

  const handleDuplicateSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const maxZ = elementsRef.current.reduce((m, e) => Math.max(m, e.zIndex), 0);
    const clones: CanvasElement[] = [];
    const newIds: string[] = [];

    elementsRef.current.forEach((el, idx) => {
      if (!selectedIds.includes(el.id) || el.type === 'connector') return;
      const cloneId = `${el.type}-${Date.now()}-${idx}`;
      newIds.push(cloneId);
      if (el.type === 'pen') {
        clones.push({
          ...structuredClone(el),
          id: cloneId,
          x: el.x + 28,
          y: el.y + 28,
          points: el.points.map((p) => ({ ...p, x: p.x + 28, y: p.y + 28 })),
          zIndex: maxZ + idx + 1,
          updatedAt: Date.now(),
        });
      } else {
        clones.push({
          ...structuredClone(el),
          id: cloneId,
          x: el.x + 28,
          y: el.y + 28,
          zIndex: el.type === 'frame' ? 0 : maxZ + idx + 1,
          updatedAt: Date.now(),
        });
      }
    });

    if (clones.length > 0) {
      commitElements([...elementsRef.current, ...clones], clones);
      setSelectedIds(newIds);
    }
  }, [selectedIds, commitElements]);

  const getViewportCenterWorld = useCallback(() => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const h = typeof window !== 'undefined' ? window.innerHeight : 800;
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

      // Check for .atelier board file first
      const boardFile = list.find(
        (f) => f.name.endsWith('.atelier') || f.name.endsWith('.json')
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
          showToast('Could not parse .atelier file');
          return;
        }
      }

      // Check for PDF Deck file
      const pdfFile = list.find(
        (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
      );
      if (pdfFile) {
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
        return;
      }

      // Check for CSV Swimlane file
      const csvFile = list.find(
        (f) => f.type === 'text/csv' || f.name.toLowerCase().endsWith('.csv')
      );
      if (csvFile) {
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
        return;
      }

      const imageFiles = list.filter((f) => f.type.startsWith('image/'));
      if (imageFiles.length === 0) return;

      const maxZ = elementsRef.current.reduce((m, e) => Math.max(m, e.zIndex), 0);
      const created: ImageElement[] = [];

      for (let i = 0; i < imageFiles.length; i++) {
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
      }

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
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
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
          if (!selectedIds.includes(el.id)) return el;
          const updated = { ...el, color: hex, updatedAt: Date.now() };
          changed.push(updated);
          return updated;
        });
        commitElements(next, changed);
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
          if (!selectedIds.includes(el.id)) return el;
          if (el.type === 'pen' || el.type === 'shape' || el.type === 'connector') {
            const updated = { ...el, strokeWidth: w, updatedAt: Date.now() };
            changed.push(updated);
            return updated;
          }
          return el;
        });
        if (changed.length > 0) commitElements(next, changed);
      }
    },
    [selectedIds, commitElements]
  );

  const handleToggleShapeFilled = useCallback(() => {
    setShapeFilled((prev) => {
      const nextFilled = !prev;
      if (selectedIds.length > 0) {
        const changed: CanvasElement[] = [];
        const next = elementsRef.current.map((el) => {
          if (!selectedIds.includes(el.id) || el.type !== 'shape') return el;
          const updated = { ...el, filled: nextFilled, updatedAt: Date.now() };
          changed.push(updated);
          return updated;
        });
        if (changed.length > 0) commitElements(next, changed);
      }
      return nextFilled;
    });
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
      if (!selectedIds.includes(el.id) || el.type !== 'connector') return el;
      const updated: ConnectorElement = {
        ...el,
        animatedFlow: !el.animatedFlow,
        updatedAt: Date.now(),
      };
      changed.push(updated);
      return updated;
    });
    if (changed.length > 0) commitElements(next, changed);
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

  const handleSwitchRoom = useCallback((nextRoom: string) => {
    const clean = nextRoom.trim() || 'atelier-studio';
    setRoomId(clean);
    setPeersMap({});
    setFollowingPeerId(null);
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('room', clean);
    window.history.replaceState({}, '', nextUrl.toString());
  }, []);

  // Sorted Section Frames for Cinematic Presentation Mode
  const sortedFrames = useMemo(
    () =>
      elements
        .filter((el): el is FrameElement => el.type === 'frame')
        .sort((a, b) => a.slideOrder - b.slideOrder || a.x - b.x || a.y - b.y),
    [elements]
  );

  const focusFrameInViewport = useCallback((frame: FrameElement) => {
    const sw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const sh = typeof window !== 'undefined' ? window.innerHeight : 800;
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
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setAiCopilotOpen((o) => !o);
        return;
      }

      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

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

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateSelected();
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.length > 0) {
          e.preventDefault();
          deleteByIds(selectedIds);
        }
        return;
      }

      if (e.key === '/' && settings.cursorChatBubbles) {
        e.preventDefault();
        setIsTypingCursorChat(true);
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
      };
      const mapped = keyMap[e.key.toLowerCase()];
      if (mapped) {
        setWidgetsOpen(false);
        setActiveTool(mapped);
      } else if (e.key.toLowerCase() === 'w') {
        setWidgetsOpen((o) => !o);
      } else if (e.key === 'Escape') {
        setSelectedIds([]);
        setWidgetsOpen(false);
        setIsTypingCursorChat(false);
        setFollowingPeerId(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedIds,
    isPresenting,
    stepSlide,
    settings.cursorChatBubbles,
    handleUndo,
    handleRedo,
    handleDuplicateSelected,
    deleteByIds,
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

  return (
    <main className={settings.darkMode ? 'dark' : ''}>
      {/* Subtle Studio Action Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className={`fixed top-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 pointer-events-none shadow-lg ${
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
            className="fixed top-16 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-semibold flex items-center gap-2 shadow-xl"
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
            className={`fixed top-16 left-1/2 -translate-x-1/2 z-50 px-3 py-1.5 rounded-2xl border shadow-2xl flex items-center gap-2 ${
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

      <TopBar
        boardTitle={boardTitle}
        onChangeBoardTitle={setBoardTitle}
        workspaceBoardCount={Math.max(1, workspaceBoards.length)}
        onOpenWorkspace={() => setWorkspaceOpen(true)}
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
        onToggleTimeline={() => setTimelineOpen((o) => !o)}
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
        onToggleAICopilot={() => setAiCopilotOpen((o) => !o)}
        zoom={viewport.zoom}
        darkMode={settings.darkMode}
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
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <CanvasStage
        elements={elements}
        selectedIds={selectedIds}
        onSelectIds={setSelectedIds}
        activeTool={activeTool}
        onSelectTool={setActiveTool}
        activeColor={activeColor}
        onSelectColor={handleSelectColor}
        strokeWidth={strokeWidth}
        shapeFilled={shapeFilled}
        viewport={viewport}
        onViewportChange={(nextVp) => {
          if (followingPeerId) setFollowingPeerId(null);
          setViewport(nextVp);
          mpRef.current?.sendCursor(
            lastWorldPointerRef.current.x,
            lastWorldPointerRef.current.y,
            cursorChatText || undefined,
            selectedIds,
            nextVp
          );
        }}
        settings={settings}
        profile={profile}
        peers={peersList}
        cursorChatText={cursorChatText}
        isTypingCursorChat={isTypingCursorChat}
        onChangeCursorChat={(txt) => {
          setCursorChatText(txt);
          mpRef.current?.sendCursor(
            lastWorldPointerRef.current.x,
            lastWorldPointerRef.current.y,
            txt || undefined,
            selectedIds,
            viewportRef.current
          );
        }}
        onCloseCursorChat={() => setIsTypingCursorChat(false)}
        onPointerWorldMove={(wx, wy) => {
          lastWorldPointerRef.current = { x: wx, y: wy };
          mpRef.current?.sendCursor(
            wx,
            wy,
            cursorChatText || undefined,
            selectedIds,
            viewportRef.current
          );
        }}
        onCommitElements={(next, upserts) => commitElements(next, upserts)}
        onLiveMutateElements={liveMutateElements}
        onDeleteIds={deleteByIds}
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
      />

      <MinimapAndHud
        elements={elements}
        renderedCount={renderedCount}
        viewport={viewport}
        onJumpToWorld={(wx, wy) =>
          setViewport((v) => ({
            ...v,
            x: window.innerWidth / 2 - wx * v.zoom,
            y: window.innerHeight / 2 - wy * v.zoom,
          }))
        }
        showMinimap={settings.showMinimap}
        showFps={settings.fpsOverlay}
        darkMode={settings.darkMode}
        glassmorphism={settings.glassmorphism}
      />

      <BottomDock
        activeTool={activeTool}
        onSelectTool={setActiveTool}
        onInsertImageFiles={(files) => handleInsertFilesAtWorld(files)}
        activeColor={activeColor}
        onSelectColor={handleSelectColor}
        strokeWidth={strokeWidth}
        onSelectStrokeWidth={handleSelectStrokeWidth}
        shapeFilled={shapeFilled}
        onToggleShapeFilled={handleToggleShapeFilled}
        selectedCount={selectedIds.length}
        connectableSelectedCount={connectableSelectedCount}
        hasSelectedConnector={hasSelectedConnector}
        onConnectSelected={handleConnectSelected}
        onToggleSelectedConnectorFlow={handleToggleSelectedConnectorFlow}
        onAIBranchSelected={() => handleAIBranchFromElement()}
        onAISketchToUISelected={() => handleAISketchToUIFromElement()}
        canUndo={history.length > 0}
        canRedo={redoStack.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onDuplicateSelected={handleDuplicateSelected}
        onDeleteSelected={() => deleteByIds(selectedIds)}
        isWidgetsOpen={widgetsOpen}
        onToggleWidgetsDrawer={() => setWidgetsOpen((o) => !o)}
        isAICopilotOpen={aiCopilotOpen}
        onToggleAICopilot={() => setAiCopilotOpen((o) => !o)}
        darkMode={settings.darkMode}
        glassmorphism={settings.glassmorphism}
        reducedMotion={settings.reducedMotion}
      />

      {/* AI Design & Ideation Copilot Side Panel */}
      <AICopilotDrawer
        open={aiCopilotOpen}
        onClose={() => setAiCopilotOpen(false)}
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
        darkMode={settings.darkMode}
        glassmorphism={settings.glassmorphism}
        reducedMotion={settings.reducedMotion}
      />

      {/* Drawers & Modals */}
      <WidgetsDrawer
        open={widgetsOpen}
        onClose={() => setWidgetsOpen(false)}
        onSpawnWidget={handleSpawnWidget}
        darkMode={settings.darkMode}
        reducedMotion={settings.reducedMotion}
      />

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onToggleSetting={(key: FeatureSettingKey) =>
          setSettings((prev) => ({ ...prev, [key]: !prev[key] }))
        }
        onApplyPreset={(preset) => setSettings(preset)}
      />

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
        darkMode={settings.darkMode}
        reducedMotion={settings.reducedMotion}
      />

      <ExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        boardTitle={boardTitle}
        elements={elements}
        darkMode={settings.darkMode}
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

      {/* Pillar 1: Multi-Board Workspace Home, Folders & Named Snapshots */}
      <WorkspaceDrawer
        open={workspaceOpen}
        darkMode={settings.darkMode}
        activeBoardId={activeBoardId}
        folders={workspaceFolders}
        boards={workspaceBoards}
        currentElements={elements}
        authorName={profile.name}
        onClose={() => setWorkspaceOpen(false)}
        onSelectBoard={(board) => {
          const loaded = loadBoardElementsFromWorkspace(board.id) || buildStarterElements();
          setActiveBoardId(board.id);
          setBoardTitle(board.title);
          handleSwitchRoom(board.roomId);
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
        onCreateBoard={(title, folderId) => {
          const slug =
            title
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-|-$/g, '')
              .slice(0, 24) || 'board';
          const newRoom = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
          const newId = `brd-${newRoom}`;
          const starter = buildStarterElements();
          saveBoardToWorkspace({ id: newId, roomId: newRoom, title, folderId }, starter);
          const idx = loadWorkspaceIndex();
          setWorkspaceFolders(idx.folders);
          setWorkspaceBoards(idx.boards);
          setActiveBoardId(newId);
          setBoardTitle(title);
          handleSwitchRoom(newRoom);
          setHistory([]);
          setRedoStack([]);
          setBranches([]);
          setActiveBranchId('main');
          setMainHeadElements(starter);
          setKeyframes(recordKeyframe([], starter, `Created ${title}`));
          setActiveFrameIndex(0);
          setElements(starter);
          setWorkspaceOpen(false);
          showToast(`Created board "${title}"`);
        }}
        onCreateFolder={(name, color) => {
          createWorkspaceFolder(name, color);
          const idx = loadWorkspaceIndex();
          setWorkspaceFolders(idx.folders);
          setWorkspaceBoards(idx.boards);
          showToast(`Created folder "${name}"`);
        }}
        onDeleteBoard={(boardId) => {
          deleteWorkspaceBoard(boardId);
          const idx = loadWorkspaceIndex();
          setWorkspaceFolders(idx.folders);
          setWorkspaceBoards(idx.boards);
          if (boardId === activeBoardId) {
            const nextBoard = idx.boards[0];
            if (nextBoard) {
              const loaded =
                loadBoardElementsFromWorkspace(nextBoard.id) || buildStarterElements();
              setActiveBoardId(nextBoard.id);
              setBoardTitle(nextBoard.title);
              handleSwitchRoom(nextBoard.roomId);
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
              handleSwitchRoom(freshRoom);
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
          saveBoardToWorkspace(
            { id: activeBoardId, roomId, title: boardTitle },
            elementsRef.current
          );
          createNamedSnapshot(activeBoardId, label, profile.name, elementsRef.current);
          const idx = loadWorkspaceIndex();
          setWorkspaceFolders(idx.folders);
          setWorkspaceBoards(idx.boards);
          showToast(`Saved snapshot "${label}"`);
        }}
        onRestoreSnapshot={(snap: BoardSnapshot) => {
          const cloned = structuredClone(snap.elements);
          commitElements(cloned, cloned, true, `Restored snapshot: ${snap.label}`);
          setWorkspaceOpen(false);
          showToast(`Restored snapshot "${snap.label}"`);
        }}
      />

      {/* Pillar 2: Time-Travel Replay Scrubber & Visual Canvas Branching */}
      <TimelineScrubberBar
        open={timelineOpen}
        darkMode={settings.darkMode}
        keyframes={keyframes}
        activeFrameIndex={activeFrameIndex}
        branches={branches}
        activeBranchId={activeBranchId}
        mainHeadElements={mainHeadElements}
        onScrubFrame={(idx) => {
          setActiveFrameIndex(idx);
          const kf = keyframes[idx];
          if (kf) {
            setElements(structuredClone(kf.elements));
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

      {/* Pillar 6: Clickable Multi-Screen Prototype Player */}
      <PrototypePlayerModal
        open={prototypeModalOpen}
        darkMode={settings.darkMode}
        boardTitle={boardTitle}
        elements={elements}
        onClose={() => setPrototypeModalOpen(false)}
      />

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
        darkMode={settings.darkMode}
        reducedMotion={settings.reducedMotion}
      />

      <TemplatesModal
        open={templatesModalOpen}
        onClose={() => setTemplatesModalOpen(false)}
        onApplyTemplate={handleApplyTemplate}
        darkMode={settings.darkMode}
        reducedMotion={settings.reducedMotion}
      />
    </main>
  );
}

export default App;
