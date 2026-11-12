# Atelier Studio v3: Ten-Pillar Suite Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement all 10 Atelier Studio v3 pillars—Multi-Board Workspace & Snapshots, Time-Travel Replay & Branching, Vision Screenshot-to-Canvas Decompiler, Chained AI Agent Nodes, Smart Kanban Swimlanes & Tables, Clickable Prototype Player, Async Pin Comments & Voice Notes, Voice-to-Canvas & WebRTC Audio Huddles, 2-Way React/Tailwind Codebase Sync, and PDF/Live-URL Importer + Multi-Page PDF Deck Export—across both the web app and native Windows `.exe`.

**Architecture:** Extend the unified `CanvasElement` model in `src/types/whiteboard.ts` with three new sync-ready element primitives (`agent-node`, `swimlane`, `comment-pin`) plus `hotspotTrigger` on `ConnectorElement`. Implement each pillar as a focused, pure-TypeScript service under `src/services/` paired with a dedicated React UI component under `src/components/`, keeping zero heavy WASM/binary dependencies so WebSocket sync, SVG/PDF export, Vitest, Vite, and Tauri v2 NSIS builds stay fast and deterministic.

**Tech Stack:** React 19, TypeScript 5.7, Tailwind CSS 4, Framer Motion 12, Lucide React, Node `http` + `ws` multiplayer/API middleware, Vitest 3, Tauri v2 (Windows x64 NSIS `.exe`).

**Spec:** `C:\Users\MIKE\Documents\WHITEBOARD\docs\superpowers\specs\2026-11-12-atelier-v3-ten-pillars-design.md`

## Global Constraints

- Zero breaking changes to existing `atelier-whiteboard-v1` `.atelier` files, `atelier_board_v2_*` localStorage boards, the 55 templates, 10 widgets, 20 settings toggles, or 25 AI providers (`AI_PROVIDERS`).
- Zero new heavy native/WASM npm packages required; use TypeScript + standard Web APIs (`CanvasRenderingContext2D`, `SpeechRecognition`, `MediaRecorder`, `RTCPeerConnection`, `BroadcastChannel`) with graceful fallbacks when browser hardware APIs are unavailable.
- Every new `CanvasElement` variant (`agent-node`, `swimlane`, `comment-pin`) must serialize cleanly in `exportCanvasToSvg` and sync automatically through `MultiplayerSessionClient`.
- Server URL importer (`POST /api/import/url`) must enforce `http:` / `https:` only and reject loopback, link-local, and RFC1918 private hosts (`localhost`, `127.*`, `10.*`, `192.168.*`, `169.254.*`, `172.16-31.*`, `::1`).
- Windows desktop installer (`C:\Users\MIKE\Documents\WHITEBOARD\Atelier-Studio-Setup-2.0.0-x64.exe` and `%LOCALAPPDATA%\Atelier Studio\atelier-desktop.exe`) must be rebuilt and updated once all web tasks pass.

## Review Focus

- **Cyclic AI Agent Node pipelines (`A -> B -> A`):** When a user wires `AgentNodeElement`s in a cycle and triggers execution, `topologicalSortAgentChain` must return `{ order: [], hasCycle: true }` and mark nodes `'error'` without infinite recursion (pinned in Task 4).
- **SSRF / Loopback / Scheme abuse in Live URL Importer:** Passing `http://127.0.0.1:5173`, `http://169.254.169.254/latest/meta-data`, or `javascript:alert(1)` to `validatePublicImportUrl` or `/api/import/url` must be rejected before any `fetch` occurs (pinned in Task 10).
- **Legacy v1/v2 board migration into Multi-Board Workspace:** Loading a workspace when only legacy `atelier_board_v2_<room>` data exists (with zero folders or snapshots) must hydrate a default board losslessly without throwing or losing elements (pinned in Task 1).
- **Branch merge conflict on same element ID:** When merging a forked `CanvasBranch` back into `main` where both branches edited the same element ID, `mergeCanvasBranch` must pick the element with the higher `updatedAt` timestamp and never emit duplicate IDs (pinned in Task 2).
- **Malformed or encrypted PDF byte stream upload:** Passing truncated, non-PDF, or encrypted bytes into `extractSlidesFromPdfBytes` must never throw an unhandled exception; it must return a single fallback `FrameElement` + explanatory `StickyElement` (pinned in Task 10).

---

## Planned File Map

- **Shared Types (`src/types/whiteboard.ts`)**: Add `AgentNodeElement`, `SwimlaneElement`, `CommentPinElement`, `CommentReply`, `WorkspaceFolder`, `BoardSnapshot`, `WorkspaceBoardMeta`, `TimelineKeyframe`, `CanvasBranch`, `BranchDiffSummary`, `'agent' | 'swimlane' | 'comment'` in `ToolType`, and `hotspotTrigger` on `ConnectorElement`.
- **Task 1 — Workspace & Snapshots**: `src/services/workspaceStore.ts`, `src/components/modals/WorkspaceDrawer.tsx`, `src/__tests__/v3-pillars.test.ts`
- **Task 2 — Time-Travel & Branching**: `src/services/timeTravel.ts`, `src/components/canvas/TimelineScrubberBar.tsx`
- **Task 3 — Vision Decompiler**: `src/services/visionDecompiler.ts`
- **Task 4 — Chained AI Agent Nodes**: `src/services/agentPipelineRunner.ts`, `src/components/canvas/AgentNodeCard.tsx`
- **Task 5 — Smart Kanban Swimlanes & Tables**: `src/services/autoLayoutEngine.ts`, `src/components/canvas/SwimlaneCard.tsx`
- **Task 6 — Clickable Prototype Player**: `src/services/prototypeGraph.ts`, `src/components/modals/PrototypePlayerModal.tsx`, `src/components/canvas/UIPreviewCard.tsx`
- **Task 7 — Async Pin Comments & Voice Notes**: `src/services/commentThreads.ts`, `src/components/canvas/CommentPinMarker.tsx`
- **Task 8 — Voice-to-Canvas & WebRTC Huddles**: `src/services/voiceAndHuddle.ts`, `src/components/topbar/VoiceHuddleBar.tsx`, `src/services/multiplayer.ts`, `vite-multiplayer-plugin.ts`, `server.mjs`
- **Task 9 — 2-Way React/Tailwind Code Sync**: `src/services/codebaseSync.ts`, `src/components/modals/ExportModal.tsx`
- **Task 10 — PDF / Live URL Importer, Multi-Page PDF Deck Export & Studio Integration**: `src/services/documentDeckEngine.ts`, `src/utils/exportBoard.ts`, `src/components/canvas/CanvasStage.tsx`, `src/components/topbar/TopBar.tsx`, `src/components/toolbar/BottomDock.tsx`, `src/App.tsx`

---

### Task 1: Foundation Types + Multi-Board Workspace Home, Folders & Named Snapshots

**Files:**
- Modify: `src/types/whiteboard.ts`
- Create: `src/services/workspaceStore.ts`
- Create: `src/components/modals/WorkspaceDrawer.tsx`
- Create: `src/__tests__/v3-pillars.test.ts`

**Interfaces:**
- Consumes: `CanvasElement`, `AIProviderId` from `src/types/whiteboard.ts`; `exportCanvasToSvg` from `src/utils/exportBoard.ts`.
- Produces:
  - Types in `src/types/whiteboard.ts`:
    - `ToolType` extended with `'agent' | 'swimlane' | 'comment'`
    - `ConnectorElement` extended with `hotspotTrigger?: 'click' | 'primary-cta' | 'secondary-cta'`
    - `AgentNodeElement`, `SwimlaneElement`, `CommentReply`, `CommentPinElement` added to `CanvasElement`
    - `WorkspaceFolder { id: string; name: string; color: string; createdAt: number }`
    - `BoardSnapshot { id: string; label: string; createdAt: number; author: string; elements: CanvasElement[] }`
    - `WorkspaceBoardMeta { id: string; roomId: string; title: string; folderId: string | null; updatedAt: number; elementCount: number; accentColor: string; previewSvg?: string; snapshots: BoardSnapshot[] }`
    - `TimelineKeyframe`, `CanvasBranch`, `BranchDiffSummary`
  - Functions in `src/services/workspaceStore.ts`:
    - `loadWorkspaceIndex(storage?: Storage): { folders: WorkspaceFolder[]; boards: WorkspaceBoardMeta[] }`
    - `createWorkspaceFolder(name: string, color: string, storage?: Storage): WorkspaceFolder`
    - `saveBoardToWorkspace(input: { id: string; roomId: string; title: string; folderId?: string | null; accentColor?: string }, elements: CanvasElement[], storage?: Storage): WorkspaceBoardMeta`
    - `loadBoardElementsFromWorkspace(boardId: string, storage?: Storage): CanvasElement[] | null`
    - `createNamedSnapshot(boardId: string, label: string, author: string, elements: CanvasElement[], storage?: Storage): BoardSnapshot`
    - `searchWorkspaceBoards(query: string, folderId?: string | null, storage?: Storage): WorkspaceBoardMeta[]`
    - `deleteWorkspaceBoard(boardId: string, storage?: Storage): void`

- [ ] **Step 1: Write the failing test in `src/__tests__/v3-pillars.test.ts`**

```ts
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
    get length() { return map.size; },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => { map.delete(k); },
    setItem: (k: string, v: string) => { map.set(k, v); },
  };
}

describe('Atelier v3 Ten-Pillar Suite', () => {
  it('Task 1: manages multi-board workspace folders, search, snapshots & legacy migration', () => {
    const store = createMemoryStorage();
    // Seed legacy v2 room board to verify lossless migration
    store.setItem(
      'atelier_board_v2_legacy-room',
      JSON.stringify([{ id: 'st-1', type: 'sticky', x: 10, y: 20, width: 200, height: 150, color: '#fde047', text: 'Legacy idea', zIndex: 1, updatedAt: 100 }])
    );

    const initial = loadWorkspaceIndex(store);
    expect(initial.boards.some((b) => b.roomId === 'legacy-room')).toBe(true);

    const folder = createWorkspaceFolder('Q3 Product', '#6366f1', store);
    const saved = saveBoardToWorkspace(
      { id: 'brd-checkout', roomId: 'checkout-sprint', title: 'Checkout Redesign', folderId: folder.id },
      [{ id: 'st-2', type: 'sticky', x: 50, y: 60, width: 200, height: 150, color: '#86efac', text: 'Apple Pay', zIndex: 1, updatedAt: 200 }],
      store
    );
    expect(saved.elementCount).toBe(1);
    expect(loadBoardElementsFromWorkspace('brd-checkout', store)).toHaveLength(1);

    const snap = createNamedSnapshot('brd-checkout', 'Before Critique', 'Maya', [
      { id: 'st-2', type: 'sticky', x: 50, y: 60, width: 200, height: 150, color: '#86efac', text: 'Apple Pay v1', zIndex: 1, updatedAt: 205 },
    ], store);
    expect(snap.label).toBe('Before Critique');

    const filtered = searchWorkspaceBoards('checkout', folder.id, store);
    expect(filtered).toHaveLength(1);
    expect(filtered[0].snapshots).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/v3-pillars.test.ts`
Expected: FAIL with `Cannot find module '../services/workspaceStore'`

- [ ] **Step 3: Extend `src/types/whiteboard.ts` and implement `src/services/workspaceStore.ts` + `src/components/modals/WorkspaceDrawer.tsx`**

Add all v3 shared interfaces to `src/types/whiteboard.ts`. In `workspaceStore.ts`, persist index JSON at key `'atelier_workspace_index_v3'` and board elements at `'atelier_workspace_elements_v3_' + boardId`; on first `loadWorkspaceIndex`, scan storage keys matching `/^atelier_board_v2_(.+)$/` and import any unindexed room boards automatically. Build `WorkspaceDrawer.tsx` with folder filter pills, search input, board cards showing `previewSvg`, "+ New Board", and a Named Snapshots list with "Save Checkpoint" and "Restore".

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/v3-pillars.test.ts`
Expected: PASS (1 passed)

- [ ] **Step 5: Commit**

```bash
git status >/dev/null 2>&1 || git init
git add src/types/whiteboard.ts src/services/workspaceStore.ts src/components/modals/WorkspaceDrawer.tsx src/__tests__/v3-pillars.test.ts
git commit -m "feat(workspace): add multi-board workspace store, folders, snapshots, and v3 types"
```

---

### Task 2: Time-Travel Replay Scrubber & Visual Canvas Branching

**Files:**
- Create: `src/services/timeTravel.ts`
- Create: `src/components/canvas/TimelineScrubberBar.tsx`
- Modify: `src/__tests__/v3-pillars.test.ts`

**Interfaces:**
- Consumes: `CanvasElement`, `TimelineKeyframe`, `CanvasBranch`, `BranchDiffSummary` from `src/types/whiteboard.ts`.
- Produces in `src/services/timeTravel.ts`:
  - `recordKeyframe(log: TimelineKeyframe[], elements: CanvasElement[], label: string, maxFrames?: number): TimelineKeyframe[]`
  - `forkCanvasBranch(name: string, parentBranchId: string | null, baseKeyframe: TimelineKeyframe): CanvasBranch`
  - `diffCanvasBranches(baseElements: CanvasElement[], branchElements: CanvasElement[]): BranchDiffSummary`
  - `mergeCanvasBranch(baseElements: CanvasElement[], branchElements: CanvasElement[]): CanvasElement[]`

- [ ] **Step 1: Write the failing test in `src/__tests__/v3-pillars.test.ts`**

```ts
  it('Task 2: records time-travel keyframes, forks branches, diffs & merges deterministically by updatedAt', () => {
    const elV1 = { id: 'n1', type: 'sticky' as const, x: 0, y: 0, width: 200, height: 150, color: '#fde047', text: 'v1', zIndex: 1, updatedAt: 100 };
    const elV2Main = { ...elV1, text: 'main-edit', updatedAt: 200 };
    const elV2Branch = { ...elV1, text: 'branch-newer-edit', updatedAt: 350 };
    const elAdded = { id: 'n2', type: 'sticky' as const, x: 260, y: 0, width: 200, height: 150, color: '#86efac', text: 'branch-only', zIndex: 2, updatedAt: 360 };

    let log = recordKeyframe([], [elV1], 'Initial drop');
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/v3-pillars.test.ts`
Expected: FAIL with `Cannot find module '../services/timeTravel'`

- [ ] **Step 3: Implement `src/services/timeTravel.ts` and `src/components/canvas/TimelineScrubberBar.tsx`**

In `recordKeyframe`, clone `elements`, skip duplicate consecutive snapshots if JSON state matches, and cap at `maxFrames = 100`. In `mergeCanvasBranch`, index both arrays by `id`, keep union of elements, and resolve shared IDs by picking `branchEl.updatedAt >= baseEl.updatedAt ? branchEl : baseEl`. Build `TimelineScrubberBar.tsx` with range slider, Play/Pause auto-step (`280ms` interval), Branch selector, "Fork Branch" button, diff badge (`+A / ~M / -R`), and "Merge into Main".

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/v3-pillars.test.ts`
Expected: PASS (2 passed)

- [ ] **Step 5: Commit**

```bash
git add src/services/timeTravel.ts src/components/canvas/TimelineScrubberBar.tsx src/__tests__/v3-pillars.test.ts
git commit -m "feat(time-travel): add keyframe scrubber, canvas branching, diffing, and deterministic merge"
```

---

### Task 3: Vision-Powered Photo / Screenshot → Editable Canvas Decompiler

**Files:**
- Create: `src/services/visionDecompiler.ts`
- Modify: `src/__tests__/v3-pillars.test.ts`

**Interfaces:**
- Consumes: `ImageElement`, `CanvasElement`, `AIProviderId`, `AIProvidersVault`, `AIAuthSession` from `src/types/whiteboard.ts`.
- Produces in `src/services/visionDecompiler.ts`:
  - `DetectedVisualPatch { box: { x: number; y: number; w: number; h: number }; dominantHex: string; kind: 'sticky' | 'shape'; label?: string }`
  - `extractCanvasRegionsFromPixelGrid(rgba: Uint8ClampedArray, width: number, height: number): DetectedVisualPatch[]`
  - `decompileImageToCanvasElements(params: { image: ImageElement; providerId: AIProviderId; modelOverride?: string; vault: AIProvidersVault; authSession?: AIAuthSession | null; pixelRegions?: DetectedVisualPatch[] }): Promise<{ elements: CanvasElement[]; summary: string; usedVisionApi: boolean }>`

- [ ] **Step 1: Write the failing test in `src/__tests__/v3-pillars.test.ts`**

```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/v3-pillars.test.ts`
Expected: FAIL with `Cannot find module '../services/visionDecompiler'`

- [ ] **Step 3: Implement `src/services/visionDecompiler.ts`**

Downsample RGBA grid into cells, flood-fill non-background cells (distance > 38 from corner background color) to extract bounding boxes + average hex color, classifying near-square warm/pastel blocks as `'sticky'` and wide/saturated blocks as `'shape'`. In `decompileImageToCanvasElements`, when a vision-capable provider (`openai`, `gemini`, `anthropic`, `openrouter`) has an active API key and `image.src.startsWith('data:image/')`, send multimodal image JSON request; otherwise map `pixelRegions` (or caption-derived layout if `pixelRegions` is empty) to scaled `StickyElement` / `ShapeElement` coordinates positioned to the right of `image.x + image.width + 80` with left-to-right `ConnectorElement` wires.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/v3-pillars.test.ts`
Expected: PASS (3 passed)

- [ ] **Step 5: Commit**

```bash
git add src/services/visionDecompiler.ts src/__tests__/v3-pillars.test.ts
git commit -m "feat(vision): add RGBA patch segmentation and Vision LLM screenshot-to-canvas decompiler"
```

---

### Task 4: Chained "AI Agent Nodes" on the Canvas (Visual AI Pipelines)

**Files:**
- Create: `src/services/agentPipelineRunner.ts`
- Create: `src/components/canvas/AgentNodeCard.tsx`
- Modify: `src/__tests__/v3-pillars.test.ts`

**Interfaces:**
- Consumes: `AgentNodeElement`, `CanvasElement`, `AIProvidersVault`, `AIAuthSession` from `src/types/whiteboard.ts`; `runAIDesignAssistant` from `src/services/aiAssistant.ts`.
- Produces in `src/services/agentPipelineRunner.ts`:
  - `topologicalSortAgentChain(startNodeId: string, elements: CanvasElement[]): { order: string[]; hasCycle: boolean }`
  - `collectUpstreamContext(nodeId: string, elements: CanvasElement[]): string`
  - `executeAgentPipeline(startNodeId: string, elements: CanvasElement[], vault: AIProvidersVault, authSession?: AIAuthSession | null): Promise<{ updatedNodes: AgentNodeElement[]; spawnedOutputs: CanvasElement[]; executedOrder: string[]; hasCycle: boolean }>`

- [ ] **Step 1: Write the failing test in `src/__tests__/v3-pillars.test.ts`**

```ts
  it('Task 4: executes multi-node AI agent chains in topological order and halts safely on cycles', async () => {
    const vault = createInitialAIVault();
    const seedSticky = { id: 's-seed', type: 'sticky' as const, x: 0, y: 100, width: 200, height: 150, color: '#fde047', text: 'Mobile checkout drop-off', zIndex: 1, updatedAt: 1 };
    const agentA = {
      id: 'ag-1', type: 'agent-node' as const, x: 280, y: 100, width: 290, height: 210, color: '#6366f1',
      roleTitle: 'Research Synthesizer', providerId: 'groq' as const, model: 'llama-3.3-70b-versatile',
      systemInstruction: 'Synthesize upstream notes', promptTemplate: 'Summarize key friction points',
      outputMode: 'markdown' as const, status: 'idle' as const, zIndex: 2, updatedAt: 2,
    };
    const agentB = {
      ...agentA, id: 'ag-2', x: 640, roleTitle: 'Visual Flow Builder', providerId: 'github-models' as const,
      model: 'DeepSeek-R1', outputMode: 'visual' as const, zIndex: 3,
    };
    const c1 = { id: 'c1', type: 'connector' as const, fromId: 's-seed', toId: 'ag-1', x: 200, y: 140, width: 80, height: 20, color: '#6366f1', zIndex: 4, updatedAt: 3 };
    const c2 = { id: 'c2', type: 'connector' as const, fromId: 'ag-1', toId: 'ag-2', x: 570, y: 140, width: 70, height: 20, color: '#6366f1', zIndex: 5, updatedAt: 4 };

    const runRes = await executeAgentPipeline('ag-1', [seedSticky, agentA, agentB, c1, c2], vault);
    expect(runRes.hasCycle).toBe(false);
    expect(runRes.executedOrder).toEqual(['ag-1', 'ag-2']);
    expect(runRes.updatedNodes.every((n) => n.status === 'done' && Boolean(n.lastOutput))).toBe(true);
    expect(runRes.spawnedOutputs.length).toBeGreaterThan(0);

    // Cycle check: ag-2 -> ag-1
    const cLoop = { ...c2, id: 'c-loop', fromId: 'ag-2', toId: 'ag-1' };
    const cycleRes = await executeAgentPipeline('ag-1', [agentA, agentB, c2, cLoop], vault);
    expect(cycleRes.hasCycle).toBe(true);
    expect(cycleRes.updatedNodes.some((n) => n.status === 'error')).toBe(true);
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/v3-pillars.test.ts`
Expected: FAIL with `Cannot find module '../services/agentPipelineRunner'`

- [ ] **Step 3: Implement `src/services/agentPipelineRunner.ts` and `src/components/canvas/AgentNodeCard.tsx`**

Use 3-color DFS (`visiting` / `visited`) over `ConnectorElement` edges between `agent-node` elements to detect cycles and compute downstream topological order reachable from `startNodeId`. For each node in `order`, gather upstream text (from stickies, shapes, and just-updated upstream `agent-node.lastOutput`), invoke `runAIDesignAssistant` using that node's `providerId` + `model`, store `lastOutput`, and collect spawned elements for terminal visual/sticky/ui-card nodes. Build `AgentNodeCard.tsx` with role header, 25-provider + model selectors, output mode selector, prompt textarea, status pill, and **Run Chain ▶** button.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/v3-pillars.test.ts`
Expected: PASS (4 passed)

- [ ] **Step 5: Commit**

```bash
git add src/services/agentPipelineRunner.ts src/components/canvas/AgentNodeCard.tsx src/__tests__/v3-pillars.test.ts
git commit -m "feat(agents): add chained AI agent pipeline runner with cycle detection and AgentNodeCard"
```

---

### Task 5: Smart Kanban Swimlanes, Auto-Layout Containers & Data Tables

**Files:**
- Create: `src/services/autoLayoutEngine.ts`
- Create: `src/components/canvas/SwimlaneCard.tsx`
- Modify: `src/__tests__/v3-pillars.test.ts`

**Interfaces:**
- Consumes: `SwimlaneElement`, `StickyElement`, `CanvasElement` from `src/types/whiteboard.ts`.
- Produces in `src/services/autoLayoutEngine.ts`:
  - `reflowCardsIntoSwimlane(lane: SwimlaneElement, elements: CanvasElement[]): { updatedCards: CanvasElement[]; columnCounts: number[] }`
  - `swimlaneToCsv(lane: SwimlaneElement, elements: CanvasElement[]): string`
  - `csvToSwimlane(csvText: string, anchor: { x: number; y: number }, startZ: number): { lane: SwimlaneElement; cards: StickyElement[] }`

- [ ] **Step 1: Write the failing test in `src/__tests__/v3-pillars.test.ts`**

```ts
  it('Task 5: auto-reflows cards into Kanban swimlane columns and round-trips CSV data', () => {
    const lane = {
      id: 'lane-1', type: 'swimlane' as const, kind: 'kanban' as const,
      title: 'Sprint Board', columns: ['Todo', 'In Progress', 'Done'],
      x: 100, y: 100, width: 900, height: 480, color: '#6366f1', zIndex: 1, updatedAt: 1,
    };
    const cardTodo = { id: 'k1', type: 'sticky' as const, x: 160, y: 260, width: 220, height: 140, color: '#fde047', text: 'Design Spec', zIndex: 2, updatedAt: 2 };
    const cardDoing = { id: 'k2', type: 'sticky' as const, x: 460, y: 310, width: 220, height: 140, color: '#93c5fd', text: 'API Wiring', zIndex: 3, updatedAt: 3 };

    const reflowed = reflowCardsIntoSwimlane(lane, [lane, cardTodo, cardDoing]);
    expect(reflowed.columnCounts).toEqual([1, 1, 0]);
    expect(reflowed.updatedCards).toHaveLength(2);

    const csv = swimlaneToCsv(lane, [lane, ...reflowed.updatedCards]);
    expect(csv).toContain('Todo,In Progress,Done');
    expect(csv).toContain('Design Spec');

    const imported = csvToSwimlane('Backlog,Shipped\nAuth Flow,Dark Mode', { x: 200, y: 200 }, 5);
    expect(imported.lane.columns).toEqual(['Backlog', 'Shipped']);
    expect(imported.cards).toHaveLength(2);
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/v3-pillars.test.ts`
Expected: FAIL with `Cannot find module '../services/autoLayoutEngine'`

- [ ] **Step 3: Implement `src/services/autoLayoutEngine.ts` and `src/components/canvas/SwimlaneCard.tsx`**

In `reflowCardsIntoSwimlane`, find all `sticky` and non-arrow `shape` elements whose center `(cx, cy)` falls inside `lane`'s bounds, map `cx` into column index `Math.min(cols - 1, Math.max(0, Math.floor((cx - lane.x) / colW)))`, sort cards within each column by `y`, and snap `x = lane.x + colIdx * colW + 14`, `width = colW - 28`, and stacked `y = lane.y + 64 + rowIdx * (el.height + 14)`. Implement RFC-safe CSV quoting in `swimlaneToCsv` and `csvToSwimlane`. Build `SwimlaneCard.tsx` supporting both `'kanban'` columns (with `+ Card` and `Export CSV`) and editable `'table'` grid cells.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/v3-pillars.test.ts`
Expected: PASS (5 passed)

- [ ] **Step 5: Commit**

```bash
git add src/services/autoLayoutEngine.ts src/components/canvas/SwimlaneCard.tsx src/__tests__/v3-pillars.test.ts
git commit -m "feat(swimlanes): add auto-layout Kanban swimlanes, data tables, and CSV sync"
```

---

### Task 6: Clickable Multi-Screen Prototype Player

**Files:**
- Create: `src/services/prototypeGraph.ts`
- Create: `src/components/modals/PrototypePlayerModal.tsx`
- Modify: `src/components/canvas/UIPreviewCard.tsx`
- Modify: `src/__tests__/v3-pillars.test.ts`

**Interfaces:**
- Consumes: `CanvasElement`, `FrameElement`, `UIPreviewElement`, `ShapeElement`, `ConnectorElement` from `src/types/whiteboard.ts`.
- Produces in `src/services/prototypeGraph.ts`:
  - `PrototypeScreenNode = FrameElement | UIPreviewElement | ShapeElement`
  - `PrototypeTransition { connectorId: string; targetId: string; trigger: 'click' | 'primary-cta' | 'secondary-cta'; label: string }`
  - `buildPrototypeFlowGraph(elements: CanvasElement[]): { screens: PrototypeScreenNode[]; transitionsBySource: Record<string, PrototypeTransition[]>; startScreenId: string | null }`
  - `resolveNextPrototypeTarget(sourceId: string, trigger: 'click' | 'primary-cta' | 'secondary-cta', elements: CanvasElement[]): PrototypeScreenNode | null`

- [ ] **Step 1: Write the failing test in `src/__tests__/v3-pillars.test.ts`**

```ts
  it('Task 6: builds interactive prototype screen graph and resolves CTA hotspot transitions', () => {
    const screenA = {
      id: 'ui-login', type: 'ui-preview' as const, x: 0, y: 0, width: 350, height: 270, color: '#6366f1',
      title: 'Login', variant: 'onboarding' as const, headline: 'Sign In', subheadline: 'Magic link',
      primaryCta: 'Continue →', secondaryCta: 'Pricing', codeSnippet: '<div/>', zIndex: 1, updatedAt: 1,
    };
    const screenB = { ...screenA, id: 'ui-dash', x: 500, title: 'Dashboard', variant: 'dashboard' as const, headline: 'Pulse' };
    const screenC = { ...screenA, id: 'ui-price', x: 500, y: 340, title: 'Plans', variant: 'pricing' as const, headline: 'Pro' };
    const wirePrimary = { id: 'w1', type: 'connector' as const, fromId: 'ui-login', toId: 'ui-dash', hotspotTrigger: 'primary-cta' as const, x: 350, y: 100, width: 150, height: 20, color: '#6366f1', zIndex: 2, updatedAt: 2 };
    const wireSecondary = { id: 'w2', type: 'connector' as const, fromId: 'ui-login', toId: 'ui-price', hotspotTrigger: 'secondary-cta' as const, x: 350, y: 200, width: 150, height: 20, color: '#ec4899', zIndex: 3, updatedAt: 3 };

    const graph = buildPrototypeFlowGraph([screenA, screenB, screenC, wirePrimary, wireSecondary]);
    expect(graph.startScreenId).toBe('ui-login');
    expect(resolveNextPrototypeTarget('ui-login', 'primary-cta', [screenA, screenB, screenC, wirePrimary, wireSecondary])?.id).toBe('ui-dash');
    expect(resolveNextPrototypeTarget('ui-login', 'secondary-cta', [screenA, screenB, screenC, wirePrimary, wireSecondary])?.id).toBe('ui-price');
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/v3-pillars.test.ts`
Expected: FAIL with `Cannot find module '../services/prototypeGraph'`

- [ ] **Step 3: Implement `src/services/prototypeGraph.ts`, `src/components/modals/PrototypePlayerModal.tsx`, and optional CTA callbacks in `UIPreviewCard.tsx`**

Also treat connectors originating from a child element *inside* a `FrameElement` as outgoing transitions from that frame (`getChildIdsInsideFrame`). Add optional `onTriggerPrimaryCta?: () => void` and `onTriggerSecondaryCta?: () => void` props to `UIPreviewCard.tsx`. Build `PrototypePlayerModal.tsx` with Desktop/Mobile device toggle, clickable hotspot flash ring when clicking non-wired areas, Back/Restart history stack, and animated slide transitions.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/v3-pillars.test.ts`
Expected: PASS (6 passed)

- [ ] **Step 5: Commit**

```bash
git add src/services/prototypeGraph.ts src/components/modals/PrototypePlayerModal.tsx src/components/canvas/UIPreviewCard.tsx src/__tests__/v3-pillars.test.ts
git commit -m "feat(prototype): add multi-screen interactive prototype graph and player modal"
```

---

### Task 7: Async Review Mode — Spatial Pin Comments, `@Mentions`, Emoji Stamps & Voice Notes

**Files:**
- Create: `src/services/commentThreads.ts`
- Create: `src/components/canvas/CommentPinMarker.tsx`
- Modify: `src/__tests__/v3-pillars.test.ts`

**Interfaces:**
- Consumes: `CommentPinElement`, `CommentReply` from `src/types/whiteboard.ts`.
- Produces in `src/services/commentThreads.ts`:
  - `extractMentions(text: string): string[]`
  - `createCommentPin(params: { x: number; y: number; author: string; color: string; text: string; targetElementId?: string; audioDataUrl?: string; zIndex: number }): CommentPinElement`
  - `appendCommentReply(pin: CommentPinElement, reply: { author: string; color: string; text: string; audioDataUrl?: string }): CommentPinElement`
  - `togglePinReaction(pin: CommentPinElement, emoji: string): CommentPinElement`
  - `togglePinResolved(pin: CommentPinElement): CommentPinElement`

- [ ] **Step 1: Write the failing test in `src/__tests__/v3-pillars.test.ts`**

```ts
  it('Task 7: creates spatial comment pins, extracts @mentions, appends replies & toggles emoji stamps', () => {
    expect(extractMentions('Hey @Maya and @Alex_Design please check contrast')).toEqual(['Maya', 'Alex_Design']);

    let pin = createCommentPin({
      x: 320, y: 180, author: 'Elena', color: '#ec4899',
      text: 'Tighten spacing here @Maya', targetElementId: 'ui-login', zIndex: 10,
    });
    expect(pin.thread).toHaveLength(1);
    expect(pin.thread[0].mentions).toEqual(['Maya']);

    pin = appendCommentReply(pin, { author: 'Maya', color: '#6366f1', text: 'Updated to 16px!', audioDataUrl: 'data:audio/webm;base64,AAA' });
    expect(pin.thread).toHaveLength(2);
    expect(pin.thread[1].audioDataUrl).toContain('data:audio/webm');

    pin = togglePinReaction(pin, '🔥');
    expect(pin.reactions['🔥']).toBe(1);
    pin = togglePinResolved(pin);
    expect(pin.resolved).toBe(true);
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/v3-pillars.test.ts`
Expected: FAIL with `Cannot find module '../services/commentThreads'`

- [ ] **Step 3: Implement `src/services/commentThreads.ts` and `src/components/canvas/CommentPinMarker.tsx`**

Parse `/@([A-Za-z0-9_-]{2,24})/g` deduplicated in `extractMentions`. Build `CommentPinMarker.tsx` rendering an avatar-colored pin badge (with unread reply count + reaction pills) that opens a floating thread card with `@mention` chips, 1-click emoji reaction bar (`👍`, `🔥`, `💡`, `✅`, `❓`), a 15-second `MediaRecorder` voice-note button (`<audio controls>` playback), and `Resolve` button.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/v3-pillars.test.ts`
Expected: PASS (7 passed)

- [ ] **Step 5: Commit**

```bash
git add src/services/commentThreads.ts src/components/canvas/CommentPinMarker.tsx src/__tests__/v3-pillars.test.ts
git commit -m "feat(comments): add spatial comment pins, @mentions, emoji stamps, and voice notes"
```

---

### Task 8: Voice-to-Canvas ("Speak to Draw") & Live Room Audio Huddles

**Files:**
- Create: `src/services/voiceAndHuddle.ts`
- Create: `src/components/topbar/VoiceHuddleBar.tsx`
- Modify: `src/services/multiplayer.ts`
- Modify: `vite-multiplayer-plugin.ts`
- Modify: `server.mjs`
- Modify: `src/__tests__/v3-pillars.test.ts`

**Interfaces:**
- Consumes: `AIAssistIntent` from `src/services/aiAssistant.ts`; `ToolType` from `src/types/whiteboard.ts`; `SyncMessage` from `src/services/multiplayer.ts`.
- Produces:
  - `parseVoiceCanvasCommand(transcript: string): { intent: AIAssistIntent; cleanPrompt: string; toolSwitch?: ToolType }` in `src/services/voiceAndHuddle.ts`
  - `RoomAudioHuddleManager` class in `src/services/voiceAndHuddle.ts`
  - Extended `SyncMessage` variants `{ type: 'rtc-signal'; peerId: string; targetPeerId: string; signal: any }` and `{ type: 'huddle-state'; peerId: string; inHuddle: boolean; muted: boolean }` in `src/services/multiplayer.ts` + targeted WebSocket relay in `vite-multiplayer-plugin.ts` and `server.mjs`.

- [ ] **Step 1: Write the failing test in `src/__tests__/v3-pillars.test.ts`**

```ts
  it('Task 8: parses spoken voice-to-canvas commands and relays WebRTC huddle signaling across peers', async () => {
    expect(parseVoiceCanvasCommand('Switch to pen tool').toolSwitch).toBe('pen');
    expect(parseVoiceCanvasCommand('Draw a funnel chart for signup conversion').intent).toBe('chart-svg');
    expect(parseVoiceCanvasCommand('Map out our checkout risks as a hierarchy tree').intent).toBe('create-visual');

    const server = http.createServer();
    attachMultiplayerWss(server);
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    const port = (server.address() as any).port;

    const msgsB: any[] = [];
    const wsA = new WebSocket(`ws://127.0.0.1:${port}/ws-whiteboard?room=huddle-1&peerId=pA&name=A&color=%236366f1`);
    const wsB = new WebSocket(`ws://127.0.0.1:${port}/ws-whiteboard?room=huddle-1&peerId=pB&name=B&color=%2310b981`);
    wsB.on('message', (d) => msgsB.push(JSON.parse(d.toString())));
    await Promise.all([
      new Promise<void>((r) => wsA.once('open', () => r())),
      new Promise<void>((r) => wsB.once('open', () => r())),
    ]);

    wsA.send(JSON.stringify({ type: 'rtc-signal', peerId: 'pA', targetPeerId: 'pB', signal: { type: 'offer', sdp: 'v=0' } }));
    await new Promise((r) => setTimeout(r, 60));
    expect(msgsB.some((m) => m.type === 'rtc-signal' && m.peerId === 'pA')).toBe(true);

    wsA.close(); wsB.close();
    await new Promise<void>((r) => server.close(() => r()));
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/v3-pillars.test.ts`
Expected: FAIL with `Cannot find module '../services/voiceAndHuddle'`

- [ ] **Step 3: Implement `src/services/voiceAndHuddle.ts`, `VoiceHuddleBar.tsx`, and WebRTC signaling relay**

In `vite-multiplayer-plugin.ts` and `server.mjs`, forward `rtc-signal` messages only to the matching `targetPeerId` socket in the room (and broadcast `huddle-state` to all peers in the room). Implement `parseVoiceCanvasCommand` for tool switching and AI visual intents, plus `RoomAudioHuddleManager` using `SpeechRecognition || webkitSpeechRecognition` and `RTCPeerConnection` with public STUN fallback. Build `VoiceHuddleBar.tsx` with **Speak to Draw** push-to-talk mic button (plus inline text fallback popover when browser speech recognition isn't supported) and **Huddle** join/mute pill.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/v3-pillars.test.ts`
Expected: PASS (8 passed)

- [ ] **Step 5: Commit**

```bash
git add src/services/voiceAndHuddle.ts src/components/topbar/VoiceHuddleBar.tsx src/services/multiplayer.ts vite-multiplayer-plugin.ts server.mjs src/__tests__/v3-pillars.test.ts
git commit -m "feat(voice): add push-to-talk Speak-to-Draw and WebRTC room audio huddles"
```

---

### Task 9: 2-Way Codebase & Design-System Sync (Full React + Tailwind Export & JSX Import)

**Files:**
- Create: `src/services/codebaseSync.ts`
- Modify: `src/components/modals/ExportModal.tsx`
- Modify: `src/__tests__/v3-pillars.test.ts`

**Interfaces:**
- Consumes: `CanvasElement`, `UIPreviewElement` from `src/types/whiteboard.ts`; `buildPrototypeFlowGraph` from `src/services/prototypeGraph.ts`; `generateHarmonyPalette` from `src/utils/geometry.ts`.
- Produces in `src/services/codebaseSync.ts`:
  - `ExtractedDesignTokens { colors: Record<string, string>; fontScale: number[]; spacingBase: number }`
  - `extractDesignTokensFromBoard(elements: CanvasElement[]): ExtractedDesignTokens`
  - `compileBoardToReactTailwindProject(boardTitle: string, elements: CanvasElement[]): Record<string, string>`
  - `parseReactJsxToCanvasElements(files: Record<string, string>, anchor: { x: number; y: number }, startZ: number): CanvasElement[]`

- [ ] **Step 1: Write the failing test in `src/__tests__/v3-pillars.test.ts`**

```ts
  it('Task 9: compiles board + widgets into multi-file React/Tailwind repo and imports JSX back to canvas', () => {
    const paletteWidget = {
      id: 'w-pal', type: 'widget' as const, widgetKind: 'palette-generator' as const,
      x: 0, y: 0, width: 320, height: 250, color: '#6366f1', zIndex: 1, updatedAt: 1,
      data: { seed: '#ec4899', mode: 'analogous' },
    };
    const uiCard = {
      id: 'ui-hero', type: 'ui-preview' as const, x: 380, y: 0, width: 350, height: 270, color: '#6366f1',
      title: 'Hero Screen', variant: 'onboarding' as const, headline: 'Ship Faster',
      subheadline: 'Design & code in sync', primaryCta: 'Get Started', secondaryCta: 'Docs',
      codeSnippet: '<section><h1>Ship Faster</h1></section>', zIndex: 2, updatedAt: 2,
    };

    const tokens = extractDesignTokensFromBoard([paletteWidget, uiCard]);
    expect(Object.keys(tokens.colors).length).toBeGreaterThanOrEqual(5);

    const files = compileBoardToReactTailwindProject('SaaS Launch', [paletteWidget, uiCard]);
    expect(files['package.json']).toContain('"react"');
    expect(files['src/tokens.css']).toContain('--color-brand-1');
    expect(files['src/App.tsx']).toContain('Ship Faster');

    const roundTrip = parseReactJsxToCanvasElements(
      { 'src/components/PricingCard.tsx': '<section><h3>Team Plan</h3><p>$29 per seat</p><button>Upgrade Now</button></section>' },
      { x: 200, y: 200 },
      10
    );
    expect(roundTrip.some((e) => e.type === 'ui-preview' && e.headline === 'Team Plan')).toBe(true);
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/v3-pillars.test.ts`
Expected: FAIL with `Cannot find module '../services/codebaseSync'`

- [ ] **Step 3: Implement `src/services/codebaseSync.ts` and add the Code Sync tab in `src/components/modals/ExportModal.tsx`**

Read `palette-generator`, `type-scale`, and `spacing-tokens` widgets to populate CSS custom properties in `src/tokens.css`. Emit `package.json`, `index.html`, `src/tokens.css`, `src/App.tsx` (wiring prototype transitions between screens via React state!), and `src/components/<Slug>.tsx` per screen. In `parseReactJsxToCanvasElements`, extract headings (`<h1>`–`<h3>`), paragraphs (`<p>`), and `<button>` labels from `.tsx`/`.jsx` sources into editable `UIPreviewElement` cards. Add a **2-Way Code Sync** section in `ExportModal.tsx` supporting multi-file preview, local folder write (`window.showDirectoryPicker` when available + `.atelier-codebundle.json` download), and `.tsx`/`.jsx` file upload back onto the canvas.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/v3-pillars.test.ts`
Expected: PASS (9 passed)

- [ ] **Step 5: Commit**

```bash
git add src/services/codebaseSync.ts src/components/modals/ExportModal.tsx src/__tests__/v3-pillars.test.ts
git commit -m "feat(code-sync): add 2-way React/Tailwind project compiler, token extractor, and JSX importer"
```

---

### Task 10: PDF / Live URL Importer, Multi-Page PDF Deck Export & Full Studio Integration + Windows `.exe`

**Files:**
- Create: `src/services/documentDeckEngine.ts`
- Modify: `vite-multiplayer-plugin.ts`
- Modify: `server.mjs`
- Modify: `src/utils/exportBoard.ts`
- Modify: `src/components/modals/ExportModal.tsx`
- Modify: `src/components/canvas/CanvasStage.tsx`
- Modify: `src/components/topbar/TopBar.tsx`
- Modify: `src/components/toolbar/BottomDock.tsx`
- Modify: `src/App.tsx`
- Modify: `src/__tests__/v3-pillars.test.ts`

**Interfaces:**
- Consumes: All Tasks 1–9 services and components.
- Produces in `src/services/documentDeckEngine.ts`:
  - `validatePublicImportUrl(rawUrl: string): { valid: boolean; reason?: string }`
  - `convertUrlMetadataToCanvas(meta: { url: string; title: string; headings: string[]; ctas: string[] }, anchor: { x: number; y: number }, startZ: number): CanvasElement[]`
  - `extractSlidesFromPdfBytes(bytes: Uint8Array, fileName: string, anchor: { x: number; y: number }, startZ: number): CanvasElement[]`
  - `generateMultiPagePdfBytes(boardTitle: string, elements: CanvasElement[]): Uint8Array`

- [ ] **Step 1: Write the failing test in `src/__tests__/v3-pillars.test.ts`**

```ts
  it('Task 10: blocks SSRF URLs, safely handles malformed PDFs, imports PDF/URL decks & exports valid multi-page PDF-1.4', async () => {
    expect(validatePublicImportUrl('http://127.0.0.1:8080/secret').valid).toBe(false);
    expect(validatePublicImportUrl('http://169.254.169.254/latest/meta-data').valid).toBe(false);
    expect(validatePublicImportUrl('javascript:alert(1)').valid).toBe(false);
    expect(validatePublicImportUrl('https://stripe.com/docs').valid).toBe(true);

    // Malformed/encrypted PDF bytes must never throw
    const badPdf = new TextEncoder().encode('not-a-valid-pdf-stream');
    const fallbackEls = extractSlidesFromPdfBytes(badPdf, 'broken.pdf', { x: 100, y: 100 }, 1);
    expect(fallbackEls.some((e) => e.type === 'frame')).toBe(true);

    // Valid minimal PDF stream with 2 /Type /Page objects and text literal
    const samplePdf = new TextEncoder().encode(
      '%PDF-1.4\n1 0 obj << /Type /Page >> endobj\nBT (Q4 Strategy Overview) Tj ET\n2 0 obj << /Type /Page >> endobj\nBT (Key Launch Milestones) Tj ET'
    );
    const importedSlides = extractSlidesFromPdfBytes(samplePdf, 'strategy.pdf', { x: 100, y: 100 }, 5);
    expect(importedSlides.filter((e) => e.type === 'frame')).toHaveLength(2);

    // Multi-page PDF-1.4 export
    const pdfBytes = generateMultiPagePdfBytes('Executive Deck', importedSlides);
    const pdfHeader = new TextDecoder().decode(pdfBytes.slice(0, 8));
    expect(pdfHeader).toBe('%PDF-1.4');
    expect(new TextDecoder().decode(pdfBytes)).toContain('/Count 2');
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/v3-pillars.test.ts`
Expected: FAIL with `Cannot find module '../services/documentDeckEngine'`

- [ ] **Step 3: Implement `documentDeckEngine.ts`, `/api/import/url` SSRF-safe endpoint, and full `App.tsx` / `CanvasStage.tsx` / `TopBar.tsx` / `BottomDock.tsx` integration**

1. Implement `validatePublicImportUrl` (rejecting non-`http(s)`, `localhost`, `.local`, `127.*`, `10.*`, `192.168.*`, `169.254.*`, `172.16-31.*`, `[::1]`) and reuse it in `POST /api/import/url` inside `vite-multiplayer-plugin.ts` and `server.mjs` (5s `AbortController` timeout, extracting `<title>`, `<h1>`–`<h3>`, and `<button>`/`<a>` CTA labels).
2. Implement `extractSlidesFromPdfBytes` (scanning `/Type\s*\/Page\b` boundaries and `(text) Tj` / `[(text)] TJ` strings with graceful fallback on malformed/encrypted inputs) and `generateMultiPagePdfBytes` (emitting a valid PDF-1.4 byte buffer with cross-reference `xref` table and one landscape `842 x 595 pt` page per `FrameElement`).
3. Update `exportCanvasToSvg` in `src/utils/exportBoard.ts` to render `agent-node`, `swimlane`, and `comment-pin` elements.
4. Wire all 10 pillars cleanly into `CanvasStage.tsx` (rendering `AgentNodeCard`, `SwimlaneCard`, `CommentPinMarker`, Swimlane drag-end reflow, and Image `Decompile → Editable Nodes` floating action), `BottomDock.tsx` (`Agent Node`, `Swimlane`, `Comment Pin` tools), `TopBar.tsx` (`Workspace` switcher button, `Play Prototype` button, `VoiceHuddleBar`, `Time-Travel` toggle), `ExportModal.tsx` (Multi-page PDF export + PDF/URL import), and `App.tsx`.

- [ ] **Step 4: Run full Vitest suite, production web build, and Windows `.exe` installer build**

Run:
```powershell
Set-Location "C:\Users\MIKE\Documents\WHITEBOARD"
npm test
npm run build
$env:PATH = "$env:USERPROFILE\.cargo\bin;$env:PATH"
npx tauri build --no-sign
Copy-Item -Force "src-tauri\target\release\bundle\nsis\Atelier Studio_2.0.0_x64-setup.exe" "Atelier-Studio-Setup-2.0.0-x64.exe"
& ".\Atelier-Studio-Setup-2.0.0-x64.exe" /S
```
Expected: All Vitest test files PASS (`0` errors), `vite build` exits `0`, and `Atelier-Studio-Setup-2.0.0-x64.exe` compiles and installs cleanly to `%LOCALAPPDATA%\Atelier Studio\atelier-desktop.exe`.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(v3): integrate all 10 Atelier Studio v3 pillars across web and Windows desktop"
```
