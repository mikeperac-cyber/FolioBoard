import { describe, expect, it } from 'vitest';
import type {
  CanvasElement,
  CodeBlockElement,
  ConnectorElement,
  EmbedCardElement,
  MindMapNodeElement,
  StampElement,
  StickyElement,
} from '../types/whiteboard';
import {
  ALL_DOCK_TOOLS,
  DEFAULT_CUSTOMIZATION_CONFIG,
  STUDIO_THEMES,
  applyElementStyle,
  extractElementStyle,
  loadCustomizationConfig,
  saveCustomizationConfig,
} from '../services/studioCustomization';
import {
  computeConnectorCurve,
  computeDynamicMinimapBounds,
  fitBoundsToViewport,
  isConnectorInViewport,
  snapRotationAngle,
} from '../utils/geometry';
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
} from '../services/layoutOperations';
import {
  createMindMapChild,
  createMindMapSibling,
  tidyMindMapTree,
} from '../services/mindMapEngine';
import {
  STUDIO_STAMPS,
  sanitizeEmbedUrl,
  tokenizeCodeLines,
} from '../services/embedAndCodeEngine';
import {
  computeBoardAnalytics,
  fuzzyFilterCommands,
  replaceCanvasText,
  searchCanvasElements,
} from '../services/commandAndSearch';
import { exportCanvasToSvg } from '../utils/exportBoard';
import {
  MultiplayerSessionClient,
  shouldSyncBoardOnPeerJoin,
  type SyncTransport,
} from '../services/multiplayer';
import { loadWorkspaceIndex, saveBoardToWorkspace } from '../services/workspaceStore';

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

function makeSticky(id: string, x: number, y: number, w = 200, h = 150, text = id): StickyElement {
  return {
    id,
    type: 'sticky',
    x,
    y,
    width: w,
    height: h,
    color: '#fde047',
    text,
    zIndex: 2,
    updatedAt: 1000,
  };
}

describe('Atelier Studio v4 Ultimate 20-Feature Suite', () => {
  it('defines 8 studio themes, grid patterns, customizable dock & style eyedropper', () => {
    expect(Object.keys(STUDIO_THEMES)).toHaveLength(8);
    expect(ALL_DOCK_TOOLS.length).toBeGreaterThanOrEqual(17);

    const store = createMemoryStorage();
    const cfg = {
      ...DEFAULT_CUSTOMIZATION_CONFIG,
      themeId: 'blueprint' as const,
      gridPattern: 'isometric' as const,
      showRulers: true,
      dockPosition: 'left' as const,
      dockDensity: 'compact' as const,
      zenMode: false,
    };
    saveCustomizationConfig(cfg, store);
    const loaded = loadCustomizationConfig(store);
    expect(loaded.themeId).toBe('blueprint');
    expect(loaded.gridPattern).toBe('isometric');
    expect(loaded.showRulers).toBe(true);
    expect(loaded.dockPosition).toBe('left');
    expect(loaded.dockDensity).toBe('compact');

    const source = {
      ...makeSticky('s1', 0, 0),
      color: '#6366f1',
      opacity: 0.85,
      borderStyle: 'dashed' as const,
      cornerRadius: 24,
      shadowPreset: 'glow' as const,
    };
    const target = makeSticky('s2', 300, 0);
    const copied = extractElementStyle(source);
    const styled = applyElementStyle(target, copied);
    expect(styled.color).toBe('#6366f1');
    expect(styled.opacity).toBe(0.85);
    expect(styled.borderStyle).toBe('dashed');
    expect(styled.cornerRadius).toBe(24);
    expect(styled.shadowPreset).toBe('glow');
  });

  it('supports curved, elbow, and straight connector routing + Review Focus overlapping elements', () => {
    const a = makeSticky('a', 100, 100, 200, 140);
    const b = makeSticky('b', 460, 240, 200, 140);

    const curved = computeConnectorCurve(a, b, 'right', 'left', 'curved');
    const elbow = computeConnectorCurve(a, b, 'right', 'left', 'elbow');
    const straight = computeConnectorCurve(a, b, 'right', 'left', 'straight');

    expect(curved.path).toContain('C ');
    expect(elbow.path).toContain('L ');
    expect(straight.path).toMatch(/^M [\d.-]+ [\d.-]+ L [\d.-]+ [\d.-]+$/);

    // Review Focus #5: Overlapping identical coordinates with elbow & straight routing
    const overlap1 = makeSticky('o1', 120, 120, 200, 140);
    const overlap2 = makeSticky('o2', 120, 120, 200, 140);
    const ovElbow = computeConnectorCurve(overlap1, overlap2, undefined, undefined, 'elbow');
    const ovStraight = computeConnectorCurve(overlap1, overlap2, undefined, undefined, 'straight');
    const ovCurved = computeConnectorCurve(overlap1, overlap2, undefined, undefined, 'curved');
    expect(ovElbow.path).not.toContain('NaN');
    expect(ovStraight.path).not.toContain('NaN');
    expect(ovCurved.path).not.toContain('NaN');
  });

  it('computes viewport fit, dynamic minimap bounds, spatial connector culling & rotation snapping + Review Focus #4', () => {
    // Review Focus #4: empty / degenerate bounds
    const emptyFit = fitBoundsToViewport([], 1280, 800);
    expect(emptyFit).toEqual({ x: 0, y: 0, zoom: 1 });
    const emptyMap = computeDynamicMinimapBounds([], emptyFit, 1280, 800);
    expect(emptyMap.spanX).toBeGreaterThan(0);
    expect(emptyMap.spanY).toBeGreaterThan(0);

    const zeroEl = makeSticky('z', 500, 500, 0, 0);
    const zeroFit = fitBoundsToViewport([zeroEl], 1280, 800);
    expect(Number.isFinite(zeroFit.x)).toBe(true);
    expect(Number.isFinite(zeroFit.zoom)).toBe(true);
    expect(zeroFit.zoom).toBeGreaterThanOrEqual(0.18);
    expect(zeroFit.zoom).toBeLessThanOrEqual(3.5);

    const s1 = makeSticky('s1', 0, 0, 200, 150);
    const s2 = makeSticky('s2', 900, 600, 200, 150);
    const fit = fitBoundsToViewport([s1, s2], 1280, 800);
    expect(fit.zoom).toBeGreaterThan(0.18);
    expect(fit.zoom).toBeLessThanOrEqual(1.6);

    const conn: ConnectorElement = {
      id: 'c1',
      type: 'connector',
      fromId: 's1',
      toId: 's2',
      x: 0,
      y: 0,
      width: 900,
      height: 600,
      color: '#6366f1',
      zIndex: 1,
      updatedAt: 1,
    };
    expect(isConnectorInViewport(conn, s1, s2, { x: 0, y: 0, zoom: 1 }, 1280, 800)).toBe(true);
    expect(isConnectorInViewport(conn, s1, s2, { x: -5000, y: -5000, zoom: 1 }, 1280, 800)).toBe(false);

    expect(snapRotationAngle(22, true)).toBe(15);
    expect(snapRotationAngle(23, true)).toBe(30);
    expect(snapRotationAngle(370, false)).toBe(10);
  });

  it('runs align, distribute, match size, tidy grid, grouping, locking & z-order + Review Focus #2', () => {
    const a = makeSticky('a', 100, 100, 180, 120);
    const b = makeSticky('b', 340, 220, 220, 160);
    const c = makeSticky('c', 820, 300, 200, 140);
    const lockedItem = { ...makeSticky('locked-1', 50, 50, 150, 100), locked: true };

    // Review Focus #2: locked elements never move or get deleted
    const aligned = alignElements([a, b, lockedItem], ['a', 'b', 'locked-1'], 'left');
    expect(aligned.nextElements.find((e) => e.id === 'a')?.x).toBe(100);
    expect(aligned.nextElements.find((e) => e.id === 'b')?.x).toBe(100);
    expect(aligned.nextElements.find((e) => e.id === 'locked-1')?.x).toBe(50);

    const dist = distributeElements([a, b, c, lockedItem], ['a', 'b', 'c', 'locked-1'], 'horizontal');
    expect(dist.nextElements.find((e) => e.id === 'locked-1')?.x).toBe(50);
    const dxB = dist.nextElements.find((e) => e.id === 'b')!.x;
    expect(dxB).toBeGreaterThan(280);

    const matched = matchElementSizes([a, b, lockedItem], ['a', 'b', 'locked-1'], 'both');
    expect(matched.nextElements.find((e) => e.id === 'b')?.width).toBe(180);
    expect(matched.nextElements.find((e) => e.id === 'locked-1')?.width).toBe(150);

    const gridded = tidyGridElements([a, b, c, lockedItem], ['a', 'b', 'c', 'locked-1'], 20);
    expect(gridded.changed.length).toBeGreaterThanOrEqual(1);
    expect(gridded.nextElements.find((e) => e.id === 'locked-1')?.x).toBe(50);

    const deletable = filterDeletableIds([a, lockedItem], ['a', 'locked-1']);
    expect(deletable).toEqual(['a']);

    // Grouping & expanding selection
    const grouped = groupElements([a, b, c], ['a', 'b']);
    expect(grouped.groupId).toBeTruthy();
    expect(expandSelectionWithGroups(grouped.nextElements, ['a'])).toEqual(['a', 'b']);
    const ungrouped = ungroupElements(grouped.nextElements, ['a']);
    expect(ungrouped.nextElements.find((e) => e.id === 'a')?.groupId).toBeUndefined();

    // Locking toggle & Z-order
    const lockedRes = toggleLockElements([a, b], ['a']);
    expect(lockedRes.locked).toBe(true);
    expect(lockedRes.nextElements.find((e) => e.id === 'a')?.locked).toBe(true);

    const zFront = reorderElementsZ([a, b], ['a'], 'front');
    expect(zFront.nextElements.find((e) => e.id === 'a')?.zIndex).toBeGreaterThan(b.zIndex);
  });

  it('builds mind-map trees & runs cycle-safe tidyMindMapTree + Review Focus #3', () => {
    const root: MindMapNodeElement = {
      id: 'mm-root',
      type: 'mindmap',
      x: 100,
      y: 300,
      width: 210,
      height: 64,
      color: '#6366f1',
      text: 'Central Vision',
      level: 0,
      zIndex: 2,
      updatedAt: 1,
    };

    const c1 = createMindMapChild(root, [root], 2, 'Branch 1');
    const c2 = createMindMapSibling(c1.node, [root, c1.node, c1.connector], 4, 'Branch 2');
    expect(c1.node.level).toBe(1);
    expect(c2.node.level).toBe(1);
    expect(c2.connector?.fromId).toBe('mm-root');

    // Review Focus #3: cyclic connector A -> B -> A must terminate cleanly with finite coords
    const cycleConn: ConnectorElement = {
      id: 'conn-cycle',
      type: 'connector',
      fromId: c1.node.id,
      toId: root.id,
      x: 0,
      y: 0,
      width: 10,
      height: 10,
      color: '#6366f1',
      zIndex: 5,
      updatedAt: 1,
    };
    const orphan: MindMapNodeElement = {
      ...root,
      id: 'mm-orphan',
      x: 900,
      y: 900,
    };

    const allEls: CanvasElement[] = [
      root,
      c1.node,
      c1.connector,
      c2.node,
      ...(c2.connector ? [c2.connector] : []),
      cycleConn,
      orphan,
    ];
    const tidied = tidyMindMapTree('mm-root', allEls);
    expect(tidied.updatedNodes).toHaveLength(3);
    for (const n of tidied.updatedNodes) {
      expect(Number.isFinite(n.x)).toBe(true);
      expect(Number.isFinite(n.y)).toBe(true);
    }
    expect(tidied.nextElements.find((e) => e.id === 'mm-orphan')?.x).toBe(900);
  });

  it('sanitizes embed URLs strictly (Review Focus #1), tokenizes code & provides 10 stamps', () => {
    // Review Focus #1: XSS / data / private IP rejection
    expect(sanitizeEmbedUrl('javascript:alert(1)').provider).toBe('invalid');
    expect(sanitizeEmbedUrl('javascript:alert(1)').safeUrl).toBeNull();
    expect(sanitizeEmbedUrl('data:text/html,<script>alert(1)</script>').provider).toBe('invalid');
    expect(sanitizeEmbedUrl('http://127.0.0.1:8080').provider).toBe('invalid');
    expect(sanitizeEmbedUrl('https://localhost/admin').provider).toBe('invalid');
    expect(sanitizeEmbedUrl('https://192.168.1.10').provider).toBe('invalid');

    const yt = sanitizeEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(yt.provider).toBe('youtube');
    expect(yt.embedUrl).toBe('https://www.youtube.com/embed/dQw4w9WgXcQ');

    const figma = sanitizeEmbedUrl('https://www.figma.com/file/abc123/Atelier');
    expect(figma.provider).toBe('figma');
    expect(figma.embedUrl).toContain('https://www.figma.com/embed');

    const generic = sanitizeEmbedUrl('https://tailwindcss.com/docs/theme');
    expect(generic.provider).toBe('link');
    expect(generic.embedUrl).toBeNull();
    expect(generic.safeUrl).toBe('https://tailwindcss.com/docs/theme');

    const tokens = tokenizeCodeLines('const x = "hello"; // note', 'typescript');
    expect(tokens[0].some((t) => t.type === 'keyword' && t.text === 'const')).toBe(true);
    expect(tokens[0].some((t) => t.type === 'string' && t.text === '"hello"')).toBe(true);

    expect(STUDIO_STAMPS).toHaveLength(10);
  });

  it('searches/replaces canvas text, computes board analytics, fuzzy-filters commands & exports v4 SVG', () => {
    const sticky = makeSticky('st-1', 20, 20, 200, 150, 'Ship Beta release soon');
    const code: CodeBlockElement = {
      id: 'cb-1',
      type: 'code-block',
      x: 260,
      y: 20,
      width: 320,
      height: 180,
      color: '#0ea5e9',
      title: 'Beta Config',
      language: 'typescript',
      code: 'export const beta = true;',
      rotation: 5,
      opacity: 0.9,
      zIndex: 3,
      updatedAt: 1,
    };
    const embed: EmbedCardElement = {
      id: 'em-1',
      type: 'embed-card',
      x: 20,
      y: 220,
      width: 280,
      height: 150,
      color: '#8b5cf6',
      url: 'https://www.figma.com/file/xyz/Design',
      title: 'Figma Specs',
      zIndex: 4,
      updatedAt: 1,
    };
    const stamp: StampElement = {
      id: 'sp-1',
      type: 'stamp',
      x: 340,
      y: 240,
      width: 140,
      height: 46,
      color: '#10b981',
      stampKind: 'approved',
      zIndex: 5,
      updatedAt: 1,
    };
    const mind: MindMapNodeElement = {
      id: 'mm-1',
      type: 'mindmap',
      x: 520,
      y: 240,
      width: 180,
      height: 54,
      color: '#6366f1',
      text: 'Core Hub',
      level: 0,
      zIndex: 6,
      updatedAt: 1,
    };

    const board: CanvasElement[] = [sticky, code, embed, stamp, mind];
    const matches = searchCanvasElements(board, 'beta');
    expect(matches).toHaveLength(2);

    const replaced = replaceCanvasText(board, 'Beta', 'v4');
    expect(replaced.replacedCount).toBe(2);
    expect((replaced.nextElements[0] as StickyElement).text).toContain('v4');

    const analytics = computeBoardAnalytics(board);
    expect(analytics.totalElements).toBe(5);
    expect(analytics.stickyCount).toBe(1);
    expect(analytics.wordCount).toBeGreaterThan(5);

    const cmds = fuzzyFilterCommands(
      [
        { label: 'Switch to Blueprint Theme', category: 'Theme' },
        { label: 'Insert Sticky Note', category: 'Tools' },
      ],
      'blue'
    );
    expect(cmds[0].label).toContain('Blueprint');

    const svg = exportCanvasToSvg('v4 Studio', board, true, '#0a192f');
    expect(svg).toContain('#0a192f');
    expect(svg).toContain('Beta Config');
    expect(svg).toContain('Figma Specs');
    expect(svg).toContain('APPROVED');
    expect(svg).toContain('Core Hub');
    expect(svg).toContain('rotate(5');
  });

  it('guards $ regex replacement patterns, z-order back behind z=1 peers, CodePen URLs & full SVG rotation/opacity', () => {
    const s1 = { ...makeSticky('s1', 10, 10, 200, 150, 'Cost is ITEM'), rotation: 15, opacity: 0.75, zIndex: 1 };
    const s2 = { ...makeSticky('s2', 240, 10, 200, 150, 'Peer'), zIndex: 1 };
    const s3 = { ...makeSticky('s3', 480, 10, 200, 150, 'Locked'), zIndex: 2, locked: true };

    // 1. Replacement strings containing $100 or $& must be inserted literally
    const rep = replaceCanvasText([s1], 'ITEM', '$100 ($&)');
    expect((rep.nextElements[0] as StickyElement).text).toBe('Cost is $100 ($&)');

    // 2. Send to Back when peer is also at zIndex 1 must shift peer up and leave locked untouched
    const zBack = reorderElementsZ([s1, s2, s3], ['s2', 's3'], 'back');
    expect(zBack.nextElements.find((e) => e.id === 's2')?.zIndex).toBe(1);
    expect(zBack.nextElements.find((e) => e.id === 's1')?.zIndex).toBe(2);
    expect(zBack.nextElements.find((e) => e.id === 's3')?.zIndex).toBe(2);

    // 3. CodePen path sanitization strips unsafe characters
    const cp = sanitizeEmbedUrl('https://codepen.io/alice/pen/abc_123?foo=bar');
    expect(cp.provider).toBe('codepen');
    expect(cp.embedUrl).toBe('https://codepen.io/alice/embed/abc_123?default-tab=result');

    // 4. SVG export wraps stickies with rotation & opacity
    const svg = exportCanvasToSvg('Transform Test', [s1], false);
    expect(svg).toContain('transform="rotate(15');
    expect(svg).toContain('opacity="0.75"');
  });

  it('defaults soloMode to true, persists toggle, skips preview SVG during fast autosave & throttles sendCursor', () => {
    // 1. soloMode defaults to true and persists round-trip
    expect(DEFAULT_CUSTOMIZATION_CONFIG.soloMode).toBe(true);
    const store = createMemoryStorage();
    const initial = loadCustomizationConfig(store);
    expect(initial.soloMode).toBe(true);
    saveCustomizationConfig({ ...initial, soloMode: false }, store);
    expect(loadCustomizationConfig(store).soloMode).toBe(false);

    // 2. saveBoardToWorkspace with skipPreview: true omits heavy SVG export on first save & preserves existing preview
    const s1 = makeSticky('solo-1', 40, 40, 200, 140, 'Private note');
    const firstFast = saveBoardToWorkspace(
      { id: 'brd-fast', roomId: 'fast-room', title: 'Fast Board' },
      [s1],
      store,
      { skipPreview: true }
    );
    expect(firstFast.previewSvg).toBeUndefined();

    const withPreview = saveBoardToWorkspace(
      { id: 'brd-fast', roomId: 'fast-room', title: 'Fast Board' },
      [s1],
      store
    );
    expect(withPreview.previewSvg).toContain('<svg');

    const secondFast = saveBoardToWorkspace(
      { id: 'brd-fast', roomId: 'fast-room', title: 'Fast Board' },
      [s1],
      store,
      { skipPreview: true }
    );
    expect(secondFast.previewSvg).toBe(withPreview.previewSvg);
    expect(loadWorkspaceIndex(store).boards.find((b) => b.id === 'brd-fast')?.elementCount).toBe(1);

    // 3. MultiplayerSessionClient.sendCursor throttles rapid cursor moves to >=50ms intervals
    let sentCount = 0;
    const client = new MultiplayerSessionClient(
      'room-throttle',
      { peerId: 'p1', name: 'Alex', color: '#6366f1' },
      {
        onConnectionChange: () => {},
        onInitRoom: () => {},
        onPeerJoin: () => {},
        onPeerLeave: () => {},
        onRemoteCursor: () => {},
        onElementUpsert: () => {},
        onElementsBatch: () => {},
        onElementDelete: () => {},
      }
    );
    const fakeChannel = {
      postMessage: () => {
        sentCount += 1;
      },
      close: () => {},
    } as unknown as BroadcastChannel;
    (client as unknown as { channel: BroadcastChannel }).channel = fakeChannel;

    client.sendCursor(10, 10);
    client.sendCursor(12, 12);
    client.sendCursor(14, 14);
    expect(sentCount).toBe(1);
    // Explicit chatText bypasses cursor throttle
    client.sendCursor(15, 15, 'Hello');
    expect(sentCount).toBe(2);
  });

  it('updates peersMap on WebSocket peer-join without calling sendElementsBatch', async () => {
    const origWebSocket = globalThis.WebSocket;
    const origBroadcastChannel = globalThis.BroadcastChannel;
    const origFetch = globalThis.fetch;

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/auth/session') {
        return new Response(
          JSON.stringify({
            userId: 'usr_v4_ws',
            displayName: 'Existing',
            email: 'existing@atelier.studio',
            providerBadge: 'Google',
            method: 'managed-session',
            accessToken: 'atl_sess_v4_ws',
            creditsRemaining: 100,
            signedInAt: Date.now(),
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url === '/api/ws/ticket') {
        return new Response(
          JSON.stringify({
            ticket: 'ws_tkt_v4_ws',
            roomId: 'room-ws-peer-join',
            userId: 'usr_v4_ws',
            role: 'owner',
            expiresAt: Date.now() + 30_000,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    const wsSent: string[] = [];
    const bcPosted: unknown[] = [];
    let activeWs: {
      readyState: number;
      onopen: (() => void) | null;
      onmessage: ((ev: { data: string }) => void) | null;
      onerror: (() => void) | null;
      onclose: (() => void) | null;
      send: (data: string) => void;
      close: () => void;
    } | null = null;
    let activeBc: {
      onmessage: ((ev: { data: unknown }) => void) | null;
      postMessage: (data: unknown) => void;
      close: () => void;
    } | null = null;

    class MockWebSocket {
      static OPEN = 1;
      static CLOSED = 3;
      readyState = MockWebSocket.OPEN;
      onopen: (() => void) | null = null;
      onmessage: ((ev: { data: string }) => void) | null = null;
      onerror: (() => void) | null = null;
      onclose: (() => void) | null = null;
      constructor() {
        activeWs = this;
      }
      send(data: string) {
        wsSent.push(data);
      }
      close() {
        this.readyState = MockWebSocket.CLOSED;
      }
    }

    class MockBroadcastChannel {
      onmessage: ((ev: { data: unknown }) => void) | null = null;
      constructor() {
        activeBc = this;
      }
      postMessage(data: unknown) {
        bcPosted.push(data);
      }
      close() {}
    }

    globalThis.WebSocket = MockWebSocket as unknown as typeof WebSocket;
    globalThis.BroadcastChannel = MockBroadcastChannel as unknown as typeof BroadcastChannel;

    try {
      const boardElements: CanvasElement[] = [makeSticky('s-ws', 100, 100, 200, 150, 'Shared board')];
      const peersMap: Record<string, { peerId: string; name: string }> = {};
      const observedTransports: SyncTransport[] = [];
      let sendBatchCalls = 0;

      const client = new MultiplayerSessionClient(
        'room-ws-peer-join',
        { peerId: 'p-existing', name: 'Existing', color: '#6366f1' },
        {
          onConnectionChange: () => {},
          onInitRoom: () => {},
          onPeerJoin: (peer, transport) => {
            observedTransports.push(transport);
            peersMap[peer.peerId] = { peerId: peer.peerId, name: peer.name };
            if (shouldSyncBoardOnPeerJoin(transport, client.isWebSocketConnected())) {
              sendBatchCalls += 1;
              client.sendElementsBatch(boardElements, false);
            }
          },
          onPeerLeave: () => {},
          onRemoteCursor: () => {},
          onElementUpsert: () => {},
          onElementsBatch: () => {},
          onElementDelete: () => {},
        }
      );

      client.connect();
      await new Promise((r) => setTimeout(r, 20));
      activeWs!.onopen?.();
      expect(client.isWebSocketConnected()).toBe(true);

      // Incoming WebSocket peer-join updates peersMap without sending elements-batch
      activeWs!.onmessage?.({
        data: JSON.stringify({
          type: 'peer-join',
          peer: { peerId: 'p-new', name: 'Newcomer', color: '#10b981', x: 0, y: 0 },
        }),
      });

      expect(peersMap['p-new']).toEqual({ peerId: 'p-new', name: 'Newcomer' });
      expect(observedTransports).toEqual(['websocket']);
      expect(sendBatchCalls).toBe(0);
      expect(wsSent).toHaveLength(0);

      // Even a BroadcastChannel peer-join while WebSocket is open must not push elements-batch
      activeBc!.onmessage?.({
        data: {
          type: 'peer-join',
          peer: { peerId: 'p-tab', name: 'Second Tab', color: '#f59e0b', x: 10, y: 20 },
        },
      });

      expect(peersMap['p-tab']).toEqual({ peerId: 'p-tab', name: 'Second Tab' });
      expect(observedTransports).toEqual(['websocket', 'broadcast-channel']);
      expect(sendBatchCalls).toBe(0);
      expect(wsSent).toHaveLength(0);
      expect(bcPosted.filter((m: any) => m?.type === 'elements-batch')).toHaveLength(0);

      client.disconnect();
    } finally {
      globalThis.WebSocket = origWebSocket;
      globalThis.BroadcastChannel = origBroadcastChannel;
      globalThis.fetch = origFetch;
    }
  });

  it('triggers sendElementsBatch on BroadcastChannel peer-join when WebSocket is disconnected', async () => {
    const origWebSocket = globalThis.WebSocket;
    const origBroadcastChannel = globalThis.BroadcastChannel;
    const origFetch = globalThis.fetch;

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/auth/session') {
        return new Response(
          JSON.stringify({
            userId: 'usr_v4_bc',
            displayName: 'Tab 1',
            email: 'tab1@atelier.studio',
            providerBadge: 'Google',
            method: 'managed-session',
            accessToken: 'atl_sess_v4_bc',
            creditsRemaining: 100,
            signedInAt: Date.now(),
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url === '/api/ws/ticket') {
        return new Response(
          JSON.stringify({
            ticket: 'ws_tkt_v4_bc',
            roomId: 'room-bc-peer-join',
            userId: 'usr_v4_bc',
            role: 'owner',
            expiresAt: Date.now() + 30_000,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    const bcPosted: any[] = [];
    let activeWs: {
      readyState: number;
      onopen: (() => void) | null;
      onmessage: ((ev: { data: string }) => void) | null;
      onerror: (() => void) | null;
      onclose: (() => void) | null;
      send: (data: string) => void;
      close: () => void;
    } | null = null;
    let activeBc: {
      onmessage: ((ev: { data: unknown }) => void) | null;
      postMessage: (data: unknown) => void;
      close: () => void;
    } | null = null;

    class MockWebSocket {
      static OPEN = 1;
      static CLOSED = 3;
      readyState = MockWebSocket.CLOSED;
      onopen: (() => void) | null = null;
      onmessage: ((ev: { data: string }) => void) | null = null;
      onerror: (() => void) | null = null;
      onclose: (() => void) | null = null;
      constructor() {
        activeWs = this;
      }
      send() {}
      close() {
        this.readyState = MockWebSocket.CLOSED;
      }
    }

    class MockBroadcastChannel {
      onmessage: ((ev: { data: unknown }) => void) | null = null;
      constructor() {
        activeBc = this;
      }
      postMessage(data: unknown) {
        bcPosted.push(data);
      }
      close() {}
    }

    globalThis.WebSocket = MockWebSocket as unknown as typeof WebSocket;
    globalThis.BroadcastChannel = MockBroadcastChannel as unknown as typeof BroadcastChannel;

    try {
      const boardElements: CanvasElement[] = [makeSticky('s-local', 120, 140, 200, 150, 'Offline note')];
      const peersMap: Record<string, { peerId: string; name: string }> = {};
      const observedTransports: SyncTransport[] = [];
      let sendBatchCalls = 0;

      const client = new MultiplayerSessionClient(
        'room-bc-peer-join',
        { peerId: 'p-tab-1', name: 'Tab 1', color: '#6366f1' },
        {
          onConnectionChange: () => {},
          onInitRoom: () => {},
          onPeerJoin: (peer, transport) => {
            observedTransports.push(transport);
            peersMap[peer.peerId] = { peerId: peer.peerId, name: peer.name };
            if (shouldSyncBoardOnPeerJoin(transport, client.isWebSocketConnected())) {
              sendBatchCalls += 1;
              client.sendElementsBatch(boardElements, false);
            }
          },
          onPeerLeave: () => {},
          onRemoteCursor: () => {},
          onElementUpsert: () => {},
          onElementsBatch: () => {},
          onElementDelete: () => {},
        }
      );

      client.connect();
      await new Promise((r) => setTimeout(r, 20));
      activeWs!.onclose?.();
      expect(client.isWebSocketConnected()).toBe(false);

      activeBc!.onmessage?.({
        data: {
          type: 'peer-join',
          peer: { peerId: 'p-tab-2', name: 'Tab 2', color: '#ec4899', x: 240, y: 220 },
        },
      });

      expect(peersMap['p-tab-2']).toEqual({ peerId: 'p-tab-2', name: 'Tab 2' });
      expect(observedTransports).toEqual(['broadcast-channel']);
      expect(sendBatchCalls).toBe(1);

      const batchMessages = bcPosted.filter((m) => m?.type === 'elements-batch');
      expect(batchMessages).toHaveLength(1);
      expect(batchMessages[0]).toMatchObject({
        type: 'elements-batch',
        peerId: 'p-tab-1',
        elements: boardElements,
        replaceAll: false,
      });

      client.disconnect();
    } finally {
      globalThis.WebSocket = origWebSocket;
      globalThis.BroadcastChannel = origBroadcastChannel;
      globalThis.fetch = origFetch;
    }
  });
});
