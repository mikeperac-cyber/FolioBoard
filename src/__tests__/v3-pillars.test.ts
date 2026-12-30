import { describe, expect, it } from 'vitest';
import http from 'node:http';
import { WebSocket } from 'ws';
import { attachMultiplayerWss, handleAtelierApiRequest } from '../../vite-multiplayer-plugin';
import {
  createNamedSnapshot,
  createWorkspaceFolder,
  deleteWorkspaceBoard,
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
import { executeAgentPipeline } from '../services/agentPipelineRunner';
import {
  csvToSwimlane,
  reflowCardsIntoSwimlane,
  swimlaneToCsv,
} from '../services/autoLayoutEngine';
import {
  buildPrototypeFlowGraph,
  resolveNextPrototypeTarget,
} from '../services/prototypeGraph';
import {
  appendCommentReply,
  createCommentPin,
  extractMentions,
  togglePinReaction,
  togglePinResolved,
} from '../services/commentThreads';
import { parseVoiceCanvasCommand } from '../services/voiceAndHuddle';
import {
  compileBoardToReactTailwindProject,
  extractDesignTokensFromBoard,
  parseReactJsxToCanvasElements,
} from '../services/codebaseSync';
import {
  convertUrlMetadataToCanvas,
  extractSlidesFromPdfBytes,
  generateMultiPagePdfBytes,
  validatePublicImportUrl,
} from '../services/documentDeckEngine';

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

  it('Task 8: parses spoken voice-to-canvas commands and relays WebRTC huddle signaling across peers', async () => {
    expect(parseVoiceCanvasCommand('Switch to pen tool').toolSwitch).toBe('pen');
    expect(parseVoiceCanvasCommand('Draw a funnel chart for signup conversion').intent).toBe('chart-svg');
    expect(parseVoiceCanvasCommand('Map out our checkout risks as a hierarchy tree').intent).toBe('create-visual');

    const server = http.createServer(async (req, res) => {
      if (!(await handleAtelierApiRequest(req, res))) {
        res.writeHead(404);
        res.end();
      }
    });
    attachMultiplayerWss(server);
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    const port = (server.address() as any).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    const issueTicket = async (displayName: string, roomId: string) => {
      const sessRes = await fetch(`${baseUrl}/api/auth/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName }),
      });
      const sess = await sessRes.json();
      const tktRes = await fetch(`${baseUrl}/api/ws/ticket`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sess.accessToken}`,
        },
        body: JSON.stringify({ roomId }),
      });
      return (await tktRes.json()).ticket as string;
    };

    const ticketA = await issueTicket('A', 'huddle-1');
    const ticketB = await issueTicket('B', 'huddle-1');

    const msgsA: any[] = [];
    const msgsB: any[] = [];
    const wsA = new WebSocket(
      `ws://127.0.0.1:${port}/ws-whiteboard?room=huddle-1&name=A&color=%236366f1`,
      ['atelier-ws-v1', `ws-ticket.${ticketA}`],
      { headers: { Origin: baseUrl } }
    );
    const wsB = new WebSocket(
      `ws://127.0.0.1:${port}/ws-whiteboard?room=huddle-1&name=B&color=%2310b981`,
      ['atelier-ws-v1', `ws-ticket.${ticketB}`],
      { headers: { Origin: baseUrl } }
    );
    wsA.on('message', (d) => msgsA.push(JSON.parse(d.toString())));
    wsB.on('message', (d) => msgsB.push(JSON.parse(d.toString())));
    await Promise.all([
      new Promise<void>((r) => wsA.once('open', () => r())),
      new Promise<void>((r) => wsB.once('open', () => r())),
    ]);
    await new Promise((r) => setTimeout(r, 40));

    const peerIdA = msgsA.find((m) => m.type === 'room-init')?.peerId;
    const peerIdB = msgsB.find((m) => m.type === 'room-init')?.peerId;
    expect(peerIdA).toBeTruthy();
    expect(peerIdB).toBeTruthy();

    wsA.send(JSON.stringify({ type: 'rtc-signal', targetPeerId: peerIdB, signal: { type: 'offer', sdp: 'v=0' } }));
    await new Promise((r) => setTimeout(r, 60));
    expect(msgsB.some((m) => m.type === 'rtc-signal' && m.peerId === peerIdA)).toBe(true);

    wsA.close(); wsB.close();
    await new Promise<void>((r) => server.close(() => r()));
  });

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

  it('Task 10: blocks SSRF URLs, safely handles malformed PDFs, imports PDF/URL decks & exports valid multi-page PDF-1.4', async () => {
    expect(validatePublicImportUrl('http://127.0.0.1:8080/secret').valid).toBe(false);
    expect(validatePublicImportUrl('http://169.254.169.254/latest/meta-data').valid).toBe(false);
    expect(validatePublicImportUrl('http://[::1]:3000/admin').valid).toBe(false);
    expect(validatePublicImportUrl('http://172.16.0.5/internal').valid).toBe(false);
    expect(validatePublicImportUrl('http://printer.local/status').valid).toBe(false);
    expect(validatePublicImportUrl('javascript:alert(1)').valid).toBe(false);
    expect(validatePublicImportUrl('https://stripe.com/docs').valid).toBe(true);

    // URL metadata to canvas
    const urlEls = convertUrlMetadataToCanvas(
      { url: 'https://stripe.com/docs', title: 'Stripe Docs', headings: ['Payments API', 'Webhooks'], ctas: ['Get API Keys'] },
      { x: 100, y: 100 },
      1
    );
    expect(urlEls.some((e) => e.type === 'frame')).toBe(true);
    expect(urlEls.some((e) => e.type === 'ui-preview')).toBe(true);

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

    // Verify server POST /api/import/url endpoint enforces 400 on SSRF URLs
    const apiSrv = http.createServer(async (req, res) => {
      const handled = await handleAtelierApiRequest(req, res);
      if (!handled) {
        res.writeHead(404);
        res.end();
      }
    });
    await new Promise<void>((r) => apiSrv.listen(0, '127.0.0.1', () => r()));
    const apiPort = (apiSrv.address() as any).port;
    const ssrfResp = await fetch(`http://127.0.0.1:${apiPort}/api/import/url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'http://169.254.169.254/latest/meta-data' }),
    });
    expect(ssrfResp.status).toBe(400);
    await new Promise<void>((r) => apiSrv.close(() => r()));
  });

  it('Final Review Regressions: blocks IPv4-mapped IPv6 SSRF, prevents zombie boards, emits src/main.tsx, grows swimlanes & preserves PDF escapes', async () => {
    // 1. Server SSRF check for canonicalized IPv4-mapped IPv6 [::ffff:127.0.0.1] & [::ffff:169.254.169.254]
    const apiSrv = http.createServer(async (req, res) => {
      const handled = await handleAtelierApiRequest(req, res);
      if (!handled) {
        res.writeHead(404);
        res.end();
      }
    });
    await new Promise<void>((r) => apiSrv.listen(0, '127.0.0.1', () => r()));
    const port = (apiSrv.address() as any).port;

    for (const mappedUrl of [
      'http://[::ffff:127.0.0.1]:5173/',
      'http://[::ffff:169.254.169.254]/latest/meta-data',
    ]) {
      const r = await fetch(`http://127.0.0.1:${port}/api/import/url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: mappedUrl }),
      });
      expect(r.status).toBe(400);
    }
    await new Promise<void>((r) => apiSrv.close(() => r()));

    // 2. Deleted workspace board must also clear legacy atelier_board_v2_<roomId> so it never resurrects
    const store = createMemoryStorage();
    store.setItem('atelier_board_v2_zombie-room', JSON.stringify([{ id: 's1', type: 'sticky', x: 0, y: 0, width: 200, height: 150, color: '#fde047', text: 'Hi', zIndex: 1, updatedAt: 1 }]));
    const migrated = loadWorkspaceIndex(store);
    const target = migrated.boards.find((b) => b.roomId === 'zombie-room')!;
    expect(target).toBeDefined();
    deleteWorkspaceBoard(target.id, store);
    expect(loadWorkspaceIndex(store).boards.some((b) => b.roomId === 'zombie-room')).toBe(false);

    // 3. 2-Way Code Sync emits src/main.tsx + deduplicates colliding screen names
    const dupScreen1 = {
      id: 'u1', type: 'ui-preview' as const, x: 0, y: 0, width: 350, height: 270, color: '#6366f1',
      title: 'Flow Step', variant: 'onboarding' as const, headline: 'Step A {1}', subheadline: 'Sub',
      primaryCta: 'Next', secondaryCta: 'Back', codeSnippet: '<div/>', zIndex: 1, updatedAt: 1,
    };
    const dupScreen2 = { ...dupScreen1, id: 'u2', x: 400, headline: 'Step B <2>' };
    const repo = compileBoardToReactTailwindProject('Launch App', [dupScreen1, dupScreen2]);
    expect(repo['src/main.tsx']).toContain('createRoot');
    expect(Object.keys(repo).filter((k) => k.startsWith('src/components/'))).toHaveLength(2);

    // 4. Swimlane reflow grows height for 3+ tall stickies so CSV export retains every card
    const lane = {
      id: 'ln', type: 'swimlane' as const, kind: 'kanban' as const, title: 'Board',
      columns: ['Todo', 'Done'], x: 100, y: 100, width: 600, height: 430, color: '#6366f1', zIndex: 1, updatedAt: 1,
    };
    const threeStickies = [0, 1, 2].map((i) => ({
      id: `k-${i}`, type: 'sticky' as const, x: 130, y: 150 + i * 60, width: 220, height: 175,
      color: '#fde047', text: `Card ${i + 1}`, zIndex: 2 + i, updatedAt: 2 + i,
    }));
    const reflowRes = reflowCardsIntoSwimlane(lane, [lane, ...threeStickies]);
    expect(reflowRes.updatedLane.height).toBeGreaterThan(430);
    const csvOut = swimlaneToCsv(reflowRes.updatedLane, [reflowRes.updatedLane, ...reflowRes.updatedCards]);
    expect(csvOut).toContain('Card 3');

    // 5. PDF string escaping never leaves a dangling backslash before closing ')'
    const trickySticky = {
      id: 'st-pdf', type: 'sticky' as const, x: 120, y: 120, width: 200, height: 150, color: '#fde047',
      text: `${'A'.repeat(62)}(tricky)`, zIndex: 2, updatedAt: 2,
    };
    const pdfRaw = new TextDecoder().decode(generateMultiPagePdfBytes('Deck', [trickySticky]));
    expect(pdfRaw).not.toMatch(/[^\\]\\\) Tj/);
  });
});
