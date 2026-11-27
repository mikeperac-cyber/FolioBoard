import type { CommentPinElement, CommentReply } from '../types/whiteboard';

export function extractMentions(text: string): string[] {
  const seen = new Set<string>();
  const regex = /@([A-Za-z0-9_-]{2,24})/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    seen.add(match[1]);
  }
  return Array.from(seen);
}

export function createCommentPin(params: {
  x: number;
  y: number;
  author: string;
  color: string;
  text: string;
  targetElementId?: string;
  audioDataUrl?: string;
  zIndex: number;
}): CommentPinElement {
  const now = Date.now();
  const initialReply: CommentReply = {
    id: `reply-${now}-${Math.random().toString(36).slice(2, 6)}`,
    author: params.author || 'Designer',
    color: params.color || '#ec4899',
    text: params.text.trim() || 'Feedback note',
    mentions: extractMentions(params.text),
    audioDataUrl: params.audioDataUrl,
    createdAt: now,
  };

  return {
    id: `pin-${now}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'comment-pin',
    x: Math.round(params.x),
    y: Math.round(params.y),
    width: 40,
    height: 40,
    color: params.color || '#ec4899',
    targetElementId: params.targetElementId,
    resolved: false,
    reactions: {},
    thread: [initialReply],
    createdBy: params.author,
    zIndex: params.zIndex,
    updatedAt: now,
  };
}

export function appendCommentReply(
  pin: CommentPinElement,
  reply: { author: string; color: string; text: string; audioDataUrl?: string }
): CommentPinElement {
  const now = Date.now();
  const nextReply: CommentReply = {
    id: `reply-${now}-${Math.random().toString(36).slice(2, 6)}`,
    author: reply.author || 'Designer',
    color: reply.color || '#6366f1',
    text: reply.text.trim(),
    mentions: extractMentions(reply.text),
    audioDataUrl: reply.audioDataUrl,
    createdAt: now,
  };

  return {
    ...pin,
    thread: [...pin.thread, nextReply],
    updatedAt: now,
  };
}

export function togglePinReaction(
  pin: CommentPinElement,
  emoji: string
): CommentPinElement {
  const nextReactions = { ...pin.reactions };
  if (nextReactions[emoji] && nextReactions[emoji] > 0) {
    delete nextReactions[emoji];
  } else {
    nextReactions[emoji] = 1;
  }
  return {
    ...pin,
    reactions: nextReactions,
    updatedAt: Date.now(),
  };
}

export function togglePinResolved(pin: CommentPinElement): CommentPinElement {
  return {
    ...pin,
    resolved: !pin.resolved,
    updatedAt: Date.now(),
  };
}
