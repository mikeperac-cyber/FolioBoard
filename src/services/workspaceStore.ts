import type {
  BoardSnapshot,
  CanvasElement,
  WorkspaceBoardMeta,
  WorkspaceFolder,
} from '../types/whiteboard';
import { exportCanvasToSvg } from '../utils/exportBoard';

const WORKSPACE_INDEX_KEY = 'atelier_workspace_index_v3';
const WORKSPACE_ELEMENTS_PREFIX = 'atelier_workspace_elements_v3_';
const WORKSPACE_PREVIEW_PREFIX = 'atelier_workspace_preview_v3_';
const WORKSPACE_SNAPSHOT_PREFIX = 'atelier_workspace_snapshot_v3_';
const LEGACY_BOARD_PREFIX = 'atelier_board_v2_';
const MAX_SNAPSHOTS_PER_BOARD = 30;

interface WorkspaceIndexPayload {
  folders: WorkspaceFolder[];
  boards: WorkspaceBoardMeta[];
}

interface WorkspaceCacheEntry {
  index: WorkspaceIndexPayload;
  sortedFolders: WorkspaceFolder[];
  sortedBoards: WorkspaceBoardMeta[];
  legacyMigrated: boolean;
}

export interface StorageWriteResult {
  ok: boolean;
  key: string;
  quotaExceeded: boolean;
  error?: unknown;
}

export class WorkspaceStorageQuotaError extends Error {
  readonly code = 'QUOTA_EXCEEDED' as const;
  readonly key: string;
  readonly cause?: unknown;

  constructor(key: string, cause?: unknown) {
    super(`Storage quota exceeded while writing "${key}"`);
    this.name = 'QuotaExceededError';
    this.key = key;
    this.cause = cause;
  }
}

const workspaceCache = new WeakMap<Storage, WorkspaceCacheEntry>();
let storageListenerAttached = false;

function getSnapshotStorageKey(boardId: string, snapshotId: string): string {
  return `${WORKSPACE_SNAPSHOT_PREFIX}${boardId}_${snapshotId}`;
}

export function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  if (err instanceof WorkspaceStorageQuotaError) return true;
  const maybeErr = err as { name?: string; code?: number };
  return (
    maybeErr.name === 'QuotaExceededError' ||
    maybeErr.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    maybeErr.code === 22 ||
    maybeErr.code === 1014
  );
}

function attachCrossTabInvalidation(): void {
  if (storageListenerAttached || typeof window === 'undefined') return;
  storageListenerAttached = true;
  window.addEventListener('storage', (event) => {
    if (
      !event.key ||
      event.key.startsWith('atelier_workspace_') ||
      event.key.startsWith(LEGACY_BOARD_PREFIX)
    ) {
      if (window.localStorage) {
        workspaceCache.delete(window.localStorage);
      }
    }
  });
}

function resolveStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    attachCrossTabInvalidation();
    return window.localStorage;
  }
  return null;
}

export function invalidateWorkspaceIndexCache(storage?: Storage): void {
  const store = resolveStorage(storage);
  if (store) {
    workspaceCache.delete(store);
  }
}

function writeStorageItem(store: Storage, key: string, value: string): StorageWriteResult {
  try {
    store.setItem(key, value);
    return { ok: true, key, quotaExceeded: false };
  } catch (error) {
    return {
      ok: false,
      key,
      quotaExceeded: isQuotaExceededError(error),
      error,
    };
  }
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

export function writeRawIndex(
  store: Storage,
  index: WorkspaceIndexPayload
): StorageWriteResult {
  return writeStorageItem(store, WORKSPACE_INDEX_KEY, JSON.stringify(index));
}

function stripBoardForIndex(board: WorkspaceBoardMeta): WorkspaceBoardMeta {
  const { previewSvg: _omitPreview, ...rest } = board;
  const snapshots: BoardSnapshot[] = Array.isArray(rest.snapshots)
    ? rest.snapshots.map((snap) => ({
        id: snap.id,
        label: snap.label,
        createdAt: snap.createdAt,
        author: snap.author,
        elementCount:
          typeof snap.elementCount === 'number'
            ? snap.elementCount
            : Array.isArray(snap.elements)
            ? snap.elements.length
            : 0,
      }))
    : [];
  return {
    ...rest,
    snapshots,
  };
}

function updateCachedSort(entry: WorkspaceCacheEntry): void {
  entry.sortedFolders = [...entry.index.folders].sort((a, b) => a.createdAt - b.createdAt);
  entry.sortedBoards = [...entry.index.boards].sort((a, b) => b.updatedAt - a.updatedAt);
}

function formatLegacyRoomTitle(roomId: string): string {
  return roomId
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim() || 'Untitled Board';
}

function migrateInlineV3Payloads(store: Storage, index: WorkspaceIndexPayload): boolean {
  let migrated = false;

  index.boards = index.boards.map((board) => {
    let boardChanged = false;
    let keepInlinePreview = false;

    if (typeof board.previewSvg === 'string' && board.previewSvg.length > 0) {
      const writeRes = writeStorageItem(
        store,
        WORKSPACE_PREVIEW_PREFIX + board.id,
        board.previewSvg
      );
      if (writeRes.ok) {
        boardChanged = true;
      } else {
        keepInlinePreview = true;
      }
    } else if ('previewSvg' in board) {
      boardChanged = true;
    }

    const rawSnapshots = Array.isArray(board.snapshots) ? board.snapshots : [];
    const normalizedSnapshots: BoardSnapshot[] = rawSnapshots.map((snap) => {
      if (Array.isArray(snap.elements)) {
        const snapKey = getSnapshotStorageKey(board.id, snap.id);
        const writeRes = writeStorageItem(store, snapKey, JSON.stringify(snap.elements));
        if (writeRes.ok) {
          boardChanged = true;
          return {
            id: snap.id,
            label: snap.label,
            createdAt: snap.createdAt,
            author: snap.author,
            elementCount:
              typeof snap.elementCount === 'number'
                ? snap.elementCount
                : snap.elements.length,
          };
        }
        return {
          ...snap,
          elementCount:
            typeof snap.elementCount === 'number'
              ? snap.elementCount
              : snap.elements.length,
        };
      }

      if (typeof snap.elementCount !== 'number') {
        boardChanged = true;
        return {
          id: snap.id,
          label: snap.label,
          createdAt: snap.createdAt,
          author: snap.author,
          elementCount: 0,
        };
      }

      return snap;
    });

    if (boardChanged) {
      migrated = true;
      const nextBoard: WorkspaceBoardMeta = {
        id: board.id,
        roomId: board.roomId,
        title: board.title,
        folderId: board.folderId,
        updatedAt: board.updatedAt,
        elementCount: board.elementCount,
        accentColor: board.accentColor,
        snapshots: normalizedSnapshots,
      };
      if (keepInlinePreview && board.previewSvg) {
        nextBoard.previewSvg = board.previewSvg;
      }
      return nextBoard;
    }

    return board;
  });

  return migrated;
}

function getOrLoadWorkspaceEntry(store: Storage): WorkspaceCacheEntry {
  const cached = workspaceCache.get(store);
  if (cached) {
    return cached;
  }

  const index = readRawIndex(store);
  let migrated = migrateInlineV3Payloads(store, index);

  const indexedRoomIds = new Set(index.boards.map((b) => b.roomId));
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

      const elsWrite = writeStorageItem(
        store,
        WORKSPACE_ELEMENTS_PREFIX + boardId,
        JSON.stringify(elements)
      );
      if (!elsWrite.ok) continue;

      writeStorageItem(store, WORKSPACE_PREVIEW_PREFIX + boardId, previewSvg);

      const meta: WorkspaceBoardMeta = {
        id: boardId,
        roomId,
        title,
        folderId: null,
        updatedAt: Date.now(),
        elementCount: elements.length,
        accentColor: '#6366f1',
        snapshots: [],
      };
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

  const entry: WorkspaceCacheEntry = {
    index,
    sortedFolders: [],
    sortedBoards: [],
    legacyMigrated: true,
  };
  updateCachedSort(entry);
  workspaceCache.set(store, entry);
  return entry;
}

export function loadWorkspaceIndex(
  storage?: Storage
): { folders: WorkspaceFolder[]; boards: WorkspaceBoardMeta[] } {
  const store = resolveStorage(storage);
  if (!store) return { folders: [], boards: [] };

  const entry = getOrLoadWorkspaceEntry(store);
  return {
    folders: [...entry.sortedFolders],
    boards: [...entry.sortedBoards],
  };
}

export function loadBoardPreviewFromWorkspace(
  boardId: string,
  storage?: Storage
): string | null {
  const store = resolveStorage(storage);
  if (!store) return null;

  try {
    return store.getItem(WORKSPACE_PREVIEW_PREFIX + boardId);
  } catch {
    return null;
  }
}

export function loadSnapshotElementsFromWorkspace(
  boardId: string,
  snapshotId: string,
  storage?: Storage
): CanvasElement[] | null {
  const store = resolveStorage(storage);
  if (!store) return null;

  try {
    const raw = store.getItem(getSnapshotStorageKey(boardId, snapshotId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CanvasElement[]) : null;
  } catch {
    return null;
  }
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

  const entry = getOrLoadWorkspaceEntry(store);
  entry.index.folders.push(folder);
  const res = writeRawIndex(store, entry.index);
  if (!res.ok) {
    entry.index.folders.pop();
    if (res.quotaExceeded) {
      throw new WorkspaceStorageQuotaError(res.key, res.error);
    }
    return folder;
  }
  updateCachedSort(entry);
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

  const entry = getOrLoadWorkspaceEntry(store);
  const existingIdx = entry.index.boards.findIndex((b) => b.id === input.id);
  const existing = existingIdx >= 0 ? entry.index.boards[existingIdx] : undefined;

  const elementsKey = WORKSPACE_ELEMENTS_PREFIX + input.id;
  const elementsWrite = writeStorageItem(store, elementsKey, JSON.stringify(elements));
  if (!elementsWrite.ok && elementsWrite.quotaExceeded) {
    throw new WorkspaceStorageQuotaError(elementsWrite.key, elementsWrite.error);
  }

  let previewSvg: string | undefined;
  if (options?.skipPreview) {
    previewSvg = loadBoardPreviewFromWorkspace(input.id, store) ?? undefined;
  } else {
    previewSvg = exportCanvasToSvg(input.title || 'Untitled Board', elements, false);
    const previewWrite = writeStorageItem(
      store,
      WORKSPACE_PREVIEW_PREFIX + input.id,
      previewSvg
    );
    if (!previewWrite.ok && previewWrite.quotaExceeded) {
      throw new WorkspaceStorageQuotaError(previewWrite.key, previewWrite.error);
    }
  }

  const indexMeta = stripBoardForIndex({
    id: input.id,
    roomId: input.roomId,
    title: input.title.trim() || existing?.title || 'Untitled Board',
    folderId: input.folderId !== undefined ? input.folderId : existing?.folderId ?? null,
    updatedAt: Date.now(),
    elementCount: elements.length,
    accentColor: input.accentColor || existing?.accentColor || '#6366f1',
    snapshots: existing?.snapshots ?? [],
  });

  if (existingIdx >= 0) {
    entry.index.boards[existingIdx] = indexMeta;
  } else {
    entry.index.boards.push(indexMeta);
  }

  const indexWrite = writeRawIndex(store, entry.index);
  if (!indexWrite.ok) {
    if (existingIdx >= 0 && existing) {
      entry.index.boards[existingIdx] = existing;
    } else if (existingIdx < 0) {
      entry.index.boards.pop();
    }
    updateCachedSort(entry);
    if (indexWrite.quotaExceeded) {
      throw new WorkspaceStorageQuotaError(indexWrite.key, indexWrite.error);
    }
  } else {
    updateCachedSort(entry);
  }

  return previewSvg !== undefined ? { ...indexMeta, previewSvg } : { ...indexMeta };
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
    elementCount: elements.length,
  };

  const store = resolveStorage(storage);
  if (!store) return snap;

  const entry = getOrLoadWorkspaceEntry(store);
  const targetIdx = entry.index.boards.findIndex((b) => b.id === boardId);
  if (targetIdx >= 0) {
    const target = entry.index.boards[targetIdx];
    const snapKey = getSnapshotStorageKey(boardId, snap.id);
    const snapWrite = writeStorageItem(store, snapKey, JSON.stringify(elements));
    if (!snapWrite.ok && snapWrite.quotaExceeded) {
      throw new WorkspaceStorageQuotaError(snapWrite.key, snapWrite.error);
    }

    const allSnapshots = [snap, ...(target.snapshots || [])];
    const keptSnapshots = allSnapshots.slice(0, MAX_SNAPSHOTS_PER_BOARD);
    const evictedSnapshots = allSnapshots.slice(MAX_SNAPSHOTS_PER_BOARD);

    const updatedBoard: WorkspaceBoardMeta = {
      ...target,
      snapshots: keptSnapshots,
      updatedAt: Date.now(),
    };
    entry.index.boards[targetIdx] = updatedBoard;

    const indexWrite = writeRawIndex(store, entry.index);
    if (!indexWrite.ok) {
      entry.index.boards[targetIdx] = target;
      store.removeItem(snapKey);
      updateCachedSort(entry);
      if (indexWrite.quotaExceeded) {
        throw new WorkspaceStorageQuotaError(indexWrite.key, indexWrite.error);
      }
      return snap;
    }

    for (const evicted of evictedSnapshots) {
      store.removeItem(getSnapshotStorageKey(boardId, evicted.id));
    }
    updateCachedSort(entry);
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

  const entry = getOrLoadWorkspaceEntry(store);
  const target = entry.index.boards.find((b) => b.id === boardId);
  entry.index.boards = entry.index.boards.filter((b) => b.id !== boardId);
  store.removeItem(WORKSPACE_ELEMENTS_PREFIX + boardId);
  store.removeItem(WORKSPACE_PREVIEW_PREFIX + boardId);
  if (target?.snapshots) {
    for (const snap of target.snapshots) {
      store.removeItem(getSnapshotStorageKey(boardId, snap.id));
    }
  }
  if (target?.roomId) {
    store.removeItem(LEGACY_BOARD_PREFIX + target.roomId);
  }
  updateCachedSort(entry);
  const res = writeRawIndex(store, entry.index);
  if (!res.ok && res.quotaExceeded) {
    throw new WorkspaceStorageQuotaError(res.key, res.error);
  }
}
