import { describe, expect, it } from 'vitest';
import {
  createNamedSnapshot,
  createWorkspaceFolder,
  loadBoardElementsFromWorkspace,
  loadWorkspaceIndex,
  saveBoardToWorkspace,
  searchWorkspaceBoards,
} from '../services/workspaceStore';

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
});
