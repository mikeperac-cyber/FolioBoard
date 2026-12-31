import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomizationStudioModal } from '../components/inspector/CustomizationStudioModal';
import { AIProvidersModal } from '../components/modals/AIProvidersModal';
import { LayersOutlinePanel } from '../components/inspector/LayersOutlinePanel';
import { ExportModal } from '../components/modals/ExportModal';
import { CommandPaletteModal } from '../components/modals/CommandPaletteModal';
import { WorkspaceDrawer } from '../components/modals/WorkspaceDrawer';
import { PrototypePlayerModal } from '../components/modals/PrototypePlayerModal';
import { MindMapNodeCard } from '../components/canvas/MindMapNodeCard';
import { DEFAULT_CUSTOMIZATION_CONFIG } from '../services/studioCustomization';
import { createInitialAIVault } from '../data/aiProviders';
import type {
  CameraBookmark,
  CanvasElement,
  ConnectorElement,
  FrameElement,
  MindMapNodeElement,
  ShapeElement,
  UIPreviewElement,
  WorkspaceBoardMeta,
} from '../types/whiteboard';
import type { CommandPaletteItem } from '../services/commandAndSearch';

// Enable React 19 act() environment flag for jsdom
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

function render(ui: React.ReactElement) {
  act(() => {
    root.render(ui);
  });
}

function keyDown(el: Element, key: string) {
  act(() => {
    el.dispatchEvent(
      new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
      })
    );
  });
}

function click(el: Element) {
  act(() => {
    el.dispatchEvent(
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
      })
    );
  });
}

function assertNoNestedButtons(rootEl: Element) {
  const nested = rootEl.querySelectorAll('button button');
  expect(nested.length).toBe(0);
}

const REQUIRED_FOCUS_REVEAL_CLASSES = [
  'focus-reveal',
  'opacity-0',
  'group-hover:opacity-100',
  'group-focus-within:opacity-100',
  'focus-within:opacity-100',
  'focus-visible:opacity-100',
];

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

describe('Shared React accessibility hooks, primitives, and focus-reveal classes', () => {
  it('1. CustomizationStudioModal exposes ARIA tablist/tab/tabpanel semantics and roving arrow/Home/End navigation', () => {
    render(
      <CustomizationStudioModal
        open={true}
        darkMode={false}
        onClose={vi.fn()}
        config={DEFAULT_CUSTOMIZATION_CONFIG}
        onChangeConfig={vi.fn()}
        onSyncDarkMode={vi.fn()}
      />
    );

    const tablist = container.querySelector('[role="tablist"]');
    expect(tablist).not.toBeNull();

    const tabs = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    expect(tabs.length).toBe(4);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(tabs[0].tabIndex).toBe(0);
    expect(tabs[1].getAttribute('aria-selected')).toBe('false');
    expect(tabs[1].tabIndex).toBe(-1);

    const initialPanel = container.querySelector('[role="tabpanel"]');
    expect(initialPanel).not.toBeNull();
    expect(initialPanel?.getAttribute('aria-labelledby')).toBe(tabs[0].id);
    expect(tabs[0].getAttribute('aria-controls')).toBe(initialPanel?.id);

    // ArrowRight -> tab 1 (Grid & Rulers)
    act(() => {
      tabs[0].focus();
    });
    keyDown(tabs[0], 'ArrowRight');
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(tabs[1].tabIndex).toBe(0);
    expect(tabs[0].tabIndex).toBe(-1);
    expect(document.activeElement).toBe(tabs[1]);

    const gridPanel = container.querySelector('[role="tabpanel"]');
    expect(gridPanel?.getAttribute('aria-labelledby')).toBe(tabs[1].id);
    expect(tabs[1].getAttribute('aria-controls')).toBe(gridPanel?.id);

    // End -> last tab (Brand Palettes)
    keyDown(tabs[1], 'End');
    expect(tabs[3].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[3]);

    // ArrowRight wraps to first tab
    keyDown(tabs[3], 'ArrowRight');
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[0]);

    // ArrowLeft wraps to last tab
    keyDown(tabs[0], 'ArrowLeft');
    expect(tabs[3].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[3]);

    // Home -> first tab
    keyDown(tabs[3], 'Home');
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[0]);
  });

  it('2. AIProvidersModal exposes ARIA tabs and keyboard navigation between Sign-In and Key Vault', () => {
    render(
      <AIProvidersModal
        open={true}
        onClose={vi.fn()}
        vault={createInitialAIVault()}
        activeProviderId="openai"
        onSelectActiveProvider={vi.fn()}
        onUpdateProviderConfig={vi.fn()}
        authSession={null}
        onChangeAuthSession={vi.fn()}
        defaultUserName="Tester"
        onSpawnAIStickies={vi.fn()}
        darkMode={false}
        reducedMotion={true}
      />
    );

    const tablist = container.querySelector('[role="tablist"]');
    expect(tablist).not.toBeNull();
    const tabs = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    expect(tabs.length).toBe(2);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(tabs[0].tabIndex).toBe(0);
    expect(tabs[1].tabIndex).toBe(-1);

    const panel0 = container.querySelector('[role="tabpanel"]');
    expect(panel0?.getAttribute('aria-labelledby')).toBe(tabs[0].id);
    expect(tabs[0].getAttribute('aria-controls')).toBe(panel0?.id);

    act(() => {
      tabs[0].focus();
    });
    keyDown(tabs[0], 'ArrowRight');
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[1]);

    const panel1 = container.querySelector('[role="tabpanel"]');
    expect(panel1?.getAttribute('aria-labelledby')).toBe(tabs[1].id);
    expect(tabs[1].getAttribute('aria-controls')).toBe(panel1?.id);

    keyDown(tabs[1], 'Home');
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[0]);
  });

  it('3. LayersOutlinePanel exposes ARIA tabs and AccessibleActionRow bookmark rows without nested buttons', () => {
    const onJumpBookmark = vi.fn();
    const onDeleteBookmark = vi.fn();
    const bookmarks: CameraBookmark[] = [
      { id: 'bm-1', name: 'Hero Section', viewport: { x: 100, y: 200, zoom: 1 }, createdAt: 1 },
    ];

    render(
      <LayersOutlinePanel
        open={true}
        darkMode={false}
        elements={[]}
        selectedIds={[]}
        bookmarks={bookmarks}
        onClose={vi.fn()}
        onSelectAndFocus={vi.fn()}
        onToggleLock={vi.fn()}
        onAddBookmark={vi.fn()}
        onJumpBookmark={onJumpBookmark}
        onDeleteBookmark={onDeleteBookmark}
      />
    );

    const tablist = container.querySelector('[role="tablist"]');
    expect(tablist).not.toBeNull();
    const tabs = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    expect(tabs.length).toBe(2);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    // Switch to Bookmarks tab via ArrowRight
    act(() => {
      tabs[0].focus();
    });
    keyDown(tabs[0], 'ArrowRight');
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[1]);

    const panel = container.querySelector('[role="tabpanel"]');
    expect(panel?.getAttribute('aria-labelledby')).toBe(tabs[1].id);
    expect(tabs[1].getAttribute('aria-controls')).toBe(panel?.id);

    // Bookmark row uses sibling native buttons, never nested buttons
    assertNoNestedButtons(container);

    const buttons = Array.from(panel!.querySelectorAll<HTMLButtonElement>('button[type="button"]'));
    const primaryBookmarkBtn = buttons.find((b) => b.textContent?.includes('Hero Section'));
    const deleteBookmarkBtn = buttons.find((b) => b.getAttribute('aria-label') === 'Delete bookmark Hero Section');
    expect(primaryBookmarkBtn).toBeDefined();
    expect(deleteBookmarkBtn).toBeDefined();

    click(primaryBookmarkBtn!);
    expect(onJumpBookmark).toHaveBeenCalledTimes(1);
    expect(onJumpBookmark).toHaveBeenCalledWith(bookmarks[0]);
    expect(onDeleteBookmark).not.toHaveBeenCalled();

    click(deleteBookmarkBtn!);
    expect(onDeleteBookmark).not.toHaveBeenCalled();
    expect(deleteBookmarkBtn!.getAttribute('aria-label')).toBe(
      'Confirm delete bookmark Hero Section'
    );
    click(deleteBookmarkBtn!);
    expect(onDeleteBookmark).toHaveBeenCalledTimes(1);
    expect(onDeleteBookmark).toHaveBeenCalledWith('bm-1');
    expect(onJumpBookmark).toHaveBeenCalledTimes(1);
  });

  it('4. ExportModal renders generated code file tabs with AccessibleTabs ARIA semantics and arrow navigation', () => {
    render(
      <ExportModal
        open={true}
        onClose={vi.fn()}
        boardTitle="Design System"
        elements={[]}
        darkMode={false}
        reducedMotion={true}
        onImportAtelierBoard={vi.fn()}
        onNotify={vi.fn()}
      />
    );

    const tablist = container.querySelector('[role="tablist"]');
    expect(tablist).not.toBeNull();

    const tabs = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    expect(tabs.length).toBeGreaterThan(1);

    const activeIndex = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
    expect(activeIndex).toBeGreaterThanOrEqual(0);
    expect(tabs[activeIndex].tabIndex).toBe(0);

    const panel = container.querySelector('[role="tabpanel"]');
    expect(panel).not.toBeNull();
    expect(panel?.getAttribute('aria-labelledby')).toBe(tabs[activeIndex].id);
    expect(tabs[activeIndex].getAttribute('aria-controls')).toBe(panel?.id);

    act(() => {
      tabs[activeIndex].focus();
    });
    keyDown(tabs[activeIndex], 'End');
    const lastTab = tabs[tabs.length - 1];
    expect(lastTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(lastTab);

    const updatedPanel = container.querySelector('[role="tabpanel"]');
    expect(updatedPanel?.getAttribute('aria-labelledby')).toBe(lastTab.id);
    expect(lastTab.getAttribute('aria-controls')).toBe(updatedPanel?.id);
  });

  it('5. CommandPaletteModal exposes combobox/listbox/option ARIA semantics, Home/End, and scrollIntoView', () => {
    const runFirst = vi.fn();
    const runSecond = vi.fn();
    const runThird = vi.fn();
    const onClose = vi.fn();

    const scrollSpy = vi.fn();
    HTMLElement.prototype.scrollIntoView = scrollSpy;

    const commands: CommandPaletteItem[] = [
      { id: 'cmd-1', label: 'Select Tool', category: 'Tools', shortcut: 'V', run: runFirst },
      { id: 'cmd-2', label: 'Grid Settings', category: 'View', shortcut: 'G', run: runSecond },
      { id: 'cmd-3', label: 'Export SVG', category: 'Export', shortcut: 'E', run: runThird },
    ];

    render(
      <CommandPaletteModal
        open={true}
        darkMode={false}
        commands={commands}
        onClose={onClose}
      />
    );

    const combobox = container.querySelector<HTMLInputElement>('input[role="combobox"]');
    const listbox = container.querySelector<HTMLElement>('[role="listbox"]');
    const options = Array.from(container.querySelectorAll<HTMLElement>('[role="option"]'));

    expect(combobox).not.toBeNull();
    expect(listbox).not.toBeNull();
    expect(options.length).toBe(3);

    expect(combobox?.getAttribute('aria-expanded')).toBe('true');
    expect(combobox?.getAttribute('aria-controls')).toBe(listbox?.id);
    expect(combobox?.getAttribute('aria-autocomplete')).toBe('list');
    expect(combobox?.getAttribute('aria-activedescendant')).toBe(options[0].id);

    options.forEach((opt, idx) => {
      expect(opt.id).toBeTruthy();
      expect(opt.tabIndex).toBe(-1);
      expect(opt.getAttribute('aria-selected')).toBe(idx === 0 ? 'true' : 'false');
    });

    act(() => {
      combobox!.focus();
    });

    // ArrowDown moves active descendant to option 1 while keeping focus on combobox
    keyDown(combobox!, 'ArrowDown');
    expect(document.activeElement).toBe(combobox);
    expect(combobox?.getAttribute('aria-activedescendant')).toBe(options[1].id);
    expect(options[1].getAttribute('aria-selected')).toBe('true');
    expect(options[0].getAttribute('aria-selected')).toBe('false');
    expect(scrollSpy).toHaveBeenCalledWith({ block: 'nearest' });

    // End moves to last option
    keyDown(combobox!, 'End');
    expect(combobox?.getAttribute('aria-activedescendant')).toBe(options[2].id);
    expect(options[2].getAttribute('aria-selected')).toBe('true');

    // Home moves back to first option
    keyDown(combobox!, 'Home');
    expect(combobox?.getAttribute('aria-activedescendant')).toBe(options[0].id);
    expect(options[0].getAttribute('aria-selected')).toBe('true');

    // ArrowDown + Enter executes second command
    keyDown(combobox!, 'ArrowDown');
    keyDown(combobox!, 'Enter');
    expect(runSecond).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('6. WorkspaceDrawer uses AccessibleActionRow for board cards and focus-reveal classes on Delete Board button', () => {
    const onSelectBoard = vi.fn();
    const onDeleteBoard = vi.fn();
    const boards: WorkspaceBoardMeta[] = [
      {
        id: 'b-1',
        title: 'Product Roadmap',
        roomId: 'room-1',
        folderId: null,
        updatedAt: 1,
        elementCount: 4,
        accentColor: '#6366f1',
        snapshots: [],
      },
      {
        id: 'b-2',
        title: 'Design Critique',
        roomId: 'room-2',
        folderId: null,
        updatedAt: 2,
        elementCount: 8,
        accentColor: '#10b981',
        snapshots: [],
      },
    ];

    render(
      <WorkspaceDrawer
        open={true}
        darkMode={false}
        activeBoardId="b-1"
        folders={[]}
        boards={boards}
        currentElements={[]}
        authorName="Alex"
        onClose={vi.fn()}
        onSelectBoard={onSelectBoard}
        onCreateBoard={vi.fn()}
        onCreateFolder={vi.fn()}
        onDeleteBoard={onDeleteBoard}
        onSaveSnapshot={vi.fn()}
        onRestoreSnapshot={vi.fn()}
      />
    );

    assertNoNestedButtons(container);

    const primaryButtons = Array.from(
      container.querySelectorAll<HTMLButtonElement>('button[type="button"]')
    );
    const roadmapBtn = primaryButtons.find((b) => b.textContent?.includes('Product Roadmap'));
    const deleteRoadmapBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Delete board Product Roadmap"]'
    );

    expect(roadmapBtn).toBeDefined();
    expect(roadmapBtn?.getAttribute('aria-current')).toBe('true');
    expect(deleteRoadmapBtn).not.toBeNull();

    for (const cls of REQUIRED_FOCUS_REVEAL_CLASSES) {
      expect(deleteRoadmapBtn!.classList.contains(cls)).toBe(true);
    }

    click(roadmapBtn!);
    expect(onSelectBoard).toHaveBeenCalledTimes(1);
    expect(onSelectBoard).toHaveBeenCalledWith(boards[0]);
    expect(onDeleteBoard).not.toHaveBeenCalled();

    click(deleteRoadmapBtn!);
    expect(onDeleteBoard).not.toHaveBeenCalled();
    const confirmDialog = document.querySelector('[role="alertdialog"]');
    expect(confirmDialog).not.toBeNull();
    const confirmDeleteBtn = Array.from(confirmDialog!.querySelectorAll('button')).find(
      (b) => b.textContent === 'Delete Board'
    );
    expect(confirmDeleteBtn).toBeDefined();
    click(confirmDeleteBtn!);
    expect(onDeleteBoard).toHaveBeenCalledTimes(1);
    expect(onDeleteBoard).toHaveBeenCalledWith('b-1');
    expect(onSelectBoard).toHaveBeenCalledTimes(1);
  });

  it('7. PrototypePlayerModal renders native button for non-ui-preview screens with hotspot strip outside the button', () => {
    const screen1: ShapeElement = {
      id: 'screen-1',
      type: 'shape',
      shape: 'rect',
      x: 0,
      y: 0,
      width: 240,
      height: 160,
      color: '#6366f1',
      text: 'Landing Screen',
      zIndex: 1,
      updatedAt: 1,
    };
    const screen2: FrameElement = {
      id: 'screen-2',
      type: 'frame',
      title: 'Checkout Screen',
      x: 400,
      y: 0,
      width: 320,
      height: 220,
      color: '#10b981',
      slideOrder: 1,
      zIndex: 2,
      updatedAt: 1,
    };
    const wire: ConnectorElement = {
      id: 'conn-1',
      type: 'connector',
      x: 0,
      y: 0,
      width: 100,
      height: 10,
      color: '#6366f1',
      fromId: 'screen-1',
      toId: 'screen-2',
      label: 'Proceed',
      hotspotTrigger: 'click',
      zIndex: 3,
      updatedAt: 1,
    };

    const elements: CanvasElement[] = [screen1, screen2, wire];

    render(
      <PrototypePlayerModal
        open={true}
        darkMode={true}
        boardTitle="Checkout Flow"
        elements={elements}
        onClose={vi.fn()}
      />
    );

    assertNoNestedButtons(container);

    const screenButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Advance from Landing Screen"]'
    );
    expect(screenButton).not.toBeNull();
    expect(screenButton?.type).toBe('button');

    // Hotspot button must be outside the screen button
    const hotspotButton = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.includes('Proceed')
    );
    expect(hotspotButton).toBeDefined();
    expect(screenButton!.contains(hotspotButton!)).toBe(false);

    // Activating the native screen button advances to Checkout Screen (Step 2)
    click(screenButton!);
    const screenSelect = container.querySelector<HTMLSelectElement>('select');
    expect(screenSelect?.value).toBe('screen-2');
    expect(container.textContent).toContain('Step 2');

    // Frame screen also renders a native advance button with hotspots outside
    render(
      <PrototypePlayerModal
        key="frame-flow"
        open={true}
        darkMode={true}
        boardTitle="Frame Flow"
        elements={[screen2]}
        onClose={vi.fn()}
      />
    );
    assertNoNestedButtons(container);
    const frameScreenButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Advance from Checkout Screen"]'
    );
    expect(frameScreenButton).not.toBeNull();
    expect(frameScreenButton?.type).toBe('button');
  });

  it('7b. PrototypePlayerModal does not wrap ui-preview screen in an outer advance button', () => {
    const uiScreen: UIPreviewElement = {
      id: 'ui-1',
      type: 'ui-preview',
      title: 'Signup Card',
      x: 0,
      y: 0,
      width: 320,
      height: 240,
      color: '#6366f1',
      variant: 'onboarding',
      headline: 'Welcome',
      subheadline: 'Get started fast',
      primaryCta: 'Continue',
      secondaryCta: 'Cancel',
      codeSnippet: '<button>Continue</button>',
      zIndex: 1,
      updatedAt: 1,
    };

    render(
      <PrototypePlayerModal
        open={true}
        darkMode={true}
        boardTitle="UI Flow"
        elements={[uiScreen]}
        onClose={vi.fn()}
      />
    );

    assertNoNestedButtons(container);
    const advanceBtn = container.querySelector('button[aria-label^="Advance from"]');
    expect(advanceBtn).toBeNull();
  });

  it('8. MindMapNodeCard applies focus-reveal classes to its branch action bar', () => {
    const node: MindMapNodeElement = {
      id: 'mm-1',
      type: 'mindmap',
      x: 0,
      y: 0,
      width: 180,
      height: 52,
      color: '#6366f1',
      text: 'Central Idea',
      level: 0,
      zIndex: 1,
      updatedAt: 1,
    };

    render(
      <MindMapNodeCard
        element={node}
        darkMode={false}
        isEditing={false}
        onStartEdit={vi.fn()}
        onStopEdit={vi.fn()}
        onChangeText={vi.fn()}
        onAddChild={vi.fn()}
        onTidyTree={vi.fn()}
      />
    );

    const addBranchBtn = container.querySelector<HTMLButtonElement>(
      'button[title="Add Child Branch (Tab)"]'
    );
    expect(addBranchBtn).not.toBeNull();

    const actionBar = addBranchBtn!.parentElement;
    expect(actionBar).not.toBeNull();
    for (const cls of REQUIRED_FOCUS_REVEAL_CLASSES) {
      expect(actionBar!.classList.contains(cls)).toBe(true);
    }

    // Root container carries `group` class so group-hover / group-focus-within work standalone
    expect(container.firstElementChild?.classList.contains('group')).toBe(true);
  });
});
