import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Plus } from 'lucide-react';
import { IconButton } from '../components/ui/IconButton';
import {
  FieldLabel,
  AccessibleInput,
  AccessibleSelect,
  AccessibleTextarea,
} from '../components/ui/FormField';
import { SettingsDrawer } from '../components/modals/SettingsDrawer';
import { DEFAULT_FEATURE_SETTINGS, FEATURE_TOGGLES } from '../data/settingsRegistry';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function renderIntoContainer(element: React.ReactElement) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root: Root = createRoot(container);
  act(() => {
    root.render(element);
  });
  return {
    container,
    rerender: (nextElement: React.ReactElement) => {
      act(() => {
        root.render(nextElement);
      });
    },
    unmount: () => {
      act(() => {
        root.unmount();
      });
      container.remove();
    },
  };
}

describe('IconButton primitive', () => {
  it('sets aria-label, default type="button", default title, and marks decorative icons aria-hidden', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const { container, unmount } = renderIntoContainer(
      <IconButton ref={ref} label="Add item">
        <Plus className="w-4 h-4" />
      </IconButton>
    );

    const button = container.querySelector('button');
    expect(button).not.toBeNull();
    expect(ref.current).toBe(button);
    expect(button?.getAttribute('type')).toBe('button');
    expect(button?.getAttribute('aria-label')).toBe('Add item');
    expect(button?.getAttribute('title')).toBe('Add item');

    const svg = button?.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('aria-hidden')).toBe('true');

    unmount();
  });

  it('supports custom tooltip, tooltip={null}, pressed, and expanded states', () => {
    const { container, rerender, unmount } = renderIntoContainer(
      <IconButton label="Zen Mode" tooltip="Zen Mode (Shift+Z)" pressed={true} expanded={false}>
        <Plus />
      </IconButton>
    );

    const button = container.querySelector('button')!;
    expect(button.getAttribute('aria-label')).toBe('Zen Mode');
    expect(button.getAttribute('title')).toBe('Zen Mode (Shift+Z)');
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.getAttribute('aria-expanded')).toBe('false');

    rerender(
      <IconButton label="Close" tooltip={null} pressed={false} expanded={true}>
        <span>
          <Plus />
        </span>
      </IconButton>
    );

    expect(button.hasAttribute('title')).toBe(false);
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');

    unmount();
  });
});

describe('FormField primitives', () => {
  it('links visible FieldLabel htmlFor to AccessibleInput, AccessibleSelect, and AccessibleTextarea IDs', () => {
    const inputRef = React.createRef<HTMLInputElement>();
    const selectRef = React.createRef<HTMLSelectElement>();
    const textareaRef = React.createRef<HTMLTextAreaElement>();

    const { container, unmount } = renderIntoContainer(
      <div>
        <AccessibleInput ref={inputRef} label="Display Name" defaultValue="Alex" />
        <AccessibleSelect ref={selectRef} label="Theme" defaultValue="dark">
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </AccessibleSelect>
        <AccessibleTextarea ref={textareaRef} label="Notes" defaultValue="Hello" />
      </div>
    );

    const labels = Array.from(container.querySelectorAll('label'));
    expect(labels).toHaveLength(3);

    const input = container.querySelector('input')!;
    const select = container.querySelector('select')!;
    const textarea = container.querySelector('textarea')!;

    expect(inputRef.current).toBe(input);
    expect(selectRef.current).toBe(select);
    expect(textareaRef.current).toBe(textarea);

    expect(input.id).toBeTruthy();
    expect(labels[0].getAttribute('for')).toBe(input.id);
    expect(labels[0].textContent).toBe('Display Name');

    expect(select.id).toBeTruthy();
    expect(labels[1].getAttribute('for')).toBe(select.id);
    expect(labels[1].textContent).toBe('Theme');

    expect(textarea.id).toBeTruthy();
    expect(labels[2].getAttribute('for')).toBe(textarea.id);
    expect(labels[2].textContent).toBe('Notes');

    unmount();
  });

  it('renders srOnlyLabel as aria-label without extra wrapper and supports labelledBy', () => {
    const { container, unmount } = renderIntoContainer(
      <section>
        <span id="ext-label">External Label</span>
        <AccessibleInput srOnlyLabel="Search commands" placeholder="Search..." />
        <AccessibleSelect labelledBy="ext-label" defaultValue="a">
          <option value="a">A</option>
        </AccessibleSelect>
        <AccessibleTextarea srOnlyLabel="Prompt input" />
      </section>
    );

    const section = container.querySelector('section')!;
    // Direct children: span, input, select, textarea (no wrapper divs)
    expect(section.children).toHaveLength(4);
    expect(section.querySelector('input')?.getAttribute('aria-label')).toBe('Search commands');
    expect(section.querySelector('select')?.getAttribute('aria-labelledby')).toBe('ext-label');
    expect(section.querySelector('textarea')?.getAttribute('aria-label')).toBe('Prompt input');

    unmount();
  });
});

describe('SettingsDrawer accessible switch rows', () => {
  let onToggleSetting: ReturnType<typeof vi.fn>;
  let onApplyPreset: ReturnType<typeof vi.fn>;
  let onClose: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    onToggleSetting = vi.fn();
    onApplyPreset = vi.fn();
    onClose = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('binds role="switch" buttons via aria-labelledby and aria-describedby without clickable outer divs', () => {
    const { container, unmount } = renderIntoContainer(
      <SettingsDrawer
        open={true}
        settings={DEFAULT_FEATURE_SETTINGS}
        onToggleSetting={onToggleSetting}
        onApplyPreset={onApplyPreset}
        onClose={onClose}
      />
    );

    const switches = Array.from(container.querySelectorAll<HTMLButtonElement>('button[role="switch"]'));
    expect(switches.length).toBe(FEATURE_TOGGLES.length);

    const firstItem = FEATURE_TOGGLES[0];
    const firstSwitch = switches[0];
    const labelledById = firstSwitch.getAttribute('aria-labelledby');
    const describedById = firstSwitch.getAttribute('aria-describedby');
    expect(labelledById).toBeTruthy();
    expect(describedById).toBeTruthy();

    const labelEl = document.getElementById(labelledById!);
    const descEl = document.getElementById(describedById!);
    expect(labelEl?.textContent?.trim()).toBe(firstItem.label);
    expect(descEl?.textContent?.trim()).toBe(firstItem.description);

    // Clicking the outer row div should NOT toggle the switch (no nested interactive container)
    const outerRow = firstSwitch.parentElement!;
    expect(outerRow.getAttribute('role')).toBeNull();
    act(() => {
      outerRow.click();
    });
    expect(onToggleSetting).not.toHaveBeenCalled();

    // Clicking the switch button itself toggles the setting
    act(() => {
      firstSwitch.click();
    });
    expect(onToggleSetting).toHaveBeenCalledTimes(1);
    expect(onToggleSetting).toHaveBeenCalledWith(firstItem.key);

    unmount();
  });
});

// Compile-time type safety assertions (verified by `tsc -b`)
export function _compileTimeAccessibilityTypeChecks() {
  // @ts-expect-error IconButton requires a `label` prop
  const missingIconLabel = <IconButton onClick={() => {}}><Plus /></IconButton>;

  // @ts-expect-error AccessibleInput requires label, srOnlyLabel, or labelledBy
  const missingInputLabel = <AccessibleInput type="text" placeholder="Unlabeled" />;

  // @ts-expect-error AccessibleInput rejects both label and srOnlyLabel
  const conflictingInputLabel = <AccessibleInput label="A" srOnlyLabel="B" />;

  // @ts-expect-error AccessibleSelect requires label, srOnlyLabel, or labelledBy
  const missingSelectLabel = <AccessibleSelect><option value="1">1</option></AccessibleSelect>;

  // @ts-expect-error AccessibleTextarea requires label, srOnlyLabel, or labelledBy
  const missingTextareaLabel = <AccessibleTextarea rows={2} />;

  // @ts-expect-error FieldLabel requires htmlFor
  const missingHtmlFor = <FieldLabel>Orphan label</FieldLabel>;

  return [
    missingIconLabel,
    missingInputLabel,
    conflictingInputLabel,
    missingSelectLabel,
    missingTextareaLabel,
    missingHtmlFor,
  ];
}
