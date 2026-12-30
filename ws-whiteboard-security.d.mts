import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import type { WebSocketServer } from 'ws';

export const WS_SUBPROTOCOL: string;
export const WS_TICKET_SUBPROTOCOL_PREFIX: string;

export interface ManagedSessionRecord {
  token: string;
  userId: string;
  displayName: string;
  email: string;
  providerBadge: string;
  method: 'managed-session';
  accessToken: string;
  creditsRemaining: number;
  signedInAt: number;
  createdAt: number;
}

export interface WsTicketRecord {
  ticket: string;
  userId: string;
  displayName: string;
  roomId: string;
  role: 'owner' | 'member';
  expiresAt: number;
}

export interface WhiteboardAuthStore {
  managedSessions: Map<string, ManagedSessionRecord>;
  issueManagedSession(body?: Record<string, unknown>): ManagedSessionRecord;
  getManagedSession(token: string): ManagedSessionRecord | null;
  issueWsTicket(
    bearerToken: string,
    rawRoomId: unknown
  ):
    | {
        ok: true;
        status: 200;
        ticket: string;
        roomId: string;
        userId: string;
        role: 'owner' | 'member';
        expiresAt: number;
      }
    | { ok: false; status: 400 | 401; error: string };
  consumeWsTicket(
    rawTicket: string | null | undefined,
    requestedRoomId?: string | null
  ): { ok: true; record: WsTicketRecord } | { ok: false; reason: string };
  isUserAuthorizedForRoom(roomId: string, userId: string): boolean;
  isRoomOwner(roomId: string, userId: string): boolean;
  clearRoomPermissionIfUnused(roomId: string): void;
}

export interface WsSecurityOptions {
  allowedOrigins?: string | string[];
  destroyUnmatchedPaths?: boolean;
}

export function normalizeOrigin(raw: unknown): string | null;
export function parseAllowedOrigins(rawAllowedOrigins?: string | string[]): Set<string>;
export function validateWsOrigin(
  request: IncomingMessage,
  options?: WsSecurityOptions
): { ok: true; origin: string } | { ok: false; reason: string };
export function extractWsTicket(request: IncomingMessage, url: URL): string | null;
export function rejectUpgrade(socket: Duplex, statusCode: number, message?: string): void;
export function sanitizeRoomId(raw: unknown): string;
export function createWhiteboardAuthStore(options?: { ticketTtlMs?: number }): WhiteboardAuthStore;
export function attachSecureWhiteboardWss(
  server: Server,
  authStore: WhiteboardAuthStore,
  options?: WsSecurityOptions
): WebSocketServer;
