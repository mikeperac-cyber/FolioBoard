import type { WidgetKind } from '../types/whiteboard';

export interface WidgetCatalogEntry {
  kind: WidgetKind;
  title: string;
  subtitle: string;
  accent: string;
  defaultWidth: number;
  defaultHeight: number;
  defaultData: Record<string, any>;
}

export const DESIGNER_WIDGETS: WidgetCatalogEntry[] = [
  {
    kind: 'contrast-checker',
    title: 'WCAG Contrast Lab',
    subtitle: 'Live AA / AAA legibility ratio & foreground swap',
    accent: '#6366f1',
    defaultWidth: 310,
    defaultHeight: 250,
    defaultData: {
      fg: '#18181b',
      bg: '#fde047',
    },
  },
  {
    kind: 'palette-generator',
    title: 'Color Harmony Studio',
    subtitle: '5-swatch perceptual ramps & one-click apply',
    accent: '#ec4899',
    defaultWidth: 330,
    defaultHeight: 255,
    defaultData: {
      seed: '#6366f1',
      mode: 'analogous',
    },
  },
  {
    kind: 'type-scale',
    title: 'Modular Type Scale',
    subtitle: 'Fluid typographic hierarchy & rem/px tokens',
    accent: '#8b5cf6',
    defaultWidth: 320,
    defaultHeight: 270,
    defaultData: {
      basePx: 16,
      ratio: 1.25,
      ratioName: 'Major Third',
    },
  },
  {
    kind: 'spacing-tokens',
    title: 'Spatial 4/8pt Grid',
    subtitle: 'Design token rhythm bars from 2xs to 2xl',
    accent: '#14b8a6',
    defaultWidth: 310,
    defaultHeight: 265,
    defaultData: {
      unit: 8,
      showRem: false,
    },
  },
  {
    kind: 'pomodoro-timer',
    title: 'Critique & Sprint Timer',
    subtitle: 'Workshop timebox ring for sprints & reviews',
    accent: '#f97316',
    defaultWidth: 290,
    defaultHeight: 245,
    defaultData: {
      durationSec: 1500,
      remainingSec: 1500,
      running: false,
      presetLabel: 'Focus 25m',
    },
  },
  {
    kind: 'dot-voting',
    title: 'Team Dot Voting Poll',
    subtitle: 'Prioritize concepts live with your session peers',
    accent: '#10b981',
    defaultWidth: 320,
    defaultHeight: 275,
    defaultData: {
      question: 'Which direction ships in v1?',
      options: [
        { id: 'opt-1', label: 'Minimal Command Dock', votes: 4 },
        { id: 'opt-2', label: 'Spatial Radial Menu', votes: 2 },
        { id: 'opt-3', label: 'Split Inspector Rail', votes: 1 },
      ],
    },
  },
  {
    kind: 'aspect-ratio',
    title: 'Artboard & Ratio Sizer',
    subtitle: 'Device frame math + spawn frame onto canvas',
    accent: '#0ea5e9',
    defaultWidth: 310,
    defaultHeight: 250,
    defaultData: {
      preset: '16:9',
      w: 1280,
      h: 720,
    },
  },
  {
    kind: 'easing-preview',
    title: 'Motion & Bezier Lab',
    subtitle: 'Interactive cubic-bezier curve & motion preview',
    accent: '#f43f5e',
    defaultWidth: 315,
    defaultHeight: 255,
    defaultData: {
      preset: 'Snappy Out',
      bezier: 'cubic-bezier(0.16, 1, 0.3, 1)',
      points: [0.16, 1, 0.3, 1],
    },
  },
  {
    kind: 'microcopy-gen',
    title: 'UX Microcopy Deck',
    subtitle: 'Instant headlines, CTAs & personas to stickies',
    accent: '#f59e0b',
    defaultWidth: 320,
    defaultHeight: 255,
    defaultData: {
      category: 'cta',
      currentText: 'Start collaborating — free forever, zero setup.',
    },
  },
  {
    kind: 'ai-codesigner',
    title: 'AI Co-Designer Prompt',
    subtitle: 'Generate sticky clusters via any of 20 AI providers',
    accent: '#6366f1',
    defaultWidth: 340,
    defaultHeight: 275,
    defaultData: {
      prompt: 'Frictionless checkout UX for mobile shoppers',
      lastStatus: 'Ready — connected to AI Provider Vault',
    },
  },
];
