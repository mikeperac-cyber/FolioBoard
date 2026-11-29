import { describe, expect, it } from 'vitest';
import type {
  CanvasElement,
  ConnectorElement,
  MindMapNodeElement,
  ShapeElement,
  StampElement,
  SwimlaneElement,
} from '../types/whiteboard';
import { reorderElementsZ } from '../services/layoutOperations';
import { createMindMapChild, tidyMindMapTree } from '../services/mindMapEngine';
import { replaceCanvasText, searchCanvasElements } from '../services/commandAndSearch';
import { sanitizeEmbedUrl } from '../services/embedAndCodeEngine';
import {
  getElementPortPoint,
  isElementInViewport,
} from '../utils/geometry';
import {
  exportCanvasToSvg,
  parseAtelierDocument,
} from '../utils/exportBoard';
import {
  DEVICE_ARTBOARD_PRESETS,
  buildElementCssSnippet,
  buildElementTailwindClasses,
  buildLessonSummaryMarkdown,
  buildMeetingMinutesMarkdown,
} from '../services/studioWorkflows';
import { DESIGNER_WIDGETS } from '../data/widgetsRegistry';
import { groupElements } from '../services/layoutOperations';
import { parseVoiceCanvasCommand } from '../services/voiceAndHuddle';
import { validatePublicImportUrl } from '../services/documentDeckEngine';
import { parseReactJsxToCanvasElements } from '../services/codebaseSync';

describe('Atelier Studio Debug & Improvement Regression Tests', () => {
  it('preserves relative z-order on multi-select front/back and steps past sparse peers on forward/backward', () => {
    const a: ShapeElement = {
      id: 'a',
      type: 'shape',
      shape: 'rect',
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      color: '#6366f1',
      zIndex: 2,
      updatedAt: 1,
    };
    const b: ShapeElement = { ...a, id: 'b', zIndex: 10 };
    const c: ShapeElement = { ...a, id: 'c', zIndex: 25 };

    // Bring 'a' forward once should leap past 'b' (zIndex 10 -> 11)
    const fwd = reorderElementsZ([a, b, c], ['a'], 'forward');
    const aFwd = fwd.nextElements.find((e) => e.id === 'a')!;
    expect(aFwd.zIndex).toBeGreaterThan(b.zIndex);

    // Multi-select ['a', 'b'] to front should preserve a < b and put both above c
    const front = reorderElementsZ([a, b, c], ['a', 'b'], 'front');
    const aFront = front.nextElements.find((e) => e.id === 'a')!;
    const bFront = front.nextElements.find((e) => e.id === 'b')!;
    expect(aFront.zIndex).toBeGreaterThan(c.zIndex);
    expect(bFront.zIndex).toBeGreaterThan(aFront.zIndex);

    // Multi-select ['b', 'c'] to back should keep b < c and both behind a
    const back = reorderElementsZ([a, b, c], ['b', 'c'], 'back');
    const aBack = back.nextElements.find((e) => e.id === 'a')!;
    const bBack = back.nextElements.find((e) => e.id === 'b')!;
    const cBack = back.nextElements.find((e) => e.id === 'c')!;
    expect(bBack.zIndex).toBeLessThan(cBack.zIndex);
    expect(cBack.zIndex).toBeLessThan(aBack.zIndex);
  });

  it('recomputes connector bounds when tidyMindMapTree repositions nodes', () => {
    const root: MindMapNodeElement = {
      id: 'root',
      type: 'mindmap',
      x: 100,
      y: 100,
      width: 200,
      height: 60,
      color: '#6366f1',
      text: 'Root',
      level: 0,
      zIndex: 1,
      updatedAt: 1,
    };
    const { node: c1, connector: conn1 } = createMindMapChild(root, [root], 2, 'Child 1');
    const movedC1: MindMapNodeElement = { ...c1, x: 900, y: 900 };
    const { nextElements } = tidyMindMapTree('root', [root, movedC1, conn1]);
    const tidiedChild = nextElements.find((e) => e.id === c1.id)!;
    const tidiedConn = nextElements.find((e) => e.id === conn1.id) as ConnectorElement;
    expect(tidiedChild.x).toBe(root.x + root.width + 96);
    expect(tidiedConn.x).toBeLessThanOrEqual(tidiedChild.x);
    expect(tidiedConn.x + tidiedConn.width).toBeGreaterThanOrEqual(tidiedChild.x);
  });

  it('replaces text across all searchable non-locked element types including swimlanes and stamps', () => {
    const lane: SwimlaneElement = {
      id: 'lane-1',
      type: 'swimlane',
      kind: 'kanban',
      title: 'Alpha Sprint',
      columns: ['Alpha Backlog', 'Done'],
      x: 0,
      y: 0,
      width: 400,
      height: 300,
      color: '#6366f1',
      zIndex: 1,
      updatedAt: 1,
    };
    const stamp: StampElement = {
      id: 'st-1',
      type: 'stamp',
      stampKind: 'approved',
      label: 'Alpha Ready',
      x: 500,
      y: 0,
      width: 140,
      height: 44,
      color: '#10b981',
      zIndex: 2,
      updatedAt: 1,
    };

    const matches = searchCanvasElements([lane, stamp], 'Alpha');
    expect(matches.length).toBe(2);

    const replaced = replaceCanvasText([lane, stamp], 'Alpha', 'Beta');
    expect(replaced.replacedCount).toBe(2);
    const nextLane = replaced.nextElements[0] as SwimlaneElement;
    const nextStamp = replaced.nextElements[1] as StampElement;
    expect(nextLane.title).toBe('Beta Sprint');
    expect(nextLane.columns[0]).toBe('Beta Backlog');
    expect(nextStamp.label).toBe('Beta Ready');
  });

  it('blocks IPv6 private/link-local and .local/.internal embed URLs', () => {
    expect(sanitizeEmbedUrl('https://[fe80::1]/secret').provider).toBe('invalid');
    expect(sanitizeEmbedUrl('https://[fd12:3456::1]/internal').provider).toBe('invalid');
    expect(sanitizeEmbedUrl('https://[::ffff:127.0.0.1]/admin').provider).toBe('invalid');
    expect(sanitizeEmbedUrl('https://printer.local/status').provider).toBe('invalid');
    expect(sanitizeEmbedUrl('https://api.internal/v1').provider).toBe('invalid');
    expect(sanitizeEmbedUrl('https://youtu.be/dQw4w9WgXcQ').provider).toBe('youtube');
  });

  it('computes rotated element ports and rotated viewport culling accurately', () => {
    const box = { x: 0, y: 0, width: 200, height: 100, rotation: 90 };
    // Right port (200, 50) rotated 90deg CW around center (100, 50) -> (100, 150)
    const rightPort = getElementPortPoint(box, 'right');
    expect(Math.round(rightPort.x)).toBe(100);
    expect(Math.round(rightPort.y)).toBe(150);

    // A wide bar rotated 90deg extends vertically into viewport even when unrotated AABB is above
    const tallRotated: ShapeElement = {
      id: 'rot-1',
      type: 'shape',
      shape: 'rect',
      x: 100,
      y: -150,
      width: 800,
      height: 40,
      rotation: 90,
      color: '#6366f1',
      zIndex: 1,
      updatedAt: 1,
    };
    expect(
      isElementInViewport(tallRotated, { x: 0, y: 0, zoom: 1 }, 1000, 800, 0)
    ).toBe(true);
  });

  it('exports connector startCap and triangle/arrow shapes in SVG and validates .atelier documents', () => {
    const tri: ShapeElement = {
      id: 's1',
      type: 'shape',
      shape: 'triangle',
      x: 10,
      y: 10,
      width: 120,
      height: 100,
      color: '#6366f1',
      zIndex: 1,
      updatedAt: 1,
    };
    const arr: ShapeElement = {
      id: 's2',
      type: 'shape',
      shape: 'arrow',
      x: 240,
      y: 40,
      width: 140,
      height: 40,
      color: '#10b981',
      zIndex: 2,
      updatedAt: 1,
    };
    const conn: ConnectorElement = {
      id: 'c1',
      type: 'connector',
      fromId: 's1',
      toId: 's2',
      startCap: 'dot',
      endCap: 'arrow',
      x: 0,
      y: 0,
      width: 300,
      height: 100,
      color: '#6366f1',
      zIndex: 3,
      updatedAt: 1,
    };

    const svg = exportCanvasToSvg('Test', [tri, arr, conn] as CanvasElement[], false);
    expect(svg).toContain('<polygon points="70,10 130,110 10,110"');
    expect(svg).toContain('<circle cx=');

    const parsed = parseAtelierDocument(
      JSON.stringify({
        format: 'atelier-whiteboard-v1',
        title: null,
        elements: [
          tri,
          { id: 'bad', type: 'image', src: 'javascript:alert(1)', x: 0, y: 0, width: 10, height: 10, zIndex: 1 },
          { broken: true },
        ],
      })
    );
    expect(parsed.title).toBe('Imported Board');
    expect(parsed.elements).toHaveLength(1);
    expect(parsed.elements[0].id).toBe('s1');
  });

  it('supports Design, Lesson, and Meeting widgets, CSS/Tailwind handoff, and Markdown exports', () => {
    expect(DESIGNER_WIDGETS.length).toBe(18);
    expect(DEVICE_ARTBOARD_PRESETS.length).toBe(5);
    expect(DESIGNER_WIDGETS.some((w) => w.kind === 'device-artboards' && w.category === 'design')).toBe(true);
    expect(DESIGNER_WIDGETS.some((w) => w.kind === 'lesson-flashcard' && w.category === 'lesson')).toBe(true);
    expect(DESIGNER_WIDGETS.some((w) => w.kind === 'meeting-agenda' && w.category === 'meeting')).toBe(true);
    expect(DESIGNER_WIDGETS.some((w) => w.kind === 'action-items' && w.category === 'meeting')).toBe(true);

    const card: ShapeElement = {
      id: 'card-1',
      type: 'shape',
      shape: 'rounded',
      x: 10,
      y: 20,
      width: 320,
      height: 180,
      color: '#6366f1',
      cornerRadius: 16,
      opacity: 0.9,
      rotation: 5,
      zIndex: 1,
      updatedAt: 1,
    };
    const css = buildElementCssSnippet(card);
    expect(css).toContain('width: 320px;');
    expect(css).toContain('border-radius: 16px;');
    expect(css).toContain('transform: rotate(5deg);');

    const tw = buildElementTailwindClasses(card);
    expect(tw).toContain('w-[320px]');
    expect(tw).toContain('rounded-[16px]');
    expect(tw).toContain('bg-[#6366f1]');

    const board: CanvasElement[] = [
      {
        id: 'w-agenda',
        type: 'widget',
        widgetKind: 'meeting-agenda',
        x: 0,
        y: 0,
        width: 340,
        height: 290,
        color: '#ea580c',
        zIndex: 1,
        updatedAt: 1,
        data: {
          items: [{ id: '1', title: 'Sprint Review', minutes: 10, done: true }],
        },
      },
      {
        id: 'w-actions',
        type: 'widget',
        widgetKind: 'action-items',
        x: 0,
        y: 0,
        width: 340,
        height: 290,
        color: '#0284c7',
        zIndex: 2,
        updatedAt: 1,
        data: {
          items: [{ id: '1', text: 'Ship v4.2 installer', owner: 'Mike', priority: 'P0', done: false }],
        },
      },
      {
        id: 'w-fc',
        type: 'widget',
        widgetKind: 'lesson-flashcard',
        x: 0,
        y: 0,
        width: 335,
        height: 275,
        color: '#0d9488',
        zIndex: 3,
        updatedAt: 1,
        data: {
          cards: [{ id: '1', q: 'What is AA contrast?', a: '4.5:1' }],
        },
      },
      {
        id: 'w-obj',
        type: 'widget',
        widgetKind: 'lesson-objectives',
        x: 0,
        y: 0,
        width: 330,
        height: 280,
        color: '#059669',
        zIndex: 4,
        updatedAt: 1,
        data: {
          items: [{ id: '1', text: 'Master visual hierarchy', done: true }],
        },
      },
    ];

    const meetingMd = buildMeetingMinutesMarkdown('Weekly Sync', board);
    expect(meetingMd).toContain('# Meeting Notes: Weekly Sync');
    expect(meetingMd).toContain('- [x] Sprint Review (10m)');
    expect(meetingMd).toContain('Ship v4.2 installer — **@Mike** `P0`');

    const lessonMd = buildLessonSummaryMarkdown('Design 101', board);
    expect(lessonMd).toContain('# Study Guide: Design 101');
    expect(lessonMd).toContain('- [x] Master visual hierarchy');
    expect(lessonMd).toContain('**Q:** What is AA contrast?');
  });

  it('fixes voice command word-boundaries, locked grouping, SSRF edge cases, and JSX round-trip parsing', () => {
    // Voice command: "open sticky" must select 'sticky', not 'pen' (substring of 'open')
    expect(parseVoiceCanvasCommand('open sticky').toolSwitch).toBe('sticky');
    expect(parseVoiceCanvasCommand('open frame').toolSwitch).toBe('frame');
    expect(parseVoiceCanvasCommand('use pen').toolSwitch).toBe('pen');

    // Locked elements cannot be grouped
    const s1: ShapeElement = {
      id: 'l1',
      type: 'shape',
      shape: 'rect',
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      color: '#6366f1',
      locked: true,
      zIndex: 1,
      updatedAt: 1,
    };
    const s2: ShapeElement = { ...s1, id: 'l2', locked: false };
    expect(groupElements([s1, s2], ['l1', 'l2']).changed).toHaveLength(0);

    // SSRF edge cases: trailing dots and full IPv6 link-local / multicast / IPv4-compat
    expect(validatePublicImportUrl('http://localhost./').valid).toBe(false);
    expect(validatePublicImportUrl('https://api.internal./v1').valid).toBe(false);
    expect(validatePublicImportUrl('https://[fe81::1]/').valid).toBe(false);
    expect(validatePublicImportUrl('https://[ff02::1]/').valid).toBe(false);
    expect(validatePublicImportUrl('https://[::7f00:1]/').valid).toBe(false);

    // JSX round-trip unwraps {"..."}, handles arrow-function props, and skips non-JSX files
    const parsed = parseReactJsxToCanvasElements(
      {
        'package.json': '{"name":"demo"}',
        'src/Hero.tsx':
          '<section><h1>{"Welcome Home"}</h1><p>{"Subcopy"}</p><button onClick={() => go()}>{"Get Started"}</button></section>',
      },
      { x: 0, y: 0 },
      1
    );
    expect(parsed).toHaveLength(1);
    const hero = parsed[0];
    expect(hero.type).toBe('ui-preview');
    if (hero.type === 'ui-preview') {
      expect(hero.headline).toBe('Welcome Home');
      expect(hero.primaryCta).toBe('Get Started');
    }
  });
});
