import crypto from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';

export const WS_SUBPROTOCOL = 'atelier-ws-v1';
export const WS_TICKET_SUBPROTOCOL_PREFIX = 'ws-ticket.';
const MAX_MANAGED_SESSIONS = 2000;
const MAX_WS_TICKETS = 5000;
const MAX_ROOMS = 500;
const DEFAULT_TICKET_TTL_MS = 30_000;
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Normalize an origin string (scheme + host + optional non-default port).
 * Returns null if invalid or not http:/https:.
 */
export function normalizeOrigin(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'null') return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Parse comma-separated ALLOWED_ORIGINS into a Set of normalized origins.
 */
export function parseAllowedOrigins(rawAllowedOrigins) {
  const result = new Set();
  const list = Array.isArray(rawAllowedOrigins)
    ? rawAllowedOrigins
    : String(rawAllowedOrigins || '').split(',');
  for (const item of list) {
    const normalized = normalizeOrigin(item);
    if (normalized) result.add(normalized);
  }
  return result;
}

/**
 * Validate the HTTP Origin header on a WebSocket upgrade request against:
 * 1) the server's own host origin (http://<host> or https://<host> for TLS), and
 * 2) an explicit configurable allowlist (ALLOWED_ORIGINS env var or options.allowedOrigins).
 */
export function validateWsOrigin(request, options = {}) {
  const rawOrigin = request?.headers?.origin;
  const normalizedOrigin = normalizeOrigin(rawOrigin);
  if (!normalizedOrigin) {
    return { ok: false, reason: 'Missing or invalid Origin header' };
  }

  const hostHeader = typeof request?.headers?.host === 'string' ? request.headers.host.trim() : '';
  let serverHostOrigin = null;
  if (hostHeader) {
    const isEncrypted = Boolean(request?.socket && request.socket.encrypted);
    const scheme = isEncrypted ? 'https' : 'http';
    serverHostOrigin = normalizeOrigin(`${scheme}://${hostHeader}`);
  }

  const allowedSet = parseAllowedOrigins(
    options.allowedOrigins !== undefined ? options.allowedOrigins : process.env.ALLOWED_ORIGINS
  );

  if (serverHostOrigin && normalizedOrigin === serverHostOrigin) {
    return { ok: true, origin: normalizedOrigin };
  }

  if (allowedSet.has(normalizedOrigin)) {
    return { ok: true, origin: normalizedOrigin };
  }

  return { ok: false, reason: 'Origin not allowed' };
}

/**
 * Extract a short-lived single-use WebSocket ticket from either:
 * 1) Sec-WebSocket-Protocol subprotocol header (`ws-ticket.<ticket>`), or
 * 2) `?ticket=<ticket>` query parameter.
 */
export function extractWsTicket(request, url) {
  const protoHeader = request?.headers?.['sec-websocket-protocol'];
  const protoValues = Array.isArray(protoHeader)
    ? protoHeader.join(',')
    : typeof protoHeader === 'string'
    ? protoHeader
    : '';

  if (protoValues) {
    for (const part of protoValues.split(',')) {
      const token = part.trim();
      if (token.startsWith(WS_TICKET_SUBPROTOCOL_PREFIX)) {
        const candidate = token.slice(WS_TICKET_SUBPROTOCOL_PREFIX.length).trim();
        if (candidate) return candidate;
      }
    }
  }

  const queryTicket = url?.searchParams?.get('ticket');
  if (typeof queryTicket === 'string' && queryTicket.trim()) {
    return queryTicket.trim();
  }

  return null;
}

/**
 * Reject a WebSocket upgrade request before handleUpgrade by writing a raw
 * HTTP 401 or 403 response and destroying the socket.
 */
export function rejectUpgrade(socket, statusCode, message) {
  const statusText = statusCode === 403 ? 'Forbidden' : statusCode === 401 ? 'Unauthorized' : 'Bad Request';
  const body = JSON.stringify({ error: message || statusText });
  try {
    if (!socket.destroyed) {
      socket.write(
        `HTTP/1.1 ${statusCode} ${statusText}\r\n` +
          `Content-Type: application/json; charset=utf-8\r\n` +
          `Content-Length: ${Buffer.byteLength(body)}\r\n` +
          `Cache-Control: no-store\r\n` +
          `Connection: close\r\n` +
          `\r\n` +
          body
      );
    }
  } catch {
    // ignore write errors on already-closing sockets
  } finally {
    try {
      socket.destroy();
    } catch {
      // ignore
    }
  }
}

/**
 * Sanitize and validate a roomId. Rejects empty or unsafe keys.
 */
export function sanitizeRoomId(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 64);
  if (!trimmed || UNSAFE_KEYS.has(trimmed)) return '';
  return trimmed;
}

/**
 * Create a shared authentication, WebSocket ticket, and room-authorization store
 * used by both server.mjs and vite-multiplayer-plugin.ts.
 */
export function createWhiteboardAuthStore(options = {}) {
  const ticketTtlMs = Number(options.ticketTtlMs || DEFAULT_TICKET_TTL_MS);
  const managedSessions = new Map();
  const wsTickets = new Map();
  const roomPermissions = new Map();

  function pruneExpiredTickets(now = Date.now()) {
    for (const [key, entry] of wsTickets.entries()) {
      if (entry.expiresAt <= now) {
        wsTickets.delete(key);
      }
    }
  }

  function putManagedSession(token, record) {
    if (managedSessions.size >= MAX_MANAGED_SESSIONS) {
      const oldestKey = managedSessions.keys().next().value;
      if (oldestKey) managedSessions.delete(oldestKey);
    }
    managedSessions.set(token, record);
  }

  function issueManagedSession(body = {}) {
    const token = `atl_sess_${crypto.randomBytes(18).toString('hex')}`;
    const userId = `usr_${crypto.randomBytes(6).toString('hex')}`;
    const displayName = String(body.displayName || 'Studio Designer').slice(0, 40);
    const email = String(body.email || 'designer@atelier.studio').slice(0, 80);
    const providerBadge = String(body.providerBadge || 'Google').slice(0, 24);
    const signedInAt = Date.now();

    const record = {
      token,
      userId,
      displayName,
      email,
      providerBadge,
      method: 'managed-session',
      accessToken: token,
      creditsRemaining: 100,
      signedInAt,
      createdAt: signedInAt,
    };
    putManagedSession(token, record);
    return record;
  }

  function getManagedSession(token) {
    if (typeof token !== 'string' || !token.startsWith('atl_sess_')) {
      return null;
    }
    return managedSessions.get(token) || null;
  }

  function getOrCreateRoomPermission(roomId, userId) {
    let perm = roomPermissions.get(roomId);
    if (!perm) {
      if (roomPermissions.size >= MAX_ROOMS * 2) {
        const oldestKey = roomPermissions.keys().next().value;
        if (oldestKey) roomPermissions.delete(oldestKey);
      }
      perm = {
        ownerUserId: userId,
        authorizedUserIds: new Set([userId]),
      };
      roomPermissions.set(roomId, perm);
    } else {
      perm.authorizedUserIds.add(userId);
    }
    return perm;
  }

  function isUserAuthorizedForRoom(roomId, userId) {
    const perm = roomPermissions.get(roomId);
    if (!perm) return false;
    return perm.authorizedUserIds.has(userId);
  }

  function isRoomOwner(roomId, userId) {
    const perm = roomPermissions.get(roomId);
    if (!perm) return false;
    return perm.ownerUserId === userId;
  }

  function clearRoomPermissionIfUnused(roomId) {
    const now = Date.now();
    for (const entry of wsTickets.values()) {
      if (entry.roomId === roomId && entry.expiresAt > now) {
        return;
      }
    }
    roomPermissions.delete(roomId);
  }

  function issueWsTicket(bearerToken, rawRoomId) {
    const session = getManagedSession(bearerToken);
    if (!session) {
      return { ok: false, status: 401, error: 'Invalid or missing session' };
    }

    const roomId = sanitizeRoomId(rawRoomId);
    if (!roomId) {
      return { ok: false, status: 400, error: 'A valid roomId is required' };
    }

    const now = Date.now();
    pruneExpiredTickets(now);
    if (wsTickets.size >= MAX_WS_TICKETS) {
      const oldestKey = wsTickets.keys().next().value;
      if (oldestKey) wsTickets.delete(oldestKey);
    }

    const perm = getOrCreateRoomPermission(roomId, session.userId);
    const role = perm.ownerUserId === session.userId ? 'owner' : 'member';
    const ticket = `ws_tkt_${crypto.randomBytes(24).toString('hex')}`;
    const expiresAt = now + ticketTtlMs;

    wsTickets.set(ticket, {
      ticket,
      userId: session.userId,
      displayName: session.displayName,
      roomId,
      role,
      expiresAt,
    });

    return {
      ok: true,
      status: 200,
      ticket,
      roomId,
      userId: session.userId,
      role,
      expiresAt,
    };
  }

  function consumeWsTicket(rawTicket, requestedRoomId) {
    if (typeof rawTicket !== 'string' || !rawTicket.startsWith('ws_tkt_')) {
      return { ok: false, reason: 'Missing or invalid WebSocket ticket' };
    }

    const now = Date.now();
    const record = wsTickets.get(rawTicket);
    if (!record) {
      return { ok: false, reason: 'WebSocket ticket not found or already used' };
    }

    // Single-use: always delete immediately upon lookup
    wsTickets.delete(rawTicket);

    if (record.expiresAt <= now) {
      return { ok: false, reason: 'WebSocket ticket expired' };
    }

    if (requestedRoomId !== undefined && requestedRoomId !== null && requestedRoomId !== '') {
      const cleanRequested = sanitizeRoomId(requestedRoomId);
      if (!cleanRequested || cleanRequested !== record.roomId) {
        return { ok: false, reason: 'WebSocket ticket does not match requested room' };
      }
    }

    if (!isUserAuthorizedForRoom(record.roomId, record.userId)) {
      return { ok: false, reason: 'User is not authorized for this room' };
    }

    return { ok: true, record };
  }

  return {
    managedSessions,
    issueManagedSession,
    getManagedSession,
    issueWsTicket,
    consumeWsTicket,
    isUserAuthorizedForRoom,
    isRoomOwner,
    clearRoomPermissionIfUnused,
  };
}

/**
 * Shared upgrade validation + secure WebSocket multiplayer handler used by both
 * server.mjs (production) and vite-multiplayer-plugin.ts (development).
 */
export function attachSecureWhiteboardWss(server, authStore, options = {}) {
  const destroyUnmatchedPaths = Boolean(options.destroyUnmatchedPaths);
  const wss = new WebSocketServer({
    noServer: true,
    handleProtocols(protocols) {
      if (protocols.has(WS_SUBPROTOCOL)) {
        return WS_SUBPROTOCOL;
      }
      return false;
    },
  });
  const rooms = new Map();

  const getOrCreateRoom = (roomId, ownerUserId) => {
    let room = rooms.get(roomId);
    if (!room) {
      if (rooms.size >= MAX_ROOMS) {
        for (const [k, r] of rooms.entries()) {
          if (r.peers.size === 0) {
            rooms.delete(k);
            if (rooms.size < MAX_ROOMS) break;
          }
        }
      }
      room = {
        elements: Object.create(null),
        peers: new Map(),
        ownerUserId,
      };
      rooms.set(roomId, room);
    }
    return room;
  };

  const broadcast = (room, senderId, payload) => {
    const raw = JSON.stringify(payload);
    for (const [id, peer] of room.peers.entries()) {
      if (id !== senderId && peer.ws.readyState === WebSocket.OPEN) {
        peer.ws.send(raw);
      }
    }
  };

  server.on('upgrade', (request, socket, head) => {
    let url;
    try {
      url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    } catch {
      rejectUpgrade(socket, 400, 'Malformed upgrade URL');
      return;
    }

    if (url.pathname !== '/ws-whiteboard') {
      if (destroyUnmatchedPaths) {
        socket.destroy();
      }
      return;
    }

    // 1. Validate HTTP Origin header before handleUpgrade (HTTP 403 on failure)
    const originCheck = validateWsOrigin(request, options);
    if (!originCheck.ok) {
      rejectUpgrade(socket, 403, originCheck.reason);
      return;
    }

    // 2. Validate & atomically consume short-lived single-use ticket (HTTP 401 on failure)
    const rawTicket = extractWsTicket(request, url);
    const requestedRoom = url.searchParams.get('room');
    const ticketCheck = authStore.consumeWsTicket(rawTicket, requestedRoom);
    if (!ticketCheck.ok || !ticketCheck.record) {
      rejectUpgrade(socket, 401, ticketCheck.reason || 'Unauthorized');
      return;
    }

    const { roomId, userId, displayName, role } = ticketCheck.record;

    // 3. Upgrade only after Origin + ticket + room authorization succeed
    wss.handleUpgrade(request, socket, head, (ws) => {
      ws.on('error', () => {});

      if (!authStore.isUserAuthorizedForRoom(roomId, userId)) {
        ws.close(1008, 'Forbidden');
        return;
      }

      // Server-generated peerId: completely ignores client-supplied peerId query params
      // and never closes any existing peer's socket.
      const peerId = crypto.randomUUID();
      const name = (url.searchParams.get('name') || displayName || 'Designer').slice(0, 32);
      const color = (url.searchParams.get('color') || '#6366f1').slice(0, 16);

      const room = getOrCreateRoom(roomId, userId);
      const effectiveRole = authStore.isRoomOwner(roomId, userId) ? 'owner' : role;
      const peer = { ws, peerId, userId, role: effectiveRole, name, color, x: 0, y: 0 };
      room.peers.set(peerId, peer);

      const existingPeers = Array.from(room.peers.values())
        .filter((p) => p.peerId !== peerId)
        .map(({ peerId: id, name: n, color: c, x, y, chatText, viewport }) => ({
          peerId: id,
          name: n,
          color: c,
          x,
          y,
          chatText,
          viewport,
        }));

      ws.send(
        JSON.stringify({
          type: 'room-init',
          roomId,
          peerId,
          userId,
          role: effectiveRole,
          elements: Object.values(room.elements),
          peers: existingPeers,
        })
      );

      broadcast(room, peerId, {
        type: 'peer-join',
        peer: { peerId, name, color, x: 0, y: 0 },
      });

      ws.on('message', (data) => {
        try {
          if (!authStore.isUserAuthorizedForRoom(roomId, userId)) {
            ws.close(1008, 'Unauthorized');
            return;
          }

          const msg = JSON.parse(data.toString());
          if (!msg || typeof msg !== 'object') return;

          switch (msg.type) {
            case 'cursor': {
              peer.x = Number(msg.x) || 0;
              peer.y = Number(msg.y) || 0;
              if (typeof msg.name === 'string') peer.name = msg.name.slice(0, 32);
              if (typeof msg.color === 'string') peer.color = msg.color.slice(0, 16);
              if (typeof msg.chatText === 'string' || msg.chatText === undefined) {
                peer.chatText = msg.chatText;
              }
              if (msg.viewport && typeof msg.viewport === 'object') {
                peer.viewport = {
                  x: Number(msg.viewport.x) || 0,
                  y: Number(msg.viewport.y) || 0,
                  zoom: Number(msg.viewport.zoom) || 1,
                };
              }
              broadcast(room, peerId, {
                type: 'cursor',
                peerId,
                name: peer.name,
                color: peer.color,
                x: peer.x,
                y: peer.y,
                chatText: peer.chatText,
                selectedIds: msg.selectedIds,
                viewport: peer.viewport,
              });
              break;
            }
            case 'element-upsert': {
              if (
                msg.element &&
                typeof msg.element.id === 'string' &&
                !UNSAFE_KEYS.has(msg.element.id)
              ) {
                room.elements[msg.element.id] = msg.element;
                broadcast(room, peerId, {
                  type: 'element-upsert',
                  peerId,
                  element: msg.element,
                });
              }
              break;
            }
            case 'elements-batch': {
              if (Array.isArray(msg.elements)) {
                const wantsReplaceAll = Boolean(msg.replaceAll);
                if (wantsReplaceAll && !authStore.isRoomOwner(roomId, userId)) {
                  ws.send(
                    JSON.stringify({
                      type: 'error',
                      code: 'FORBIDDEN_REPLACE_ALL',
                      message: 'Only the room owner may replace all room elements',
                    })
                  );
                  break;
                }
                if (wantsReplaceAll) {
                  room.elements = Object.create(null);
                }
                for (const el of msg.elements) {
                  if (el && typeof el.id === 'string' && !UNSAFE_KEYS.has(el.id)) {
                    room.elements[el.id] = el;
                  }
                }
                broadcast(room, peerId, {
                  type: 'elements-batch',
                  peerId,
                  elements: msg.elements,
                  replaceAll: wantsReplaceAll,
                });
              }
              break;
            }
            case 'element-delete': {
              const ids = Array.isArray(msg.ids) ? msg.ids : [];
              for (const id of ids) {
                if (typeof id === 'string' && !UNSAFE_KEYS.has(id)) {
                  delete room.elements[id];
                }
              }
              broadcast(room, peerId, {
                type: 'element-delete',
                peerId,
                ids,
              });
              break;
            }
            case 'rtc-signal': {
              const targetId = typeof msg.targetPeerId === 'string' ? msg.targetPeerId : '';
              const targetPeer = room.peers.get(targetId);
              if (targetPeer && targetPeer.ws.readyState === WebSocket.OPEN) {
                targetPeer.ws.send(
                  JSON.stringify({
                    type: 'rtc-signal',
                    peerId,
                    targetPeerId: targetId,
                    signal: msg.signal,
                  })
                );
              }
              break;
            }
            case 'huddle-state': {
              broadcast(room, peerId, {
                type: 'huddle-state',
                peerId,
                inHuddle: Boolean(msg.inHuddle),
                muted: Boolean(msg.muted),
              });
              break;
            }
          }
        } catch {
          // ignore malformed frames
        }
      });

      ws.on('close', () => {
        if (room.peers.get(peerId) === peer) {
          room.peers.delete(peerId);
          broadcast(room, peerId, { type: 'peer-leave', peerId });
        }
        if (room.peers.size === 0 && Object.keys(room.elements).length === 0) {
          rooms.delete(roomId);
          authStore.clearRoomPermissionIfUnused(roomId);
        }
      });
    });
  });

  return wss;
}
