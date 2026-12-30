import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  MAX_CHAT_TEXT_LENGTH,
  filterSafeIds,
  filterValidElements,
  isValidCanvasElement,
  sanitizeCursorPayload,
  sanitizeRemotePeer,
} from '../../shared/wsPayloadValidation.mjs';
import { BOARD_TEMPLATES } from '../data/templates';
import { MultiplayerSessionClient, type MultiplayerCallbacks } from '../services/multiplayer';
import { SwimlaneCard } from '../components/canvas/SwimlaneCard';
import { ErrorBoundary } from '../components/ErrorBoundary';
import type { CanvasElement, SwimlaneElement } from '../types/whiteboard';

function makeCallbacks() {
  return {
    onInitRoom: vi.fn(),
    onPeerJoin: vi.fn(),
    onPeerLeave: vi.fn(),
    onRemoteCursor: vi.fn(),
    onElementUpsert: vi.fn(),
    onElementsBatch: vi.fn(),
    onElementDelete: vi.fn(),
    onConnectionChange: vi.fn(),
    onRtcSignal: vi.fn(),
    onHuddleState: vi.fn(),
  } satisfies MultiplayerCallbacks;
}

describe('WebSocket payload validation', () => {
  it('accepts all legitimate elements produced by built-in board templates', () => {
    let totalChecked = 0;
    for (const tpl of BOARD_TEMPLATES) {
      const elements = tpl.buildElements();
      for (const el of elements) {
        totalChecked += 1;
        expect(
          isValidCanvasElement(el),
          `Template "${tpl.id}" produced invalid element id="${el.id}" type="${el.type}"`
        ).toBe(true);
      }
    }
    expect(totalChecked).toBeGreaterThan(0);
  });

  it('rejects malformed swimlane with columns: null and non-string column items', () => {
    const nullColumnsProbe = {
      id: 'dos-probe-1',
      type: 'swimlane',
      x: 0,
      y: 0,
      width: 300,
      height: 200,
      zIndex: 1,
      color: '#6366f1',
      kind: 'kanban',
      title: 'Probe',
      columns: null,
    };
    expect(isValidCanvasElement(nullColumnsProbe)).toBe(false);

    const nonStringCols = {
      ...nullColumnsProbe,
      columns: ['Todo', { bad: true }],
    };
    expect(isValidCanvasElement(nonStringCols)).toBe(false);

    const badRows = {
      ...nullColumnsProbe,
      columns: ['Todo', 'Done'],
      rows: [['ok'], null],
    };
    expect(isValidCanvasElement(badRows)).toBe(false);

    const validSwimlane: SwimlaneElement = {
      id: 'lane-valid-1',
      type: 'swimlane',
      x: 0,
      y: 0,
      width: 400,
      height: 300,
      zIndex: 1,
      color: '#6366f1',
      kind: 'kanban',
      title: 'Sprint',
      columns: ['Todo', 'Doing', 'Done'],
      updatedAt: Date.now(),
    };
    expect(isValidCanvasElement(validSwimlane)).toBe(true);
  });

  it('rejects unsafe keys, unknown types, non-finite coordinates, and malformed type-specific fields', () => {
    const validSticky: CanvasElement = {
      id: 'sticky-1',
      type: 'sticky',
      x: 10,
      y: 20,
      width: 180,
      height: 120,
      zIndex: 1,
      color: '#fde047',
      text: 'Hello',
      updatedAt: Date.now(),
    };

    expect(isValidCanvasElement(validSticky)).toBe(true);
    expect(isValidCanvasElement({ ...validSticky, id: '__proto__' })).toBe(false);
    expect(isValidCanvasElement({ ...validSticky, id: 'constructor' })).toBe(false);
    expect(isValidCanvasElement({ ...validSticky, id: 'prototype' })).toBe(false);
    expect(isValidCanvasElement({ ...validSticky, type: 'evil-type' })).toBe(false);
    expect(isValidCanvasElement({ ...validSticky, x: Number.NaN })).toBe(false);
    expect(isValidCanvasElement({ ...validSticky, y: Number.POSITIVE_INFINITY })).toBe(false);
    expect(isValidCanvasElement({ ...validSticky, text: { nonString: true } })).toBe(false);

    expect(
      isValidCanvasElement({
        id: 'pen-bad',
        type: 'pen',
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        zIndex: 1,
        color: '#000',
        points: [{ x: 'bad', y: 0 }],
        strokeWidth: 2,
      })
    ).toBe(false);

    expect(
      isValidCanvasElement({
        id: 'pen-good',
        type: 'pen',
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        zIndex: 1,
        color: '#000',
        points: [{ x: 1, y: 2, pressure: 0.5 }],
        strokeWidth: 2,
        updatedAt: Date.now(),
      })
    ).toBe(true);
  });

  it('sanitizes cursor payloads: rejects non-string chatText, bounds length, validates viewport/selectedIds, and strips extra keys', () => {
    const rawAttack = {
      type: 'cursor',
      x: 10,
      y: 20,
      name: 'Attacker',
      color: '#ef4444',
      chatText: { probe: 'non-string' },
      selectedIds: ['valid-1', 123, '__proto__', 'valid-2'],
      viewport: { x: 100, y: 200, zoom: 1.5, extra: 'drop-me' },
      injectedKey: 'should-not-exist',
      __proto__: { polluted: true },
    };

    const sanitized = sanitizeCursorPayload(rawAttack, {
      x: 0,
      y: 0,
      name: 'Fallback',
      color: '#6366f1',
    });

    expect(sanitized.x).toBe(10);
    expect(sanitized.y).toBe(20);
    expect(sanitized.chatText).toBeUndefined();
    expect(sanitized.selectedIds).toEqual(['valid-1', 'valid-2']);
    expect(sanitized.viewport).toEqual({ x: 100, y: 200, zoom: 1.5 });
    expect('injectedKey' in sanitized).toBe(false);
    expect('extra' in (sanitized.viewport as unknown as Record<string, unknown>)).toBe(false);

    const longChat = sanitizeCursorPayload({
      x: 5,
      y: 5,
      chatText: 'a'.repeat(500),
      viewport: { x: 0, y: 0, zoom: -1 },
    });
    expect(longChat.chatText?.length).toBe(MAX_CHAT_TEXT_LENGTH);
    expect(longChat.viewport).toBeUndefined();
  });

  it('filters safe IDs and valid elements in batch helpers', () => {
    expect(filterSafeIds(['ok-1', '__proto__', 42, '', 'ok-2'])).toEqual(['ok-1', 'ok-2']);
    const validSticky: CanvasElement = {
      id: 'ok-sticky',
      type: 'sticky',
      x: 0,
      y: 0,
      width: 120,
      height: 120,
      zIndex: 1,
      color: '#fde047',
      text: 'Hi',
      updatedAt: 1,
    };
    const filtered = filterValidElements([
      validSticky,
      { id: 'bad-lane', type: 'swimlane', x: 0, y: 0, width: 100, height: 100, zIndex: 1, color: '#000', kind: 'kanban', title: 'Bad', columns: null },
      null,
    ]);
    expect(filtered).toEqual([validSticky]);
  });

  it('sanitizes remote peer payloads and drops invalid peerId', () => {
    expect(sanitizeRemotePeer({ peerId: '__proto__', x: 0, y: 0 })).toBeNull();
    const peer = sanitizeRemotePeer({
      peerId: 'peer-2',
      name: 'Alice',
      color: '#10b981',
      x: 50,
      y: 60,
      chatText: { evil: true },
      arbitraryExtra: 'nope',
    });
    expect(peer).not.toBeNull();
    expect(peer?.chatText).toBeUndefined();
    expect('arbitraryExtra' in (peer as unknown as Record<string, unknown>)).toBe(false);
  });
});

describe('MultiplayerSessionClient incoming payload filtering', () => {
  it('filters malformed elements and peer fields before invoking callbacks', () => {
    const callbacks = makeCallbacks();
    const client = new MultiplayerSessionClient(
      'room-test',
      { peerId: 'self-1', name: 'Self', color: '#6366f1' },
      callbacks
    );
    const invoke = (msg: unknown) =>
      (client as unknown as { handleMessage: (m: unknown) => void }).handleMessage(msg);

    const validSticky: CanvasElement = {
      id: 'sticky-ok',
      type: 'sticky',
      x: 10,
      y: 10,
      width: 150,
      height: 100,
      zIndex: 1,
      color: '#fde047',
      text: 'Valid',
      updatedAt: 1,
    };
    const badSwimlane = {
      id: 'dos-probe-1',
      type: 'swimlane',
      x: 0,
      y: 0,
      width: 300,
      height: 200,
      zIndex: 1,
      color: '#6366f1',
      kind: 'kanban',
      title: 'Probe',
      columns: null,
    };

    invoke({
      type: 'room-init',
      roomId: 'room-test',
      elements: [validSticky, badSwimlane],
      peers: [{ peerId: 'peer-2', name: 'Bob', color: '#f43f5e', x: 5, y: 6, chatText: { probe: 1 } }],
    });
    expect(callbacks.onInitRoom).toHaveBeenCalledTimes(1);
    const [initEls, initPeers] = callbacks.onInitRoom.mock.calls[0];
    expect(initEls).toEqual([validSticky]);
    expect(initPeers).toHaveLength(1);
    expect(initPeers[0].chatText).toBeUndefined();

    invoke({ type: 'element-upsert', peerId: 'peer-2', element: badSwimlane });
    expect(callbacks.onElementUpsert).not.toHaveBeenCalled();

    invoke({ type: 'elements-batch', peerId: 'peer-2', elements: [badSwimlane], replaceAll: true });
    expect(callbacks.onElementsBatch).not.toHaveBeenCalled();

    invoke({
      type: 'cursor',
      peerId: 'peer-2',
      name: 'Bob',
      color: '#f43f5e',
      x: 10,
      y: 10,
      chatText: { probe: 'non-string' },
      extraKey: 'injected',
    });
    expect(callbacks.onRemoteCursor).toHaveBeenCalledTimes(1);
    const [cursorPeer] = callbacks.onRemoteCursor.mock.calls[0];
    expect(cursorPeer.chatText).toBeUndefined();
    expect('extraKey' in cursorPeer).toBe(false);
  });
});

describe('Defensive renderers and ErrorBoundary', () => {
  it('renders SwimlaneCard safely even if element.columns is null', () => {
    const brokenLane = {
      id: 'broken-lane',
      type: 'swimlane',
      kind: 'kanban',
      title: 'Broken',
      columns: null,
      x: 0,
      y: 0,
      width: 300,
      height: 200,
      color: '#6366f1',
      zIndex: 1,
      updatedAt: 1,
    } as unknown as SwimlaneElement;

    const html = renderToStaticMarkup(
      React.createElement(SwimlaneCard, {
        element: brokenLane,
        darkMode: false,
        onChange: () => {},
        onAddKanbanCard: () => {},
        onReflowCards: () => {},
        onExportCsv: () => {},
      })
    );
    expect(html).toContain('Todo');
    expect(html).toContain('Doing');
    expect(html).toContain('Done');
  });

  it('derives error state in ErrorBoundary on child render exception', () => {
    const nextState = ErrorBoundary.getDerivedStateFromError(new Error('Boom'));
    expect(nextState).toEqual({ hasError: true, errorMessage: 'Boom' });
  });
});
