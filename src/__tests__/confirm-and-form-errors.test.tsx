import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { WorkspaceDrawer } from '../components/modals/WorkspaceDrawer';
import { SettingsDrawer } from '../components/modals/SettingsDrawer';
import { CustomizationStudioModal } from '../components/inspector/CustomizationStudioModal';
import { ComponentLibraryDrawer } from '../components/modals/ComponentLibraryDrawer';
import { LayersOutlinePanel } from '../components/inspector/LayersOutlinePanel';
import { AIProvidersModal } from '../components/modals/AIProvidersModal';
import { PersonalNotesDrawer } from '../components/inspector/PersonalNotesDrawer';
import { StoreComplianceModal } from '../components/modals/StoreComplianceModal';
import { EmbedCard } from '../components/canvas/EmbedCard';
import { ExportModal } from '../components/modals/ExportModal';
import { DEFAULT_FEATURE_SETTINGS } from '../data/settingsRegistry';
import { DEFAULT_CUSTOMIZATION_CONFIG } from '../services/studioCustomization';
import { createInitialAIVault } from '../data/aiProviders';
import type {
  CameraBookmark,
  EmbedCardElement,
  WorkspaceBoardMeta,
} from '../types/whiteboard';
import type { SavedStudioComponent } from '../services/premiumStudioEngine';

// Enable React 19 act() environment flag for jsdom
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

function render(ui: React.ReactElement) {
  act(() => {
    root.render(ui);
  });
}

function click(el: Element | null) {
  expect(el).not.toBeNull();
  act(() => {
    (el as HTMLElement).click();
  });
}

function pressKey(target: EventTarget, key: string, opts: KeyboardEventInit = {}) {
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...opts })
    );
  });
}

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  act(() => {
    setter?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  localStorage.clear();
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
  // Clean up any leftover portal nodes
  document.body.innerHTML = '';
});

describe('ConfirmDialog — WCAG 2.2 SC 3.3.4 (G168)', () => {
  it('exposes alertdialog ARIA attributes, defaults focus to Cancel, traps Tab, dismisses on Escape, and restores focus', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    const Harness: React.FC = () => {
      const [open, setOpen] = React.useState(false);
      return (
        <div>
          <button type="button" id="trigger-btn" onClick={() => setOpen(true)}>
            Delete Item
          </button>
          <ConfirmDialog
            open={open}
            title="Delete Test Item?"
            description="This action cannot be undone."
            confirmLabel="Delete Now"
            cancelLabel="Cancel"
            onConfirm={() => {
              onConfirm();
              setOpen(false);
            }}
            onCancel={() => {
              onCancel();
              setOpen(false);
            }}
          />
        </div>
      );
    };

    render(<Harness />);

    const trigger = document.getElementById('trigger-btn') as HTMLButtonElement;
    act(() => {
      trigger.focus();
    });
    click(trigger);

    const dialog = document.querySelector('[role="alertdialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.getAttribute('aria-modal')).toBe('true');

    const labelledBy = dialog.getAttribute('aria-labelledby');
    const describedBy = dialog.getAttribute('aria-describedby');
    expect(labelledBy).toBeTruthy();
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(labelledBy!)?.textContent).toBe('Delete Test Item?');
    expect(document.getElementById(describedBy!)?.textContent).toBe(
      'This action cannot be undone.'
    );

    // Cancel button must receive initial focus
    const cancelBtn = Array.from(dialog.querySelectorAll('button')).find(
      (b) => b.textContent === 'Cancel'
    )!;
    expect(document.activeElement).toBe(cancelBtn);

    // Pressing Tab from last focusable button wraps back to first focusable button
    const focusable = Array.from(dialog.querySelectorAll('button'));
    const lastBtn = focusable[focusable.length - 1];
    act(() => {
      lastBtn.focus();
    });
    pressKey(window, 'Tab');
    expect(document.activeElement).toBe(focusable[0]);

    // Pressing Shift+Tab from first wraps to last
    pressKey(window, 'Tab', { shiftKey: true });
    expect(document.activeElement).toBe(lastBtn);

    // Pressing Escape dismisses and restores focus to trigger
    pressKey(window, 'Escape');
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});

describe('High-impact destructive actions guarded by ConfirmDialog', () => {
  it('WorkspaceDrawer blocks single-click board deletion, focuses Cancel, and only deletes after confirmation', () => {
    const boards: WorkspaceBoardMeta[] = [
      {
        id: 'b-1',
        roomId: 'room-1',
        title: 'Sprint Roadmap',
        folderId: null,
        accentColor: '#6366f1',
        updatedAt: 1,
        elementCount: 4,
        snapshots: [],
      },
      {
        id: 'b-2',
        roomId: 'room-2',
        title: 'Design System',
        folderId: null,
        accentColor: '#ec4899',
        updatedAt: 2,
        elementCount: 8,
        snapshots: [],
      },
    ];
    localStorage.setItem('atelier_board_b-2', JSON.stringify([{ id: 'el-1' }]));
    const onDeleteBoard = vi.fn();

    render(
      <WorkspaceDrawer
        open
        darkMode={false}
        activeBoardId="b-1"
        folders={[]}
        boards={boards}
        currentElements={[]}
        authorName="Tester"
        onClose={vi.fn()}
        onSelectBoard={vi.fn()}
        onCreateBoard={vi.fn()}
        onCreateFolder={vi.fn()}
        onDeleteBoard={onDeleteBoard}
        onSaveSnapshot={vi.fn()}
        onRestoreSnapshot={vi.fn()}
      />
    );

    const deleteBtn = container.querySelector(
      'button[aria-label="Delete board Design System"]'
    ) as HTMLButtonElement;
    expect(deleteBtn).not.toBeNull();
    expect(deleteBtn.className).toContain('focus-visible:opacity-100');

    // First click opens ConfirmDialog without calling onDeleteBoard
    click(deleteBtn);
    expect(onDeleteBoard).not.toHaveBeenCalled();
    expect(localStorage.getItem('atelier_board_b-2')).not.toBeNull();

    const dialog = document.querySelector('[role="alertdialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('Design System');

    // Focus defaults to Cancel
    const cancelBtn = Array.from(dialog.querySelectorAll('button')).find(
      (b) => b.textContent === 'Cancel'
    )!;
    expect(document.activeElement).toBe(cancelBtn);

    // Canceling closes dialog and leaves localStorage untouched
    click(cancelBtn);
    expect(onDeleteBoard).not.toHaveBeenCalled();
    expect(localStorage.getItem('atelier_board_b-2')).not.toBeNull();

    // Opening again and confirming deletes the board
    click(deleteBtn);
    const confirmBtn = Array.from(
      document.querySelector('[role="alertdialog"]')!.querySelectorAll('button')
    ).find((b) => b.textContent === 'Delete Board')!;
    click(confirmBtn);
    expect(onDeleteBoard).toHaveBeenCalledWith('b-2');
  });

  it('CustomizationStudioModal guards Reset Studio Defaults with ConfirmDialog', () => {
    const onChangeConfig = vi.fn();
    const onSyncDarkMode = vi.fn();

    render(
      <CustomizationStudioModal
        open
        darkMode={false}
        onClose={vi.fn()}
        config={structuredClone(DEFAULT_CUSTOMIZATION_CONFIG)}
        onChangeConfig={onChangeConfig}
        onSyncDarkMode={onSyncDarkMode}
      />
    );

    const resetBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Reset Studio Defaults')
    )!;
    click(resetBtn);
    expect(onChangeConfig).not.toHaveBeenCalled();
    expect(onSyncDarkMode).not.toHaveBeenCalled();

    const dialog = document.querySelector('[role="alertdialog"]')!;
    expect(dialog).not.toBeNull();
    const confirmBtn = Array.from(dialog.querySelectorAll('button')).find(
      (b) => b.textContent === 'Reset Defaults'
    )!;
    click(confirmBtn);

    expect(onChangeConfig).toHaveBeenCalledTimes(1);
    expect(onSyncDarkMode).toHaveBeenCalledWith(false);
  });

  it('SettingsDrawer guards Reset All with ConfirmDialog', () => {
    const onApplyPreset = vi.fn();

    render(
      <SettingsDrawer
        open
        onClose={vi.fn()}
        settings={{ ...DEFAULT_FEATURE_SETTINGS, darkMode: true }}
        onToggleSetting={vi.fn()}
        onApplyPreset={onApplyPreset}
      />
    );

    const resetBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Reset All')
    )!;
    click(resetBtn);
    expect(onApplyPreset).not.toHaveBeenCalled();

    const dialog = document.querySelector('[role="alertdialog"]')!;
    expect(dialog).not.toBeNull();
    const confirmBtn = Array.from(dialog.querySelectorAll('button')).find(
      (b) => b.textContent === 'Reset All'
    )!;
    click(confirmBtn);
    expect(onApplyPreset).toHaveBeenCalledWith(DEFAULT_FEATURE_SETTINGS);
  });
});

describe('Compact list deletions guarded by useTwoStepConfirm', () => {
  it('ComponentLibraryDrawer requires two clicks and resets on Escape', () => {
    const onDeleteComponent = vi.fn();
    const components: SavedStudioComponent[] = [
      {
        id: 'comp-1',
        name: 'Pricing Card',
        category: 'UI Kit',
        elements: [],
        width: 300,
        height: 200,
        createdAt: 1,
      },
    ];

    render(
      <ComponentLibraryDrawer
        open
        darkMode={false}
        components={components}
        selectedCount={0}
        onClose={vi.fn()}
        onSaveSelection={vi.fn()}
        onInsertComponent={vi.fn()}
        onDeleteComponent={onDeleteComponent}
      />
    );

    const deleteBtn = container.querySelector(
      'button[aria-label="Delete component Pricing Card"]'
    ) as HTMLButtonElement;
    click(deleteBtn);
    expect(onDeleteComponent).not.toHaveBeenCalled();
    expect(deleteBtn.getAttribute('aria-label')).toBe('Confirm delete component Pricing Card');
    expect(deleteBtn.textContent).toContain('Confirm?');

    // Escape disarms
    pressKey(window, 'Escape');
    expect(deleteBtn.getAttribute('aria-label')).toBe('Delete component Pricing Card');

    // Two clicks delete
    click(deleteBtn);
    click(deleteBtn);
    expect(onDeleteComponent).toHaveBeenCalledWith('comp-1');
  });

  it('LayersOutlinePanel bookmark deletion requires two clicks and resets on Escape', () => {
    const onDeleteBookmark = vi.fn();
    const bookmarks: CameraBookmark[] = [
      {
        id: 'bm-1',
        name: 'Hero Overview',
        viewport: { x: 0, y: 0, zoom: 1 },
        createdAt: 1,
      },
    ];

    render(
      <LayersOutlinePanel
        open
        darkMode={false}
        elements={[]}
        selectedIds={[]}
        bookmarks={bookmarks}
        onClose={vi.fn()}
        onSelectAndFocus={vi.fn()}
        onToggleLock={vi.fn()}
        onAddBookmark={vi.fn()}
        onJumpBookmark={vi.fn()}
        onDeleteBookmark={onDeleteBookmark}
      />
    );

    const bookmarksTab = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Bookmarks')
    )!;
    click(bookmarksTab);

    const deleteBtn = container.querySelector(
      'button[aria-label="Delete bookmark Hero Overview"]'
    ) as HTMLButtonElement;
    click(deleteBtn);
    expect(onDeleteBookmark).not.toHaveBeenCalled();
    expect(deleteBtn.getAttribute('aria-label')).toBe('Confirm delete bookmark Hero Overview');

    pressKey(window, 'Escape');
    expect(deleteBtn.getAttribute('aria-label')).toBe('Delete bookmark Hero Overview');

    click(deleteBtn);
    click(deleteBtn);
    expect(onDeleteBookmark).toHaveBeenCalledWith('bm-1');
  });

  it('CustomizationStudioModal palette deletion requires two clicks and resets on Escape', () => {
    const onChangeConfig = vi.fn();
    const config = {
      ...structuredClone(DEFAULT_CUSTOMIZATION_CONFIG),
      customPalettes: [{ id: 'pal-1', name: 'Brand Indigo', colors: ['#6366f1', '#ec4899'] }],
    };

    render(
      <CustomizationStudioModal
        open
        darkMode={false}
        onClose={vi.fn()}
        config={config}
        onChangeConfig={onChangeConfig}
        onSyncDarkMode={vi.fn()}
      />
    );

    const palettesTab = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Brand Palettes')
    )!;
    click(palettesTab);

    const deleteBtn = container.querySelector(
      'button[aria-label="Delete palette Brand Indigo"]'
    ) as HTMLButtonElement;
    click(deleteBtn);
    expect(onChangeConfig).not.toHaveBeenCalled();
    expect(deleteBtn.getAttribute('aria-label')).toBe('Confirm delete palette Brand Indigo');

    pressKey(window, 'Escape');
    expect(deleteBtn.getAttribute('aria-label')).toBe('Delete palette Brand Indigo');

    click(deleteBtn);
    click(deleteBtn);
    expect(onChangeConfig).toHaveBeenCalledTimes(1);
    expect(onChangeConfig.mock.calls[0][0].customPalettes).toHaveLength(0);
  });

  it('AIProvidersModal clear API key requires two clicks and resets on Escape', () => {
    const vault = createInitialAIVault();
    vault.openai = { ...vault.openai, apiKey: 'sk-valid-key-123456' };
    const onUpdateProviderConfig = vi.fn();

    render(
      <AIProvidersModal
        open
        onClose={vi.fn()}
        vault={vault}
        activeProviderId="openai"
        onSelectActiveProvider={vi.fn()}
        onUpdateProviderConfig={onUpdateProviderConfig}
        authSession={null}
        onChangeAuthSession={vi.fn()}
        defaultUserName="Tester"
        onSpawnAIStickies={vi.fn()}
        darkMode={false}
        reducedMotion
      />
    );

    const vaultTab = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('API Key Vault')
    )!;
    click(vaultTab);

    const clearBtn = container.querySelector(
      'button[aria-label="Clear saved API key for OpenAI"]'
    ) as HTMLButtonElement;
    click(clearBtn);
    expect(onUpdateProviderConfig).not.toHaveBeenCalled();
    expect(clearBtn.getAttribute('aria-label')).toBe('Confirm clear saved API key for OpenAI');

    pressKey(window, 'Escape');
    expect(clearBtn.getAttribute('aria-label')).toBe('Clear saved API key for OpenAI');

    click(clearBtn);
    click(clearBtn);
    expect(onUpdateProviderConfig).toHaveBeenCalledWith('openai', {
      apiKey: '',
      verifiedAt: undefined,
    });
  });

  it('PersonalNotesDrawer task deletion requires two clicks and resets on Escape', () => {
    render(
      <PersonalNotesDrawer
        open
        darkMode={false}
        focusDurationSec={1500}
        focusRemainingSec={1500}
        focusRunning={false}
        onSelectFocusPreset={vi.fn()}
        onToggleFocusRunning={vi.fn()}
        onResetFocusTimer={vi.fn()}
        onDropNoteToCanvas={vi.fn()}
        onNewBlankBoard={vi.fn()}
        onClose={vi.fn()}
      />
    );

    const deleteBtn = container.querySelector(
      'button[aria-label="Delete task Sketch initial layout ideas"]'
    ) as HTMLButtonElement;
    expect(deleteBtn).not.toBeNull();

    click(deleteBtn);
    expect(container.textContent).toContain('Sketch initial layout ideas');
    expect(deleteBtn.getAttribute('aria-label')).toBe(
      'Confirm delete task Sketch initial layout ideas'
    );

    pressKey(window, 'Escape');
    expect(deleteBtn.getAttribute('aria-label')).toBe('Delete task Sketch initial layout ideas');

    click(deleteBtn);
    click(deleteBtn);
    expect(container.textContent).not.toContain('Sketch initial layout ideas');
  });
});

describe('Accessible form errors — WCAG 2.2 SC 3.3.1 (ARIA21, ARIA19, G85, SCR32)', () => {
  it('AIProvidersModal renders invalid API key with FormFieldError, rose styling, aria-invalid, and aria-describedby', () => {
    const vault = createInitialAIVault();
    vault.openai = { ...vault.openai, apiKey: 'short' };

    render(
      <AIProvidersModal
        open
        onClose={vi.fn()}
        vault={vault}
        activeProviderId="openai"
        onSelectActiveProvider={vi.fn()}
        onUpdateProviderConfig={vi.fn()}
        authSession={null}
        onChangeAuthSession={vi.fn()}
        defaultUserName="Tester"
        onSpawnAIStickies={vi.fn()}
        darkMode={false}
        reducedMotion
      />
    );

    const vaultTab = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('API Key Vault')
    )!;
    click(vaultTab);

    const verifyBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Verify & Save'
    )!;
    click(verifyBtn);

    const input = document.getElementById('ai-provider-api-key-input') as HTMLInputElement;
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const describedBy = input.getAttribute('aria-describedby');
    expect(describedBy).toBe('ai-provider-api-key-error');

    const alertEl = document.getElementById(describedBy!) as HTMLElement;
    expect(alertEl).not.toBeNull();
    expect(alertEl.getAttribute('role')).toBe('alert');
    expect(alertEl.className).toContain('text-rose-500');
    expect(alertEl.className).not.toContain('text-emerald-500');
    expect(alertEl.textContent).toContain('minimum 8 characters');
  });

  it('EmbedCard links invalid URL input via aria-invalid and aria-describedby to role=alert FormFieldError', () => {
    const element: EmbedCardElement = {
      id: 'embed-1',
      type: 'embed-card',
      x: 0,
      y: 0,
      width: 320,
      height: 220,
      color: '#6366f1',
      title: 'Web Reference',
      url: 'javascript:alert(1)',
      showIframe: false,
      zIndex: 1,
      updatedAt: 1,
    };

    render(<EmbedCard element={element} darkMode={false} onChange={vi.fn()} />);

    const urlInput = container.querySelector('input[type="url"]') as HTMLInputElement;
    expect(urlInput.getAttribute('aria-invalid')).toBe('true');
    const describedBy = urlInput.getAttribute('aria-describedby');
    expect(describedBy).toBe('embed-url-error-embed-1');

    const alertEl = document.getElementById(describedBy!) as HTMLElement;
    expect(alertEl).not.toBeNull();
    expect(alertEl.getAttribute('role')).toBe('alert');
    expect(alertEl.className).toContain('text-rose-500');
  });

  it('ExportModal links invalid URL input via aria-invalid and aria-describedby to role=alert FormFieldError', () => {
    render(
      <ExportModal
        open
        onClose={vi.fn()}
        boardTitle="Test Board"
        elements={[]}
        darkMode={false}
        reducedMotion
        onImportAtelierBoard={vi.fn()}
        onNotify={vi.fn()}
      />
    );

    const urlInput = container.querySelector(
      'input[aria-label="Import public URL"]'
    ) as HTMLInputElement;
    setInputValue(urlInput, 'http://127.0.0.1:8080/secret');

    const importBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Import URL'
    )!;
    click(importBtn);

    expect(urlInput.getAttribute('aria-invalid')).toBe('true');
    const describedBy = urlInput.getAttribute('aria-describedby');
    expect(describedBy).toBe('export-modal-error');

    const alertEl = document.getElementById(describedBy!) as HTMLElement;
    expect(alertEl).not.toBeNull();
    expect(alertEl.getAttribute('role')).toBe('alert');
    expect(alertEl.className).toContain('text-rose-500');
  });

  it('StoreComplianceModal links invalid backup archive error via aria-invalid and aria-describedby to role=alert FormFieldError', async () => {
    render(
      <StoreComplianceModal
        open
        darkMode={false}
        onClose={vi.fn()}
        onNotify={vi.fn()}
        onAfterRestore={vi.fn()}
      />
    );

    const fileInput = container.querySelector(
      'input[aria-label="Restore backup archive"]'
    ) as HTMLInputElement;
    const badFile = new File(['not valid json'], 'bad-backup.json', {
      type: 'application/json',
    });
    // Ensure .text() works reliably in jsdom
    Object.defineProperty(badFile, 'text', {
      value: () => Promise.resolve('not valid json'),
    });

    await act(async () => {
      Object.defineProperty(fileInput, 'files', {
        value: [badFile],
        configurable: true,
      });
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const restoreBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Restore Backup')
    )!;
    expect(restoreBtn.getAttribute('aria-invalid')).toBe('true');
    expect(fileInput.getAttribute('aria-invalid')).toBe('true');

    const describedBy = restoreBtn.getAttribute('aria-describedby');
    expect(describedBy).toBe('store-compliance-error');

    const alertEl = document.getElementById(describedBy!) as HTMLElement;
    expect(alertEl).not.toBeNull();
    expect(alertEl.getAttribute('role')).toBe('alert');
    expect(alertEl.textContent).toContain('not a valid FolioBoard v5 backup archive');
  });
});
