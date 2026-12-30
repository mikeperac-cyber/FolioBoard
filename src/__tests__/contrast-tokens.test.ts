import { describe, expect, it } from 'vitest';
import { STUDIO_THEMES } from '../services/studioCustomization';
import { DESIGNER_WIDGETS } from '../data/widgetsRegistry';
import { BOARD_TEMPLATES } from '../data/templates';
import {
  getAccessibleAccentPair,
  getAccessibleTextColor,
  getContrastRatio,
} from '../utils/geometry';
import type { StudioThemeId } from '../types/whiteboard';

describe('Semantic Contrast Tokens & Auto-Contrast Utilities (WCAG 2.2 SC 1.4.3)', () => {
  it('ensures all 8 STUDIO_THEMES token pairs meet >= 4.5:1 normal-text contrast', () => {
    const themeIds = Object.keys(STUDIO_THEMES) as StudioThemeId[];
    expect(themeIds).toHaveLength(8);

    for (const id of themeIds) {
      const theme = STUDIO_THEMES[id];
      const modalSurface = theme.isDark ? '#18181b' : '#ffffff';

      // Primary text vs canvas & modal surface
      expect(
        getContrastRatio(theme.textColor, theme.canvasBg),
        `${id}: textColor vs canvasBg`
      ).toBeGreaterThanOrEqual(4.5);

      // Muted text vs canvas & modal surface
      expect(
        getContrastRatio(theme.textMuted, theme.canvasBg),
        `${id}: textMuted vs canvasBg`
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        getContrastRatio(theme.textMuted, modalSurface),
        `${id}: textMuted vs modalSurface`
      ).toBeGreaterThanOrEqual(4.5);

      // Neutral badge foreground vs background
      expect(
        getContrastRatio(theme.badgeFg, theme.badgeBg),
        `${id}: badgeFg vs badgeBg`
      ).toBeGreaterThanOrEqual(4.5);

      // Accent foreground vs background
      expect(
        getContrastRatio(theme.accentFg, theme.accentBg),
        `${id}: accentFg vs accentBg`
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('ensures all DESIGNER_WIDGETS accents achieve >= 4.5:1 via auto-contrast helpers', () => {
    expect(DESIGNER_WIDGETS.length).toBeGreaterThan(0);

    for (const widget of DESIGNER_WIDGETS) {
      const textColor = getAccessibleTextColor(widget.accent);
      expect(
        getContrastRatio(textColor, widget.accent),
        `widget ${widget.kind} (${widget.accent}) getAccessibleTextColor`
      ).toBeGreaterThanOrEqual(4.5);

      const pair = getAccessibleAccentPair(widget.accent);
      expect(
        getContrastRatio(pair.color, pair.backgroundColor),
        `widget ${widget.kind} (${widget.accent}) getAccessibleAccentPair`
      ).toBeGreaterThanOrEqual(4.5);
      expect(pair.contrastRatio).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('ensures all BOARD_TEMPLATES accents achieve >= 4.5:1 via getAccessibleAccentPair', () => {
    expect(BOARD_TEMPLATES.length).toBeGreaterThan(0);

    for (const tpl of BOARD_TEMPLATES) {
      const pair = getAccessibleAccentPair(tpl.accent);
      expect(
        getContrastRatio(pair.color, pair.backgroundColor),
        `template ${tpl.id} (${tpl.accent})`
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('selects accessible foregrounds for bright, mid-tone, and dark colors', () => {
    // Bright fills should receive dark #18181b text
    expect(getAccessibleTextColor('#38bdf8')).toBe('#18181b');
    expect(getAccessibleTextColor('#10b981')).toBe('#18181b');
    expect(getAccessibleTextColor('#ec4899')).toBe('#18181b');
    expect(getAccessibleTextColor('#fde047')).toBe('#18181b');

    // Dark fills should receive #ffffff text
    expect(getAccessibleTextColor('#18181b')).toBe('#ffffff');
    expect(getAccessibleTextColor('#4f46e5')).toBe('#ffffff');
    expect(getAccessibleTextColor('#1e1b4b')).toBe('#ffffff');

    // Mid-tone fills where both #ffffff and #18181b fail 4.5:1 still pass >= 4.5:1
    for (const midHex of ['#6366f1', '#8b5cf6', '#a855f7', '#0284c7']) {
      const fg = getAccessibleTextColor(midHex);
      expect(getContrastRatio(fg, midHex)).toBeGreaterThanOrEqual(4.5);

      const pair = getAccessibleAccentPair(midHex);
      expect(pair.color).toBe('#ffffff');
      expect(getContrastRatio(pair.color, pair.backgroundColor)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('guarantees >= 4.5:1 contrast for frame slide badge color #ec4899', () => {
    const pair = getAccessibleAccentPair('#ec4899');
    expect(pair.backgroundColor).toBe('#ec4899');
    expect(pair.color).toBe('#18181b');
    expect(pair.contrastRatio).toBeGreaterThanOrEqual(4.5);
  });
});
