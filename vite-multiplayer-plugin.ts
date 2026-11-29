import type { Plugin } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import http, { type IncomingMessage, type ServerResponse } from 'http';
import https from 'node:https';
import net from 'node:net';
import crypto from 'node:crypto';
import dns from 'node:dns';

interface RoomPeer {
  ws: WebSocket;
  peerId: string;
  name: string;
  color: string;
  x: number;
  y: number;
  chatText?: string;
  viewport?: { x: number; y: number; zoom: number };
}

interface RoomState {
  elements: Record<string, unknown>;
  peers: Map<string, RoomPeer>;
}

interface ManagedSessionRecord {
  token: string;
  userId: string;
  displayName: string;
  email: string;
  providerBadge: string;
  creditsRemaining: number;
  createdAt: number;
}

const managedSessions = new Map<string, ManagedSessionRecord>();
const MAX_MANAGED_SESSIONS = 2000;

function putManagedSession(token: string, record: ManagedSessionRecord) {
  if (managedSessions.size >= MAX_MANAGED_SESSIONS) {
    const oldestKey = managedSessions.keys().next().value;
    if (oldestKey) managedSessions.delete(oldestKey);
  }
  managedSessions.set(token, record);
}

function readJsonBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve) => {
    let raw = '';
    let settled = false;
    const finish = (val: any) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    req.on('data', (chunk) => {
      if (settled) return;
      raw += chunk.toString();
      if (raw.length > 512_000) {
        finish({});
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        finish(raw ? JSON.parse(raw) : {});
      } catch {
        finish({});
      }
    });
    req.on('error', () => finish({}));
    req.on('close', () => finish({}));
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

const ssrfBlockList = new net.BlockList();
ssrfBlockList.addSubnet('0.0.0.0', 8, 'ipv4');
ssrfBlockList.addSubnet('10.0.0.0', 8, 'ipv4');
ssrfBlockList.addSubnet('100.64.0.0', 10, 'ipv4');
ssrfBlockList.addSubnet('127.0.0.0', 8, 'ipv4');
ssrfBlockList.addSubnet('169.254.0.0', 16, 'ipv4');
ssrfBlockList.addSubnet('172.16.0.0', 12, 'ipv4');
ssrfBlockList.addSubnet('192.168.0.0', 16, 'ipv4');
ssrfBlockList.addSubnet('224.0.0.0', 4, 'ipv4');
ssrfBlockList.addSubnet('240.0.0.0', 4, 'ipv4');
ssrfBlockList.addAddress('::', 'ipv6');
ssrfBlockList.addAddress('::1', 'ipv6');
ssrfBlockList.addSubnet('::', 96, 'ipv6');
ssrfBlockList.addSubnet('fe80::', 10, 'ipv6');
ssrfBlockList.addSubnet('fc00::', 7, 'ipv6');
ssrfBlockList.addSubnet('ff00::', 8, 'ipv6');
ssrfBlockList.addSubnet('::ffff:0:0', 96, 'ipv6');
ssrfBlockList.addSubnet('64:ff9b::', 96, 'ipv6');
ssrfBlockList.addSubnet('100::', 64, 'ipv6');
ssrfBlockList.addSubnet('2001::', 32, 'ipv6');
ssrfBlockList.addSubnet('2001:db8::', 32, 'ipv6');
ssrfBlockList.addSubnet('2002::', 16, 'ipv6');

function isBlockedIpAddress(ipRaw: string): boolean {
  const ip = ipRaw.toLowerCase().replace(/^\[|\]$/g, '').split('%')[0].trim();
  if (!ip) return true;
  if (ip.includes('ffff:')) return true;
  const ver = net.isIP(ip);
  if (ver === 4) return ssrfBlockList.check(ip, 'ipv4');
  if (ver === 6) return ssrfBlockList.check(ip, 'ipv6');
  return false;
}

function fetchPinnedPublicHtml(
  parsedUrl: URL,
  pinnedIp: string,
  pinnedFamily: 4 | 6,
  timeoutMs = 5000,
  maxBytes = 256_000
): Promise<{ status: number; location?: string; body: string }> {
  return new Promise((resolve, reject) => {
    const isHttps = parsedUrl.protocol === 'https:';
    const lib = isHttps ? https : http;
    const req = lib.request(
      {
        protocol: parsedUrl.protocol,
        hostname: parsedUrl.hostname.replace(/^\[|\]$/g, ''),
        port: parsedUrl.port || (isHttps ? 443 : 80),
        path: `${parsedUrl.pathname}${parsedUrl.search}`,
        method: 'GET',
        servername: parsedUrl.hostname.replace(/^\[|\]$/g, ''),
        timeout: timeoutMs,
        lookup: (_host, opts, cb: any) => {
          if (opts && (opts as any).all) {
            cb(null, [{ address: pinnedIp, family: pinnedFamily }]);
          } else {
            cb(null, pinnedIp, pinnedFamily);
          }
        },
        headers: {
          Host: parsedUrl.host,
          'User-Agent': 'AtelierStudioImporter/3.0',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
          'Accept-Encoding': 'identity',
        },
      },
      (res) => {
        const status = res.statusCode || 502;
        const location = typeof res.headers.location === 'string' ? res.headers.location : undefined;
        const chunks: Buffer[] = [];
        let total = 0;
        res.on('data', (chunk: Buffer) => {
          const remaining = maxBytes - total;
          if (remaining > 0) {
            chunks.push(chunk.length > remaining ? chunk.subarray(0, remaining) : chunk);
          }
          total += chunk.length;
          if (total >= maxBytes) {
            res.destroy();
          }
        });
        const finish = () => {
          resolve({ status, location, body: Buffer.concat(chunks).toString('utf8') });
        };
        res.on('end', finish);
        res.on('close', finish);
        res.on('error', finish);
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('Timeout'));
    });
    req.on('error', (err) => reject(err));
    req.end();
  });
}

function validatePublicUrlForImport(rawUrl: string): { valid: boolean; reason?: string; parsed?: URL } {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, reason: 'URL is required' };
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: 'Malformed URL' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Only http:// and https:// URLs are allowed' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'Embedded credentials are not allowed' };
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '').trim();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.lan') ||
    /^\d+$/.test(host) ||
    /^0x[0-9a-f]+$/i.test(host) ||
    (!host.includes(':') && !host.includes('.')) ||
    isBlockedIpAddress(host)
  ) {
    return { valid: false, reason: 'Target host is blocked by SSRF policy' };
  }
  return { valid: true, parsed };
}

function decodeHtmlText(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseHtmlMetadata(html: string, finalUrl: string) {
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ');
  const titleMatch = cleaned.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeHtmlText(titleMatch[1]).slice(0, 90) : finalUrl;

  const headings: string[] = [];
  const headingRe = /<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi;
  let hm: RegExpExecArray | null;
  while ((hm = headingRe.exec(cleaned)) !== null && headings.length < 6) {
    const txt = decodeHtmlText(hm[1]).slice(0, 90);
    if (txt && !headings.includes(txt)) headings.push(txt);
  }

  const ctas: string[] = [];
  const ctaRe = /<(?:button|a)\b[^>]*>([\s\S]*?)<\/(?:button|a)>/gi;
  let cm: RegExpExecArray | null;
  while ((cm = ctaRe.exec(cleaned)) !== null && ctas.length < 6) {
    const txt = decodeHtmlText(cm[1]).slice(0, 44);
    if (txt && txt.length >= 2 && !ctas.includes(txt)) ctas.push(txt);
  }

  return { url: finalUrl, title, headings, ctas };
}

export async function handleAtelierApiRequest(
  req: IncomingMessage,
  res: ServerResponse
): Promise<boolean> {
  let url: URL;
  try {
    url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  } catch {
    sendJson(res, 400, { error: 'Malformed request URL or Host header' });
    return true;
  }

  // 1. Zero-API-Key Sign-In Session Issuer
  if (req.method === 'POST' && url.pathname === '/api/auth/session') {
    const body = await readJsonBody(req);
    const displayName = String(body.displayName || 'Studio Designer').slice(0, 40);
    const email = String(body.email || 'designer@atelier.studio').slice(0, 80);
    const providerBadge = String(body.providerBadge || 'Google').slice(0, 24);
    const token = `atl_sess_${crypto.randomBytes(18).toString('hex')}`;
    const userId = `usr_${crypto.randomBytes(6).toString('hex')}`;

    const record: ManagedSessionRecord = {
      token,
      userId,
      displayName,
      email,
      providerBadge,
      creditsRemaining: 100,
      createdAt: Date.now(),
    };
    putManagedSession(token, record);

    sendJson(res, 200, {
      userId,
      displayName,
      email,
      providerBadge,
      method: 'managed-session',
      accessToken: token,
      creditsRemaining: record.creditsRemaining,
      signedInAt: record.createdAt,
    });
    return true;
  }

  // 2. Managed AI Proxy Gateway (keys stay strictly on server)
  if (req.method === 'POST' && url.pathname === '/api/ai/assist') {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    const session = managedSessions.get(token);

    if (!session || !token.startsWith('atl_sess_')) {
      sendJson(res, 401, { error: 'Sign-in session expired or invalid' });
      return true;
    }

    if (session.creditsRemaining <= 0) {
      sendJson(res, 429, { error: 'Daily studio AI credits exhausted' });
      return true;
    }

    session.creditsRemaining -= 1;
    const body = await readJsonBody(req);
    const systemPrompt = String(body.systemPrompt || 'You are a helpful product design assistant.');
    const userPrompt = String(body.userPrompt || '');
    const requestedModel = String(body.model || '').trim();

    // Use server environment key if configured by host admin
    const serverOpenAiKey = process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY || '';
    const serverEndpoint = process.env.OPENAI_API_KEY
      ? 'https://api.openai.com/v1/chat/completions'
      : 'https://openrouter.ai/api/v1/chat/completions';

    if (serverOpenAiKey) {
      try {
        const upstreamModel = process.env.OPENAI_API_KEY
          ? requestedModel && !requestedModel.includes('/')
            ? requestedModel
            : 'gpt-4o-mini'
          : requestedModel || 'openai/gpt-4o-mini';
        const upstream = await fetch(serverEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${serverOpenAiKey}`,
          },
          body: JSON.stringify({
            model: upstreamModel,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
          }),
        });
        if (upstream.ok) {
          const json: any = await upstream.json();
          const text = json?.choices?.[0]?.message?.content || '';
          sendJson(res, 200, {
            text,
            creditsRemaining: session.creditsRemaining,
            mode: 'cloud-gateway',
          });
          return true;
        }
      } catch {
        // Fall through to studio gateway synthesizer
      }
    }

    // For VISUAL_SCENE_DSL requests without a server .env key, let the rich client visual synthesizer construct bespoke SVG/node visuals
    if (systemPrompt.includes('VISUAL_SCENE_DSL')) {
      sendJson(res, 200, {
        text: '',
        creditsRemaining: session.creditsRemaining,
        mode: 'client-visual-synthesizer',
      });
      return true;
    }

    // Zero-config built-in Managed Studio Gateway response when no server .env key is required
    const cleanTopic =
      userPrompt
        .replace(/Topic:|User flow to design:|User request:/gi, '')
        .split('\n')[0]
        .trim()
        .slice(0, 46) || 'Collaborative Design Flow';

    let synthesizedText = '';
    if (systemPrompt.includes('JSON array') && userPrompt.toLowerCase().includes('flow')) {
      synthesizedText = JSON.stringify([
        `1. Entry · ${cleanTopic.slice(0, 22)}`,
        '2. Guided Intent & Live Preview',
        '3. Smart Validation Check',
        '4. Instant Confirmation & Share',
      ]);
    } else if (systemPrompt.includes('JSON array')) {
      synthesizedText = JSON.stringify([
        `Clarity Hook: Make "${cleanTopic.slice(0, 32)}" effortless in 3s`,
        'Tactile Feedback: Spring micro-states & keyboard shortcuts',
        'Resilient UX: Empty states, undo history & offline sync',
        'Outcome Metric: Track time-to-first-collaborative-insight',
      ]);
    } else if (systemPrompt.toLowerCase().includes('rewrite')) {
      synthesizedText = `✦ ${cleanTopic.charAt(0).toUpperCase()}${cleanTopic.slice(1)} — refined for instant user comprehension.`;
    } else {
      synthesizedText = [
        `• **Signed-In Studio Review (${session.displayName})**: Strong spatial momentum around *"${cleanTopic}"* — anchor each column with a bold frame header (\`F\`).`,
        `• **Flow & Contrast**: Connect related stickies via magnetic ports (\`L\`) and verify >= 4.5:1 legibility in WCAG Lab.`,
        `• **Next Move**: Convert your strongest sticky cluster into a live interactive card with **Sketch → Live UI**.`,
      ].join('\n');
    }

    sendJson(res, 200, {
      text: synthesizedText,
      creditsRemaining: session.creditsRemaining,
      mode: 'managed-studio',
    });
    return true;
  }

  // 3. SSRF-Hardened Public URL Metadata Importer
  if (req.method === 'POST' && url.pathname === '/api/import/url') {
    const body = await readJsonBody(req);
    let currentUrl = String(body.url || '').trim();
    const initialCheck = validatePublicUrlForImport(currentUrl);
    if (!initialCheck.valid || !initialCheck.parsed) {
      sendJson(res, 400, { error: initialCheck.reason || 'Blocked URL' });
      return true;
    }

    try {
      let fetched: { status: number; location?: string; body: string } | null = null;
      for (let hop = 0; hop <= 3; hop++) {
        const check = validatePublicUrlForImport(currentUrl);
        if (!check.valid || !check.parsed) {
          sendJson(res, 400, { error: check.reason || 'Blocked redirect target' });
          return true;
        }
        const hostNoBrackets = check.parsed.hostname.replace(/^\[|\]$/g, '');
        const resolved = await dns.promises.lookup(hostNoBrackets, { all: true });
        if (
          resolved.length === 0 ||
          resolved.some((entry) => isBlockedIpAddress(entry.address))
        ) {
          sendJson(res, 400, { error: 'Resolved IP address is blocked by SSRF policy' });
          return true;
        }

        const pinned = resolved[0];
        const family: 4 | 6 = pinned.family === 6 ? 6 : 4;
        fetched = await fetchPinnedPublicHtml(check.parsed, pinned.address, family, 5000, 256_000);

        if ([301, 302, 303, 307, 308].includes(fetched.status) && fetched.location) {
          currentUrl = new URL(fetched.location, check.parsed).toString();
          continue;
        }
        break;
      }

      if (!fetched || fetched.status < 200 || fetched.status >= 300) {
        sendJson(res, 502, { error: 'Upstream URL returned a non-OK response' });
        return true;
      }

      sendJson(res, 200, parseHtmlMetadata(fetched.body, currentUrl));
      return true;
    } catch {
      sendJson(res, 502, { error: 'Unable to fetch public URL within timeout' });
      return true;
    }
  }

  return false;
}

export function attachMultiplayerWss(server: import('http').Server) {
  const wss = new WebSocketServer({ noServer: true });
  const rooms = new Map<string, RoomState>();

  const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

  const getOrCreateRoom = (roomId: string): RoomState => {
    let room = rooms.get(roomId);
    if (!room) {
      if (rooms.size >= 500) {
        for (const [k, r] of rooms.entries()) {
          if (r.peers.size === 0) {
            rooms.delete(k);
            if (rooms.size < 500) break;
          }
        }
      }
      room = { elements: Object.create(null), peers: new Map() };
      rooms.set(roomId, room);
    }
    return room;
  };

  const broadcast = (room: RoomState, senderId: string | null, payload: unknown) => {
    const raw = JSON.stringify(payload);
    for (const [id, peer] of room.peers.entries()) {
      if (id !== senderId && peer.ws.readyState === WebSocket.OPEN) {
        peer.ws.send(raw);
      }
    }
  };

  server.on('upgrade', (request: IncomingMessage, socket, head) => {
    let url: URL;
    try {
      url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    } catch {
      socket.destroy();
      return;
    }
    if (url.pathname !== '/ws-whiteboard') return;

    wss.handleUpgrade(request, socket, head, (ws) => {
      ws.on('error', () => {});
      const roomId = (url.searchParams.get('room') || 'studio-main').slice(0, 64);
      const peerId = (url.searchParams.get('peerId') || Math.random().toString(36).slice(2, 10)).slice(0, 40);
      const name = (url.searchParams.get('name') || 'Designer').slice(0, 32);
      const color = (url.searchParams.get('color') || '#6366f1').slice(0, 16);

      const room = getOrCreateRoom(roomId);
      const prevPeer = room.peers.get(peerId);
      if (prevPeer && prevPeer.ws !== ws) {
        try {
          prevPeer.ws.close();
        } catch {}
      }
      const peer: RoomPeer = { ws, peerId, name, color, x: 0, y: 0 };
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
                if (msg.replaceAll) {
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
                  replaceAll: Boolean(msg.replaceAll),
                });
              }
              break;
            }
            case 'element-delete': {
              const ids: string[] = Array.isArray(msg.ids) ? msg.ids : [];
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
          // ignore
        }
      });

      ws.on('close', () => {
        if (room.peers.get(peerId) === peer) {
          room.peers.delete(peerId);
          broadcast(room, peerId, { type: 'peer-leave', peerId });
        }
        if (room.peers.size === 0 && Object.keys(room.elements).length === 0) {
          rooms.delete(roomId);
        }
      });
    });
  });

  return wss;
}

export function multiplayerVitePlugin(): Plugin {
  return {
    name: 'atelier-multiplayer-ws',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        try {
          const handled = await handleAtelierApiRequest(req, res);
          if (!handled) next();
        } catch (err) {
          next(err);
        }
      });
      if (server.httpServer) {
        attachMultiplayerWss(server.httpServer as import('http').Server);
      }
    },
  };
}
