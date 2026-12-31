import type {
  CanvasElement,
  CopiedElementStyle,
  CustomColorPalette,
  StudioCustomizationConfig,
  StudioThemeId,
  ToolType,
} from '../types/whiteboard';

export interface StudioThemeDefinition {
  id: StudioThemeId;
  name: string;
  tagline: string;
  isDark: boolean;
  canvasBg: string;
  gridDotColor: string;
  surfaceBg: string;
  surfaceBorder: string;
  textColor: string;
  textMuted: string;
  badgeBg: string;
  badgeFg: string;
  accentBg: string;
  accentFg: string;
  defaultAccent: string;
  previewSwatches: [string, string, string];
}

export const STUDIO_THEMES: Record<StudioThemeId, StudioThemeDefinition> = {
  alabaster: {
    id: 'alabaster',
    name: 'Alabaster Paper',
    tagline: 'Crisp studio daylight canvas',
    isDark: false,
    canvasBg: '#f7f8fb',
    gridDotColor: 'rgba(15,23,42,0.14)',
    surfaceBg: 'rgba(255,255,255,0.92)',
    surfaceBorder: 'rgba(228,228,231,0.9)',
    textColor: '#18181b',
    textMuted: '#52525b',
    badgeBg: '#e4e4e7',
    badgeFg: '#27272a',
    accentBg: '#4f46e5',
    accentFg: '#ffffff',
    defaultAccent: '#6366f1',
    previewSwatches: ['#f7f8fb', '#ffffff', '#6366f1'],
  },
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian Dark',
    tagline: 'Deep graphite high-contrast mode',
    isDark: true,
    canvasBg: '#0b0b0e',
    gridDotColor: 'rgba(255,255,255,0.13)',
    surfaceBg: 'rgba(24,24,27,0.92)',
    surfaceBorder: 'rgba(63,63,70,0.85)',
    textColor: '#f4f4f5',
    textMuted: '#a1a1aa',
    badgeBg: '#27272a',
    badgeFg: '#e4e4e7',
    accentBg: '#4f46e5',
    accentFg: '#ffffff',
    defaultAccent: '#6366f1',
    previewSwatches: ['#0b0b0e', '#18181b', '#6366f1'],
  },
  blueprint: {
    id: 'blueprint',
    name: 'Blueprint Architect',
    tagline: 'Cobalt drafting table aesthetic',
    isDark: true,
    canvasBg: '#0a192f',
    gridDotColor: 'rgba(125,211,252,0.22)',
    surfaceBg: 'rgba(15,33,61,0.92)',
    surfaceBorder: 'rgba(56,189,248,0.25)',
    textColor: '#e0f2fe',
    textMuted: '#93c5fd',
    badgeBg: '#1e3a5f',
    badgeFg: '#e0f2fe',
    accentBg: '#38bdf8',
    accentFg: '#18181b',
    defaultAccent: '#38bdf8',
    previewSwatches: ['#0a192f', '#0f213d', '#38bdf8'],
  },
  parchment: {
    id: 'parchment',
    name: 'Warm Parchment',
    tagline: 'Editorial cream paper warmth',
    isDark: false,
    canvasBg: '#f9f5eb',
    gridDotColor: 'rgba(120,84,42,0.16)',
    surfaceBg: 'rgba(255,252,245,0.92)',
    surfaceBorder: 'rgba(214,199,172,0.8)',
    textColor: '#292118',
    textMuted: '#57534e',
    badgeBg: '#ece4d4',
    badgeFg: '#292118',
    accentBg: '#d97706',
    accentFg: '#18181b',
    defaultAccent: '#d97706',
    previewSwatches: ['#f9f5eb', '#fffcf5', '#d97706'],
  },
  sage: {
    id: 'sage',
    name: 'Botanical Sage',
    tagline: 'Calm mint studio atmosphere',
    isDark: false,
    canvasBg: '#eff5f1',
    gridDotColor: 'rgba(16,82,58,0.15)',
    surfaceBg: 'rgba(252,255,253,0.92)',
    surfaceBorder: 'rgba(167,209,184,0.75)',
    textColor: '#12261e',
    textMuted: '#3f5a4f',
    badgeBg: '#dbece2',
    badgeFg: '#12261e',
    accentBg: '#10b981',
    accentFg: '#18181b',
    defaultAccent: '#10b981',
    previewSwatches: ['#eff5f1', '#fcfffd', '#10b981'],
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight Velvet',
    tagline: 'Deep violet-noir nocturnal space',
    isDark: true,
    canvasBg: '#120e1c',
    gridDotColor: 'rgba(196,181,253,0.18)',
    surfaceBg: 'rgba(28,21,43,0.92)',
    surfaceBorder: 'rgba(139,92,246,0.28)',
    textColor: '#ede9fe',
    textMuted: '#c4b5fd',
    badgeBg: '#2e2249',
    badgeFg: '#ede9fe',
    accentBg: '#9333ea',
    accentFg: '#ffffff',
    defaultAccent: '#a855f7',
    previewSwatches: ['#120e1c', '#1c152b', '#a855f7'],
  },
  nordic: {
    id: 'nordic',
    name: 'Nordic Slate',
    tagline: 'Arctic fjord slate & frost',
    isDark: true,
    canvasBg: '#161b22',
    gridDotColor: 'rgba(148,163,184,0.18)',
    surfaceBg: 'rgba(30,37,48,0.92)',
    surfaceBorder: 'rgba(100,116,139,0.45)',
    textColor: '#e2e8f0',
    textMuted: '#94a3b8',
    badgeBg: '#273244',
    badgeFg: '#e2e8f0',
    accentBg: '#0ea5e9',
    accentFg: '#18181b',
    defaultAccent: '#0ea5e9',
    previewSwatches: ['#161b22', '#1e2530', '#0ea5e9'],
  },
  champagne: {
    id: 'champagne',
    name: 'Rose Champagne',
    tagline: 'Soft luxury blush & coral studio',
    isDark: false,
    canvasBg: '#fbf4f6',
    gridDotColor: 'rgba(159,18,57,0.13)',
    surfaceBg: 'rgba(255,251,252,0.92)',
    surfaceBorder: 'rgba(244,199,211,0.8)',
    textColor: '#2c121b',
    textMuted: '#6b4c57',
    badgeBg: '#f5e1e7',
    badgeFg: '#2c121b',
    accentBg: '#f43f5e',
    accentFg: '#18181b',
    defaultAccent: '#f43f5e',
    previewSwatches: ['#fbf4f6', '#fffbfc', '#f43f5e'],
  },
};

export const ALL_DOCK_TOOLS: ToolType[] = [
  'select',
  'hand',
  'frame',
  'pen',
  'highlighter',
  'eraser',
  'sticky',
  'connector',
  'laser',
  'mindmap',
  'code',
  'embed',
  'stamp',
  'eyedropper',
  'agent',
  'swimlane',
  'comment',
];

export const DEFAULT_CUSTOM_PALETTES: CustomColorPalette[] = [
  {
    id: 'pal-studio-aurora',
    name: 'Studio Aurora',
    colors: ['#6366f1', '#8b5cf6', '#ec4899', '#0ea5e9', '#10b981'],
  },
  {
    id: 'pal-warm-editorial',
    name: 'Warm Editorial',
    colors: ['#1c1917', '#d97706', '#f59e0b', '#fbbf24', '#fef3c7'],
  },
];

export const DEFAULT_CUSTOMIZATION_CONFIG: StudioCustomizationConfig = {
  themeId: 'alabaster',
  accentColor: '#6366f1',
  gridPattern: 'dots',
  gridSpacing: 24,
  gridOpacity: 0.16,
  showRulers: false,
  dockPosition: 'bottom',
  dockDensity: 'comfortable',
  pinnedTools: [...ALL_DOCK_TOOLS],
  zenMode: false,
  soloMode: true,
  customPalettes: DEFAULT_CUSTOM_PALETTES,
  bookmarks: [],
};

const CUSTOMIZATION_STORAGE_KEY = 'atelier_customization_v4';

export function loadCustomizationConfig(storage?: Storage): StudioCustomizationConfig {
  const store =
    storage || (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return structuredClone(DEFAULT_CUSTOMIZATION_CONFIG);
  try {
    const raw = store.getItem(CUSTOMIZATION_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_CUSTOMIZATION_CONFIG);
    const parsed = JSON.parse(raw) as Partial<StudioCustomizationConfig>;
    const themeId =
      parsed.themeId && parsed.themeId in STUDIO_THEMES
        ? parsed.themeId
        : DEFAULT_CUSTOMIZATION_CONFIG.themeId;
    return {
      ...structuredClone(DEFAULT_CUSTOMIZATION_CONFIG),
      ...parsed,
      themeId,
      pinnedTools:
        Array.isArray(parsed.pinnedTools) && parsed.pinnedTools.length > 0
          ? parsed.pinnedTools
          : [...ALL_DOCK_TOOLS],
      soloMode:
        typeof parsed.soloMode === 'boolean'
          ? parsed.soloMode
          : DEFAULT_CUSTOMIZATION_CONFIG.soloMode,
      customPalettes: Array.isArray(parsed.customPalettes)
        ? parsed.customPalettes
        : DEFAULT_CUSTOM_PALETTES,
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
    };
  } catch {
    return structuredClone(DEFAULT_CUSTOMIZATION_CONFIG);
  }
}

export function saveCustomizationConfig(
  config: StudioCustomizationConfig,
  storage?: Storage
): void {
  const store =
    storage || (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return;
  try {
    store.setItem(CUSTOMIZATION_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function extractElementStyle(el: CanvasElement): CopiedElementStyle {
  const style: CopiedElementStyle = {
    color: el.color,
    opacity: el.opacity ?? 1,
    borderStyle: el.borderStyle ?? 'solid',
    cornerRadius: el.cornerRadius,
    shadowPreset: el.shadowPreset ?? 'soft',
  };
  if (el.type === 'shape') {
    style.strokeWidth = el.strokeWidth;
    style.filled = el.filled;
  } else if (el.type === 'pen') {
    style.strokeWidth = el.strokeWidth;
  } else if (el.type === 'connector') {
    style.strokeWidth = el.strokeWidth;
    style.routing = el.routing ?? 'curved';
  }
  return style;
}

export function applyElementStyle(
  el: CanvasElement,
  style: CopiedElementStyle
): CanvasElement {
  if (el.locked) return el;
  const now = Date.now();
  const basePatch = {
    color: style.color,
    opacity: style.opacity ?? el.opacity,
    borderStyle: style.borderStyle ?? el.borderStyle,
    cornerRadius: style.cornerRadius ?? el.cornerRadius,
    shadowPreset: style.shadowPreset ?? el.shadowPreset,
    updatedAt: now,
  };
  if (el.type === 'shape') {
    return {
      ...el,
      ...basePatch,
      strokeWidth: style.strokeWidth ?? el.strokeWidth,
      filled: typeof style.filled === 'boolean' ? style.filled : el.filled,
    };
  }
  if (el.type === 'pen') {
    return {
      ...el,
      ...basePatch,
      strokeWidth: style.strokeWidth ?? el.strokeWidth,
    };
  }
  if (el.type === 'connector') {
    return {
      ...el,
      ...basePatch,
      strokeWidth: style.strokeWidth ?? el.strokeWidth,
      routing: style.routing ?? el.routing,
    };
  }
  return { ...el, ...basePatch };
}

export function getShadowPresetCss(
  preset: CanvasElement['shadowPreset'] | undefined,
  enabled: boolean,
  accentColor = '#6366f1'
): string | undefined {
  if (!enabled || preset === 'none') return undefined;
  switch (preset) {
    case 'elevated':
      return '0 22px 46px -12px rgba(15,23,42,0.28), 0 4px 12px rgba(15,23,42,0.1)';
    case 'glow':
      return `0 0 0 1px ${accentColor}40, 0 16px 38px -8px ${accentColor}55`;
    case 'soft':
    default:
      return '0 14px 30px -8px rgba(15,23,42,0.18), 0 2px 6px rgba(15,23,42,0.06)';
  }
}
