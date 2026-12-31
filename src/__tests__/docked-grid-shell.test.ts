import { describe, it, expect } from 'vitest';
import { computeFocusPanDelta, type RectLike } from '../utils/geometry';

const stageRect: RectLike = {
  left: 256,
  top: 48,
  right: 992,
  bottom: 740,
  width: 736,
  height: 692,
};

describe('Docked Grid Shell — computeFocusPanDelta (WCAG 2.2 SC 2.4.11)', () => {
  it('returns zero delta when focused element is already completely inside safe stage bounds', () => {
    const target: RectLike = {
      left: 400,
      top: 200,
      right: 520,
      bottom: 240,
      width: 120,
      height: 40,
    };
    expect(computeFocusPanDelta(target, stageRect)).toEqual({ dx: 0, dy: 0 });
  });

  it('pans downward when focused canvas element is above the stage top edge (behind TopBar)', () => {
    const target: RectLike = {
      left: 420,
      top: 10,
      right: 540,
      bottom: 42,
      width: 120,
      height: 32,
    };
    const delta = computeFocusPanDelta(target, stageRect, { padTop: 28 });
    expect(delta.dx).toBe(0);
    expect(delta.dy).toBe(48 + 28 - 10); // 66px downward pan
    expect(target.top + delta.dy).toBeGreaterThanOrEqual(stageRect.top + 28);
  });

  it('pans right and up when focused canvas element is outside left and bottom stage edges', () => {
    const target: RectLike = {
      left: 180,
      top: 720,
      right: 260,
      bottom: 760,
      width: 80,
      height: 40,
    };
    const delta = computeFocusPanDelta(target, stageRect, {
      padLeft: 28,
      padBottom: 28,
    });
    expect(delta.dx).toBe(256 + 28 - 180);
    expect(delta.dy).toBe(740 - 28 - 760);
    expect(target.left + delta.dx).toBeGreaterThanOrEqual(stageRect.left + 28);
    expect(target.bottom + delta.dy).toBeLessThanOrEqual(stageRect.bottom - 28);
  });

  it('respects extra ruler padding when rulers are enabled', () => {
    const target: RectLike = {
      left: 270,
      top: 60,
      right: 350,
      bottom: 90,
      width: 80,
      height: 30,
    };
    const delta = computeFocusPanDelta(target, stageRect, {
      padTop: 44,
      padLeft: 44,
    });
    expect(delta.dx).toBe(256 + 44 - 270);
    expect(delta.dy).toBe(48 + 44 - 60);
  });

  it('nudges focused element clear of an internal stage minimap overlay', () => {
    const minimapRect: RectLike = {
      left: 788,
      top: 602,
      right: 976,
      bottom: 724,
      width: 188,
      height: 122,
    };
    const target: RectLike = {
      left: 820,
      top: 640,
      right: 900,
      bottom: 676,
      width: 80,
      height: 36,
    };
    const delta = computeFocusPanDelta(target, stageRect, {
      avoidRect: minimapRect,
    });
    expect(delta.dy).toBeLessThan(0);
    expect(target.bottom + delta.dy).toBeLessThanOrEqual(minimapRect.top - 16);
  });
});
