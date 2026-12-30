export const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const MAX_CHAT_TEXT_LENGTH = 280;
export const MAX_NAME_LENGTH = 32;
export const MAX_COLOR_LENGTH = 16;
export const MAX_ID_LENGTH = 128;
export const MAX_SELECTED_IDS = 500;

export const VALID_ELEMENT_TYPES = new Set([
  'pen',
  'sticky',
  'shape',
  'connector',
  'image',
  'frame',
  'ui-preview',
  'widget',
  'agent-node',
  'swimlane',
  'comment-pin',
  'mindmap',
  'code-block',
  'embed-card',
  'stamp',
]);

export const VALID_SHAPE_KINDS = new Set([
  'rect',
  'rounded',
  'ellipse',
  'diamond',
  'triangle',
  'arrow',
  'text',
]);

function isPlainObject(val) {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function isFiniteNumber(val) {
  return typeof val === 'number' && Number.isFinite(val);
}

function isSafeId(val) {
  return (
    typeof val === 'string' &&
    val.length > 0 &&
    val.length <= MAX_ID_LENGTH &&
    !UNSAFE_KEYS.has(val)
  );
}

function isValidPoint(pt) {
  if (!isPlainObject(pt)) return false;
  if (!isFiniteNumber(pt.x) || !isFiniteNumber(pt.y)) return false;
  if (pt.pressure !== undefined && !isFiniteNumber(pt.pressure)) return false;
  return true;
}

function isValidCommentReply(reply) {
  if (!isPlainObject(reply)) return false;
  return (
    isSafeId(reply.id) &&
    typeof reply.author === 'string' &&
    typeof reply.color === 'string' &&
    typeof reply.text === 'string' &&
    Array.isArray(reply.mentions) &&
    reply.mentions.every((m) => typeof m === 'string') &&
    (reply.audioDataUrl === undefined || typeof reply.audioDataUrl === 'string') &&
    isFiniteNumber(reply.createdAt)
  );
}

export function isValidCanvasElement(el) {
  if (!isPlainObject(el)) return false;
  if (!isSafeId(el.id)) return false;
  if (typeof el.type !== 'string' || !VALID_ELEMENT_TYPES.has(el.type)) return false;

  // Base numeric & string invariants
  if (
    !isFiniteNumber(el.x) ||
    !isFiniteNumber(el.y) ||
    !isFiniteNumber(el.width) ||
    !isFiniteNumber(el.height) ||
    !isFiniteNumber(el.zIndex)
  ) {
    return false;
  }
  if (typeof el.color !== 'string') return false;
  if (el.updatedAt !== undefined && !isFiniteNumber(el.updatedAt)) return false;
  if (el.rotation !== undefined && !isFiniteNumber(el.rotation)) return false;
  if (el.opacity !== undefined && !isFiniteNumber(el.opacity)) return false;

  switch (el.type) {
    case 'pen':
      return (
        Array.isArray(el.points) &&
        el.points.every(isValidPoint) &&
        isFiniteNumber(el.strokeWidth)
      );

    case 'sticky':
      return (
        typeof el.text === 'string' &&
        (el.author === undefined || typeof el.author === 'string') &&
        (el.fontSize === undefined || isFiniteNumber(el.fontSize))
      );

    case 'shape':
      return (
        typeof el.shape === 'string' &&
        VALID_SHAPE_KINDS.has(el.shape) &&
        (el.text === undefined || typeof el.text === 'string')
      );

    case 'connector':
      return (
        typeof el.fromId === 'string' &&
        typeof el.toId === 'string' &&
        (el.label === undefined || typeof el.label === 'string')
      );

    case 'image':
      return (
        typeof el.src === 'string' &&
        isFiniteNumber(el.naturalWidth) &&
        isFiniteNumber(el.naturalHeight) &&
        (el.caption === undefined || typeof el.caption === 'string')
      );

    case 'frame':
      return typeof el.title === 'string' && isFiniteNumber(el.slideOrder);

    case 'ui-preview':
      return (
        typeof el.title === 'string' &&
        typeof el.variant === 'string' &&
        typeof el.headline === 'string' &&
        typeof el.subheadline === 'string' &&
        typeof el.primaryCta === 'string' &&
        typeof el.secondaryCta === 'string' &&
        typeof el.codeSnippet === 'string'
      );

    case 'widget':
      return (
        typeof el.widgetKind === 'string' &&
        el.widgetKind.length > 0 &&
        isPlainObject(el.data)
      );

    case 'agent-node':
      return (
        typeof el.roleTitle === 'string' &&
        typeof el.providerId === 'string' &&
        typeof el.model === 'string' &&
        typeof el.systemInstruction === 'string' &&
        typeof el.promptTemplate === 'string' &&
        typeof el.outputMode === 'string' &&
        typeof el.status === 'string' &&
        (el.lastOutput === undefined || typeof el.lastOutput === 'string') &&
        (el.errorMessage === undefined || typeof el.errorMessage === 'string')
      );

    case 'swimlane':
      if (el.kind !== 'kanban' && el.kind !== 'table') return false;
      if (typeof el.title !== 'string') return false;
      if (!Array.isArray(el.columns) || !el.columns.every((c) => typeof c === 'string')) {
        return false;
      }
      if (el.rows !== undefined) {
        if (
          !Array.isArray(el.rows) ||
          !el.rows.every((r) => Array.isArray(r) && r.every((cell) => typeof cell === 'string'))
        ) {
          return false;
        }
      }
      return true;

    case 'comment-pin':
      if (typeof el.resolved !== 'boolean') return false;
      if (!isPlainObject(el.reactions)) return false;
      for (const [k, v] of Object.entries(el.reactions)) {
        if (UNSAFE_KEYS.has(k) || !isFiniteNumber(v)) return false;
      }
      if (!Array.isArray(el.thread) || !el.thread.every(isValidCommentReply)) {
        return false;
      }
      return true;

    case 'mindmap':
      return (
        typeof el.text === 'string' &&
        (el.level === 0 || el.level === 1 || el.level === 2)
      );

    case 'code-block':
      return (
        typeof el.title === 'string' &&
        typeof el.language === 'string' &&
        typeof el.code === 'string'
      );

    case 'embed-card':
      return (
        typeof el.url === 'string' &&
        typeof el.title === 'string' &&
        (el.notes === undefined || typeof el.notes === 'string')
      );

    case 'stamp':
      return (
        typeof el.stampKind === 'string' &&
        el.stampKind.length > 0 &&
        (el.label === undefined || typeof el.label === 'string')
      );

    default:
      return false;
  }
}

export function filterValidElements(elements) {
  if (!Array.isArray(elements)) return [];
  const valid = [];
  for (const el of elements) {
    if (isValidCanvasElement(el)) {
      valid.push(el);
    }
  }
  return valid;
}

export function filterSafeIds(ids) {
  if (!Array.isArray(ids)) return [];
  const result = [];
  for (const id of ids) {
    if (isSafeId(id)) {
      result.push(id);
    }
  }
  return result;
}

export function sanitizeViewport(viewport) {
  if (!isPlainObject(viewport)) return undefined;
  if (
    !isFiniteNumber(viewport.x) ||
    !isFiniteNumber(viewport.y) ||
    !isFiniteNumber(viewport.zoom) ||
    viewport.zoom <= 0
  ) {
    return undefined;
  }
  return {
    x: viewport.x,
    y: viewport.y,
    zoom: viewport.zoom,
  };
}

export function sanitizeSelectedIds(selectedIds) {
  if (!Array.isArray(selectedIds)) return undefined;
  const result = [];
  for (const id of selectedIds) {
    if (isSafeId(id)) {
      result.push(id);
      if (result.length >= MAX_SELECTED_IDS) break;
    }
  }
  return result;
}

export function sanitizeChatText(chatText) {
  if (typeof chatText !== 'string') return undefined;
  return chatText.slice(0, MAX_CHAT_TEXT_LENGTH);
}

export function sanitizeCursorPayload(msg, fallbackPeer = {}) {
  const safeMsg = isPlainObject(msg) ? msg : {};
  const fallbackX = isFiniteNumber(fallbackPeer.x) ? fallbackPeer.x : 0;
  const fallbackY = isFiniteNumber(fallbackPeer.y) ? fallbackPeer.y : 0;
  const fallbackName =
    typeof fallbackPeer.name === 'string' && fallbackPeer.name.length > 0
      ? fallbackPeer.name.slice(0, MAX_NAME_LENGTH)
      : 'Designer';
  const fallbackColor =
    typeof fallbackPeer.color === 'string' && fallbackPeer.color.length > 0
      ? fallbackPeer.color.slice(0, MAX_COLOR_LENGTH)
      : '#6366f1';

  const x = isFiniteNumber(safeMsg.x) ? safeMsg.x : fallbackX;
  const y = isFiniteNumber(safeMsg.y) ? safeMsg.y : fallbackY;
  const name =
    typeof safeMsg.name === 'string' && safeMsg.name.length > 0
      ? safeMsg.name.slice(0, MAX_NAME_LENGTH)
      : fallbackName;
  const color =
    typeof safeMsg.color === 'string' && safeMsg.color.length > 0
      ? safeMsg.color.slice(0, MAX_COLOR_LENGTH)
      : fallbackColor;

  const chatText = sanitizeChatText(safeMsg.chatText);
  const selectedIds = sanitizeSelectedIds(safeMsg.selectedIds);
  const viewport = sanitizeViewport(safeMsg.viewport);

  return {
    x,
    y,
    name,
    color,
    chatText,
    selectedIds,
    viewport,
  };
}

export function sanitizeRemotePeer(peer) {
  if (!isPlainObject(peer)) return null;
  if (!isSafeId(peer.peerId)) return null;

  const cursor = sanitizeCursorPayload(peer);
  return {
    peerId: peer.peerId,
    name: cursor.name,
    color: cursor.color,
    x: cursor.x,
    y: cursor.y,
    chatText: cursor.chatText,
    selectedIds: cursor.selectedIds,
    viewport: cursor.viewport,
    lastSeen: Date.now(),
  };
}
