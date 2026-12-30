import React, { useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { AccessibleDialog } from '../components/ui/AccessibleDialog';
import {
  AccessibleMenu,
  AccessibleMenuItem,
  AccessibleMenuSeparator,
} from '../components/ui/AccessibleMenu';
import { CanvasContextMenu } from '../components/canvas/CanvasContextMenu';
import { ShortcutsAndStatsModal } from '../components/modals/ShortcutsAndStatsModal';
import { ExportModal } from '../components/modals/ExportModal';
import { FindReplaceBar } from '../components/modals/FindReplaceBar';

// Enable React act() environment in Vitest/jsdom
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

function render(ui: React.ReactElement) {
  act(() => {
    root.render(ui);
  });
}

function fireKeyDown(target: EventTarget, key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
}

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  host.remove();
  document.body.innerHTML = '';
});

describe('useFocusTrap', () => {
  it('places initial focus on first focusable element, traps Tab/Shift+Tab circularly, marks siblings inert, and restores focus on close', () => {
    const TestHarness: React.FC = () => {
      const [open, setOpen] = useState(false);
      const dialogRef = useRef<HTMLDivElement>(null);
      useFocusTrap({
        open,
        containerRef: dialogRef,
        modal: true,
        onClose: () => setOpen(false),
      });

      return (
        <div>
          <div data-testid="background">
            <button data-testid="trigger" type="button" onClick={() => setOpen(true)}>
              Open Dialog
            </button>
          </div>
          {open && (
            <div ref={dialogRef} role="dialog" aria-modal="true" tabIndex={-1}>
              <button data-testid="first" type="button">
                First
              </button>
              <input data-testid="middle" type="text" />
              <button data-testid="last" type="button">
                Last
              </button>
            </div>
          )}
        </div>
      );
    };

    render(<TestHarness />);
    const trigger = host.querySelector<HTMLButtonElement>('[data-testid="trigger"]')!;
    const background = host.querySelector<HTMLDivElement>('[data-testid="background"]')!;

    act(() => {
      trigger.focus();
      trigger.click();
    });

    const first = host.querySelector<HTMLButtonElement>('[data-testid="first"]')!;
    const last = host.querySelector<HTMLButtonElement>('[data-testid="last"]')!;

    // Initial focus moved to first focusable element
    expect(document.activeElement).toBe(first);

    // Background sibling marked inert + aria-hidden
    expect(background.hasAttribute('inert')).toBe(true);
    expect(background.getAttribute('aria-hidden')).toBe('true');

    // Shift+Tab from first wraps to last
    fireKeyDown(first, 'Tab', { shiftKey: true });
    expect(document.activeElement).toBe(last);

    // Tab from last wraps to first
    fireKeyDown(last, 'Tab');
    expect(document.activeElement).toBe(first);

    // Escape closes dialog, removes inert, and restores focus to trigger
    fireKeyDown(first, 'Escape');
    expect(host.querySelector('[role="dialog"]')).toBeNull();
    expect(background.hasAttribute('inert')).toBe(false);
    expect(background.getAttribute('aria-hidden')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('closes on Escape even when focus is inside INPUT, TEXTAREA, or SELECT and stops propagation to window', () => {
    const windowEscapeSpy = vi.fn();
    window.addEventListener('keydown', windowEscapeSpy);

    const onClose = vi.fn();
    const FormModal: React.FC<{ open: boolean }> = ({ open }) => {
      const ref = useRef<HTMLDivElement>(null);
      useFocusTrap({ open, containerRef: ref, modal: true, onClose });
      if (!open) return null;
      return (
        <div ref={ref} role="dialog" tabIndex={-1}>
          <input data-testid="inp" type="text" />
          <textarea data-testid="ta" />
          <select data-testid="sel">
            <option value="a">A</option>
          </select>
        </div>
      );
    };

    try {
      render(<FormModal open={true} />);

      for (const selector of ['[data-testid="inp"]', '[data-testid="ta"]', '[data-testid="sel"]']) {
        const el = host.querySelector<HTMLElement>(selector)!;
        act(() => {
          el.focus();
        });
        fireKeyDown(el, 'Escape');
      }

      expect(onClose).toHaveBeenCalledTimes(3);
      expect(windowEscapeSpy).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener('keydown', windowEscapeSpy);
    }
  });

  it('respects explicit initialFocusRef and falls back to container when no focusable children exist', () => {
    const CustomFocusDialog: React.FC<{ useRefTarget: boolean }> = ({ useRefTarget }) => {
      const containerRef = useRef<HTMLDivElement>(null);
      const secondRef = useRef<HTMLButtonElement>(null);
      useFocusTrap({
        open: true,
        containerRef,
        initialFocusRef: useRefTarget ? secondRef : undefined,
        modal: true,
        onClose: () => {},
      });
      return (
        <div ref={containerRef} data-testid="dialog" role="dialog" tabIndex={-1}>
          {useRefTarget ? (
            <>
              <button data-testid="btn1" type="button">One</button>
              <button ref={secondRef} data-testid="btn2" type="button">Two</button>
            </>
          ) : (
            <p>Read-only dialog content</p>
          )}
        </div>
      );
    };

    render(<CustomFocusDialog useRefTarget={true} />);
    expect(document.activeElement).toBe(host.querySelector('[data-testid="btn2"]'));

    render(<CustomFocusDialog useRefTarget={false} />);
    expect(document.activeElement).toBe(host.querySelector('[data-testid="dialog"]'));
  });

  it('closes nested overlays one layer at a time on Escape and preserves inert until last modal closes', () => {
    const NestedHarness: React.FC = () => {
      const [outerOpen, setOuterOpen] = useState(true);
      const [innerOpen, setInnerOpen] = useState(true);
      const outerRef = useRef<HTMLDivElement>(null);
      const innerRef = useRef<HTMLDivElement>(null);

      useFocusTrap({
        open: outerOpen,
        containerRef: outerRef,
        modal: true,
        onClose: () => setOuterOpen(false),
      });
      useFocusTrap({
        open: innerOpen,
        containerRef: innerRef,
        modal: true,
        onClose: () => setInnerOpen(false),
      });

      return (
        <div>
          <div data-testid="bg">Background</div>
          {outerOpen && (
            <div ref={outerRef} data-testid="outer" role="dialog" tabIndex={-1}>
              <button type="button">Outer Btn</button>
            </div>
          )}
          {innerOpen && (
            <div ref={innerRef} data-testid="inner" role="dialog" tabIndex={-1}>
              <button type="button">Inner Btn</button>
            </div>
          )}
        </div>
      );
    };

    render(<NestedHarness />);
    const bg = host.querySelector<HTMLDivElement>('[data-testid="bg"]')!;
    expect(bg.hasAttribute('inert')).toBe(true);

    // First Escape closes only inner modal
    fireKeyDown(document.activeElement || document.body, 'Escape');
    expect(host.querySelector('[data-testid="inner"]')).toBeNull();
    expect(host.querySelector('[data-testid="outer"]')).not.toBeNull();
    expect(bg.hasAttribute('inert')).toBe(true);

    // Second Escape closes outer modal and clears inert
    fireKeyDown(document.activeElement || document.body, 'Escape');
    expect(host.querySelector('[data-testid="outer"]')).toBeNull();
    expect(bg.hasAttribute('inert')).toBe(false);
  });
});

describe('AccessibleDialog', () => {
  it('renders role="dialog", aria-modal="true", and valid aria-labelledby for modal variant', () => {
    const onClose = vi.fn();
    render(
      <AccessibleDialog open={true} onClose={onClose} variant="centered" modal={true}>
        {({ titleId }) => (
          <>
            <h2 id={titleId}>Test Modal Heading</h2>
            <button type="button">Action</button>
          </>
        )}
      </AccessibleDialog>
    );

    const dialog = host.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog).not.toBeNull();
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    const labelledBy = dialog.getAttribute('aria-labelledby');
    expect(labelledBy).toBeTruthy();
    const heading = document.getElementById(labelledBy!);
    expect(heading?.textContent).toBe('Test Modal Heading');
  });

  it('renders aria-modal="false" and aria-label for floating non-modal variant without marking siblings inert', () => {
    const onClose = vi.fn();
    render(
      <div>
        <div data-testid="canvas-bg">Canvas</div>
        <AccessibleDialog
          open={true}
          onClose={onClose}
          variant="floating"
          modal={false}
          ariaLabel="Floating Palette"
        >
          <input data-testid="float-input" type="text" />
        </AccessibleDialog>
      </div>
    );

    const dialog = host.querySelector<HTMLElement>('[role="dialog"]')!;
    const bg = host.querySelector<HTMLDivElement>('[data-testid="canvas-bg"]')!;
    expect(dialog.getAttribute('aria-modal')).toBe('false');
    expect(dialog.getAttribute('aria-label')).toBe('Floating Palette');
    expect(bg.hasAttribute('inert')).toBe(false);

    // Escape inside input closes floating dialog
    const inp = host.querySelector<HTMLInputElement>('[data-testid="float-input"]')!;
    fireKeyDown(inp, 'Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('migrated ShortcutsAndStatsModal, ExportModal, and FindReplaceBar expose required ARIA and focusable scroll regions', () => {
    render(
      <ShortcutsAndStatsModal open={true} darkMode={false} elements={[]} onClose={() => {}} />
    );
    const shortcutsDialog = host.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(shortcutsDialog.getAttribute('aria-modal')).toBe('true');
    const shortcutsHeading = document.getElementById(shortcutsDialog.getAttribute('aria-labelledby')!);
    expect(shortcutsHeading?.textContent).toContain('Keyboard Shortcuts');
    const shortcutsScroll = shortcutsDialog.querySelector<HTMLElement>('.overflow-y-auto')!;
    expect(shortcutsScroll.tabIndex).toBe(0);

    render(
      <ExportModal
        open={true}
        onClose={() => {}}
        boardTitle="Test Board"
        elements={[]}
        darkMode={false}
        canvasBg="#ffffff"
        reducedMotion={true}
        onImportAtelierBoard={() => {}}
        onAppendElements={() => {}}
        onNotify={() => {}}
      />
    );
    const exportDialog = host.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(exportDialog.getAttribute('aria-modal')).toBe('true');
    const exportHeading = document.getElementById(exportDialog.getAttribute('aria-labelledby')!);
    expect(exportHeading?.textContent).toBe('Export & Project File Studio');
    const exportScroll = exportDialog.querySelector<HTMLElement>('.overflow-y-auto')!;
    expect(exportScroll.tabIndex).toBe(0);

    render(
      <FindReplaceBar
        open={true}
        darkMode={false}
        elements={[]}
        onClose={() => {}}
        onFocusMatch={() => {}}
        onApplyReplace={() => {}}
      />
    );
    const findDialog = host.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(findDialog.getAttribute('aria-modal')).toBe('false');
    expect(findDialog.getAttribute('aria-label')).toBe('Find and Replace');
  });
});

describe('AccessibleMenu and CanvasContextMenu', () => {
  it('supports roving tabIndex with ArrowDown, ArrowUp, Home, End, Escape, Tab, and restores focus', () => {
    const onAction = vi.fn();

    const MenuHarness: React.FC = () => {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button data-testid="menu-trigger" type="button" onClick={() => setOpen(true)}>
            Context
          </button>
          <AccessibleMenu open={open} onClose={() => setOpen(false)} ariaLabel="Test actions">
            <AccessibleMenuItem onClick={() => onAction('one')}>One</AccessibleMenuItem>
            <AccessibleMenuItem disabled onClick={() => onAction('disabled')}>
              Disabled
            </AccessibleMenuItem>
            <AccessibleMenuSeparator />
            <AccessibleMenuItem onClick={() => onAction('two')}>Two</AccessibleMenuItem>
            <AccessibleMenuItem onClick={() => onAction('three')}>Three</AccessibleMenuItem>
          </AccessibleMenu>
        </div>
      );
    };

    render(<MenuHarness />);
    const trigger = host.querySelector<HTMLButtonElement>('[data-testid="menu-trigger"]')!;
    act(() => {
      trigger.focus();
      trigger.click();
    });

    const menu = host.querySelector<HTMLElement>('[role="menu"]')!;
    expect(menu.getAttribute('aria-label')).toBe('Test actions');
    expect(menu.querySelector('[role="separator"]')).not.toBeNull();

    const enabledItems = Array.from(
      menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])')
    );
    expect(enabledItems).toHaveLength(3);
    expect(document.activeElement).toBe(enabledItems[0]);
    expect(enabledItems[0].tabIndex).toBe(0);
    expect(enabledItems[1].tabIndex).toBe(-1);

    // ArrowDown skips disabled item and moves to Two
    fireKeyDown(enabledItems[0], 'ArrowDown');
    expect(document.activeElement).toBe(enabledItems[1]);
    expect(enabledItems[1].tabIndex).toBe(0);
    expect(enabledItems[0].tabIndex).toBe(-1);

    // End moves to Three
    fireKeyDown(enabledItems[1], 'End');
    expect(document.activeElement).toBe(enabledItems[2]);

    // ArrowDown wraps to One
    fireKeyDown(enabledItems[2], 'ArrowDown');
    expect(document.activeElement).toBe(enabledItems[0]);

    // ArrowUp wraps to Three
    fireKeyDown(enabledItems[0], 'ArrowUp');
    expect(document.activeElement).toBe(enabledItems[2]);

    // Home moves to One
    fireKeyDown(enabledItems[2], 'Home');
    expect(document.activeElement).toBe(enabledItems[0]);

    // Escape closes menu and restores focus to trigger
    fireKeyDown(enabledItems[0], 'Escape');
    expect(host.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('CanvasContextMenu renders menu, menuitem, and separator roles and runs action on click', () => {
    const onDuplicate = vi.fn();
    const onClose = vi.fn();

    render(
      <CanvasContextMenu
        open={true}
        screenX={100}
        screenY={100}
        darkMode={false}
        selectedCount={2}
        hasGroup={true}
        hasLocked={false}
        hasCopiedStyle={true}
        onClose={onClose}
        onDuplicate={onDuplicate}
        onCopyStyle={() => {}}
        onPasteStyle={() => {}}
        onGroup={() => {}}
        onUngroup={() => {}}
        onToggleLock={() => {}}
        onBringFront={() => {}}
        onSendBack={() => {}}
        onAddBookmark={() => {}}
        onDelete={() => {}}
      />
    );

    const menu = host.querySelector<HTMLElement>('[role="menu"]')!;
    expect(menu).not.toBeNull();
    expect(menu.getAttribute('aria-label')).toBe('Canvas actions');
    const items = menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
    const separators = menu.querySelectorAll('[role="separator"]');
    expect(items.length).toBeGreaterThanOrEqual(8);
    expect(separators.length).toBeGreaterThanOrEqual(2);
    expect(document.activeElement).toBe(items[0]);

    act(() => {
      items[0].click();
    });
    expect(onDuplicate).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
