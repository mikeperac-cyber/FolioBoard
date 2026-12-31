import React, { act, useCallback, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MultiplayerSessionClient, type SyncMessage } from '../services/multiplayer';
import { PropertiesInspector, type ElementPatchInput } from '../components/inspector/PropertiesInspector';
import { recordKeyframe } from '../services/timeTravel';
import type {
  CanvasElement,
  ShapeElement,
  StickyElement,
  TimelineKeyframe,
  UserProfile,
} from '../types/whiteboard';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

class MockWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  readyState = MockWebSocket.OPEN;
  sent: SyncMessage[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((ev: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: (() => void) | null = null;

  constructor(public url: string) {
    MockWebSocket.instances.push(this);
  }

  send(payload: string) {
    this.sent.push(JSON.parse(payload) as SyncMessage);
  }

  close() {
    this.readyState = MockWebSocket.CLOSED;
  }

  static instances: MockWebSocket[] = [];
}

const makeShape = (id: string, x = 0, y = 0): ShapeElement => ({
  id,
  type: 'shape',
  shape: 'rect',
  x,
  y,
  width: 120,
  height: 80,
  color: '#6366f1',
  zIndex: 1,
  updatedAt: 1,
});

const makeSticky = (id = 'sticky-1'): StickyElement => ({
  id,
  type: 'sticky',
  x: 100,
  y: 120,
  width: 220,
  height: 180,
  color: '#fef08a',
  text: 'Note text',
  rotation: 0,
  opacity: 1,
  cornerRadius: 16,
  fontSize: 14,
  zIndex: 1,
  updatedAt: 1,
});

const profile: UserProfile = {
  peerId: 'peer-local',
  name: 'Local Designer',
  color: '#6366f1',
};

const createClient = async () => {
  const client = new MultiplayerSessionClient('room-test', profile, {
    onInitRoom: vi.fn(),
    onPeerJoin: vi.fn(),
    onPeerLeave: vi.fn(),
    onRemoteCursor: vi.fn(),
    onElementUpsert: vi.fn(),
    onElementsBatch: vi.fn(),
    onElementDelete: vi.fn(),
    onConnectionChange: vi.fn(),
  });
  client.connect();
  for (let i = 0; i < 20 && MockWebSocket.instances.length === 0; i++) {
    await Promise.resolve();
  }
  const ws = MockWebSocket.instances[MockWebSocket.instances.length - 1];
  return { client, ws };
};

const setRangeValue = (input: HTMLInputElement, value: number) => {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  descriptor?.set?.call(input, String(value));
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
};

describe('MultiplayerSessionClient live upsert throttling & coalescing', () => {
  const originalWebSocket = globalThis.WebSocket;
  const originalBroadcastChannel = globalThis.BroadcastChannel;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1000);
    MockWebSocket.instances = [];
    (globalThis as unknown as { WebSocket: typeof MockWebSocket }).WebSocket = MockWebSocket;
    (globalThis as unknown as { BroadcastChannel: undefined }).BroadcastChannel = undefined;
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/auth/session') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            userId: 'usr_throttle',
            displayName: 'Local Designer',
            email: 'designer@atelier.studio',
            providerBadge: 'Google',
            method: 'managed-session',
            accessToken: 'atl_sess_throttle_test',
            creditsRemaining: 100,
            signedInAt: 1000,
          }),
        } as unknown as Response;
      }
      if (url === '/api/ws/ticket') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ticket: 'ws_tkt_throttle_test',
            roomId: 'room-test',
            userId: 'usr_throttle',
            role: 'owner',
            expiresAt: 31000,
          }),
        } as unknown as Response;
      }
      return {
        ok: false,
        status: 404,
        json: async () => ({ error: 'Not found' }),
      } as unknown as Response;
    }) as typeof fetch;
  });

  afterEach(() => {
    vi.useRealTimers();
    (globalThis as unknown as { WebSocket: typeof WebSocket }).WebSocket = originalWebSocket;
    (globalThis as unknown as { BroadcastChannel: typeof BroadcastChannel }).BroadcastChannel =
      originalBroadcastChannel;
    globalThis.fetch = originalFetch;
  });

  it('throttles a 1-second 60fps drag to at most 21 element-upsert frames and lands on exact final coordinates', async () => {
    const { client, ws } = await createClient();
    const frameInterval = 1000 / 60;

    for (let frame = 0; frame < 60; frame++) {
      client.sendElementUpsertLive(makeShape('img-1', frame * 5, frame * 3));
      if (frame < 59) {
        vi.advanceTimersByTime(frameInterval);
      }
    }

    const finalElement = makeShape('img-1', 999, 777);
    client.sendElementUpsert(finalElement);

    const upserts = ws.sent.filter((m) => m.type === 'element-upsert');
    expect(upserts.length).toBeLessThanOrEqual(21);
    expect(upserts.length).toBeGreaterThanOrEqual(19);
    const lastUpsert = upserts[upserts.length - 1];
    expect(lastUpsert.type === 'element-upsert' && lastUpsert.element.x).toBe(999);
    expect(lastUpsert.type === 'element-upsert' && lastUpsert.element.y).toBe(777);

    // No stale trailing frame should fire after the authoritative commit
    const countBeforeAdvance = ws.sent.length;
    vi.advanceTimersByTime(200);
    expect(ws.sent.length).toBe(countBeforeAdvance);

    client.disconnect();
  });

  it('flushes the newest coalesced state on the trailing edge after the 50 ms cooldown', async () => {
    const { client, ws } = await createClient();

    client.sendElementUpsertLive(makeShape('s-1', 10, 10));
    expect(ws.sent).toHaveLength(1);

    vi.advanceTimersByTime(15);
    client.sendElementUpsertLive(makeShape('s-1', 20, 20));
    vi.advanceTimersByTime(15);
    client.sendElementUpsertLive(makeShape('s-1', 42, 84));
    expect(ws.sent).toHaveLength(1);

    vi.advanceTimersByTime(20);
    expect(ws.sent).toHaveLength(2);
    const trailing = ws.sent[1];
    expect(trailing.type).toBe('element-upsert');
    if (trailing.type === 'element-upsert') {
      expect(trailing.element.x).toBe(42);
      expect(trailing.element.y).toBe(84);
    }

    client.disconnect();
  });

  it('coalesces multiple elements by ID and flushes as elements-batch', async () => {
    const { client, ws } = await createClient();

    // Prime the cooldown window
    client.sendElementUpsertLive(makeShape('s-0', 0, 0));
    expect(ws.sent).toHaveLength(1);

    vi.advanceTimersByTime(10);
    client.sendElementUpsertLive([makeShape('s-1', 1, 2), makeShape('s-2', 3, 4)]);
    vi.advanceTimersByTime(10);
    client.sendElementUpsertLive(makeShape('s-1', 10, 20));
    expect(ws.sent).toHaveLength(1);

    vi.advanceTimersByTime(30);
    expect(ws.sent).toHaveLength(2);
    const batch = ws.sent[1];
    expect(batch.type).toBe('elements-batch');
    if (batch.type === 'elements-batch') {
      expect(batch.replaceAll).toBe(false);
      expect(batch.elements).toHaveLength(2);
      expect(batch.elements.find((e) => e.id === 's-1')?.x).toBe(10);
      expect(batch.elements.find((e) => e.id === 's-2')?.x).toBe(3);
    }

    client.disconnect();
  });

  it('drops queued live entries before transmitting element-delete or elements-batch', async () => {
    const { client, ws } = await createClient();

    // Trigger leading flush so subsequent live updates buffer in the cooldown window
    client.sendElementUpsertLive(makeShape('prime', 0, 0));
    vi.advanceTimersByTime(10);
    client.sendElementUpsertLive([makeShape('a', 100, 100), makeShape('b', 200, 200)]);

    // Delete 'a' while both 'a' and 'b' are queued
    client.sendElementDelete(['a']);
    expect(ws.sent[ws.sent.length - 1]).toEqual({
      type: 'element-delete',
      peerId: profile.peerId,
      ids: ['a'],
    });

    // Advancing timer flushes ONLY 'b', never deleted 'a'
    vi.advanceTimersByTime(50);
    const trailing = ws.sent[ws.sent.length - 1];
    expect(trailing.type).toBe('element-upsert');
    if (trailing.type === 'element-upsert') {
      expect(trailing.element.id).toBe('b');
    }

    // Queue 'c' and replace with elements-batch(replaceAll=false)
    vi.advanceTimersByTime(10);
    client.sendElementUpsertLive(makeShape('c', 1, 1));
    client.sendElementsBatch([makeShape('c', 50, 50)], false);
    const countAfterBatch = ws.sent.length;
    vi.advanceTimersByTime(100);
    expect(ws.sent.length).toBe(countAfterBatch);

    // Queue 'd' and replaceAll=true
    client.sendElementUpsertLive(makeShape('prime-2', 0, 0));
    vi.advanceTimersByTime(10);
    client.sendElementUpsertLive(makeShape('d', 1, 1));
    client.sendElementsBatch([makeShape('e', 5, 5)], true);
    const countAfterReplaceAll = ws.sent.length;
    vi.advanceTimersByTime(100);
    expect(ws.sent.length).toBe(countAfterReplaceAll);

    client.disconnect();
  });

  it('cancels pending live timers on disconnect so nothing transmits on a closed socket', async () => {
    const { client, ws } = await createClient();

    client.sendElementUpsertLive(makeShape('a', 0, 0));
    vi.advanceTimersByTime(10);
    client.sendElementUpsertLive(makeShape('a', 50, 50));
    expect(ws.sent).toHaveLength(1);

    client.disconnect();
    vi.advanceTimersByTime(200);
    expect(ws.sent).toHaveLength(1);
  });
});

describe('PropertiesInspector range sliders preview/commit split and undo', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  const noopProps = {
    darkMode: false,
    copiedStyle: null,
    onAlign: vi.fn(),
    onDistribute: vi.fn(),
    onMatchSize: vi.fn(),
    onTidyGrid: vi.fn(),
    onGroup: vi.fn(),
    onUngroup: vi.fn(),
    onToggleLock: vi.fn(),
    onReorderZ: vi.fn(),
    onCopyStyle: vi.fn(),
    onPasteStyle: vi.fn(),
  };

  it('previews all 4 range sliders across 60 ticks and commits once on release without double-committing on blur', () => {
    const onPatchElements = vi.fn();
    const onPreviewPatchElements = vi.fn();
    const sticky = makeSticky('sticky-1');

    act(() => {
      root.render(
        React.createElement(PropertiesInspector, {
          ...noopProps,
          selectedElements: [sticky],
          onPatchElements,
          onPreviewPatchElements,
        })
      );
    });

    const sliders = Array.from(container.querySelectorAll<HTMLInputElement>('input[type="range"]'));
    expect(sliders).toHaveLength(4);

    const expectedConfigs = [
      { label: 'Inspector rotation', field: 'rotation', values: [15, 30] },
      { label: 'Inspector opacity', field: 'opacity', values: [0.4, 0.7] },
      { label: 'Inspector radius', field: 'cornerRadius', values: [8, 24] },
      { label: 'Inspector font size', field: 'fontSize', values: [18, 22] },
    ] as const;

    sliders.forEach((slider, idx) => {
      onPatchElements.mockClear();
      onPreviewPatchElements.mockClear();
      const cfg = expectedConfigs[idx];

      let lastVal: number = cfg.values[0];
      act(() => {
        for (let tick = 0; tick < 60; tick++) {
          lastVal = cfg.values[tick % 2];
          setRangeValue(slider, lastVal);
        }
      });

      expect(onPreviewPatchElements).toHaveBeenCalledTimes(60);
      expect(onPatchElements).toHaveBeenCalledTimes(0);

      // Release commits once
      act(() => {
        slider.dispatchEvent(new Event('pointerup', { bubbles: true }));
      });
      expect(onPatchElements).toHaveBeenCalledTimes(1);
      expect(onPatchElements).toHaveBeenCalledWith(
        ['sticky-1'],
        { [cfg.field]: lastVal },
        cfg.label
      );

      // Subsequent blur does not double-commit
      act(() => {
        slider.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      });
      expect(onPatchElements).toHaveBeenCalledTimes(1);
    });
  });

  it('commits keyboard-driven slider adjustments on keyUp or blur and ignores release without change', () => {
    const onPatchElements = vi.fn();
    const onPreviewPatchElements = vi.fn();
    const sticky = makeSticky('sticky-kb');

    act(() => {
      root.render(
        React.createElement(PropertiesInspector, {
          ...noopProps,
          selectedElements: [sticky],
          onPatchElements,
          onPreviewPatchElements,
        })
      );
    });

    const rotationSlider = container.querySelectorAll<HTMLInputElement>('input[type="range"]')[0];

    // Release without any change should not commit
    act(() => {
      rotationSlider.dispatchEvent(new Event('pointerup', { bubbles: true }));
      rotationSlider.dispatchEvent(new KeyboardEvent('keyup', { key: 'Tab', bubbles: true }));
      rotationSlider.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    });
    expect(onPatchElements).toHaveBeenCalledTimes(0);

    // Keyboard arrow adjustment followed by keyUp
    act(() => {
      setRangeValue(rotationSlider, 15);
      setRangeValue(rotationSlider, 30);
    });
    expect(onPreviewPatchElements).toHaveBeenCalledTimes(2);
    expect(onPatchElements).toHaveBeenCalledTimes(0);

    act(() => {
      rotationSlider.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight', bubbles: true }));
    });
    expect(onPatchElements).toHaveBeenCalledTimes(1);
    expect(onPatchElements).toHaveBeenCalledWith(['sticky-kb'], { rotation: 30 }, 'Inspector rotation');

    // Keyboard adjustment followed by blur
    act(() => {
      setRangeValue(rotationSlider, 45);
    });
    expect(onPatchElements).toHaveBeenCalledTimes(1);
    act(() => {
      rotationSlider.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    });
    expect(onPatchElements).toHaveBeenCalledTimes(2);
    expect(onPatchElements).toHaveBeenLastCalledWith(
      ['sticky-kb'],
      { rotation: 45 },
      'Inspector rotation'
    );
  });

  it('triggers zero structuredClone calls across 60 slider ticks and reverts to pre-drag snapshot in a single Undo', () => {
    const cloneSpy = vi.spyOn(globalThis, 'structuredClone');
    const syncSpy = vi.fn();
    const api: {
      triggerUndo?: () => void;
      getCurrentRotation?: () => number | undefined;
    } = {};

    const Harness: React.FC = () => {
      const [elements, setElements] = useState<CanvasElement[]>([makeSticky('sticky-undo')]);
      const elementsRef = useRef(elements);
      elementsRef.current = elements;

      const [history, setHistory] = useState<CanvasElement[][]>([]);
      const historyRef = useRef(history);
      historyRef.current = history;

      const keyframesRef = useRef<TimelineKeyframe[]>([]);
      const preDragSnapshotRef = useRef<CanvasElement[] | null>(null);

      const syncBranchAndTimeline = useCallback((next: CanvasElement[], label: string) => {
        syncSpy(label);
        keyframesRef.current = recordKeyframe(keyframesRef.current, next, label);
      }, []);

      const handlePreviewPatch = useCallback((ids: string[], patchInput: ElementPatchInput) => {
        const idSet = new Set(ids);
        const next = elementsRef.current.map((el) => {
          if (!idSet.has(el.id)) return el;
          const patch = typeof patchInput === 'function' ? patchInput(el) : patchInput;
          return { ...el, ...patch } as CanvasElement;
        });
        if (!preDragSnapshotRef.current) {
          preDragSnapshotRef.current = elementsRef.current;
        }
        elementsRef.current = next;
        setElements(next);
      }, []);

      const handlePatch = useCallback(
        (ids: string[], patchInput: ElementPatchInput, actionLabel = 'Inspector edit') => {
          const prevSnap = preDragSnapshotRef.current ?? elementsRef.current;
          preDragSnapshotRef.current = null;
          const idSet = new Set(ids);
          const next = elementsRef.current.map((el) => {
            if (!idSet.has(el.id)) return el;
            const patch = typeof patchInput === 'function' ? patchInput(el) : patchInput;
            return { ...el, ...patch } as CanvasElement;
          });
          setHistory((h) => [...h, prevSnap]);
          elementsRef.current = next;
          setElements(next);
          syncBranchAndTimeline(next, actionLabel);
        },
        [syncBranchAndTimeline]
      );

      api.triggerUndo = () => {
        const prev = historyRef.current[historyRef.current.length - 1];
        if (!prev) return;
        setHistory((h) => h.slice(0, -1));
        elementsRef.current = prev;
        setElements(prev);
      };

      api.getCurrentRotation = () => elementsRef.current[0]?.rotation;

      return React.createElement(PropertiesInspector, {
        ...noopProps,
        selectedElements: elements,
        onPatchElements: handlePatch,
        onPreviewPatchElements: handlePreviewPatch,
      });
    };

    act(() => {
      root.render(React.createElement(Harness));
    });

    const rotationSlider = container.querySelectorAll<HTMLInputElement>('input[type="range"]')[0];
    cloneSpy.mockClear();
    syncSpy.mockClear();

    // Scrub 60 ticks from 1° to 60° (one input frame per tick)
    for (let deg = 1; deg <= 60; deg++) {
      act(() => {
        setRangeValue(rotationSlider, deg);
      });
    }

    expect(api.getCurrentRotation?.()).toBe(60);
    expect(syncSpy).toHaveBeenCalledTimes(0);
    expect(cloneSpy).toHaveBeenCalledTimes(0);

    // Release commits once
    act(() => {
      rotationSlider.dispatchEvent(new Event('pointerup', { bubbles: true }));
    });
    expect(syncSpy).toHaveBeenCalledTimes(1);
    expect(cloneSpy).toHaveBeenCalledTimes(1);
    expect(api.getCurrentRotation?.()).toBe(60);

    // Single Undo reverts directly to pre-drag 0°
    act(() => {
      api.triggerUndo?.();
    });
    expect(api.getCurrentRotation?.()).toBe(0);
  });
});
