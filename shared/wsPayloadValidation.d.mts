import type { CanvasElement, RemotePeer, Viewport } from '../src/types/whiteboard';

export declare const UNSAFE_KEYS: Set<string>;
export declare const MAX_CHAT_TEXT_LENGTH: number;
export declare const MAX_NAME_LENGTH: number;
export declare const MAX_COLOR_LENGTH: number;
export declare const MAX_ID_LENGTH: number;
export declare const MAX_SELECTED_IDS: number;
export declare const VALID_ELEMENT_TYPES: Set<string>;
export declare const VALID_SHAPE_KINDS: Set<string>;

export interface SanitizedCursorPayload {
  x: number;
  y: number;
  name: string;
  color: string;
  chatText: string | undefined;
  selectedIds: string[] | undefined;
  viewport: Viewport | undefined;
}

export declare function isValidCanvasElement(el: unknown): el is CanvasElement;
export declare function filterValidElements(elements: unknown): CanvasElement[];
export declare function filterSafeIds(ids: unknown): string[];
export declare function sanitizeViewport(viewport: unknown): Viewport | undefined;
export declare function sanitizeSelectedIds(selectedIds: unknown): string[] | undefined;
export declare function sanitizeChatText(chatText: unknown): string | undefined;
export declare function sanitizeCursorPayload(
  msg: unknown,
  fallbackPeer?: Partial<Pick<RemotePeer, 'x' | 'y' | 'name' | 'color'>>
): SanitizedCursorPayload;
export declare function sanitizeRemotePeer(peer: unknown): RemotePeer | null;
