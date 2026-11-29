import type { CanvasElement, WidgetElement } from '../types/whiteboard';

export interface DeviceArtboardPreset {
  id: string;
  label: string;
  category: 'Mobile' | 'Tablet' | 'Desktop' | 'Presentation' | 'Social';
  width: number;
  height: number;
}

export const DEVICE_ARTBOARD_PRESETS: DeviceArtboardPreset[] = [
  { id: 'iphone-16-pro', label: 'iPhone 16 Pro', category: 'Mobile', width: 393, height: 852 },
  { id: 'ipad-pro', label: 'iPad Pro 11"', category: 'Tablet', width: 834, height: 1194 },
  { id: 'desktop-1440', label: 'Desktop 1440', category: 'Desktop', width: 1440, height: 900 },
  { id: 'slide-16-9', label: 'Lesson / Deck 16:9', category: 'Presentation', width: 1280, height: 720 },
  { id: 'social-og', label: 'Social OG Card', category: 'Social', width: 1200, height: 630 },
];

function cleanMdInline(val: unknown, fallback = ''): string {
  const s = typeof val === 'string' ? val : fallback;
  return s.replace(/\s+/g, ' ').trim();
}

export function buildElementCssSnippet(el: CanvasElement): string {
  const lines: string[] = [
    `width: ${Math.round(el.width)}px;`,
    `height: ${Math.round(el.height)}px;`,
  ];
  if (el.type === 'shape' && el.filled === false) {
    lines.push(`border: ${el.strokeWidth ?? 2}px ${el.borderStyle || 'solid'} ${el.color};`);
    lines.push('background-color: transparent;');
  } else if (el.type === 'sticky' || el.type === 'shape' || el.type === 'mindmap') {
    lines.push(`background-color: ${el.color};`);
  } else {
    lines.push(`border: 2px ${el.borderStyle || 'solid'} ${el.color};`);
  }
  if (typeof el.cornerRadius === 'number') {
    lines.push(`border-radius: ${el.cornerRadius}px;`);
  }
  if (typeof el.opacity === 'number' && el.opacity < 1) {
    lines.push(`opacity: ${el.opacity.toFixed(2)};`);
  }
  if (el.rotation) {
    lines.push(`transform: rotate(${el.rotation}deg);`);
  }
  return lines.join('\n');
}

export function buildElementTailwindClasses(el: CanvasElement): string {
  const safeColor = (el.color || '#6366f1').trim().replace(/\s+/g, '_');
  const classes: string[] = [
    `w-[${Math.round(el.width)}px]`,
    `h-[${Math.round(el.height)}px]`,
  ];
  if (typeof el.cornerRadius === 'number') {
    classes.push(el.cornerRadius >= 999 ? 'rounded-full' : `rounded-[${el.cornerRadius}px]`);
  }
  if (typeof el.opacity === 'number' && el.opacity < 1) {
    classes.push(`opacity-${Math.round(el.opacity * 100)}`);
  }
  if (el.rotation) {
    classes.push(`rotate-[${el.rotation}deg]`);
  }
  if (el.type === 'shape' && el.filled === false) {
    const sw = el.strokeWidth ?? 2;
    const styleCls = el.borderStyle && el.borderStyle !== 'solid' ? ` border-${el.borderStyle}` : '';
    classes.push(`border-[${sw}px]${styleCls} border-[${safeColor}] bg-transparent`);
  } else if (el.type === 'sticky' || el.type === 'shape' || el.type === 'mindmap') {
    classes.push(`bg-[${safeColor}]`);
  } else {
    classes.push(`border-2 border-[${safeColor}]`);
  }
  return classes.join(' ');
}

export function buildMeetingMinutesMarkdown(
  boardTitle: string,
  elements: CanvasElement[]
): string {
  const dateStr = new Date().toISOString().slice(0, 10);
  const lines: string[] = [
    `# Meeting Notes: ${cleanMdInline(boardTitle, 'Team Session') || 'Team Session'}`,
    `_Exported ${dateStr} from FolioBoard_`,
    '',
  ];

  const agendaItems = elements
    .filter((e): e is WidgetElement => e.type === 'widget' && e.widgetKind === 'meeting-agenda')
    .flatMap((w) => (Array.isArray(w.data?.items) ? w.data.items : []));
  if (agendaItems.length > 0) {
    lines.push('## Agenda');
    for (const item of agendaItems) {
      const mark = item.done ? 'x' : ' ';
      const mins = item.minutes ? ` (${item.minutes}m)` : '';
      lines.push(`- [${mark}] ${cleanMdInline(item.title, 'Topic') || 'Topic'}${mins}`);
    }
    lines.push('');
  }

  const actionItems = elements
    .filter((e): e is WidgetElement => e.type === 'widget' && e.widgetKind === 'action-items')
    .flatMap((w) => (Array.isArray(w.data?.items) ? w.data.items : []));
  if (actionItems.length > 0) {
    lines.push('## Action Items');
    for (const item of actionItems) {
      const mark = item.done ? 'x' : ' ';
      const ownerText = cleanMdInline(item.owner);
      const owner = ownerText ? ` — **@${ownerText}**` : '';
      const prioText = cleanMdInline(item.priority);
      const priority = prioText ? ` \`${prioText}\`` : '';
      lines.push(`- [${mark}] ${cleanMdInline(item.text, 'Task') || 'Task'}${owner}${priority}`);
    }
    lines.push('');
  }

  const stickies = elements.filter((e) => e.type === 'sticky' && e.text.trim());
  if (stickies.length > 0) {
    lines.push('## Discussion Notes & Stickies');
    for (const s of stickies) {
      if (s.type !== 'sticky') continue;
      const authorText = cleanMdInline(s.author);
      const author = authorText ? ` _(${authorText})_` : '';
      lines.push(`- ${cleanMdInline(s.text)}${author}`);
    }
    lines.push('');
  }

  const openComments = elements.filter(
    (e) => e.type === 'comment-pin' && !e.resolved && e.thread.length > 0
  );
  if (openComments.length > 0) {
    lines.push('## Open Questions & Follow-ups');
    for (const c of openComments) {
      if (c.type !== 'comment-pin') continue;
      const first = c.thread[0];
      lines.push(`- **${cleanMdInline(first.author, 'Guest')}**: ${cleanMdInline(first.text)}`);
    }
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}

export function buildLessonSummaryMarkdown(
  boardTitle: string,
  elements: CanvasElement[]
): string {
  const lines: string[] = [
    `# Study Guide: ${cleanMdInline(boardTitle, 'Interactive Lesson') || 'Interactive Lesson'}`,
    '',
  ];

  const objectiveItems = elements
    .filter((e): e is WidgetElement => e.type === 'widget' && e.widgetKind === 'lesson-objectives')
    .flatMap((w) => (Array.isArray(w.data?.items) ? w.data.items : []));
  if (objectiveItems.length > 0) {
    lines.push('## Learning Objectives');
    for (const item of objectiveItems) {
      lines.push(`- [${item.done ? 'x' : ' '}] ${cleanMdInline(item.text, 'Objective') || 'Objective'}`);
    }
    lines.push('');
  }

  const flashcards = elements
    .filter((e): e is WidgetElement => e.type === 'widget' && e.widgetKind === 'lesson-flashcard')
    .flatMap((w) => (Array.isArray(w.data?.cards) ? w.data.cards : []));
  if (flashcards.length > 0) {
    lines.push('## Key Flashcards & Check-ins');
    flashcards.forEach((c: { q?: string; a?: string }, idx: number) => {
      lines.push(`${idx + 1}. **Q:** ${cleanMdInline(c.q, 'Question') || 'Question'}`);
      lines.push(`   **A:** ${cleanMdInline(c.a, 'Answer') || 'Answer'}`);
    });
    lines.push('');
  }

  const mindNodes = elements.filter((e) => e.type === 'mindmap' && e.text.trim());
  if (mindNodes.length > 0) {
    lines.push('## Concept Map Topics');
    for (const n of mindNodes) {
      if (n.type !== 'mindmap') continue;
      const safeLevel = Number.isFinite(n.level) ? Math.max(0, Math.min(6, Math.floor(n.level))) : 0;
      const indent = '  '.repeat(safeLevel);
      lines.push(`${indent}- ${cleanMdInline(n.text)}`);
    }
    lines.push('');
  }

  const stickies = elements.filter((e) => e.type === 'sticky' && e.text.trim());
  if (stickies.length > 0) {
    lines.push('## Class Notes');
    for (const s of stickies) {
      if (s.type !== 'sticky') continue;
      lines.push(`- ${cleanMdInline(s.text)}`);
    }
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}
