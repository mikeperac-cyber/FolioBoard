import type { CanvasElement } from '../types/whiteboard';

export interface CanvasSearchMatch {
  elementId: string;
  type: CanvasElement['type'];
  snippet: string;
  worldX: number;
  worldY: number;
}

export interface BoardAnalyticsSummary {
  totalElements: number;
  wordCount: number;
  frameCount: number;
  connectorCount: number;
  stickyCount: number;
  openComments: number;
  resolvedComments: number;
  lockedCount: number;
  groupCount: number;
  byType: Record<string, number>;
}

export interface CommandPaletteItem {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  keywords?: string;
  run: () => void;
}

function getSearchableText(el: CanvasElement): string {
  switch (el.type) {
    case 'sticky':
    case 'mindmap':
      return el.text || '';
    case 'shape':
      return el.text || '';
    case 'frame':
      return el.title || '';
    case 'connector':
      return el.label || '';
    case 'code-block':
      return `${el.title}\n${el.code}`;
    case 'embed-card':
      return `${el.title} ${el.url} ${el.notes || ''}`;
    case 'stamp':
      return el.label || el.stampKind;
    case 'agent-node':
      return `${el.roleTitle} ${el.promptTemplate}`;
    case 'swimlane':
      return `${el.title} ${el.columns.join(' ')}`;
    case 'ui-preview':
      return `${el.title} ${el.headline} ${el.subheadline}`;
    case 'comment-pin':
      return el.thread.map((r) => r.text).join(' ');
    case 'image':
      return el.caption || '';
    case 'widget':
      return el.widgetKind;
    case 'pen':
      return '';
  }
}

export function searchCanvasElements(
  elements: CanvasElement[],
  query: string
): CanvasSearchMatch[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const matches: CanvasSearchMatch[] = [];
  for (const el of elements) {
    const raw = getSearchableText(el);
    if (!raw) continue;
    const idx = raw.toLowerCase().indexOf(q);
    if (idx === -1) continue;
    const start = Math.max(0, idx - 18);
    const end = Math.min(raw.length, idx + q.length + 28);
    const snippet = raw.slice(start, end).replace(/\s+/g, ' ').trim();
    matches.push({
      elementId: el.id,
      type: el.type,
      snippet,
      worldX: el.x + el.width / 2,
      worldY: el.y + el.height / 2,
    });
  }
  return matches;
}

function replaceAllInsensitive(source: string, needle: string, replacement: string): string {
  if (!needle) return source;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return source.replace(new RegExp(escaped, 'gi'), () => replacement);
}

export function replaceCanvasText(
  elements: CanvasElement[],
  query: string,
  replacement: string,
  targetIds?: string[]
): {
  nextElements: CanvasElement[];
  replacedCount: number;
  changedElements: CanvasElement[];
} {
  const q = query.trim();
  if (!q) return { nextElements: elements, replacedCount: 0, changedElements: [] };
  const targetSet = targetIds && targetIds.length > 0 ? new Set(targetIds) : null;
  const now = Date.now();
  let replacedCount = 0;
  const changedElements: CanvasElement[] = [];

  const nextElements = elements.map((el) => {
    if (el.locked) return el;
    if (targetSet && !targetSet.has(el.id)) return el;

    let updated: CanvasElement | null = null;
    if (el.type === 'sticky' || el.type === 'mindmap') {
      const nextText = replaceAllInsensitive(el.text, q, replacement);
      if (nextText !== el.text) updated = { ...el, text: nextText, updatedAt: now };
    } else if (el.type === 'shape' && el.text) {
      const nextText = replaceAllInsensitive(el.text, q, replacement);
      if (nextText !== el.text) updated = { ...el, text: nextText, updatedAt: now };
    } else if (el.type === 'frame') {
      const nextTitle = replaceAllInsensitive(el.title, q, replacement);
      if (nextTitle !== el.title) updated = { ...el, title: nextTitle, updatedAt: now };
    } else if (el.type === 'connector' && el.label) {
      const nextLabel = replaceAllInsensitive(el.label, q, replacement);
      if (nextLabel !== el.label) updated = { ...el, label: nextLabel, updatedAt: now };
    } else if (el.type === 'code-block') {
      const nextCode = replaceAllInsensitive(el.code, q, replacement);
      const nextTitle = replaceAllInsensitive(el.title, q, replacement);
      if (nextCode !== el.code || nextTitle !== el.title) {
        updated = { ...el, code: nextCode, title: nextTitle, updatedAt: now };
      }
    } else if (el.type === 'embed-card') {
      const nextTitle = replaceAllInsensitive(el.title, q, replacement);
      const nextNotes = el.notes
        ? replaceAllInsensitive(el.notes, q, replacement)
        : el.notes;
      if (nextTitle !== el.title || nextNotes !== el.notes) {
        updated = { ...el, title: nextTitle, notes: nextNotes, updatedAt: now };
      }
    } else if (el.type === 'stamp' && el.label) {
      const nextLabel = replaceAllInsensitive(el.label, q, replacement);
      if (nextLabel !== el.label) {
        updated = { ...el, label: nextLabel, updatedAt: now };
      }
    } else if (el.type === 'agent-node') {
      const nextRole = replaceAllInsensitive(el.roleTitle, q, replacement);
      const nextPrompt = replaceAllInsensitive(el.promptTemplate, q, replacement);
      if (nextRole !== el.roleTitle || nextPrompt !== el.promptTemplate) {
        updated = { ...el, roleTitle: nextRole, promptTemplate: nextPrompt, updatedAt: now };
      }
    } else if (el.type === 'swimlane') {
      const nextTitle = replaceAllInsensitive(el.title, q, replacement);
      const nextCols = el.columns.map((c) => replaceAllInsensitive(c, q, replacement));
      const colsChanged = nextCols.some((c, i) => c !== el.columns[i]);
      if (nextTitle !== el.title || colsChanged) {
        updated = { ...el, title: nextTitle, columns: nextCols, updatedAt: now };
      }
    } else if (el.type === 'ui-preview') {
      const nextTitle = replaceAllInsensitive(el.title, q, replacement);
      const nextHeadline = replaceAllInsensitive(el.headline, q, replacement);
      const nextSub = replaceAllInsensitive(el.subheadline, q, replacement);
      if (
        nextTitle !== el.title ||
        nextHeadline !== el.headline ||
        nextSub !== el.subheadline
      ) {
        updated = {
          ...el,
          title: nextTitle,
          headline: nextHeadline,
          subheadline: nextSub,
          updatedAt: now,
        };
      }
    } else if (el.type === 'comment-pin') {
      let threadChanged = false;
      const nextThread = el.thread.map((reply) => {
        const nextText = replaceAllInsensitive(reply.text, q, replacement);
        if (nextText !== reply.text) {
          threadChanged = true;
          return { ...reply, text: nextText };
        }
        return reply;
      });
      if (threadChanged) {
        updated = { ...el, thread: nextThread, updatedAt: now };
      }
    } else if (el.type === 'image' && el.caption) {
      const nextCaption = replaceAllInsensitive(el.caption, q, replacement);
      if (nextCaption !== el.caption) {
        updated = { ...el, caption: nextCaption, updatedAt: now };
      }
    }

    if (updated) {
      replacedCount += 1;
      changedElements.push(updated);
      return updated;
    }
    return el;
  });

  return { nextElements, replacedCount, changedElements };
}

export function computeBoardAnalytics(
  elements: CanvasElement[]
): BoardAnalyticsSummary {
  const byType: Record<string, number> = {};
  const groups = new Set<string>();
  let wordCount = 0;
  let frameCount = 0;
  let connectorCount = 0;
  let stickyCount = 0;
  let openComments = 0;
  let resolvedComments = 0;
  let lockedCount = 0;

  for (const el of elements) {
    byType[el.type] = (byType[el.type] || 0) + 1;
    if (el.locked) lockedCount += 1;
    if (el.groupId) groups.add(el.groupId);
    if (el.type === 'frame') frameCount += 1;
    if (el.type === 'connector') connectorCount += 1;
    if (el.type === 'sticky') stickyCount += 1;
    if (el.type === 'comment-pin') {
      if (el.resolved) resolvedComments += 1;
      else openComments += 1;
    }
    const text = getSearchableText(el).trim();
    if (text) {
      wordCount += text.split(/\s+/).filter(Boolean).length;
    }
  }

  return {
    totalElements: elements.length,
    wordCount,
    frameCount,
    connectorCount,
    stickyCount,
    openComments,
    resolvedComments,
    lockedCount,
    groupCount: groups.size,
    byType,
  };
}

export function fuzzyFilterCommands<T extends { label: string; category: string; keywords?: string }>(
  commands: T[],
  query: string
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return commands;

  const scored: { item: T; score: number }[] = [];
  for (const item of commands) {
    const hay = `${item.label} ${item.category} ${item.keywords || ''}`.toLowerCase();
    const idx = hay.indexOf(q);
    if (idx !== -1) {
      scored.push({
        item,
        score: idx === 0 ? 100 : item.label.toLowerCase().startsWith(q) ? 85 : 60 - Math.min(40, idx),
      });
      continue;
    }

    // Subsequence fuzzy match
    let qi = 0;
    for (let i = 0; i < hay.length && qi < q.length; i++) {
      if (hay[i] === q[qi]) qi += 1;
    }
    if (qi === q.length) {
      scored.push({ item, score: 25 });
    }
  }

  return scored.sort((a, b) => b.score - a.score).map((s) => s.item);
}
