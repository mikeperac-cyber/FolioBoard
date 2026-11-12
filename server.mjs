import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import dns from 'node:dns';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, 'dist');
const port = Number(process.env.PORT || 4173);

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
};

const managedSessions = new Map();

function readJsonBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (c) => {
      raw += c.toString();
      if (raw.length > 512000) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function isBlockedIpAddress(ipRaw) {
  const ip = String(ipRaw || '').toLowerCase().replace(/^\[|\]$/g, '').trim();
  if (!ip) return true;
  if (ip.includes(':')) {
    if (
      ip === '::1' ||
      ip === '::' ||
      ip === '0:0:0:0:0:0:0:1' ||
      ip === '0:0:0:0:0:0:0:0' ||
      ip.startsWith('fe80:') ||
      ip.startsWith('fc') ||
      ip.startsWith('fd')
    ) {
      return true;
    }
    if (ip.includes('ffff:')) {
      const v4Part = ip.split('ffff:').pop() || '';
      return isBlockedIpAddress(v4Part);
    }
    return false;
  }
  const m = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const [a, b, c, d] = m.slice(1, 5).map(Number);
  if ([a, b, c, d].some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a >= 224
  );
}

function validatePublicUrlForImport(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, reason: 'URL is required' };
  }
  let parsed;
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
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '').trim();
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

function decodeHtmlText(raw) {
  return String(raw || '')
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

function parseHtmlMetadata(html, finalUrl) {
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ');
  const titleMatch = cleaned.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeHtmlText(titleMatch[1]).slice(0, 90) : finalUrl;

  const headings = [];
  const headingRe = /<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi;
  let hm;
  while ((hm = headingRe.exec(cleaned)) !== null && headings.length < 6) {
    const txt = decodeHtmlText(hm[1]).slice(0, 90);
    if (txt && !headings.includes(txt)) headings.push(txt);
  }

  const ctas = [];
  const ctaRe = /<(?:button|a)\b[^>]*>([\s\S]*?)<\/(?:button|a)>/gi;
  let cm;
  while ((cm = ctaRe.exec(cleaned)) !== null && ctas.length < 6) {
    const txt = decodeHtmlText(cm[1]).slice(0, 44);
    if (txt && txt.length >= 2 && !ctas.includes(txt)) ctas.push(txt);
  }

  return { url: finalUrl, title, headings, ctas };
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const urlPath = parsedUrl.pathname;

  if (req.method === 'POST' && urlPath === '/api/auth/session') {
    const body = await readJsonBody(req);
    const token = `atl_sess_${crypto.randomBytes(18).toString('hex')}`;
    const record = {
      userId: `usr_${crypto.randomBytes(6).toString('hex')}`,
      displayName: String(body.displayName || 'Studio Designer').slice(0, 40),
      email: String(body.email || 'designer@atelier.studio').slice(0, 80),
      providerBadge: String(body.providerBadge || 'Google').slice(0, 24),
      method: 'managed-session',
      accessToken: token,
      creditsRemaining: 100,
      signedInAt: Date.now(),
    };
    managedSessions.set(token, record);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(record));
    return;
  }

  if (req.method === 'POST' && urlPath === '/api/ai/assist') {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    const session = managedSessions.get(token);
    if (!session) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid session' }));
      return;
    }
    session.creditsRemaining = Math.max(0, session.creditsRemaining - 1);
    const body = await readJsonBody(req);
    const sys = String(body.systemPrompt || '');
    if (sys.includes('VISUAL_SCENE_DSL')) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          text: '',
          creditsRemaining: session.creditsRemaining,
          mode: 'client-visual-synthesizer',
        })
      );
      return;
    }
    const userPrompt = String(body.userPrompt || 'Product Design');
    const clean = userPrompt.split('\n')[0].slice(0, 42);
    const text = sys.includes('JSON array')
      ? JSON.stringify([
          `Clarity Hook: "${clean}" in < 3 seconds`,
          'Tactile Feedback: Spring micro-states & keyboard shortcuts',
          'Resilient UX: Graceful empty & offline states',
          'Success Signal: Measure completion speed & retention',
        ])
      : `• **Signed-In Studio Review (${session.displayName})**: Strong structure around *"${clean}"* — wrap sections in Frames (\`F\`) for Present Mode.`;
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ text, creditsRemaining: session.creditsRemaining }));
    return;
  }

  if (req.method === 'POST' && urlPath === '/api/import/url') {
    const body = await readJsonBody(req);
    let currentUrl = String(body.url || '').trim();
    const initialCheck = validatePublicUrlForImport(currentUrl);
    if (!initialCheck.valid || !initialCheck.parsed) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: initialCheck.reason || 'Blocked URL' }));
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      let response = null;
      for (let hop = 0; hop <= 3; hop++) {
        const check = validatePublicUrlForImport(currentUrl);
        if (!check.valid || !check.parsed) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: check.reason || 'Blocked redirect target' }));
          return;
        }
        const hostNoBrackets = check.parsed.hostname.replace(/^\[|\]$/g, '');
        const resolved = await dns.promises.lookup(hostNoBrackets, { all: true });
        if (
          resolved.length === 0 ||
          resolved.some((entry) => isBlockedIpAddress(entry.address))
        ) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: 'Resolved IP address is blocked by SSRF policy' }));
          return;
        }

        response = await fetch(check.parsed.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            'User-Agent': 'AtelierStudioImporter/3.0',
            Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
          },
        });

        if ([301, 302, 303, 307, 308].includes(response.status)) {
          const loc = response.headers.get('location');
          if (!loc) break;
          currentUrl = new URL(loc, check.parsed).toString();
          continue;
        }
        break;
      }

      if (!response || !response.ok) {
        res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Upstream URL returned a non-OK response' }));
        return;
      }

      const html = (await response.text()).slice(0, 256000);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(parseHtmlMetadata(html, currentUrl)));
      return;
    } catch {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Unable to fetch public URL within timeout' }));
      return;
    } finally {
      clearTimeout(timeout);
    }
  }

  let filePath = path.join(distDir, urlPath === '/' ? 'index.html' : urlPath);
  if (!filePath.startsWith(distDir)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(distDir, 'index.html');
  }
  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end('Build not found. Run npm run build first.');
    return;
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

const wss = new WebSocketServer({ noServer: true });
const rooms = new Map();

server.on('upgrade', (request, socket, head) => {
  const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
  if (url.pathname !== '/ws-whiteboard') return;

  wss.handleUpgrade(request, socket, head, (ws) => {
    const roomId = (url.searchParams.get('room') || 'studio-main').slice(0, 64);
    const peerId = (url.searchParams.get('peerId') || Math.random().toString(36).slice(2, 10)).slice(0, 40);
    const name = (url.searchParams.get('name') || 'Designer').slice(0, 32);
    const color = (url.searchParams.get('color') || '#6366f1').slice(0, 16);

    if (!rooms.has(roomId)) {
      rooms.set(roomId, { elements: {}, peers: new Map() });
    }
    const room = rooms.get(roomId);
    const peer = { ws, peerId, name, color, x: 0, y: 0 };
    room.peers.set(peerId, peer);

    const broadcast = (senderId, payload) => {
      const raw = JSON.stringify(payload);
      for (const [id, p] of room.peers.entries()) {
        if (id !== senderId && p.ws.readyState === WebSocket.OPEN) {
          p.ws.send(raw);
        }
      }
    };

    ws.send(
      JSON.stringify({
        type: 'room-init',
        roomId,
        elements: Object.values(room.elements),
        peers: Array.from(room.peers.values())
          .filter((p) => p.peerId !== peerId)
          .map(({ peerId: id, name: n, color: c, x, y, chatText, viewport }) => ({
            peerId: id,
            name: n,
            color: c,
            x,
            y,
            chatText,
            viewport,
          })),
      })
    );

    broadcast(peerId, { type: 'peer-join', peer: { peerId, name, color, x: 0, y: 0 } });

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString());
        if (msg.type === 'cursor') {
          peer.x = Number(msg.x) || 0;
          peer.y = Number(msg.y) || 0;
          if (msg.name) peer.name = String(msg.name).slice(0, 32);
          if (msg.color) peer.color = String(msg.color).slice(0, 16);
          peer.chatText = msg.chatText;
          if (msg.viewport) peer.viewport = msg.viewport;
          broadcast(peerId, { ...msg, peerId, name: peer.name, color: peer.color });
        } else if (msg.type === 'element-upsert' && msg.element?.id) {
          room.elements[msg.element.id] = msg.element;
          broadcast(peerId, { type: 'element-upsert', peerId, element: msg.element });
        } else if (msg.type === 'elements-batch' && Array.isArray(msg.elements)) {
          if (msg.replaceAll) room.elements = {};
          for (const el of msg.elements) {
            if (el?.id) room.elements[el.id] = el;
          }
          broadcast(peerId, { type: 'elements-batch', peerId, elements: msg.elements, replaceAll: Boolean(msg.replaceAll) });
        } else if (msg.type === 'element-delete' && Array.isArray(msg.ids)) {
          for (const id of msg.ids) delete room.elements[id];
          broadcast(peerId, { type: 'element-delete', peerId, ids: msg.ids });
        } else if (msg.type === 'rtc-signal' && typeof msg.targetPeerId === 'string') {
          const targetPeer = room.peers.get(msg.targetPeerId);
          if (targetPeer && targetPeer.ws.readyState === WebSocket.OPEN) {
            targetPeer.ws.send(
              JSON.stringify({
                type: 'rtc-signal',
                peerId,
                targetPeerId: msg.targetPeerId,
                signal: msg.signal,
              })
            );
          }
        } else if (msg.type === 'huddle-state') {
          broadcast(peerId, {
            type: 'huddle-state',
            peerId,
            inHuddle: Boolean(msg.inHuddle),
            muted: Boolean(msg.muted),
          });
        }
      } catch {}
    });

    ws.on('close', () => {
      room.peers.delete(peerId);
      broadcast(peerId, { type: 'peer-leave', peerId });
    });
  });
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Atelier Collaborative Whiteboard running at http://localhost:${port}`);
});
