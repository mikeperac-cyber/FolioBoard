import type { FeatureSettings, FeatureToggleDefinition } from '../types/whiteboard';

export const FEATURE_TOGGLES: FeatureToggleDefinition[] = [
  // 1-5: Performance
  {
    key: 'hardwareAcceleration',
    label: 'GPU Layer Promotion',
    description: 'Promote canvas transform stage with hardware-composited GPU layers for 120Hz panning.',
    category: 'Performance',
    defaultValue: true,
    badge: 'GPU',
  },
  {
    key: 'reducedMotion',
    label: 'Reduced Motion Mode',
    description: 'Replace spring physics and micro-animations with instant zero-latency state transitions.',
    category: 'Performance',
    defaultValue: false,
  },
  {
    key: 'strokeSimplification',
    label: 'Adaptive Stroke Decimation',
    description: 'Simplify redundant freehand pen points using distance decimation for lighter SVG paths.',
    category: 'Performance',
    defaultValue: true,
    badge: 'SVG',
  },
  {
    key: 'viewportCulling',
    label: 'Off-Screen Viewport Culling',
    description: 'Skip rendering elements outside the visible camera frustum on dense boards.',
    category: 'Performance',
    defaultValue: true,
  },
  {
    key: 'fpsOverlay',
    label: 'Live Telemetry & FPS HUD',
    description: 'Show real-time frame rate, active zoom scale, and rendered element counter.',
    category: 'Performance',
    defaultValue: false,
    badge: 'DEV',
  },

  // 6-10: Style
  {
    key: 'darkMode',
    label: 'Obsidian Dark Studio',
    description: 'Switch canvas and floating chrome from warm alabaster paper to deep studio dark mode.',
    category: 'Style',
    defaultValue: false,
    badge: 'THEME',
  },
  {
    key: 'canvasGrid',
    label: 'Spatial Dot Matrix Grid',
    description: 'Render zoom-responsive architectural dot matrix across the infinite canvas.',
    category: 'Style',
    defaultValue: true,
  },
  {
    key: 'glassmorphism',
    label: 'Frosted Glass Chrome',
    description: 'Enable translucent backdrop-blur acrylic surfaces on docks, drawers, and floating bars.',
    category: 'Style',
    defaultValue: true,
  },
  {
    key: 'sketchyHandDrawn',
    label: 'Handcrafted Studio Feel',
    description: 'Use expressive handwriting typography on stickies and subtle organic tilt on cards.',
    category: 'Style',
    defaultValue: false,
  },
  {
    key: 'dropShadows',
    label: 'Ambient Elevation Shadows',
    description: 'Cast multi-layered ambient shadows beneath sticky notes, widgets, and floating shapes.',
    category: 'Style',
    defaultValue: true,
  },

  // 11-15: Control
  {
    key: 'snapToGrid',
    label: 'Snap to 16pt Grid',
    description: 'Quantize element placement, dragging, and handle resizing to clean 16px increments.',
    category: 'Control',
    defaultValue: false,
    badge: '16PX',
  },
  {
    key: 'smartAlignmentGuides',
    label: 'Smart Alignment Guides',
    description: 'Display dynamic indigo center & edge snap lines when aligning elements with neighbors.',
    category: 'Control',
    defaultValue: true,
  },
  {
    key: 'autoToolReset',
    label: 'Auto-Return to Select (V)',
    description: 'Automatically switch back to the pointer tool right after placing a sticky note or shape.',
    category: 'Control',
    defaultValue: true,
  },
  {
    key: 'wheelZoomWithoutCtrl',
    label: 'Direct Scroll-Wheel Zoom',
    description: 'Zoom directly with the mouse wheel instead of requiring Ctrl/Cmd + wheel.',
    category: 'Control',
    defaultValue: true,
  },
  {
    key: 'lockAspectByDefault',
    label: 'Proportional Resize Lock',
    description: 'Preserve width-to-height aspect ratio when dragging corner handles without holding Shift.',
    category: 'Control',
    defaultValue: false,
  },
  {
    key: 'singleKeyShortcuts',
    label: 'Single-Key Tool Shortcuts',
    description: 'Enable single-character keyboard shortcuts (V, S, R, /, ?). Turn off for voice dictation or switch access.',
    category: 'Control',
    defaultValue: true,
    badge: 'A11Y',
  },

  // 16-20: Collaboration
  {
    key: 'showOwnNamedCursor',
    label: 'Show Own Named Cursor Pill',
    description: 'Render your own floating name badge beside your cursor so you see what collaborators see.',
    category: 'Collaboration',
    defaultValue: true,
    badge: 'LIVE',
  },
  {
    key: 'showCollaboratorCursors',
    label: 'Multiplayer Live Cursors',
    description: 'Display real-time named pointers and selection highlights from peers in your session.',
    category: 'Collaboration',
    defaultValue: true,
  },
  {
    key: 'cursorChatBubbles',
    label: 'Slash (/) Cursor Chat',
    description: 'Press "/" anywhere on the canvas to type an ephemeral message bubble on your cursor.',
    category: 'Collaboration',
    defaultValue: true,
    badge: 'KEY /',
  },
  {
    key: 'showMinimap',
    label: 'Interactive Radar Minimap',
    description: 'Show a bird’s-eye spatial overview in the bottom-right corner with click-to-jump.',
    category: 'Collaboration',
    defaultValue: true,
  },
  {
    key: 'autoSaveLocal',
    label: 'Continuous Local Persistence',
    description: 'Automatically persist canvas state, preferences, and room snapshots in browser storage.',
    category: 'Collaboration',
    defaultValue: true,
  },
];

export const DEFAULT_FEATURE_SETTINGS: FeatureSettings = FEATURE_TOGGLES.reduce(
  (acc, item) => {
    acc[item.key] = item.defaultValue;
    return acc;
  },
  {} as FeatureSettings
);

export const DESIGN_PALETTE = [
  { name: 'Obsidian', hex: '#18181b' },
  { name: 'Indigo', hex: '#6366f1' },
  { name: 'Violet', hex: '#8b5cf6' },
  { name: 'Rose', hex: '#f43f5e' },
  { name: 'Coral', hex: '#f97316' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Butter', hex: '#fde047' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Teal', hex: '#14b8a6' },
  { name: 'Sky', hex: '#0ea5e9' },
];
