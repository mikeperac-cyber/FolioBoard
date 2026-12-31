import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { WebSocket } from 'ws';
import App from '../App';
import { FEATURE_TOGGLES, DEFAULT_FEATURE_SETTINGS } from '../data/settingsRegistry';
import {
  AI_PROVIDERS,
  createInitialAIVault,
  generateDesignStickies,
  isProviderReady,
  validateProviderKeyFormat,
} from '../data/aiProviders';
import { DESIGNER_WIDGETS } from '../data/widgetsRegistry';
import { BOARD_TEMPLATES, TEMPLATE_CATEGORIES } from '../data/templates';
import {
  chooseOptimalFacingPorts,
  computeConnectorCurve,
  computeSmartGuides,
  findNearestMagneticTarget,
  generateHarmonyPalette,
  getChildIdsInsideFrame,
  getContrastRatio,
  hasVariableStylusPressure,
  pointsToSmoothSvgPath,
  simplifyPoints,
  snapValue,
} from '../utils/geometry';
import {
  exportCanvasToSvg,
  parseAtelierDocument,
  serializeAtelierDocument,
} from '../utils/exportBoard';
import { generatePkceChallenge } from '../services/aiAuth';
import { autoClusterStickies, runAIDesignAssistant } from '../services/aiAssistant';
import {
  attachMultiplayerWss,
  handleAtelierApiRequest,
} from '../../vite-multiplayer-plugin';

describe('Atelier Collaborative Whiteboard Core Specs', () => {
  it('defines 21 functional feature toggles across 4 categories', () => {
    expect(FEATURE_TOGGLES).toHaveLength(21);
    const uniqueKeys = new Set(FEATURE_TOGGLES.map((f) => f.key));
    expect(uniqueKeys.size).toBe(21);
    expect(Object.keys(DEFAULT_FEATURE_SETTINGS)).toHaveLength(21);

    const categories = new Set(FEATURE_TOGGLES.map((f) => f.category));
    expect(categories).toEqual(
      new Set(['Performance', 'Style', 'Control', 'Collaboration'])
    );
  });

  it('defines all 25 AI providers with selectable models, vault initialization & model override', async () => {
    expect(AI_PROVIDERS).toHaveLength(25);
    const uniqueIds = new Set(AI_PROVIDERS.map((p) => p.id));
    expect(uniqueIds.size).toBe(25);

    for (const p of AI_PROVIDERS) {
      expect(p.models.length).toBeGreaterThanOrEqual(3);
      expect(p.models).toContain(p.defaultModel);
    }

    const vault = createInitialAIVault();
    expect(Object.keys(vault)).toHaveLength(25);

    expect(validateProviderKeyFormat('openai', 'sk-proj-1234567890').valid).toBe(true);
    expect(validateProviderKeyFormat('openai', 'short').valid).toBe(false);
    expect(validateProviderKeyFormat('ollama', '').valid).toBe(true);
    expect(validateProviderKeyFormat('lmstudio', '').valid).toBe(true);
    expect(isProviderReady('ollama', vault)).toBe(true);
    expect(isProviderReady('lmstudio', vault)).toBe(true);

    const synth = await generateDesignStickies(
      'Checkout flow',
      'groq',
      vault,
      null,
      'deepseek-r1-distill-llama-70b'
    );
    expect(synth.notes.length).toBeGreaterThanOrEqual(4);
    expect(synth.providerName).toContain('Groq');
    expect(synth.providerName).toContain('deepseek-r1-distill-llama-70b');
  });

  it('defines 18 studio widgets and 55 slide-ready templates across 11 categories', () => {
    expect(DESIGNER_WIDGETS).toHaveLength(18);
    const widgetKinds = new Set(DESIGNER_WIDGETS.map((w) => w.kind));
    expect(widgetKinds.size).toBe(18);

    expect(TEMPLATE_CATEGORIES).toHaveLength(11);
    expect(BOARD_TEMPLATES).toHaveLength(55);

    const tplIds = new Set(BOARD_TEMPLATES.map((t) => t.id));
    expect(tplIds.size).toBe(55);

    for (const cat of TEMPLATE_CATEGORIES) {
      const inCat = BOARD_TEMPLATES.filter((t) => t.category === cat);
      expect(inCat.length).toBe(5);
    }

    for (const tpl of BOARD_TEMPLATES) {
      const built = tpl.buildElements();
      expect(built.length).toBeGreaterThan(5);
      const frames = built.filter((e) => e.type === 'frame');
      expect(frames.length).toBeGreaterThanOrEqual(2);
      const ids = new Set(built.map((e) => e.id));
      expect(ids.size).toBe(built.length);

      for (const el of built) {
        if (el.type === 'connector') {
          expect(ids.has(el.fromId)).toBe(true);
          expect(ids.has(el.toId)).toBe(true);
        }
      }
    }
  });

  it('computes accurate WCAG contrast, harmony ramps, smooth Bezier paths & smart guides', () => {
    expect(getContrastRatio('#000000', '#ffffff')).toBe(21);
    expect(getContrastRatio('#ffffff', '#ffffff')).toBe(1);

    const swatches = generateHarmonyPalette('#6366f1', 'analogous');
    expect(swatches).toHaveLength(5);
    swatches.forEach((hex) => expect(hex).toMatch(/^#[0-9a-f]{6}$/i));

    expect(snapValue(25, true, 16)).toBe(32);
    expect(snapValue(25, false, 16)).toBe(25);

    const dense = [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
      { x: 10, y: 12 },
      { x: 25, y: 30 },
    ];
    const simplified = simplifyPoints(dense, 5);
    expect(simplified.length).toBe(3);
    expect(pointsToSmoothSvgPath(simplified)).toContain('Q');

    const guideSolve = computeSmartGuides(
      { x: 103, y: 200, width: 100, height: 80 },
      [
        {
          id: 'other-1',
          type: 'sticky',
          x: 100,
          y: 40,
          width: 100,
          height: 80,
          color: '#fde047',
          text: 'Ref',
          zIndex: 1,
          updatedAt: Date.now(),
        },
      ],
      6
    );
    expect(guideSolve.x).toBe(100);
    expect(guideSolve.guides.length).toBeGreaterThan(0);
  });

  it('optimizes magnetic sticky note connections & flips ports smoothly when stickies cross over', () => {
    const stickyA = { x: 100, y: 100, width: 200, height: 150 };
    const stickyRight = { x: 420, y: 100, width: 200, height: 150 };
    const stickyLeft = { x: -220, y: 100, width: 200, height: 150 };

    const curveNormal = computeConnectorCurve(stickyA, stickyRight, 'right', 'left');
    expect(curveNormal.fromPort).toBe('right');
    expect(curveNormal.toPort).toBe('left');
    expect(curveNormal.path).toContain('C');

    // When sticky B is dragged across to the left of sticky A, ports flip automatically to avoid looping through text
    const flipped = chooseOptimalFacingPorts(stickyA, stickyLeft, 'right', 'left');
    expect(flipped.fromPort).toBe('left');
    expect(flipped.toPort).toBe('right');

    // Magnetic port snap detection
    const snap = findNearestMagneticTarget(
      { x: 412, y: 175 },
      [
        {
          id: 'a',
          type: 'sticky',
          ...stickyA,
          color: '#fde047',
          text: 'A',
          zIndex: 1,
          updatedAt: Date.now(),
        },
        {
          id: 'b',
          type: 'sticky',
          ...stickyRight,
          color: '#c4b5fd',
          text: 'B',
          zIndex: 2,
          updatedAt: Date.now(),
        },
      ],
      'a',
      48
    );
    expect(snap?.element.id).toBe('b');
    expect(snap?.port).toBe('left');
  });

  it('runs AI Design & Ideation Copilot modes (mind-map branch, UX flow, copy polish & clustering)', async () => {
    const vault = createInitialAIVault();
    const rootSticky = {
      id: 'root-1',
      type: 'sticky' as const,
      x: 100,
      y: 120,
      width: 220,
      height: 165,
      color: '#fde047',
      text: 'streamline mobile onboarding',
      zIndex: 1,
      updatedAt: Date.now(),
    };

    const branchRes = await runAIDesignAssistant({
      intent: 'branch',
      prompt: '',
      elements: [rootSticky],
      selectedIds: ['root-1'],
      providerId: 'openai',
      vault,
      anchorWorld: { x: 400, y: 300 },
      authorName: 'Elena',
    });
    expect(branchRes.spawnedElements).toBeDefined();
    const childStickies = branchRes.spawnedElements!.filter((e) => e.type === 'sticky');
    const childConns = branchRes.spawnedElements!.filter((e) => e.type === 'connector');
    expect(childStickies).toHaveLength(4);
    expect(childConns).toHaveLength(4);

    const flowRes = await runAIDesignAssistant({
      intent: 'flow',
      prompt: 'Passwordless checkout',
      elements: [],
      selectedIds: [],
      providerId: 'openai',
      vault,
      anchorWorld: { x: 500, y: 300 },
      authorName: 'Elena',
    });
    expect(flowRes.spawnedElements!.some((e) => e.type === 'connector')).toBe(true);
    expect(flowRes.spawnedElements!.some((e) => e.type === 'shape')).toBe(true);

    const rewriteRes = await runAIDesignAssistant({
      intent: 'rewrite',
      prompt: '',
      elements: [rootSticky],
      selectedIds: ['root-1'],
      providerId: 'openai',
      vault,
      anchorWorld: { x: 400, y: 300 },
      authorName: 'Elena',
    });
    expect(rewriteRes.updatedElements).toHaveLength(1);

    const clusterRes = autoClusterStickies([rootSticky, ...childStickies]);
    expect(clusterRes.movedCount).toBe(5);
  });

  it('syncs cursors and canvas elements across real WebSocket multiplayer room links', async () => {
    const server = http.createServer(async (req, res) => {
      if (!(await handleAtelierApiRequest(req, res))) {
        res.writeHead(404);
        res.end();
      }
    });
    attachMultiplayerWss(server);

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    const issueTicket = async (displayName: string, roomId: string) => {
      const sessRes = await fetch(`${baseUrl}/api/auth/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName, email: `${displayName.toLowerCase()}@atelier.studio` }),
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

    const ticketA = await issueTicket('Alice', 'sprint-room');
    const ticketB = await issueTicket('Bob', 'sprint-room');

    const receivedByA: any[] = [];
    const receivedByB: any[] = [];

    const clientA = new WebSocket(
      `ws://127.0.0.1:${port}/ws-whiteboard?room=sprint-room&name=Alice&color=%236366f1`,
      ['atelier-ws-v1', `ws-ticket.${ticketA}`],
      { headers: { Origin: baseUrl } }
    );
    clientA.on('message', (d) => receivedByA.push(JSON.parse(d.toString())));
    await new Promise<void>((r) => clientA.once('open', () => r()));

    const clientB = new WebSocket(
      `ws://127.0.0.1:${port}/ws-whiteboard?room=sprint-room&name=Bob&color=%2310b981`,
      ['atelier-ws-v1', `ws-ticket.${ticketB}`],
      { headers: { Origin: baseUrl } }
    );
    clientB.on('message', (d) => receivedByB.push(JSON.parse(d.toString())));
    await new Promise<void>((r) => clientB.once('open', () => r()));

    await new Promise((r) => setTimeout(r, 60));

    const initA = receivedByA.find((m) => m.type === 'room-init');
    expect(initA?.peerId).toBeTruthy();
    expect(receivedByA.some((m) => m.type === 'peer-join' && m.peer.name === 'Bob')).toBe(true);
    expect(receivedByB.some((m) => m.type === 'room-init')).toBe(true);

    clientA.send(JSON.stringify({ type: 'cursor', x: 320, y: 180, chatText: 'Hey Bob!' }));
    clientA.send(
      JSON.stringify({
        type: 'element-upsert',
        element: {
          id: 'sticky-shared-1',
          type: 'sticky',
          x: 150,
          y: 150,
          width: 200,
          height: 150,
          color: '#fde047',
          text: 'Synced across room link!',
          zIndex: 1,
          updatedAt: Date.now(),
        },
      })
    );

    await new Promise((r) => setTimeout(r, 60));

    expect(
      receivedByB.some((m) => m.type === 'cursor' && m.peerId === initA.peerId && m.chatText === 'Hey Bob!')
    ).toBe(true);
    expect(
      receivedByB.some(
        (m) => m.type === 'element-upsert' && m.element.id === 'sticky-shared-1'
      )
    ).toBe(true);

    clientA.close();
    clientB.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('supports Zero-Key Browser Sign-In (/api/auth/session + /api/ai/assist) and OAuth2 PKCE challenge', async () => {
    const pkce = await generatePkceChallenge();
    expect(pkce.verifier.length).toBeGreaterThan(30);
    expect(pkce.challenge.length).toBeGreaterThan(30);
    expect(pkce.challenge).not.toBe(pkce.verifier);

    const server = http.createServer((req, res) => {
      if (!handleAtelierApiRequest(req, res)) {
        res.writeHead(404);
        res.end();
      }
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;

    const authRes = await fetch(`http://127.0.0.1:${port}/api/auth/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: 'Maya Lin',
        email: 'maya@atelier.studio',
        providerBadge: 'Google',
      }),
    });
    expect(authRes.status).toBe(200);
    const session = await authRes.json();
    expect(session.accessToken).toMatch(/^atl_sess_/);
    expect(session.creditsRemaining).toBe(100);

    const assistRes = await fetch(`http://127.0.0.1:${port}/api/ai/assist`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.accessToken}`,
      },
      body: JSON.stringify({
        systemPrompt: 'Return ONLY a JSON array of 4 ideas.',
        userPrompt: 'Topic: Smart onboarding',
      }),
    });
    expect(assistRes.status).toBe(200);
    const assistJson = await assistRes.json();
    expect(assistJson.creditsRemaining).toBe(99);
    expect(JSON.parse(assistJson.text)).toHaveLength(4);

    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('supports Section Frame child containment, Sketch-to-UI synthesis, stylus pressure & SVG/.atelier export', async () => {
    const frame = {
      id: 'frame-1',
      type: 'frame' as const,
      title: '01 · Hero Spec',
      slideOrder: 1,
      x: 50,
      y: 50,
      width: 600,
      height: 400,
      color: '#6366f1',
      zIndex: 0,
      updatedAt: Date.now(),
    };
    const insideSticky = {
      id: 'sticky-in',
      type: 'sticky' as const,
      x: 100,
      y: 120,
      width: 200,
      height: 150,
      color: '#fde047',
      text: 'Pricing tier checkout flow',
      zIndex: 2,
      updatedAt: Date.now(),
    };
    const outsideSticky = {
      id: 'sticky-out',
      type: 'sticky' as const,
      x: 900,
      y: 120,
      width: 200,
      height: 150,
      color: '#fda4af',
      text: 'Outside frame',
      zIndex: 3,
      updatedAt: Date.now(),
    };

    const contained = getChildIdsInsideFrame(frame, [frame, insideSticky, outsideSticky]);
    expect(contained).toEqual(['sticky-in']);

    expect(
      hasVariableStylusPressure([
        { x: 0, y: 0, pressure: 0.2 },
        { x: 10, y: 10, pressure: 0.55 },
        { x: 20, y: 20, pressure: 0.85 },
      ])
    ).toBe(true);

    const vault = createInitialAIVault();
    const uiRes = await runAIDesignAssistant({
      intent: 'sketch-to-ui',
      prompt: '',
      elements: [frame, insideSticky],
      selectedIds: ['sticky-in'],
      providerId: 'openai',
      vault,
      anchorWorld: { x: 400, y: 300 },
      authorName: 'Maya',
    });
    expect(uiRes.spawnedElements?.some((e) => e.type === 'ui-preview')).toBe(true);
    expect(uiRes.spawnedElements?.some((e) => e.type === 'connector')).toBe(true);

    const allElements = [frame, insideSticky, ...(uiRes.spawnedElements || [])];
    const svg = exportCanvasToSvg('Atelier Spec', allElements, false);
    expect(svg).toContain('<svg');
    expect(svg).toContain('01 · Hero Spec');

    const serialized = serializeAtelierDocument('Atelier Spec', allElements);
    const parsed = parseAtelierDocument(serialized);
    expect(parsed.title).toBe('Atelier Spec');
    expect(parsed.elements).toHaveLength(allElements.length);
  });

  it('creates custom AI visuals, scalable SVG charts, editable wireframes & selection co-edits without canned frames', async () => {
    const vault = createInitialAIVault();

    // 1. Custom arrow sequence -> editable shapes + connectors (zero built-in frames!)
    const pipelineRes = await runAIDesignAssistant({
      intent: 'create-visual',
      prompt: 'Login -> Verify OTP -> Workspace -> Billing',
      elements: [],
      selectedIds: [],
      providerId: 'github-models',
      modelOverride: 'DeepSeek-R1',
      vault,
      anchorWorld: { x: 600, y: 400 },
      authorName: 'Maya',
    });
    expect(pipelineRes.providerLabel).toContain('GitHub Models');
    expect(pipelineRes.providerLabel).toContain('DeepSeek-R1');
    expect(pipelineRes.spawnedElements).toBeDefined();
    expect(pipelineRes.spawnedElements!.some((e) => e.type === 'frame')).toBe(false);
    expect(pipelineRes.spawnedElements!.filter((e) => e.type === 'shape')).toHaveLength(4);
    expect(pipelineRes.spawnedElements!.filter((e) => e.type === 'connector')).toHaveLength(3);

    // 2. Custom vector SVG chart + linked insights
    const chartRes = await runAIDesignAssistant({
      intent: 'chart-svg',
      prompt: 'Create a bar chart: Q1 42, Q2 68, Q3 94, Q4 128',
      elements: [],
      selectedIds: [],
      providerId: 'novita',
      modelOverride: 'deepseek/deepseek-r1',
      vault,
      anchorWorld: { x: 600, y: 400 },
      authorName: 'Maya',
    });
    const svgImg = chartRes.spawnedElements!.find((e) => e.type === 'image');
    expect(svgImg).toBeDefined();
    expect(svgImg?.type === 'image' && svgImg.src.startsWith('data:image/svg+xml')).toBe(true);
    expect(chartRes.spawnedElements!.some((e) => e.type === 'frame')).toBe(false);

    // 3. Multi-part editable wireframe (shapes + vector pen stroke, zero frames)
    const wfRes = await runAIDesignAssistant({
      intent: 'create-visual',
      prompt: 'Wireframe an AI SaaS analytics landing page',
      elements: [],
      selectedIds: [],
      providerId: 'qwen',
      modelOverride: 'qwen-max',
      vault,
      anchorWorld: { x: 600, y: 400 },
      authorName: 'Maya',
    });
    expect(wfRes.spawnedElements!.some((e) => e.type === 'shape')).toBe(true);
    expect(wfRes.spawnedElements!.some((e) => e.type === 'pen')).toBe(true);
    expect(wfRes.spawnedElements!.some((e) => e.type === 'frame')).toBe(false);

    // 4. Co-edit existing selection (radial ring + recolor)
    const shapesOnly = pipelineRes.spawnedElements!.filter((e) => e.type === 'shape');
    const shapeIds = shapesOnly.map((s) => s.id);
    const coEditRes = await runAIDesignAssistant({
      intent: 'co-edit',
      prompt: 'Arrange in ring',
      coEditAction: 'circle',
      elements: shapesOnly,
      selectedIds: shapeIds,
      providerId: 'lmstudio',
      vault,
      anchorWorld: { x: 600, y: 400 },
      authorName: 'Maya',
    });
    expect(coEditRes.updatedElements).toHaveLength(4);
  });

  it('unlocks viewport zoom in index.html and defines prefers-reduced-motion overrides in src/index.css', () => {
    const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    expect(indexHtml).toContain('content="width=device-width, initial-scale=1.0"');
    expect(indexHtml).not.toContain('maximum-scale=1.0');
    expect(indexHtml).not.toContain('user-scalable=no');

    const indexCss = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
    const reducedMotionMatch = indexCss.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\n\}/);
    expect(reducedMotionMatch).not.toBeNull();
    const reducedMotionBlock = reducedMotionMatch![0];
    expect(reducedMotionBlock).toContain('.atelier-flow-dash');
    expect(reducedMotionBlock).toContain('.animate-pulse');
    expect(reducedMotionBlock).toContain('atelierSlide');
    expect(reducedMotionBlock).toContain('animation: none');
  });

  it('renders top-level sibling landmarks, one h1, a #canvas-stage skip link, and honors MotionConfig & reduced-motion preference', async () => {
    const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    expect(appSource).toContain("import { AnimatePresence, MotionConfig, motion } from 'framer-motion'");
    expect(appSource).toContain("<MotionConfig reducedMotion={settings.reducedMotion ? 'always' : 'user'}>");

    const originalMatchMedia = window.matchMedia;
    const originalResizeObserver = globalThis.ResizeObserver;
    (globalThis as unknown as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }

    const container = document.createElement('div');
    document.body.appendChild(container);
    let root: ReturnType<typeof createRoot> | null = null;

    try {
      // 1. OS prefers-reduced-motion: reduce with empty localStorage
      localStorage.clear();
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: (query: string) => ({
          matches: query === '(prefers-reduced-motion: reduce)',
          media: query,
          onchange: null,
          addListener: () => {},
          removeListener: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => false,
        }),
      });

      root = createRoot(container);
      await act(async () => {
        root!.render(React.createElement(App));
      });

      const shell = container.firstElementChild as HTMLElement | null;
      expect(shell).not.toBeNull();
      expect(shell!.tagName).toBe('DIV');
      expect(shell!.getAttribute('data-reduced-motion')).toBe('true');

      // Skip link is the first element in the shell and targets #canvas-stage
      const skipLink = shell!.firstElementChild as HTMLAnchorElement | null;
      expect(skipLink?.tagName).toBe('A');
      expect(skipLink?.getAttribute('href')).toBe('#canvas-stage');
      expect(skipLink?.className).toContain('sr-only');
      expect(skipLink?.className).toContain('focus:not-sr-only');

      // Single <main id="canvas-stage" tabIndex={-1}> containing a single <h1>
      const mains = container.querySelectorAll('main');
      expect(mains).toHaveLength(1);
      const mainEl = mains[0] as HTMLElement;
      expect(mainEl.id).toBe('canvas-stage');
      expect(mainEl.getAttribute('tabindex')).toBe('-1');

      const headings = container.querySelectorAll('h1');
      expect(headings).toHaveLength(1);
      expect(mainEl.contains(headings[0])).toBe(true);
      expect(headings[0].textContent?.trim()).toBe('FolioBoard Workspace');

      // Top-level sibling landmarks are NOT nested inside <main>
      const headerEl = container.querySelector('header');
      const navEl = container.querySelector('nav');
      expect(headerEl).not.toBeNull();
      expect(navEl).not.toBeNull();
      expect(mainEl.contains(headerEl)).toBe(false);
      expect(mainEl.contains(navEl)).toBe(false);
      expect(mainEl.querySelectorAll('header, nav, aside')).toHaveLength(0);

      await act(async () => {
        root!.unmount();
      });

      // 2. Fallback safely when window.matchMedia is undefined
      localStorage.clear();
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: undefined,
      });

      root = createRoot(container);
      await act(async () => {
        root!.render(React.createElement(App));
      });

      const fallbackShell = container.firstElementChild as HTMLElement | null;
      expect(fallbackShell?.getAttribute('data-reduced-motion')).toBeNull();
    } finally {
      if (root) {
        await act(async () => {
          root!.unmount();
        });
      }
      container.remove();
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: originalMatchMedia,
      });
      globalThis.ResizeObserver = originalResizeObserver;
    }
  });
});
