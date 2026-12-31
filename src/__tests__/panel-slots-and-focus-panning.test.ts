import { describe, expect, it } from 'vitest';
import {
  INITIAL_PANEL_SLOTS,
  panelToSlot,
  reducePanelSlots,
} from '../hooks/useWorkspacePanelSlots';
import {
  computeFocusPanDelta,
  computeSafeViewportBounds,
  type OccluderRect,
} from '../hooks/useFocusIntoSafeViewport';

describe('useWorkspacePanelSlots reducer', () => {
  it('maps each slot drawer to its expected viewport slot', () => {
    expect(panelToSlot('layers')).toBe('left');
    expect(panelToSlot('aiCopilot')).toBe('left');
    expect(panelToSlot('notes')).toBe('right');
    expect(panelToSlot('widgets')).toBe('bottom');
    expect(panelToSlot('timeline')).toBe('bottom');
  });

  it('enforces mutual exclusion in the left slot (layers vs aiCopilot)', () => {
    let state = reducePanelSlots(INITIAL_PANEL_SLOTS, { type: 'toggle', panel: 'layers' });
    expect(state.left).toBe('layers');

    state = reducePanelSlots(state, { type: 'toggle', panel: 'aiCopilot' });
    expect(state.left).toBe('aiCopilot');

    state = reducePanelSlots(state, { type: 'toggle', panel: 'aiCopilot' });
    expect(state.left).toBeNull();
  });

  it('enforces mutual exclusion in the bottom slot (widgets vs timeline)', () => {
    let state = reducePanelSlots(INITIAL_PANEL_SLOTS, { type: 'open', panel: 'timeline' });
    expect(state.bottom).toBe('timeline');

    state = reducePanelSlots(state, { type: 'toggle', panel: 'widgets' });
    expect(state.bottom).toBe('widgets');

    state = reducePanelSlots(state, { type: 'open', panel: 'timeline' });
    expect(state.bottom).toBe('timeline');
  });

  it('allows non-colliding slots to stay open independently and closes cleanly', () => {
    let state = reducePanelSlots(INITIAL_PANEL_SLOTS, { type: 'open', panel: 'layers' });
    state = reducePanelSlots(state, { type: 'open', panel: 'notes' });
    state = reducePanelSlots(state, { type: 'open', panel: 'timeline' });

    expect(state).toEqual({
      left: 'layers',
      right: 'notes',
      bottom: 'timeline',
    });

    state = reducePanelSlots(state, { type: 'closeSlot', slot: 'right' });
    expect(state).toEqual({
      left: 'layers',
      right: null,
      bottom: 'timeline',
    });

    state = reducePanelSlots(state, { type: 'closeAll' });
    expect(state).toEqual(INITIAL_PANEL_SLOTS);
  });
});

describe('useFocusIntoSafeViewport geometry', () => {
  const desktopChrome: OccluderRect[] = [
    { edge: 'top', left: 12, top: 12, right: 1268, bottom: 56 },
    { edge: 'bottom', left: 360, top: 736, right: 920, bottom: 784 },
    { edge: 'overlay', left: 1084, top: 670, right: 1264, bottom: 780 }, // Minimap
  ];

  it('computes safe-area insets with 16px breathing margin', () => {
    const safe = computeSafeViewportBounds(
      1280,
      800,
      [
        ...desktopChrome,
        { edge: 'left', left: 28, top: 80, right: 284, bottom: 650 },
        { edge: 'right', left: 976, top: 80, right: 1264, bottom: 660 },
      ],
      16
    );

    expect(safe).toEqual({
      top: 72, // 56 + 16
      bottom: 720, // 736 - 16
      left: 300, // 284 + 16
      right: 960, // 976 - 16
    });
  });

  it('returns zero delta when focused control is already unobstructed', () => {
    const delta = computeFocusPanDelta(
      { left: 480, top: 260, right: 560, bottom: 300, width: 80, height: 40 },
      { width: 1280, height: 800 },
      desktopChrome
    );
    expect(delta).toEqual({ dx: 0, dy: 0 });
  });

  it('pans downward when focused control is behind TopBar', () => {
    const delta = computeFocusPanDelta(
      { left: 500, top: 20, right: 580, bottom: 48, width: 80, height: 28 },
      { width: 1280, height: 800 },
      desktopChrome
    );
    expect(delta.dx).toBe(0);
    expect(delta.dy).toBe(52); // 72 - 20 = 52
  });

  it('pans upward when focused control is behind BottomDock or WidgetsDrawer', () => {
    const withWidgets: OccluderRect[] = [
      ...desktopChrome,
      { edge: 'bottom', left: 250, top: 420, right: 1030, bottom: 704 },
    ];
    const delta = computeFocusPanDelta(
      { left: 500, top: 520, right: 580, bottom: 560, width: 80, height: 40 },
      { width: 1280, height: 800 },
      withWidgets
    );
    expect(delta.dx).toBe(0);
    expect(delta.dy).toBe(404 - 560); // 420 - 16 - 560 = -156
  });

  it('pans horizontally out from behind open left and right drawers', () => {
    const withSideDrawers: OccluderRect[] = [
      ...desktopChrome,
      { edge: 'left', left: 16, top: 80, right: 424, bottom: 704 },
      { edge: 'right', left: 976, top: 80, right: 1264, bottom: 660 },
    ];

    const behindLeft = computeFocusPanDelta(
      { left: 120, top: 300, right: 200, bottom: 340, width: 80, height: 40 },
      { width: 1280, height: 800 },
      withSideDrawers
    );
    expect(behindLeft.dx).toBe(440 - 120); // 424 + 16 - 120 = 320
    expect(behindLeft.dy).toBe(0);

    const behindRight = computeFocusPanDelta(
      { left: 1020, top: 300, right: 1100, bottom: 340, width: 80, height: 40 },
      { width: 1280, height: 800 },
      withSideDrawers
    );
    expect(behindRight.dx).toBe(960 - 1100); // 976 - 16 - 1100 = -140
    expect(behindRight.dy).toBe(0);
  });

  it('pans clear of corner overlay occluders like MinimapAndHud at 1024x768', () => {
    const compactChrome: OccluderRect[] = [
      { edge: 'top', left: 12, top: 12, right: 1012, bottom: 56 },
      { edge: 'bottom', left: 260, top: 704, right: 764, bottom: 752 },
      { edge: 'overlay', left: 828, top: 638, right: 1008, bottom: 748 },
    ];
    const behindMinimap = {
      left: 880,
      top: 650,
      right: 940,
      bottom: 682,
      width: 60,
      height: 32,
    };
    const delta = computeFocusPanDelta(
      behindMinimap,
      { width: 1024, height: 768 },
      compactChrome
    );

    // After shifting, focused rect must not intersect the minimap + 16px margin
    const shiftedLeft = behindMinimap.left + delta.dx;
    const shiftedRight = behindMinimap.right + delta.dx;
    const shiftedTop = behindMinimap.top + delta.dy;
    const shiftedBottom = behindMinimap.bottom + delta.dy;

    const intersectsMinimap =
      shiftedLeft < 1008 + 16 &&
      shiftedRight > 828 - 16 &&
      shiftedTop < 748 + 16 &&
      shiftedBottom > 638 - 16;

    expect(intersectsMinimap).toBe(false);
    expect(delta.dx !== 0 || delta.dy !== 0).toBe(true);
  });
});
