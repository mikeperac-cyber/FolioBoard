import type { WidgetKind } from '../types/whiteboard';

export type WidgetCategory = 'design' | 'lesson' | 'meeting';

export interface WidgetCatalogEntry {
  kind: WidgetKind;
  category: WidgetCategory;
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
    category: 'design',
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
    category: 'design',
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
    category: 'design',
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
    category: 'design',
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
    kind: 'device-artboards',
    category: 'design',
    title: 'Device Artboard Spawner',
    subtitle: '1-click iPhone, iPad, Desktop, Slide & OG frames',
    accent: '#2563eb',
    defaultWidth: 320,
    defaultHeight: 265,
    defaultData: {
      lastSpawned: '',
    },
  },
  {
    kind: 'design-critique',
    category: 'design',
    title: 'Design Critique Scorecard',
    subtitle: 'Rate Clarity, Hierarchy, Contrast & Craft live',
    accent: '#d946ef',
    defaultWidth: 325,
    defaultHeight: 280,
    defaultData: {
      title: 'UI Review Scorecard',
      scores: {
        Clarity: 4,
        Hierarchy: 4,
        Contrast: 5,
        Consistency: 4,
      },
    },
  },
  {
    kind: 'lesson-flashcard',
    category: 'lesson',
    title: 'Interactive Flashcards',
    subtitle: 'Flip Q&A study cards with mastery progress tracker',
    accent: '#0d9488',
    defaultWidth: 335,
    defaultHeight: 275,
    defaultData: {
      index: 0,
      flipped: false,
      cards: [
        {
          id: 'fc-1',
          q: 'What is the minimum WCAG AA contrast ratio for normal body text?',
          a: '4.5:1 (and 3:1 for large text >= 18pt / 14pt bold).',
          mastered: false,
        },
        {
          id: 'fc-2',
          q: 'Why use an 8pt spatial grid in UI design?',
          a: 'Consistent rhythm across 1x/2x/3x screens with clean integer scaling.',
          mastered: false,
        },
      ],
    },
  },
  {
    kind: 'lesson-objectives',
    category: 'lesson',
    title: 'Lesson Objectives & Rubric',
    subtitle: 'Track classroom milestones & learning goals live',
    accent: '#059669',
    defaultWidth: 330,
    defaultHeight: 280,
    defaultData: {
      lessonTitle: 'Module 01 · Core Concepts',
      items: [
        { id: 'lo-1', text: 'Warm-up concept review (5m)', done: true },
        { id: 'lo-2', text: 'Guided live canvas walkthrough', done: false },
        { id: 'lo-3', text: 'Practice activity & exit check', done: false },
      ],
    },
  },
  {
    kind: 'meeting-agenda',
    category: 'meeting',
    title: 'Meeting Agenda & Timeboxer',
    subtitle: 'Timed agenda topics with live countdown & check-off',
    accent: '#ea580c',
    defaultWidth: 340,
    defaultHeight: 290,
    defaultData: {
      activeIndex: 0,
      remainingSec: 300,
      running: false,
      items: [
        { id: 'ag-1', title: 'Wins & Pulse Check', minutes: 5, done: false },
        { id: 'ag-2', title: 'Core Decisions & Blockers', minutes: 10, done: false },
        { id: 'ag-3', title: 'Action Items & Owners', minutes: 5, done: false },
      ],
    },
  },
  {
    kind: 'action-items',
    category: 'meeting',
    title: 'Action Items & Owners',
    subtitle: 'Assign @owners, priority tags & copy Markdown recap',
    accent: '#0284c7',
    defaultWidth: 345,
    defaultHeight: 290,
    defaultData: {
      items: [
        { id: 'ai-1', text: 'Share finalized prototype link', owner: 'Alex', priority: 'P0', done: false },
        { id: 'ai-2', text: 'Schedule user testing cohort', owner: 'Maya', priority: 'P1', done: false },
      ],
    },
  },
  {
    kind: 'confidence-meter',
    category: 'meeting',
    title: 'Confidence & Fist-of-Five',
    subtitle: 'Live 1–5 team & classroom readiness pulse meter',
    accent: '#7c3aed',
    defaultWidth: 330,
    defaultHeight: 270,
    defaultData: {
      prompt: 'How confident are we to ship / move on?',
      votes: [0, 1, 2, 4, 3],
    },
  },
  {
    kind: 'math-formula',
    category: 'lesson',
    title: 'Math & Equation Renderer',
    subtitle: 'Pretty-print formulas, Greek symbols, roots & fractions',
    accent: '#0891b2',
    defaultWidth: 340,
    defaultHeight: 265,
    defaultData: {
      title: 'Quadratic Formula',
      expression: 'x = (-b +- \\sqrt{b^2 - 4ac}) / (2a)',
    },
  },
  {
    kind: 'pomodoro-timer',
    category: 'meeting',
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
    category: 'meeting',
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
    category: 'design',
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
    category: 'design',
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
    category: 'design',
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
    category: 'design',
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
