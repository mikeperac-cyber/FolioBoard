import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LiveAnnouncerProvider,
  useAnnounce,
  type AnnounceFn,
} from '../components/a11y/LiveAnnouncer';
import { FindReplaceBar } from '../components/modals/FindReplaceBar';
import { AICopilotDrawer } from '../components/modals/AICopilotDrawer';
import { TopBar } from '../components/topbar/TopBar';
import { DesignerWidgetCard } from '../components/widgets/DesignerWidgetCard';
import { createInitialAIVault } from '../data/aiProviders';
import type { StickyElement, WidgetElement } from '../types/whiteboard';
import * as aiAssistant from '../services/aiAssistant';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

function renderIntoDom(ui: React.ReactNode) {
  act(() => {
    root.render(ui);
  });
}

function getPoliteRegion(): HTMLElement {
  const el = container.querySelector('[role="status"][aria-live="polite"]');
  if (!el) throw new Error('Expected polite live region to be mounted');
  return el as HTMLElement;
}

function getAssertiveRegion(): HTMLElement {
  const el = container.querySelector('[role="alert"][aria-live="assertive"]');
  if (!el) throw new Error('Expected assertive live region to be mounted');
  return el as HTMLElement;
}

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
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('LiveAnnouncerProvider and useAnnounce()', () => {
  it('mounts persistent visually hidden polite status and assertive alert regions', () => {
    renderIntoDom(
      <LiveAnnouncerProvider>
        <div>Workspace</div>
      </LiveAnnouncerProvider>
    );

    const polite = getPoliteRegion();
    const assertive = getAssertiveRegion();

    expect(polite.getAttribute('aria-atomic')).toBe('true');
    expect(polite.className).toContain('sr-only');
    expect(polite.textContent).toBe('');

    expect(assertive.getAttribute('aria-atomic')).toBe('true');
    expect(assertive.className).toContain('sr-only');
    expect(assertive.textContent).toBe('');
  });

  it('routes polite and assertive messages separately without moving keyboard focus', () => {
    let announceFn: AnnounceFn = () => {};
    const Harness: React.FC = () => {
      announceFn = useAnnounce();
      return <button type="button">Active control</button>;
    };

    renderIntoDom(
      <LiveAnnouncerProvider>
        <Harness />
      </LiveAnnouncerProvider>
    );

    const button = container.querySelector('button')!;
    button.focus();
    expect(document.activeElement).toBe(button);

    act(() => {
      announceFn('Saved bookmark "Hero"');
    });
    expect(getPoliteRegion().textContent).toBe('Saved bookmark "Hero"');
    expect(getAssertiveRegion().textContent).toBe('');
    expect(document.activeElement).toBe(button);

    act(() => {
      announceFn('Could not import PDF "deck.pdf"', { politeness: 'assertive' });
    });
    expect(getAssertiveRegion().textContent).toBe('Could not import PDF "deck.pdf"');
    expect(getPoliteRegion().textContent).toBe('Saved bookmark "Hero"');
    expect(document.activeElement).toBe(button);
  });

  it('debounces rapid polite messages without cancelling assertive alerts', () => {
    vi.useFakeTimers();
    let announceFn: AnnounceFn = () => {};
    const Harness: React.FC = () => {
      announceFn = useAnnounce();
      return null;
    };

    renderIntoDom(
      <LiveAnnouncerProvider>
        <Harness />
      </LiveAnnouncerProvider>
    );

    act(() => {
      announceFn('1 of 10 matches', { politeness: 'polite', debounceMs: 300 });
      vi.advanceTimersByTime(150);
      announceFn('1 of 4 matches', { politeness: 'polite', debounceMs: 300 });
      announceFn('Cycle detected in Agent Pipeline', { politeness: 'assertive' });
    });

    expect(getAssertiveRegion().textContent).toBe('Cycle detected in Agent Pipeline');
    expect(getPoliteRegion().textContent).toBe('');

    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(getPoliteRegion().textContent).toBe('');

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(getPoliteRegion().textContent).toBe('1 of 4 matches');
  });

  it('replays duplicate consecutive messages by clearing and re-applying on the next animation frame', () => {
    const rafQueue: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafQueue.push(cb);
      return rafQueue.length;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

    let announceFn: AnnounceFn = () => {};
    const Harness: React.FC = () => {
      announceFn = useAnnounce();
      return null;
    };

    renderIntoDom(
      <LiveAnnouncerProvider>
        <Harness />
      </LiveAnnouncerProvider>
    );

    act(() => {
      announceFn('Copied to clipboard');
    });
    expect(getPoliteRegion().textContent).toBe('Copied to clipboard');

    act(() => {
      announceFn('Copied to clipboard');
    });
    // Cleared synchronously before the next animation frame
    expect(getPoliteRegion().textContent).toBe('');
    expect(rafQueue.length).toBe(1);

    act(() => {
      rafQueue.shift()!(16);
    });
    expect(getPoliteRegion().textContent).toBe('Copied to clipboard');
  });
});

describe('Component accessibility live-region integrations', () => {
  it('FindReplaceBar announces debounced match counts, match stepping, and replacements', () => {
    vi.useFakeTimers();
    const stickies: StickyElement[] = [
      {
        id: 's1',
        type: 'sticky',
        x: 0,
        y: 0,
        width: 200,
        height: 150,
        color: '#fef08a',
        text: 'Design sprint kickoff',
        zIndex: 1,
        updatedAt: 1,
      },
      {
        id: 's2',
        type: 'sticky',
        x: 240,
        y: 0,
        width: 200,
        height: 150,
        color: '#fef08a',
        text: 'Design review checklist',
        zIndex: 2,
        updatedAt: 2,
      },
    ];

    const onFocusMatch = vi.fn();
    const onApplyReplace = vi.fn();

    renderIntoDom(
      <LiveAnnouncerProvider>
        <FindReplaceBar
          open
          darkMode={false}
          elements={stickies}
          onClose={() => {}}
          onFocusMatch={onFocusMatch}
          onApplyReplace={onApplyReplace}
        />
      </LiveAnnouncerProvider>
    );

    const findInput = container.querySelector(
      'input[placeholder="Find text on canvas..."]'
    ) as HTMLInputElement;
    const replaceInput = container.querySelector(
      'input[placeholder="Replace with..."]'
    ) as HTMLInputElement;

    const nativeValueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value'
    )!.set!;

    act(() => {
      nativeValueSetter.call(findInput, 'Design');
      findInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    // Not announced yet before 300ms debounce
    expect(getPoliteRegion().textContent).toBe('');

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(getPoliteRegion().textContent).toBe('1 of 2 matches');

    // Step to next match
    const nextBtn = container.querySelector('button[title="Next match"]') as HTMLButtonElement;
    act(() => {
      nextBtn.click();
    });
    expect(onFocusMatch).toHaveBeenCalledTimes(1);
    expect(getPoliteRegion().textContent).toBe('2 of 2 matches');

    // Replace all
    act(() => {
      nativeValueSetter.call(replaceInput, 'Product');
      replaceInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const replaceAllBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'All'
    )!;
    act(() => {
      replaceAllBtn.click();
    });
    expect(onApplyReplace).toHaveBeenCalledTimes(1);
    expect(getPoliteRegion().textContent).toBe('Replaced 2 matches');
  });

  it('AICopilotDrawer exposes role="log" and announces busy start and completion', async () => {
    let resolveAI!: (value: Awaited<ReturnType<typeof aiAssistant.runAIDesignAssistant>>) => void;
    vi.spyOn(aiAssistant, 'runAIDesignAssistant').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveAI = resolve;
        })
    );

    renderIntoDom(
      <LiveAnnouncerProvider>
        <AICopilotDrawer
          open
          darkMode={false}
          glassmorphism={false}
          reducedMotion
          elements={[]}
          selectedIds={[]}
          activeProviderId="openai"
          aiVault={createInitialAIVault()}
          authSession={null}
          authorName="Alex"
          getViewportCenterWorld={() => ({ x: 0, y: 0 })}
          onChangeActiveProvider={() => {}}
          onUpdateProviderConfig={() => {}}
          onOpenAIKeyVault={() => {}}
          onClose={() => {}}
          onSpawnElements={() => {}}
          onUpdateElements={() => {}}
          onSpawnSuggestedStickies={() => {}}
        />
      </LiveAnnouncerProvider>
    );

    const logRegion = container.querySelector('[role="log"]');
    expect(logRegion).not.toBeNull();
    expect(logRegion?.getAttribute('aria-live')).toBe('polite');

    const polishBtn = container.querySelector(
      'button[title="Polish UX copy on selected items"]'
    ) as HTMLButtonElement;

    act(() => {
      polishBtn.click();
    });

    expect(getPoliteRegion().textContent).toContain('Crafting visuals with');

    await act(async () => {
      resolveAI({
        reply: 'Polished selected copy.',
        providerLabel: 'Local Studio AI',
        usedLiveApi: false,
      });
    });

    expect(getPoliteRegion().textContent).toBe('AI Copilot response ready from Local Studio AI.');
  });

  it('TopBar exposes role="timer" with aria-live="off" on focusTimerLabel', () => {
    renderIntoDom(
      <LiveAnnouncerProvider>
        <TopBar
          boardTitle="Sprint Board"
          onChangeBoardTitle={() => {}}
          workspaceBoardCount={1}
          onOpenWorkspace={() => {}}
          roomId="room-1"
          connectionStatus="connected"
          profile={{ peerId: 'u1', name: 'Alex', color: '#6366f1' }}
          onUpdateProfile={() => {}}
          peers={[]}
          followingPeerId={null}
          onToggleFollowPeer={() => {}}
          configuredAICount={0}
          authSession={null}
          frameCount={0}
          isPresenting={false}
          onTogglePresentation={() => {}}
          onOpenPrototypePlayer={() => {}}
          isTimelineOpen={false}
          onToggleTimeline={() => {}}
          isLayersOpen={false}
          onToggleLayers={() => {}}
          onOpenCommandPalette={() => {}}
          onOpenCustomizeModal={() => {}}
          onOpenShortcutsModal={() => {}}
          onFitBoard={() => {}}
          onToggleZenMode={() => {}}
          inHuddle={false}
          huddleMuted={false}
          huddlePeerCount={0}
          onVoiceTranscript={() => {}}
          onJoinHuddle={() => {}}
          onLeaveHuddle={() => {}}
          onToggleHuddleMute={() => {}}
          activeSettingsCount={0}
          isAICopilotOpen={false}
          onToggleAICopilot={() => {}}
          zoom={1}
          darkMode={false}
          glassmorphism={false}
          reducedMotion
          onZoomIn={() => {}}
          onZoomOut={() => {}}
          onResetView={() => {}}
          onOpenTemplates={() => {}}
          onOpenAIModal={() => {}}
          onOpenExportModal={() => {}}
          onOpenShareModal={() => {}}
          onOpenSettings={() => {}}
          soloMode
          onToggleSoloMode={() => {}}
          isNotesOpen={false}
          onToggleNotes={() => {}}
          focusTimerLabel="24:59"
        />
      </LiveAnnouncerProvider>
    );

    const timer = container.querySelector('[role="timer"]');
    expect(timer).not.toBeNull();
    expect(timer?.getAttribute('aria-live')).toBe('off');
    expect(timer?.textContent).toBe('24:59');
  });

  it('DesignerWidgetCard timers expose role="timer", stay silent on ticks, and announce completion at 0', () => {
    vi.useFakeTimers();
    const pomodoroWidget: WidgetElement = {
      id: 'w-pomodoro',
      type: 'widget',
      widgetKind: 'pomodoro-timer',
      x: 0,
      y: 0,
      width: 320,
      height: 220,
      color: '#f97316',
      zIndex: 1,
      updatedAt: 1,
      data: {
        durationSec: 2,
        remainingSec: 2,
        running: true,
        presetLabel: '2m',
      },
    };

    const onLiveUpdateData = vi.fn();

    renderIntoDom(
      <LiveAnnouncerProvider>
        <DesignerWidgetCard
          element={pomodoroWidget}
          darkMode={false}
          activeProviderId="openai"
          aiVault={createInitialAIVault()}
          authSession={null}
          onChangeActiveProvider={() => {}}
          onOpenAIModal={() => {}}
          onUpdateData={() => {}}
          onLiveUpdateData={onLiveUpdateData}
          onSelectColor={() => {}}
          onSpawnStickyCluster={() => {}}
          onSpawnArtboardFrame={() => {}}
        />
      </LiveAnnouncerProvider>
    );

    const timer = container.querySelector('[role="timer"]');
    expect(timer).not.toBeNull();
    expect(timer?.getAttribute('aria-live')).toBe('off');

    // First tick: 2 -> 1 (should remain silent)
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(onLiveUpdateData).toHaveBeenCalledWith('w-pomodoro', {
      remainingSec: 1,
      running: true,
    });
    expect(getPoliteRegion().textContent).toBe('');

    // Second tick: 1 -> 0 (should announce completion)
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(onLiveUpdateData).toHaveBeenCalledWith('w-pomodoro', {
      remainingSec: 0,
      running: false,
    });
    expect(getPoliteRegion().textContent).toBe('Pomodoro timer complete.');
  });

  it('DesignerWidgetCard Meeting Agenda exposes role="timer" and announces completion', () => {
    vi.useFakeTimers();
    const agendaWidget: WidgetElement = {
      id: 'w-agenda',
      type: 'widget',
      widgetKind: 'meeting-agenda',
      x: 0,
      y: 0,
      width: 340,
      height: 260,
      color: '#f97316',
      zIndex: 1,
      updatedAt: 1,
      data: {
        items: [{ id: 'i1', title: 'Kickoff', minutes: 1, done: false }],
        activeIndex: 0,
        remainingSec: 1,
        running: true,
      },
    };

    renderIntoDom(
      <LiveAnnouncerProvider>
        <DesignerWidgetCard
          element={agendaWidget}
          darkMode={false}
          activeProviderId="openai"
          aiVault={createInitialAIVault()}
          authSession={null}
          onChangeActiveProvider={() => {}}
          onOpenAIModal={() => {}}
          onUpdateData={() => {}}
          onLiveUpdateData={() => {}}
          onSelectColor={() => {}}
          onSpawnStickyCluster={() => {}}
          onSpawnArtboardFrame={() => {}}
        />
      </LiveAnnouncerProvider>
    );

    const timer = container.querySelector('[role="timer"]');
    expect(timer).not.toBeNull();
    expect(timer?.getAttribute('aria-live')).toBe('off');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(getPoliteRegion().textContent).toBe('Meeting agenda timer complete.');
  });

  it('DesignerWidgetCard announces clipboard copy confirmation', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    const colorWidget: WidgetElement = {
      id: 'w-color',
      type: 'widget',
      widgetKind: 'palette-generator',
      x: 0,
      y: 0,
      width: 320,
      height: 260,
      color: '#6366f1',
      zIndex: 1,
      updatedAt: 1,
      data: {
        seed: '#6366f1',
        mode: 'analogous',
      },
    };

    renderIntoDom(
      <LiveAnnouncerProvider>
        <DesignerWidgetCard
          element={colorWidget}
          darkMode={false}
          activeProviderId="openai"
          aiVault={createInitialAIVault()}
          authSession={null}
          onChangeActiveProvider={() => {}}
          onOpenAIModal={() => {}}
          onUpdateData={() => {}}
          onSelectColor={() => {}}
          onSpawnStickyCluster={() => {}}
          onSpawnArtboardFrame={() => {}}
        />
      </LiveAnnouncerProvider>
    );

    const swatchBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.getAttribute('title')?.startsWith('Use & Copy ')
    ) as HTMLButtonElement;
    expect(swatchBtn).toBeDefined();

    await act(async () => {
      swatchBtn.click();
    });

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(getPoliteRegion().textContent).toContain('Copied');
    expect(getPoliteRegion().textContent).toContain('to clipboard');
  });
});
