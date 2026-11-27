import type {
  BoardSnapshot,
  CanvasElement,
  WorkspaceBoardMeta,
  WorkspaceFolder,
} from '../types/whiteboard';
import { exportCanvasToSvg } from '../utils/exportBoard';

const WORKSPACE_INDEX_KEY = 'atelier_workspace_index_v3';
const WORKSPACE_ELEMENTS_PREFIX = 'atelier_workspace_elements_v3_';
const LEGACY_BOARD_PREFIX = 'atelier_board_v2_';

interface WorkspaceIndexPayload {
  folders: WorkspaceFolder[];
  boards: WorkspaceBoardMeta[];
}

function resolveStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

function readRawIndex(store: Storage): WorkspaceIndexPayload {
  try {
    const raw = store.getItem(WORKSPACE_INDEX_KEY);
    if (!raw) return { folders: [], boards: [] };
    const parsed = JSON.parse(raw);
    return {
      folders: Array.isArray(parsed?.folders) ? parsed.folders : [],
      boards: Array.isArray(parsed?.boards) ? parsed.boards : [],
    };
  } catch {
    return { folders: [], boards: [] };
  }
}

function writeRawIndex(store: Storage, index: WorkspaceIndexPayload): void {
  try {
    store.setItem(WORKSPACE_INDEX_KEY, JSON.stringify(index));
  } catch {
    // Ignore storage quota errors
  }
}

function formatLegacyRoomTitle(roomId: string): string {
  return roomId
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim() || 'Untitled Board';
}

export function loadWorkspaceIndex(
  storage?: Storage
): { folders: WorkspaceFolder[]; boards: WorkspaceBoardMeta[] } {
  const store = resolveStorage(storage);
  if (!store) return { folders: [], boards: [] };

  const index = readRawIndex(store);
  const indexedRoomIds = new Set(index.boards.map((b) => b.roomId));
  let migrated = false;

  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (k) keys.push(k);
  }

  for (const key of keys) {
    if (!key.startsWith(LEGACY_BOARD_PREFIX)) continue;
    const roomId = key.slice(LEGACY_BOARD_PREFIX.length).trim();
    if (!roomId || indexedRoomIds.has(roomId)) continue;

    try {
      const rawEls = store.getItem(key);
      if (!rawEls) continue;
      const parsedEls = JSON.parse(rawEls);
      if (!Array.isArray(parsedEls)) continue;
      const elements = parsedEls as CanvasElement[];
      const boardId = `brd-${roomId}`;
      const title = formatLegacyRoomTitle(roomId);
      const previewSvg = exportCanvasToSvg(title, elements, false);
      const meta: WorkspaceBoardMeta = {
        id: boardId,
        roomId,
        title,
        folderId: null,
        updatedAt: Date.now(),
        elementCount: elements.length,
        accentColor: '#6366f1',
        previewSvg,
        snapshots: [],
      };
      store.setItem(WORKSPACE_ELEMENTS_PREFIX + boardId, JSON.stringify(elements));
      index.boards.push(meta);
      indexedRoomIds.add(roomId);
      migrated = true;
    } catch {
      // Skip malformed legacy entries without crashing workspace load
    }
  }

  if (migrated) {
    writeRawIndex(store, index);
  }

  return {
    folders: [...index.folders].sort((a, b) => a.createdAt - b.createdAt),
    boards: [...index.boards].sort((a, b) => b.updatedAt - a.updatedAt),
  };
}

export function createWorkspaceFolder(
  name: string,
  color: string,
  storage?: Storage
): WorkspaceFolder {
  const folder: WorkspaceFolder = {
    id: `fld-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || 'New Folder',
    color: color || '#6366f1',
    createdAt: Date.now(),
  };
  const store = resolveStorage(storage);
  if (!store) return folder;

  const index = loadWorkspaceIndex(store);
  index.folders.push(folder);
  writeRawIndex(store, index);
  return folder;
}

export function saveBoardToWorkspace(
  input: {
    id: string;
    roomId: string;
    title: string;
    folderId?: string | null;
    accentColor?: string;
  },
  elements: CanvasElement[],
  storage?: Storage,
  options?: { skipPreview?: boolean }
): WorkspaceBoardMeta {
  const store = resolveStorage(storage);

  if (!store) {
    const previewSvg = options?.skipPreview
      ? undefined
      : exportCanvasToSvg(input.title || 'Untitled Board', elements, false);
    return {
      id: input.id,
      roomId: input.roomId,
      title: input.title || 'Untitled Board',
      folderId: input.folderId ?? null,
      updatedAt: Date.now(),
      elementCount: elements.length,
      accentColor: input.accentColor || '#6366f1',
      previewSvg,
      snapshots: [],
    };
  }

  const index = loadWorkspaceIndex(store);
  const existingIdx = index.boards.findIndex((b) => b.id === input.id);
  const existing = existingIdx >= 0 ? index.boards[existingIdx] : undefined;
  const previewSvg = options?.skipPreview
    ? existing?.previewSvg
    : exportCanvasToSvg(input.title || 'Untitled Board', elements, false);

  const meta: WorkspaceBoardMeta = {
    id: input.id,
    roomId: input.roomId,
    title: input.title.trim() || existing?.title || 'Untitled Board',
    folderId: input.folderId !== undefined ? input.folderId : existing?.folderId ?? null,
    updatedAt: Date.now(),
    elementCount: elements.length,
    accentColor: input.accentColor || existing?.accentColor || '#6366f1',
    previewSvg,
    snapshots: existing?.snapshots ?? [],
  };

  if (existingIdx >= 0) {
    index.boards[existingIdx] = meta;
  } else {
    index.boards.push(meta);
  }

  try {
    store.setItem(WORKSPACE_ELEMENTS_PREFIX + input.id, JSON.stringify(elements));
  } catch {
    // Ignore storage quota errors
  }
  writeRawIndex(store, index);
  return meta;
}

export function loadBoardElementsFromWorkspace(
  boardId: string,
  storage?: Storage
): CanvasElement[] | null {
  const store = resolveStorage(storage);
  if (!store) return null;

  try {
    const raw = store.getItem(WORKSPACE_ELEMENTS_PREFIX + boardId);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CanvasElement[]) : null;
  } catch {
    return null;
  }
}

export function createNamedSnapshot(
  boardId: string,
  label: string,
  author: string,
  elements: CanvasElement[],
  storage?: Storage
): BoardSnapshot {
  const snap: BoardSnapshot = {
    id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: label.trim() || 'Checkpoint',
    createdAt: Date.now(),
    author: author.trim() || 'Designer',
    elements: structuredClone(elements),
  };

  const store = resolveStorage(storage);
  if (!store) return snap;

  const index = loadWorkspaceIndex(store);
  const target = index.boards.find((b) => b.id === boardId);
  if (target) {
    target.snapshots = [snap, ...(target.snapshots || [])].slice(0, 30);
    target.updatedAt = Date.now();
    writeRawIndex(store, index);
  }
  return snap;
}

export function searchWorkspaceBoards(
  query: string,
  folderId?: string | null,
  storage?: Storage
): WorkspaceBoardMeta[] {
  const index = loadWorkspaceIndex(storage);
  const q = query.trim().toLowerCase();

  return index.boards.filter((board) => {
    if (folderId !== undefined && folderId !== null && board.folderId !== folderId) {
      return false;
    }
    if (!q) return true;
    const inTitle = board.title.toLowerCase().includes(q);
    const inRoom = board.roomId.toLowerCase().includes(q);
    const inSnaps = board.snapshots.some((s) => s.label.toLowerCase().includes(q));
    return inTitle || inRoom || inSnaps;
  });
}

export function deleteWorkspaceBoard(boardId: string, storage?: Storage): void {
  const store = resolveStorage(storage);
  if (!store) return;

  const index = loadWorkspaceIndex(store);
  const target = index.boards.find((b) => b.id === boardId);
  index.boards = index.boards.filter((b) => b.id !== boardId);
  store.removeItem(WORKSPACE_ELEMENTS_PREFIX + boardId);
  if (target?.roomId) {
    store.removeItem(LEGACY_BOARD_PREFIX + target.roomId);
  }
  writeRawIndex(store, index);
}
