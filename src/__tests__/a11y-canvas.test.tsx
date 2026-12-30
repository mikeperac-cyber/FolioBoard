import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LayersOutlinePanel } from '../components/inspector/LayersOutlinePanel';
import { PropertiesInspector } from '../components/inspector/PropertiesInspector';
import { MinimapAndHud } from '../components/canvas/MinimapAndHud';
import { CanvasContextMenu } from '../components/canvas/CanvasContextMenu';
import { SettingsDrawer } from '../components/modals/SettingsDrawer';
import { CanvasStage } from '../components/canvas/CanvasStage';
import { DEFAULT_FEATURE_SETTINGS, FEATURE_TOGGLES } from '../data/settingsRegistry';
import { DEFAULT_CUSTOMIZATION_CONFIG } from '../services/studioCustomization';
import { createInitialAIVault } from '../data/aiProviders';
import type {
  CameraBookmark,
  CanvasElement,
  ConnectorElement,
  StickyElement,
} from '../types/whiteboard';

// Enable React 19 act environment for jsdom
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

function makeSticky(id: string, x: number, y: number, text = id): StickyElement {
  return {
    id,
    type: 'sticky',
    x,
    y,
    width: 200,
    height: 150,
    color: '#fde047',
    text,
    zIndex: 1,
    updatedAt: 100,
  };
}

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
});

describe('WCAG 2.2 Keyboard & Single-Pointer Accessibility', () => {
  it('LayersOutlinePanel renders semantic sibling buttons with no nested buttons and supports Shift+Click', () => {
    const els: CanvasElement[] = [
      makeSticky('s1', 0, 0, 'Alpha Note'),
      makeSticky('s2', 300, 0, 'Beta Note'),
    ];
    const bookmarks: CameraBookmark[] = [
      { id: 'bm-1', name: 'Overview', viewport: { x: 0, y: 0, zoom: 1 }, createdAt: 1 },
    ];
    const onSelectAndFocus = vi.fn();
    const onToggleLock = vi.fn();
    const onJumpBookmark = vi.fn();
    const onDeleteBookmark = vi.fn();

    act(() => {
      root.render(
        <LayersOutlinePanel
          open
          darkMode={false}
          elements={els}
          selectedIds={['s1']}
          bookmarks={bookmarks}
          onClose={vi.fn()}
          onSelectAndFocus={onSelectAndFocus}
          onToggleLock={onToggleLock}
          onAddBookmark={vi.fn()}
          onJumpBookmark={onJumpBookmark}
          onDeleteBookmark={onDeleteBookmark}
        />
      );
    });

    // No nested <button> inside <button>
    expect(container.querySelectorAll('button button').length).toBe(0);

    const betaBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Select Beta Note (sticky)"]'
    );
    expect(betaBtn).not.toBeNull();
    act(() => {
      betaBtn!.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
    });
    expect(onSelectAndFocus).toHaveBeenCalledWith(els[1], true);

    // Switch to bookmarks tab and verify semantic bookmark button
    const bookmarksTab = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Bookmarks')
    );
    act(() => {
      bookmarksTab!.click();
    });
    expect(container.querySelectorAll('button button').length).toBe(0);
    const bmBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Jump to camera bookmark Overview"]'
    );
    expect(bmBtn).not.toBeNull();
    act(() => {
      bmBtn!.click();
    });
    expect(onJumpBookmark).toHaveBeenCalledWith(bookmarks[0]);
  });

  it('PropertiesInspector renders multi-element move, resize, and rotate controls that commit via onPatchElements', () => {
    const s1 = makeSticky('s1', 100, 100, 'One');
    const s2 = makeSticky('s2', 400, 200, 'Two');
    const onPatchElements = vi.fn();

    act(() => {
      root.render(
        <PropertiesInspector
          selectedElements={[s1, s2]}
          darkMode={false}
          copiedStyle={null}
          onPatchElements={onPatchElements}
          onAlign={vi.fn()}
          onDistribute={vi.fn()}
          onMatchSize={vi.fn()}
          onTidyGrid={vi.fn()}
          onGroup={vi.fn()}
          onUngroup={vi.fn()}
          onToggleLock={vi.fn()}
          onReorderZ={vi.fn()}
          onCopyStyle={vi.fn()}
          onPasteStyle={vi.fn()}
        />
      );
    });

    const moveRight = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Move selection right by 16px"]'
    );
    expect(moveRight).not.toBeNull();
    act(() => {
      moveRight!.click();
    });
    expect(onPatchElements).toHaveBeenCalledTimes(1);
    const [ids, patchFn] = onPatchElements.mock.calls[0];
    expect(ids).toEqual(['s1', 's2']);
    expect(typeof patchFn).toBe('function');
    expect(patchFn(s1)).toEqual({ x: 116 });
    expect(patchFn(s2)).toEqual({ x: 416 });

    const incWidth = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Increase width by 16px"]'
    );
    expect(incWidth).not.toBeNull();
    act(() => {
      incWidth!.click();
    });
    const [, widthPatchFn] = onPatchElements.mock.calls[1];
    expect(widthPatchFn(s1)).toEqual({ width: 216 });

    const rotCw = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Rotate selection clockwise by 15 degrees"]'
    );
    expect(rotCw).not.toBeNull();
    act(() => {
      rotCw!.click();
    });
    const [, rotPatchFn] = onPatchElements.mock.calls[2];
    expect(rotPatchFn(s1)).toEqual({ rotation: 15 });
  });

  it('MinimapAndHud exposes single-pointer 4-way pan controls and minimap toggle', () => {
    const onJumpToWorld = vi.fn();
    act(() => {
      root.render(
        <MinimapAndHud
          elements={[makeSticky('s1', 100, 100)]}
          renderedCount={1}
          viewport={{ x: 0, y: 0, zoom: 1 }}
          onJumpToWorld={onJumpToWorld}
          onFitBoard={vi.fn()}
          showMinimap
          showFps={false}
          darkMode={false}
          glassmorphism
        />
      );
    });

    const directions = [
      'Pan canvas left',
      'Pan canvas up',
      'Pan canvas down',
      'Pan canvas right',
    ];
    for (const label of directions) {
      const btn = container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
      expect(btn).not.toBeNull();
      act(() => {
        btn!.click();
      });
    }
    expect(onJumpToWorld).toHaveBeenCalledTimes(4);
    expect(
      container.querySelector<HTMLButtonElement>('button[aria-label="Show minimap"]')
    ).not.toBeNull();
  });

  it('CanvasContextMenu exposes Connect to element action for a single connectable selection', () => {
    const onStartConnect = vi.fn();
    const onClose = vi.fn();
    act(() => {
      root.render(
        <CanvasContextMenu
          open
          screenX={120}
          screenY={120}
          darkMode={false}
          selectedCount={1}
          hasGroup={false}
          hasLocked={false}
          hasCopiedStyle={false}
          onClose={onClose}
          onDuplicate={vi.fn()}
          onCopyStyle={vi.fn()}
          onPasteStyle={vi.fn()}
          onGroup={vi.fn()}
          onUngroup={vi.fn()}
          onToggleLock={vi.fn()}
          onBringFront={vi.fn()}
          onSendBack={vi.fn()}
          onAddBookmark={vi.fn()}
          onDelete={vi.fn()}
          canConnectFromSelected
          onStartConnect={onStartConnect}
        />
      );
    });

    const connectBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Connect to element')
    );
    expect(connectBtn).toBeDefined();
    act(() => {
      connectBtn!.click();
    });
    expect(onStartConnect).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('SettingsDrawer exposes singleKeyShortcuts as a role="switch" toggle', () => {
    expect(FEATURE_TOGGLES.some((f) => f.key === 'singleKeyShortcuts')).toBe(true);
    expect(DEFAULT_FEATURE_SETTINGS.singleKeyShortcuts).toBe(true);

    const onToggleSetting = vi.fn();
    act(() => {
      root.render(
        <SettingsDrawer
          open
          onClose={vi.fn()}
          settings={DEFAULT_FEATURE_SETTINGS}
          onToggleSetting={onToggleSetting}
          onApplyPreset={vi.fn()}
        />
      );
    });

    const sw = container.querySelector<HTMLButtonElement>(
      'button[role="switch"][aria-label="Single-Key Tool Shortcuts"]'
    );
    expect(sw).not.toBeNull();
    expect(sw!.getAttribute('aria-checked')).toBe('true');
    act(() => {
      sw!.click();
    });
    expect(onToggleSetting).toHaveBeenCalledWith('singleKeyShortcuts');
  });

  it('CanvasStage supports roving tabIndex, focusable handles/ports, keyboard resize/rotate, tool placement, and two-step connect', () => {
    const s1 = makeSticky('s1', 100, 100, 'Start Node');
    const s2 = makeSticky('s2', 420, 100, 'End Node');
    const conn: ConnectorElement = {
      id: 'c1',
      type: 'connector',
      fromId: 's1',
      toId: 's2',
      x: 300,
      y: 175,
      width: 120,
      height: 10,
      color: '#6366f1',
      zIndex: 2,
      updatedAt: 100,
    };

    const onCommitElements = vi.fn();
    const onSelectIds = vi.fn();
    const onStartConnect = vi.fn();
    const onCancelConnect = vi.fn();

    const baseProps = {
      elements: [s1, s2, conn] as CanvasElement[],
      selectedIds: ['s1'],
      onSelectIds,
      activeTool: 'select' as const,
      onSelectTool: vi.fn(),
      activeColor: '#6366f1',
      onSelectColor: vi.fn(),
      activeStampKind: 'approved' as const,
      strokeWidth: 2,
      shapeFilled: true,
      viewport: { x: 0, y: 0, zoom: 1 },
      onViewportChange: vi.fn(),
      settings: { ...DEFAULT_FEATURE_SETTINGS, viewportCulling: false },
      customization: DEFAULT_CUSTOMIZATION_CONFIG,
      profile: { peerId: 'me', name: 'Tester', color: '#6366f1' },
      peers: [],
      cursorChatText: '',
      isTypingCursorChat: false,
      onChangeCursorChat: vi.fn(),
      onCloseCursorChat: vi.fn(),
      onPointerWorldMove: vi.fn(),
      onCommitElements,
      onLiveMutateElements: vi.fn(),
      onDeleteIds: vi.fn(),
      onSampleStyle: vi.fn(),
      onOpenContextMenu: vi.fn(),
      onAIBranchElement: vi.fn(),
      onAISketchToUIElement: vi.fn(),
      onDecompileImage: vi.fn(),
      onRunAgentChain: vi.fn(),
      onDropFiles: vi.fn(),
      onNotify: vi.fn(),
      activeProviderId: 'openai' as const,
      aiVault: createInitialAIVault(),
      authSession: null,
      onChangeActiveProvider: vi.fn(),
      onUpdateProviderConfig: vi.fn(),
      onOpenAIModal: vi.fn(),
      onSpawnStickyCluster: vi.fn(),
      onSpawnArtboardFrame: vi.fn(),
      onRenderedCountChange: vi.fn(),
      onStartConnect,
      onCancelConnect,
    };

    act(() => {
      root.render(<CanvasStage {...baseProps} />);
    });

    // Roving tabIndex: s1 has tabIndex 0, s2 and c1 have tabIndex -1
    const elS1 = container.querySelector<HTMLElement>('[data-element-id="s1"]');
    const elS2 = container.querySelector<HTMLElement>('[data-element-id="s2"]');
    const elC1 = container.querySelector<SVGElement>('[data-element-id="c1"]');
    expect(elS1?.getAttribute('tabindex')).toBe('0');
    expect(elS2?.getAttribute('tabindex')).toBe('-1');
    expect(elC1?.getAttribute('tabindex')).toBe('-1');
    expect(elS1?.getAttribute('aria-label')).toContain('Start Node');
    expect(elC1?.getAttribute('aria-label')).toContain('Connector from');

    // Focusable resize handles (8) & rotation handle (1) & ports (4) on selected s1
    const resizeButtons = elS1!.querySelectorAll('button[aria-label^="Resize "]');
    expect(resizeButtons.length).toBe(8);
    const rotateBtn = elS1!.querySelector<HTMLButtonElement>('button[aria-label^="Rotate "]');
    expect(rotateBtn).not.toBeNull();
    const portBtns = elS1!.querySelectorAll('button[aria-label^="Connect from "]');
    expect(portBtns.length).toBe(4);

    // Keyboard step resize on right-edge handle
    const rightHandle = elS1!.querySelector<HTMLButtonElement>(
      'button[aria-label^="Resize right edge"]'
    );
    act(() => {
      rightHandle!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
      );
    });
    expect(onCommitElements).toHaveBeenCalledTimes(1);
    const resizedS1 = onCommitElements.mock.calls[0][0].find((e: CanvasElement) => e.id === 's1');
    expect(resizedS1.width).toBe(208);

    // Keyboard step rotate on rotation handle (Shift+ArrowRight = +15°)
    act(() => {
      rotateBtn!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true })
      );
    });
    expect(onCommitElements).toHaveBeenCalledTimes(2);
    const rotatedS1 = onCommitElements.mock.calls[1][0].find((e: CanvasElement) => e.id === 's1');
    expect(rotatedS1.rotation).toBe(15);

    // Keyboard tool placement: Enter on stage with activeTool='sticky' inserts sticky at viewport center
    onCommitElements.mockClear();
    act(() => {
      root.render(<CanvasStage {...baseProps} activeTool="sticky" selectedIds={[]} />);
    });
    const stage = container.querySelector<HTMLDivElement>('[data-canvas-stage="true"]');
    act(() => {
      stage!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(onCommitElements).toHaveBeenCalledTimes(1);
    const placedList: CanvasElement[] = onCommitElements.mock.calls[0][0];
    expect(placedList.length).toBe(4);
    expect(placedList[3].type).toBe('sticky');

    // Two-step keyboard connect: with pendingConnect from s1, pressing Enter on s2 (with no existing connector) creates connector
    onCommitElements.mockClear();
    act(() => {
      root.render(
        <CanvasStage
          {...baseProps}
          elements={[s1, s2]}
          pendingConnect={{ fromId: 's1', fromPort: 'right' }}
        />
      );
    });
    const targetS2 = container.querySelector<HTMLElement>('[data-element-id="s2"]');
    act(() => {
      targetS2!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(onCommitElements).toHaveBeenCalledTimes(1);
    const afterConnect: CanvasElement[] = onCommitElements.mock.calls[0][0];
    const createdConn = afterConnect.find((e) => e.type === 'connector') as ConnectorElement;
    expect(createdConn).toBeDefined();
    expect(createdConn.fromId).toBe('s1');
    expect(createdConn.toId).toBe('s2');
    expect(onCancelConnect).toHaveBeenCalledTimes(1);
  });
});
