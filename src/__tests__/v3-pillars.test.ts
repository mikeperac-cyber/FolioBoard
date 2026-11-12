import { describe, expect, it } from 'vitest';
import {
  createNamedSnapshot,
  createWorkspaceFolder,
  loadBoardElementsFromWorkspace,
  loadWorkspaceIndex,
  saveBoardToWorkspace,
  searchWorkspaceBoards,
} from '../services/workspaceStore';
import {
  diffCanvasBranches,
  forkCanvasBranch,
  mergeCanvasBranch,
  recordKeyframe,
} from '../services/timeTravel';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

describe('Atelier v3 Ten-Pillar Suite', () => {
  it('Task 1: manages multi-board workspace folders, search, snapshots & legacy migration', () => {
    const store = createMemoryStorage();
    // Seed legacy v2 room board to verify lossless migration
    store.setItem(
      'atelier_board_v2_legacy-room',
      JSON.stringify([
        {
          id: 'st-1',
          type: 'sticky',
          x: 10,
          y: 20,
          width: 200,
          height: 150,
          color: '#fde047',
          text: 'Legacy idea',
          zIndex: 1,
          updatedAt: 100,
        },
      ])
    );

    const initial = loadWorkspaceIndex(store);
    expect(initial.boards.some((b) => b.roomId === 'legacy-room')).toBe(true);

    const folder = createWorkspaceFolder('Q3 Product', '#6366f1', store);
    const saved = saveBoardToWorkspace(
      { id: 'brd-checkout', roomId: 'checkout-sprint', title: 'Checkout Redesign', folderId: folder.id },
      [
        {
          id: 'st-2',
          type: 'sticky',
          x: 50,
          y: 60,
          width: 200,
          height: 150,
          color: '#86efac',
          text: 'Apple Pay',
          zIndex: 1,
          updatedAt: 200,
        },
      ],
      store
    );
    expect(saved.elementCount).toBe(1);
    expect(loadBoardElementsFromWorkspace('brd-checkout', store)).toHaveLength(1);

    const snap = createNamedSnapshot(
      'brd-checkout',
      'Before Critique',
      'Maya',
      [
        {
          id: 'st-2',
          type: 'sticky',
          x: 50,
          y: 60,
          width: 200,
          height: 150,
          color: '#86efac',
          text: 'Apple Pay v1',
          zIndex: 1,
          updatedAt: 205,
        },
      ],
      store
    );
    expect(snap.label).toBe('Before Critique');

    const filtered = searchWorkspaceBoards('checkout', folder.id, store);
    expect(filtered).toHaveLength(1);
    expect(filtered[0].snapshots).toHaveLength(1);
  });

  it('Task 2: records time-travel keyframes, forks branches, diffs & merges deterministically by updatedAt', () => {
    const elV1 = { id: 'n1', type: 'sticky' as const, x: 0, y: 0, width: 200, height: 150, color: '#fde047', text: 'v1', zIndex: 1, updatedAt: 100 };
    const elV2Main = { ...elV1, text: 'main-edit', updatedAt: 200 };
    const elV2Branch = { ...elV1, text: 'branch-newer-edit', updatedAt: 350 };
    const elAdded = { id: 'n2', type: 'sticky' as const, x: 260, y: 0, width: 200, height: 150, color: '#86efac', text: 'branch-only', zIndex: 2, updatedAt: 360 };

    const log = recordKeyframe([], [elV1], 'Initial drop');
    expect(log).toHaveLength(1);

    const branch = forkCanvasBranch('Option B', 'main', log[0]);
    const updatedBranch = { ...branch, headElements: [elV2Branch, elAdded] };

    const diff = diffCanvasBranches([elV2Main], updatedBranch.headElements);
    expect(diff.addedIds).toEqual(['n2']);
    expect(diff.modifiedIds).toEqual(['n1']);
    expect(diff.removedIds).toEqual([]);

    const merged = mergeCanvasBranch([elV2Main], updatedBranch.headElements);
    expect(merged).toHaveLength(2);
    expect((merged.find((e) => e.id === 'n1') as any).text).toBe('branch-newer-edit');
  });
});
