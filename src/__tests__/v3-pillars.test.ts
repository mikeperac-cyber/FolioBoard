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
import { createInitialAIVault } from '../data/aiProviders';
import {
  decompileImageToCanvasElements,
  extractCanvasRegionsFromPixelGrid,
} from '../services/visionDecompiler';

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

  it('Task 3: segments colored patches from RGBA buffers & decompiles ImageElement into editable nodes', async () => {
    const w = 80;
    const h = 40;
    const rgba = new Uint8ClampedArray(w * h * 4);
    // Fill white background
    for (let i = 0; i < w * h; i++) {
      rgba[i * 4] = 250; rgba[i * 4 + 1] = 250; rgba[i * 4 + 2] = 252; rgba[i * 4 + 3] = 255;
    }
    // Paint two colored sticky/card blocks: yellow (8..28, 8..28) and indigo (48..70, 8..28)
    for (let y = 8; y < 28; y++) {
      for (let x = 8; x < 28; x++) {
        const idx = (y * w + x) * 4;
        rgba[idx] = 253; rgba[idx + 1] = 224; rgba[idx + 2] = 71;
      }
      for (let x = 48; x < 70; x++) {
        const idx = (y * w + x) * 4;
        rgba[idx] = 99; rgba[idx + 1] = 102; rgba[idx + 2] = 241;
      }
    }

    const patches = extractCanvasRegionsFromPixelGrid(rgba, w, h);
    expect(patches.length).toBeGreaterThanOrEqual(2);

    const vault = createInitialAIVault();
    const imgEl = {
      id: 'img-1', type: 'image' as const, src: 'data:image/png;base64,iVBOR',
      naturalWidth: 800, naturalHeight: 400, caption: 'Whiteboard Sprint Sketch',
      x: 100, y: 100, width: 400, height: 200, color: '#6366f1', zIndex: 3, updatedAt: 100,
    };
    const res = await decompileImageToCanvasElements({
      image: imgEl, providerId: 'openai', vault, pixelRegions: patches,
    });
    expect(res.elements.filter((e) => e.type !== 'connector').length).toBeGreaterThanOrEqual(2);
    expect(res.elements.some((e) => e.type === 'connector')).toBe(true);
    expect(res.elements.some((e) => e.type === 'frame')).toBe(false);
  });
});
