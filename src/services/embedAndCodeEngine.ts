import type { CodeLanguage, StampKind } from '../types/whiteboard';

export type EmbedProvider =
  | 'youtube'
  | 'figma'
  | 'loom'
  | 'codepen'
  | 'vimeo'
  | 'link'
  | 'invalid';

export interface SanitizedEmbedResult {
  safeUrl: string | null;
  embedUrl: string | null;
  domain: string;
  provider: EmbedProvider;
  titleGuess: string;
}

const PRIVATE_OR_LOOPBACK_HOST_RE =
  /^(localhost|.*\.localhost|.*\.local|.*\.internal|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|169\.254\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|0\.0\.0\.0|\[?::1?\]?|\[?fe[89ab][0-9a-f]:.*\]?|\[?f[cd][0-9a-f]{2}:.*\]?|\[?::ffff:.*\]?)$/i;

export function sanitizeEmbedUrl(rawUrl: string): SanitizedEmbedResult {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return {
      safeUrl: null,
      embedUrl: null,
      domain: '',
      provider: 'invalid',
      titleGuess: 'Invalid link',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      safeUrl: null,
      embedUrl: null,
      domain: '',
      provider: 'invalid',
      titleGuess: 'Invalid link',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      safeUrl: null,
      embedUrl: null,
      domain: parsed.hostname || '',
      provider: 'invalid',
      titleGuess: 'Only HTTPS URLs allowed',
    };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  if (!host || PRIVATE_OR_LOOPBACK_HOST_RE.test(host)) {
    return {
      safeUrl: null,
      embedUrl: null,
      domain: host,
      provider: 'invalid',
      titleGuess: 'Blocked private host',
    };
  }

  const safeUrl = parsed.toString();

  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be') {
    let vid = '';
    if (host === 'youtu.be') {
      vid = parsed.pathname.split('/').filter(Boolean)[0] || '';
    } else if (parsed.pathname.startsWith('/embed/')) {
      vid = parsed.pathname.split('/')[2] || '';
    } else {
      vid = parsed.searchParams.get('v') || '';
    }
    const cleanVid = vid.replace(/[^a-zA-Z0-9_-]/g, '');
    return {
      safeUrl,
      embedUrl: cleanVid ? `https://www.youtube.com/embed/${cleanVid}` : null,
      domain: host,
      provider: 'youtube',
      titleGuess: 'YouTube Video',
    };
  }

  if (host === 'figma.com' || host.endsWith('.figma.com')) {
    return {
      safeUrl,
      embedUrl: `https://www.figma.com/embed?embed_host=atelier&url=${encodeURIComponent(safeUrl)}`,
      domain: host,
      provider: 'figma',
      titleGuess: 'Figma Design File',
    };
  }

  if (host === 'loom.com' || host.endsWith('.loom.com')) {
    const parts = parsed.pathname.split('/').filter(Boolean);
    const shareIdx = parts.indexOf('share');
    const id = shareIdx >= 0 ? parts[shareIdx + 1] : parts[parts.length - 1];
    const cleanId = (id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    return {
      safeUrl,
      embedUrl: cleanId ? `https://www.loom.com/embed/${cleanId}` : null,
      domain: host,
      provider: 'loom',
      titleGuess: 'Loom Walkthrough',
    };
  }

  if (host === 'codepen.io') {
    const parts = parsed.pathname.split('/').filter(Boolean);
    const penIdx = parts.indexOf('pen');
    const rawUser = penIdx >= 1 ? parts[penIdx - 1] : '';
    const rawSlug = penIdx >= 1 && parts[penIdx + 1] ? parts[penIdx + 1] : '';
    const cleanUser = rawUser.replace(/[^a-zA-Z0-9_-]/g, '');
    const cleanSlug = rawSlug.replace(/[^a-zA-Z0-9_-]/g, '');
    const embedUrl =
      cleanUser && cleanSlug
        ? `https://codepen.io/${cleanUser}/embed/${cleanSlug}?default-tab=result`
        : null;
    return {
      safeUrl,
      embedUrl,
      domain: host,
      provider: 'codepen',
      titleGuess: 'CodePen Prototype',
    };
  }

  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const id = parsed.pathname.split('/').filter(Boolean).pop() || '';
    const cleanId = id.replace(/[^0-9]/g, '');
    return {
      safeUrl,
      embedUrl: cleanId ? `https://player.vimeo.com/video/${cleanId}` : null,
      domain: host,
      provider: 'vimeo',
      titleGuess: 'Vimeo Video',
    };
  }

  const slugTitle = parsed.pathname
    .split('/')
    .filter(Boolean)
    .pop()
    ?.replace(/[-_]+/g, ' ');

  return {
    safeUrl,
    embedUrl: null,
    domain: host,
    provider: 'link',
    titleGuess: slugTitle ? `${host} · ${slugTitle}` : host,
  };
}

export interface CodeTokenSpan {
  type: 'keyword' | 'string' | 'comment' | 'number' | 'plain';
  text: string;
}

const LANGUAGE_KEYWORDS: Record<CodeLanguage, Set<string>> = {
  typescript: new Set([
    'import', 'export', 'from', 'const', 'let', 'var', 'function', 'return',
    'interface', 'type', 'async', 'await', 'if', 'else', 'for', 'of', 'in',
    'true', 'false', 'null', 'undefined', 'new', 'class', 'extends',
  ]),
  python: new Set([
    'def', 'class', 'import', 'from', 'return', 'if', 'elif', 'else', 'for',
    'in', 'while', 'async', 'await', 'True', 'False', 'None', 'with', 'as',
  ]),
  html: new Set(['div', 'span', 'section', 'header', 'button', 'main', 'svg', 'path']),
  sql: new Set([
    'SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET',
    'DELETE', 'JOIN', 'ON', 'GROUP', 'BY', 'ORDER', 'LIMIT', 'CREATE', 'TABLE',
    'select', 'from', 'where', 'join', 'on', 'group', 'by', 'order', 'limit',
  ]),
  json: new Set(['true', 'false', 'null']),
  mermaid: new Set(['flowchart', 'graph', 'TD', 'LR', 'sequenceDiagram', 'subgraph', 'end']),
};

export function tokenizeCodeLines(
  code: string,
  language: CodeLanguage
): CodeTokenSpan[][] {
  const keywords = LANGUAGE_KEYWORDS[language] || LANGUAGE_KEYWORDS.typescript;
  const lines = (code || '').split('\n');

  return lines.map((line) => {
    const trimmed = line.trimStart();
    if (
      (language === 'python' && trimmed.startsWith('#')) ||
      (language === 'sql' && trimmed.startsWith('--')) ||
      ((language === 'typescript' || language === 'mermaid') && trimmed.startsWith('//'))
    ) {
      return [{ type: 'comment', text: line }];
    }

    const spans: CodeTokenSpan[] = [];
    const tokenRegex = /('[^']*'|"[^"]*"|`[^`]*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = tokenRegex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        spans.push({ type: 'plain', text: line.slice(lastIndex, match.index) });
      }
      const word = match[0];
      if (
        word.startsWith("'") ||
        word.startsWith('"') ||
        word.startsWith('`')
      ) {
        spans.push({ type: 'string', text: word });
      } else if (/^\d/.test(word)) {
        spans.push({ type: 'number', text: word });
      } else if (keywords.has(word)) {
        spans.push({ type: 'keyword', text: word });
      } else {
        spans.push({ type: 'plain', text: word });
      }
      lastIndex = tokenRegex.lastIndex;
    }

    if (lastIndex < line.length) {
      spans.push({ type: 'plain', text: line.slice(lastIndex) });
    }
    if (spans.length === 0) {
      spans.push({ type: 'plain', text: ' ' });
    }
    return spans;
  });
}

export interface StudioStampDefinition {
  kind: StampKind;
  label: string;
  shortTag: string;
  bg: string;
  fg: string;
  border: string;
}

export const STUDIO_STAMPS: StudioStampDefinition[] = [
  { kind: 'approved', label: 'APPROVED', shortTag: 'OK', bg: '#ecfdf5', fg: '#047857', border: '#10b981' },
  { kind: 'priority-p0', label: 'PRIORITY P0', shortTag: 'P0', bg: '#fef2f2', fg: '#b91c1c', border: '#ef4444' },
  { kind: 'question', label: 'NEEDS REVIEW', shortTag: '?', bg: '#eff6ff', fg: '#1d4ed8', border: '#3b82f6' },
  { kind: 'idea', label: 'SPARK IDEA', shortTag: 'IDEA', bg: '#fefce8', fg: '#a16207', border: '#eab308' },
  { kind: 'ship-it', label: 'SHIP IT', shortTag: 'GO', bg: '#eef2ff', fg: '#4338ca', border: '#6366f1' },
  { kind: 'blocked', label: 'BLOCKED', shortTag: 'STOP', bg: '#fff1f2', fg: '#be123c', border: '#f43f5e' },
  { kind: 'perfect-100', label: '100 / 100', shortTag: '100', bg: '#f5f3ff', fg: '#6d28d9', border: '#8b5cf6' },
  { kind: 'star', label: 'TOP PICK', shortTag: '★', bg: '#fffbeb', fg: '#b45309', border: '#f59e0b' },
  { kind: 'fire', label: 'HOT PATH', shortTag: 'HOT', bg: '#fff7ed', fg: '#c2410c', border: '#f97316' },
  { kind: 'heart', label: 'LOVED', shortTag: '♥', bg: '#fdf2f8', fg: '#be185d', border: '#ec4899' },
];

export function getStampDefinition(kind: StampKind): StudioStampDefinition {
  return STUDIO_STAMPS.find((s) => s.kind === kind) || STUDIO_STAMPS[0];
}
