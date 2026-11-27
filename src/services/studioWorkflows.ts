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
    lines.push(`border-color: ${el.color};`);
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
    classes.push(`border-2 border-[${el.color}] bg-transparent`);
  } else {
    classes.push(`bg-[${el.color}]`);
  }
  return classes.join(' ');
}

export function buildMeetingMinutesMarkdown(
  boardTitle: string,
  elements: CanvasElement[]
): string {
  const dateStr = new Date().toISOString().slice(0, 10);
  const lines: string[] = [
    `# Meeting Notes: ${boardTitle || 'Team Session'}`,
    `_Exported ${dateStr} from Atelier Studio_`,
    '',
  ];

  const agendaWidgets = elements.filter(
    (e): e is WidgetElement => e.type === 'widget' && e.widgetKind === 'meeting-agenda'
  );
  if (agendaWidgets.length > 0) {
    lines.push('## Agenda');
    for (const w of agendaWidgets) {
      const items = Array.isArray(w.data?.items) ? w.data.items : [];
      for (const item of items) {
        const mark = item.done ? 'x' : ' ';
        const mins = item.minutes ? ` (${item.minutes}m)` : '';
        lines.push(`- [${mark}] ${item.title || 'Topic'}${mins}`);
      }
    }
    lines.push('');
  }

  const actionWidgets = elements.filter(
    (e): e is WidgetElement => e.type === 'widget' && e.widgetKind === 'action-items'
  );
  if (actionWidgets.length > 0) {
    lines.push('## Action Items');
    for (const w of actionWidgets) {
      const items = Array.isArray(w.data?.items) ? w.data.items : [];
      for (const item of items) {
        const mark = item.done ? 'x' : ' ';
        const owner = item.owner ? ` — **@${item.owner}**` : '';
        const priority = item.priority ? ` \`${item.priority}\`` : '';
        lines.push(`- [${mark}] ${item.text || 'Task'}${owner}${priority}`);
      }
    }
    lines.push('');
  }

  const stickies = elements.filter((e) => e.type === 'sticky' && e.text.trim());
  if (stickies.length > 0) {
    lines.push('## Discussion Notes & Stickies');
    for (const s of stickies) {
      if (s.type !== 'sticky') continue;
      const author = s.author ? ` _(${s.author})_` : '';
      lines.push(`- ${s.text.replace(/\s+/g, ' ').trim()}${author}`);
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
      lines.push(`- **${first.author}**: ${first.text.replace(/\s+/g, ' ').trim()}`);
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
    `# Study Guide: ${boardTitle || 'Interactive Lesson'}`,
    '',
  ];

  const objectiveWidgets = elements.filter(
    (e): e is WidgetElement => e.type === 'widget' && e.widgetKind === 'lesson-objectives'
  );
  if (objectiveWidgets.length > 0) {
    lines.push('## Learning Objectives');
    for (const w of objectiveWidgets) {
      const items = Array.isArray(w.data?.items) ? w.data.items : [];
      for (const item of items) {
        lines.push(`- [${item.done ? 'x' : ' '}] ${item.text || 'Objective'}`);
      }
    }
    lines.push('');
  }

  const flashcardWidgets = elements.filter(
    (e): e is WidgetElement => e.type === 'widget' && e.widgetKind === 'lesson-flashcard'
  );
  if (flashcardWidgets.length > 0) {
    lines.push('## Key Flashcards & Check-ins');
    for (const w of flashcardWidgets) {
      const cards = Array.isArray(w.data?.cards) ? w.data.cards : [];
      cards.forEach((c: { q?: string; a?: string }, idx: number) => {
        lines.push(`${idx + 1}. **Q:** ${c.q || 'Question'}`);
        lines.push(`   **A:** ${c.a || 'Answer'}`);
      });
    }
    lines.push('');
  }

  const mindNodes = elements.filter((e) => e.type === 'mindmap' && e.text.trim());
  if (mindNodes.length > 0) {
    lines.push('## Concept Map Topics');
    for (const n of mindNodes) {
      if (n.type !== 'mindmap') continue;
      const indent = '  '.repeat(n.level);
      lines.push(`${indent}- ${n.text.trim()}`);
    }
    lines.push('');
  }

  const stickies = elements.filter((e) => e.type === 'sticky' && e.text.trim());
  if (stickies.length > 0) {
    lines.push('## Class Notes');
    for (const s of stickies) {
      if (s.type !== 'sticky') continue;
      lines.push(`- ${s.text.replace(/\s+/g, ' ').trim()}`);
    }
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}
