import { useCallback, useRef, useState } from 'react';

export type LeftSlotPanel = 'layers' | 'aiCopilot';
export type RightSlotPanel = 'notes';
export type BottomSlotPanel = 'widgets' | 'timeline';

export type PanelSlotName = 'left' | 'right' | 'bottom';
export type SlotPanelId = LeftSlotPanel | RightSlotPanel | BottomSlotPanel;

export interface WorkspacePanelSlotsState {
  left: LeftSlotPanel | null;
  right: RightSlotPanel | null;
  bottom: BottomSlotPanel | null;
}

export const INITIAL_PANEL_SLOTS: WorkspacePanelSlotsState = {
  left: null,
  right: null,
  bottom: null,
};

export function panelToSlot(panel: SlotPanelId): PanelSlotName {
  if (panel === 'layers' || panel === 'aiCopilot') return 'left';
  if (panel === 'notes') return 'right';
  return 'bottom';
}

export type PanelSlotAction =
  | { type: 'open'; panel: SlotPanelId }
  | { type: 'close'; panel: SlotPanelId }
  | { type: 'toggle'; panel: SlotPanelId }
  | { type: 'closeSlot'; slot: PanelSlotName }
  | { type: 'closeAll' };

export function reducePanelSlots(
  state: WorkspacePanelSlotsState,
  action: PanelSlotAction
): WorkspacePanelSlotsState {
  switch (action.type) {
    case 'open': {
      const slot = panelToSlot(action.panel);
      if (state[slot] === action.panel) return state;
      return { ...state, [slot]: action.panel };
    }
    case 'close': {
      const slot = panelToSlot(action.panel);
      if (state[slot] !== action.panel) return state;
      return { ...state, [slot]: null };
    }
    case 'toggle': {
      const slot = panelToSlot(action.panel);
      const next = state[slot] === action.panel ? null : action.panel;
      return { ...state, [slot]: next };
    }
    case 'closeSlot': {
      if (state[action.slot] === null) return state;
      return { ...state, [action.slot]: null };
    }
    case 'closeAll': {
      if (state.left === null && state.right === null && state.bottom === null) {
        return state;
      }
      return INITIAL_PANEL_SLOTS;
    }
  }
}

function resolveTriggerElement(
  saved: HTMLElement | null | undefined,
  panel: SlotPanelId | null
): HTMLElement | null {
  if (saved && saved.isConnected) return saved;
  if (panel && typeof document !== 'undefined') {
    return document.querySelector<HTMLElement>(`[data-slot-trigger="${panel}"]`);
  }
  return null;
}

export interface CloseSlotOptions {
  restoreFocus?: boolean;
}

export function useWorkspacePanelSlots() {
  const [slots, setSlots] = useState<WorkspacePanelSlotsState>(INITIAL_PANEL_SLOTS);
  const slotsRef = useRef<WorkspacePanelSlotsState>(slots);
  slotsRef.current = slots;

  const slotTriggersRef = useRef<Partial<Record<PanelSlotName, HTMLElement | null>>>({});

  const captureTrigger = useCallback((slot: PanelSlotName, triggerEl?: HTMLElement | null) => {
    if (triggerEl && triggerEl.isConnected) {
      slotTriggersRef.current[slot] = triggerEl;
      return;
    }
    if (typeof document !== 'undefined') {
      const active = document.activeElement;
      if (active instanceof HTMLElement && active !== document.body) {
        slotTriggersRef.current[slot] = active;
      }
    }
  }, []);

  const restoreTriggerFocus = useCallback((slot: PanelSlotName, closingPanel: SlotPanelId | null) => {
    const target = resolveTriggerElement(slotTriggersRef.current[slot], closingPanel);
    slotTriggersRef.current[slot] = null;
    if (!target) return;
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => {
        if (target.isConnected) {
          target.focus({ preventScroll: true });
        }
      });
    } else if (target.isConnected) {
      target.focus({ preventScroll: true });
    }
  }, []);

  const openPanel = useCallback(
    (panel: SlotPanelId, triggerEl?: HTMLElement | null) => {
      const slot = panelToSlot(panel);
      captureTrigger(slot, triggerEl);
      setSlots((prev) => reducePanelSlots(prev, { type: 'open', panel }));
    },
    [captureTrigger]
  );

  const closePanel = useCallback(
    (panel: SlotPanelId, options?: CloseSlotOptions) => {
      const slot = panelToSlot(panel);
      const wasActive = slotsRef.current[slot] === panel;
      setSlots((prev) => reducePanelSlots(prev, { type: 'close', panel }));
      if (wasActive && options?.restoreFocus) {
        restoreTriggerFocus(slot, panel);
      }
    },
    [restoreTriggerFocus]
  );

  const togglePanel = useCallback(
    (panel: SlotPanelId, triggerEl?: HTMLElement | null) => {
      const slot = panelToSlot(panel);
      const isClosing = slotsRef.current[slot] === panel;
      if (!isClosing) {
        captureTrigger(slot, triggerEl);
      }
      setSlots((prev) => reducePanelSlots(prev, { type: 'toggle', panel }));
    },
    [captureTrigger]
  );

  const closeSlot = useCallback(
    (slot: PanelSlotName, options?: CloseSlotOptions) => {
      const closingPanel = slotsRef.current[slot];
      setSlots((prev) => reducePanelSlots(prev, { type: 'closeSlot', slot }));
      if (closingPanel && options?.restoreFocus) {
        restoreTriggerFocus(slot, closingPanel);
      }
    },
    [restoreTriggerFocus]
  );

  const closeAllSlots = useCallback(() => {
    slotTriggersRef.current = {};
    setSlots((prev) => reducePanelSlots(prev, { type: 'closeAll' }));
  }, []);

  return {
    slots,
    layersOpen: slots.left === 'layers',
    aiCopilotOpen: slots.left === 'aiCopilot',
    notesOpen: slots.right === 'notes',
    widgetsOpen: slots.bottom === 'widgets',
    timelineOpen: slots.bottom === 'timeline',
    openPanel,
    closePanel,
    togglePanel,
    closeSlot,
    closeAllSlots,
  };
}
