import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createNamedSnapshot,
  createWorkspaceFolder,
  deleteWorkspaceBoard,
  invalidateWorkspaceIndexCache,
  loadBoardElementsFromWorkspace,
  loadBoardPreviewFromWorkspace,
  loadSnapshotElementsFromWorkspace,
  loadWorkspaceIndex,
  saveBoardToWorkspace,
  WorkspaceStorageQuotaError,
  writeRawIndex,
} from '../services/workspaceStore';
import {
  exportFullWorkspaceBackup,
  restoreFullWorkspaceBackup,
} from '../services/premiumStudioEngine';
import { persistCurrentBoardToWorkspace } from '../App';
import { WorkspaceDrawer } from '../components/modals/WorkspaceDrawer';
import type { BoardSnapshot, CanvasElement, StickyElement } from '../types/whiteboard';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

function createMemoryStorage(options?: { failOnKeyPrefix?: string; quotaError?: boolean }): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      return data.has(key) ? data.get(key)! : null;
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      if (options?.failOnKeyPrefix && key.startsWith(options.failOnKeyPrefix)) {
        const err = new Error('QuotaExceededError');
        err.name = options.quotaError === false ? 'StorageError' : 'QuotaExceededError';
        throw err;
      }
      data.set(key, String(value));
    },
  };
}

function makeSticky(id: string, text = 'Note'): StickyElement {
  return {
    id,
    type: 'sticky',
    x: 40,
    y: 40,
    width: 200,
    height: 150,
    color: '#fde047',
    text,
    zIndex: 1,
    updatedAt: 100,
  };
}

describe('Workspace localStorage normalization & index caching', () => {
  it('never writes previewSvg or snapshot elements into atelier_workspace_index_v3 (regression)', () => {
    const store = createMemoryStorage();
    const elements: CanvasElement[] = [makeSticky('s1', 'Design Spec'), makeSticky('s2', 'API')];

    saveBoardToWorkspace(
      { id: 'brd-alpha', roomId: 'alpha-room', title: 'Alpha Board' },
      elements,
      store
    );
    const snap = createNamedSnapshot('brd-alpha', 'Milestone 1', 'Maya', elements, store);

    const rawIndex = store.getItem('atelier_workspace_index_v3');
    expect(rawIndex).toBeTruthy();
    const parsed = JSON.parse(rawIndex!);
    expect(parsed.boards).toHaveLength(1);
    expect(parsed.boards[0].previewSvg).toBeUndefined();
    expect('previewSvg' in parsed.boards[0]).toBe(false);
    expect(parsed.boards[0].snapshots).toHaveLength(1);
    expect(parsed.boards[0].snapshots[0]).toEqual({
      id: snap.id,
      label: 'Milestone 1',
      createdAt: snap.createdAt,
      author: 'Maya',
      elementCount: 2,
    });
    expect('elements' in parsed.boards[0].snapshots[0]).toBe(false);

    // Separate keys hold preview SVG and snapshot elements
    expect(store.getItem('atelier_workspace_preview_v3_brd-alpha')).toContain('<svg');
    expect(loadBoardPreviewFromWorkspace('brd-alpha', store)).toContain('<svg');
    expect(store.getItem(`atelier_workspace_snapshot_v3_brd-alpha_${snap.id}`)).toBeTruthy();
    expect(loadSnapshotElementsFromWorkspace('brd-alpha', snap.id, store)).toHaveLength(2);
  });

  it('migrates legacy inline v3 previewSvg and snapshots[].elements once on first load without data loss', () => {
    const store = createMemoryStorage();
    const legacyEls = [makeSticky('s-legacy', 'Legacy checkpoint sticky')];
    const legacySvg = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>';

    store.setItem(
      'atelier_workspace_index_v3',
      JSON.stringify({
        folders: [{ id: 'fld-1', name: 'Archive', color: '#6366f1', createdAt: 10 }],
        boards: [
          {
            id: 'brd-legacy-v3',
            roomId: 'legacy-v3',
            title: 'Legacy v3 Board',
            folderId: 'fld-1',
            updatedAt: 500,
            elementCount: 1,
            accentColor: '#6366f1',
            previewSvg: legacySvg,
            snapshots: [
              {
                id: 'snap-old-1',
                label: 'Old Inline Checkpoint',
                createdAt: 400,
                author: 'Alex',
                elements: legacyEls,
              },
            ],
          },
        ],
      })
    );

    const idx = loadWorkspaceIndex(store);
    expect(idx.boards).toHaveLength(1);
    expect(idx.boards[0].previewSvg).toBeUndefined();
    expect(idx.boards[0].snapshots[0].elementCount).toBe(1);
    expect(idx.boards[0].snapshots[0].elements).toBeUndefined();

    // Preview and snapshot elements were migrated to separate keys
    expect(loadBoardPreviewFromWorkspace('brd-legacy-v3', store)).toBe(legacySvg);
    const restoredEls = loadSnapshotElementsFromWorkspace('brd-legacy-v3', 'snap-old-1', store);
    expect(restoredEls).toEqual(legacyEls);

    // Persisted index is now normalized and lightweight
    const rawAfter = store.getItem('atelier_workspace_index_v3')!;
    expect(rawAfter).not.toContain('<svg');
    expect(rawAfter).not.toContain('Legacy checkpoint sticky');
  });

  it('caches parsed index per Storage instance and avoids re-parsing JSON or scanning keys', () => {
    const store = createMemoryStorage();
    saveBoardToWorkspace(
      { id: 'brd-cache', roomId: 'cache-room', title: 'Cached Board' },
      [makeSticky('s1')],
      store
    );
    invalidateWorkspaceIndexCache(store);

    const parseSpy = vi.spyOn(JSON, 'parse');
    const keySpy = vi.spyOn(store, 'key');

    // First load populates cache
    const first = loadWorkspaceIndex(store);
    expect(first.boards).toHaveLength(1);
    expect(parseSpy).toHaveBeenCalledTimes(1);
    expect(keySpy).toHaveBeenCalled();

    parseSpy.mockClear();
    keySpy.mockClear();

    // Repeated loads hit cache with zero JSON.parse and zero key scans
    for (let i = 0; i < 5; i++) {
      const next = loadWorkspaceIndex(store);
      expect(next.boards).toHaveLength(1);
    }
    expect(parseSpy).not.toHaveBeenCalled();
    expect(keySpy).not.toHaveBeenCalled();

    parseSpy.mockRestore();
    keySpy.mockRestore();
  });

  it('persistCurrentBoardToWorkspace performs one JSON.stringify for board elements and does not write atelier_board_v2_<roomId>', () => {
    const store = createMemoryStorage();
    const elements: CanvasElement[] = [makeSticky('s1', 'Autosave sticky')];

    // Prime cache
    loadWorkspaceIndex(store);

    const stringifySpy = vi.spyOn(JSON, 'stringify');
    const setItemSpy = vi.spyOn(store, 'setItem');

    const saved = persistCurrentBoardToWorkspace(
      {
        autoSaveLocal: true,
        activeBoardId: 'brd-auto',
        roomId: 'auto-room',
        boardTitle: 'Autosave Board',
        elements,
        withPreview: false,
      },
      store
    );

    expect(saved).not.toBeNull();
    expect(saved?.elementCount).toBe(1);

    // Elements array was serialized exactly once
    const elementStringifyCalls = stringifySpy.mock.calls.filter((args) => args[0] === elements);
    expect(elementStringifyCalls).toHaveLength(1);

    // Legacy atelier_board_v2_<roomId> was NOT written
    expect(store.getItem('atelier_board_v2_auto-room')).toBeNull();
    expect(
      setItemSpy.mock.calls.some(([key]) => key.startsWith('atelier_board_v2_'))
    ).toBe(false);

    // Elements were written to v3 workspace key
    expect(loadBoardElementsFromWorkspace('brd-auto', store)).toEqual(elements);

    stringifySpy.mockRestore();
    setItemSpy.mockRestore();
  });

  it('deleteWorkspaceBoard removes associated elements, preview, snapshot, and legacy keys', () => {
    const store = createMemoryStorage();
    const els = [makeSticky('s1')];
    store.setItem('atelier_board_v2_del-room', JSON.stringify(els));

    saveBoardToWorkspace(
      { id: 'brd-del', roomId: 'del-room', title: 'Delete Me' },
      els,
      store
    );
    const snap1 = createNamedSnapshot('brd-del', 'Snap 1', 'Maya', els, store);
    const snap2 = createNamedSnapshot('brd-del', 'Snap 2', 'Maya', els, store);

    expect(store.getItem('atelier_workspace_elements_v3_brd-del')).not.toBeNull();
    expect(store.getItem('atelier_workspace_preview_v3_brd-del')).not.toBeNull();
    expect(store.getItem(`atelier_workspace_snapshot_v3_brd-del_${snap1.id}`)).not.toBeNull();
    expect(store.getItem(`atelier_workspace_snapshot_v3_brd-del_${snap2.id}`)).not.toBeNull();

    deleteWorkspaceBoard('brd-del', store);

    expect(store.getItem('atelier_workspace_elements_v3_brd-del')).toBeNull();
    expect(store.getItem('atelier_workspace_preview_v3_brd-del')).toBeNull();
    expect(store.getItem(`atelier_workspace_snapshot_v3_brd-del_${snap1.id}`)).toBeNull();
    expect(store.getItem(`atelier_workspace_snapshot_v3_brd-del_${snap2.id}`)).toBeNull();
    expect(store.getItem('atelier_board_v2_del-room')).toBeNull();
    expect(loadWorkspaceIndex(store).boards.find((b) => b.id === 'brd-del')).toBeUndefined();
  });

  it('enforces the 30-snapshot cap and deletes evicted snapshot keys from storage', () => {
    const store = createMemoryStorage();
    const els = [makeSticky('s1')];
    saveBoardToWorkspace(
      { id: 'brd-cap', roomId: 'cap-room', title: 'Cap Board' },
      els,
      store
    );

    const createdIds: string[] = [];
    for (let i = 0; i < 35; i++) {
      const snap = createNamedSnapshot('brd-cap', `Snap ${i}`, 'Maya', els, store);
      createdIds.push(snap.id);
    }

    const board = loadWorkspaceIndex(store).boards.find((b) => b.id === 'brd-cap')!;
    expect(board.snapshots).toHaveLength(30);

    // First 5 snapshots were evicted and their storage keys deleted
    for (let i = 0; i < 5; i++) {
      expect(store.getItem(`atelier_workspace_snapshot_v3_brd-cap_${createdIds[i]}`)).toBeNull();
      expect(loadSnapshotElementsFromWorkspace('brd-cap', createdIds[i], store)).toBeNull();
    }
    // Latest 30 snapshots remain intact
    for (let i = 5; i < 35; i++) {
      expect(loadSnapshotElementsFromWorkspace('brd-cap', createdIds[i], store)).toHaveLength(1);
    }
  });

  it('returns and surfaces QuotaExceededError from writeRawIndex and workspace writes without corrupting cache', () => {
    const fullIndexStore = createMemoryStorage({
      failOnKeyPrefix: 'atelier_workspace_index_v3',
      quotaError: true,
    });
    const rawRes = writeRawIndex(fullIndexStore, { folders: [], boards: [] });
    expect(rawRes.ok).toBe(false);
    expect(rawRes.quotaExceeded).toBe(true);

    expect(() => createWorkspaceFolder('Overflow', '#6366f1', fullIndexStore)).toThrow(
      WorkspaceStorageQuotaError
    );
    expect(loadWorkspaceIndex(fullIndexStore).folders).toHaveLength(0);

    const fullElementsStore = createMemoryStorage({
      failOnKeyPrefix: 'atelier_workspace_elements_v3_',
      quotaError: true,
    });
    expect(() =>
      saveBoardToWorkspace(
        { id: 'brd-full', roomId: 'full-room', title: 'Full Board' },
        [makeSticky('s1')],
        fullElementsStore
      )
    ).toThrow(WorkspaceStorageQuotaError);
    expect(loadWorkspaceIndex(fullElementsStore).boards).toHaveLength(0);
  });

  it('includes normalized preview and snapshot keys in full workspace backup & invalidates cache on restore', () => {
    const src = createMemoryStorage();
    const els = [makeSticky('s1', 'Backed up sticky')];
    saveBoardToWorkspace(
      { id: 'brd-bk', roomId: 'bk-room', title: 'Backup Board' },
      els,
      src
    );
    const snap = createNamedSnapshot('brd-bk', 'Before Export', 'Alex', els, src);

    const archive = exportFullWorkspaceBackup(src);
    expect(archive.entries['atelier_workspace_index_v3']).toBeTruthy();
    expect(archive.entries['atelier_workspace_elements_v3_brd-bk']).toBeTruthy();
    expect(archive.entries['atelier_workspace_preview_v3_brd-bk']).toContain('<svg');
    expect(archive.entries[`atelier_workspace_snapshot_v3_brd-bk_${snap.id}`]).toBeTruthy();

    const dest = createMemoryStorage();
    // Prime empty cache on dest before restore
    expect(loadWorkspaceIndex(dest).boards).toHaveLength(0);

    restoreFullWorkspaceBackup(JSON.stringify(archive), dest);

    // Cache was invalidated so restored board, preview, and snapshot load immediately
    const restoredIdx = loadWorkspaceIndex(dest);
    expect(restoredIdx.boards).toHaveLength(1);
    expect(loadBoardPreviewFromWorkspace('brd-bk', dest)).toContain('<svg');
    expect(loadSnapshotElementsFromWorkspace('brd-bk', snap.id, dest)).toEqual(els);
  });
});

describe('WorkspaceDrawer on-demand preview and snapshot headers', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    invalidateWorkspaceIndexCache(localStorage);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    localStorage.clear();
    invalidateWorkspaceIndexCache(localStorage);
  });

  it('loads previewSvg on demand from localStorage and displays snapshot elementCount', () => {
    const els = [makeSticky('s1', 'Drawer test')];
    saveBoardToWorkspace(
      { id: 'brd-drawer', roomId: 'drawer-room', title: 'Drawer Board' },
      els,
      localStorage
    );
    const snap = createNamedSnapshot('brd-drawer', 'Sprint Checkpoint', 'Maya', els, localStorage);
    const idx = loadWorkspaceIndex(localStorage);
    const onRestoreSnapshot = vi.fn();

    // Board meta in index has no inline previewSvg
    expect(idx.boards[0].previewSvg).toBeUndefined();

    act(() => {
      root.render(
        <WorkspaceDrawer
          open
          darkMode={false}
          activeBoardId="brd-drawer"
          folders={idx.folders}
          boards={idx.boards}
          currentElements={els}
          authorName="Maya"
          onClose={vi.fn()}
          onSelectBoard={vi.fn()}
          onCreateBoard={vi.fn()}
          onCreateFolder={vi.fn()}
          onDeleteBoard={vi.fn()}
          onSaveSnapshot={vi.fn()}
          onRestoreSnapshot={onRestoreSnapshot}
        />
      );
    });

    // Preview image was loaded on demand from atelier_workspace_preview_v3_brd-drawer
    const img = container.querySelector<HTMLImageElement>('img[alt="Drawer Board"]');
    expect(img).not.toBeNull();
    expect(img!.src).toContain('data:image/svg+xml');

    // Snapshot header shows elementCount without needing inline elements
    expect(container.textContent).toContain('Sprint Checkpoint');
    expect(container.textContent).toContain('Maya · 1 items');

    // Clicking Restore invokes onRestoreSnapshot with the snapshot header
    const restoreBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Restore')
    );
    expect(restoreBtn).not.toBeUndefined();
    act(() => {
      restoreBtn!.click();
    });
    expect(onRestoreSnapshot).toHaveBeenCalledWith(
      expect.objectContaining<Partial<BoardSnapshot>>({
        id: snap.id,
        label: 'Sprint Checkpoint',
        elementCount: 1,
      })
    );
  });
});
