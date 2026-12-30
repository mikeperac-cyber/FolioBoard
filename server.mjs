import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import dns from 'node:dns';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  filterSafeIds,
  filterValidElements,
  isValidCanvasElement,
  sanitizeCursorPayload,
} from './shared/wsPayloadValidation.mjs';

const gzipAsync = promisify(zlib.gzip);
const brotliCompressAsync = promisify(zlib.brotliCompress);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = process.env.DIST_DIR ? path.resolve(process.env.DIST_DIR) : path.join(__dirname, 'dist');
const assetsDir = path.join(distDir, 'assets');
const port = process.env.PORT !== undefined && process.env.PORT !== '' ? Number(process.env.PORT) : 4173;

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

const COMPRESSIBLE_EXTENSIONS = new Set([
  '.html',
  '.js',
  '.mjs',
  '.css',
  '.svg',
  '.json',
  '.wasm',
]);
const MIN_COMPRESS_BYTES = 1024;
const MAX_STATIC_CACHE_ENTRIES = 200;
const MAX_CACHEABLE_FILE_BYTES = 5 * 1024 * 1024;
const BROTLI_OPTIONS = {
  params: {
    [zlib.constants.BROTLI_PARAM_QUALITY]: 5,
  },
};

const staticAssetCache = new Map();

function selectEncoding(acceptEncodingHeader) {
  const raw = Array.isArray(acceptEncodingHeader)
    ? acceptEncodingHeader.join(',')
    : String(acceptEncodingHeader || '');
  if (!raw.trim()) return 'identity';

  const qualities = new Map();
  for (const part of raw.split(',')) {
    const segments = part.trim().split(';');
    const token = segments[0]?.trim().toLowerCase();
    if (!token) continue;

    let q = 1;
    let valid = true;
    for (let i = 1; i < segments.length; i++) {
      const match = segments[i].trim().match(/^q\s*=\s*([0-9.]+)$/i);
      if (match) {
        const parsed = Number(match[1]);
        if (Number.isNaN(parsed) || parsed < 0 || parsed > 1) {
          valid = false;
          break;
        }
        q = parsed;
      }
    }
    if (valid) {
      qualities.set(token, q);
    }
  }

  const wildcardQ = qualities.has('*') ? qualities.get('*') : 0;
  const brQ = qualities.has('br') ? qualities.get('br') : wildcardQ;
  const gzipQ = qualities.has('gzip') ? qualities.get('gzip') : wildcardQ;

  if (brQ > 0 && brQ >= gzipQ) return 'br';
  if (gzipQ > 0) return 'gzip';
  return 'identity';
}

function computeEtag(stat, encoding) {
  return `"${stat.size.toString(16)}-${Math.trunc(stat.mtimeMs).toString(16)}-${encoding}"`;
}

function ifNoneMatchMatches(ifNoneMatchHeader, etag) {
  if (!ifNoneMatchHeader) return false;
  const raw = Array.isArray(ifNoneMatchHeader)
    ? ifNoneMatchHeader.join(',')
    : String(ifNoneMatchHeader);
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed === '*') return true;

  const stripWeak = (tag) => tag.trim().replace(/^W\//i, '');
  const target = stripWeak(etag);
  return trimmed.split(',').some((candidate) => stripWeak(candidate) === target);
}

async function getStaticAssetBuffer(filePath, stat, encoding) {
  let entry = staticAssetCache.get(filePath);
  if (entry && (entry.size !== stat.size || entry.mtimeMs !== stat.mtimeMs)) {
    staticAssetCache.delete(filePath);
    entry = undefined;
  }

  if (!entry) {
    const raw = await fs.promises.readFile(filePath);
    if (staticAssetCache.size >= MAX_STATIC_CACHE_ENTRIES) {
      const oldestKey = staticAssetCache.keys().next().value;
      if (oldestKey !== undefined) staticAssetCache.delete(oldestKey);
    }
    entry = {
      size: stat.size,
      mtimeMs: stat.mtimeMs,
      encodings: new Map([['identity', raw]]),
    };
    staticAssetCache.set(filePath, entry);
  } else {
    // Refresh recency for LRU eviction
    staticAssetCache.delete(filePath);
    staticAssetCache.set(filePath, entry);
  }

  const cached = entry.encodings.get(encoding);
  if (cached) return cached;

  const raw = entry.encodings.get('identity');
  let encoded;
  if (encoding === 'br') {
    encoded = await brotliCompressAsync(raw, BROTLI_OPTIONS);
  } else if (encoding === 'gzip') {
    encoded = await gzipAsync(raw);
  } else {
    encoded = raw;
  }
  entry.encodings.set(encoding, encoded);
  return encoded;
}

const managedSessions = new Map();
const MAX_MANAGED_SESSIONS = 2000;

function putManagedSession(token, record) {
  if (managedSessions.size >= MAX_MANAGED_SESSIONS) {
    const oldestKey = managedSessions.keys().next().value;
    if (oldestKey) managedSessions.delete(oldestKey);
  }
  managedSessions.set(token, record);
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    req.on('data', (c) => {
      if (settled) return;
      raw += c.toString();
      if (raw.length > 512000) {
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

function isBlockedIpAddress(ipRaw) {
  const ip = String(ipRaw || '').toLowerCase().replace(/^\[|\]$/g, '').split('%')[0].trim();
  if (!ip) return true;
  if (ip.includes('ffff:')) return true;
  const ver = net.isIP(ip);
  if (ver === 4) return ssrfBlockList.check(ip, 'ipv4');
  if (ver === 6) return ssrfBlockList.check(ip, 'ipv6');
  return false;
}

function fetchPinnedPublicHtml(parsedUrl, pinnedIp, pinnedFamily, timeoutMs = 5000, maxBytes = 256000) {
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
        lookup: (_host, opts, cb) => {
          if (opts && opts.all) {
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
        const chunks = [];
        let total = 0;
        res.on('data', (chunk) => {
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
  let parsedUrl;
  try {
    parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    res.end('Bad Request');
    return;
  }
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
    putManagedSession(token, record);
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
    if (session.creditsRemaining <= 0) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Managed session credits exhausted' }));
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

    try {
      let fetched = null;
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

        const pinned = resolved[0];
        const family = pinned.family === 6 ? 6 : 4;
        fetched = await fetchPinnedPublicHtml(check.parsed, pinned.address, family, 5000, 256000);

        if ([301, 302, 303, 307, 308].includes(fetched.status) && fetched.location) {
          currentUrl = new URL(fetched.location, check.parsed).toString();
          continue;
        }
        break;
      }

      if (!fetched || fetched.status < 200 || fetched.status >= 300) {
        res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Upstream URL returned a non-OK response' }));
        return;
      }

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(parseHtmlMetadata(fetched.body, currentUrl)));
      return;
    } catch {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Unable to fetch public URL within timeout' }));
      return;
    }
  }

  let filePath = path.resolve(distDir, urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, ''));
  if (filePath !== distDir && !filePath.startsWith(distDir + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  let stat;
  try {
    stat = await fs.promises.stat(filePath);
    if (stat.isDirectory()) {
      filePath = path.join(distDir, 'index.html');
      stat = await fs.promises.stat(filePath);
    }
  } catch {
    filePath = path.join(distDir, 'index.html');
    try {
      stat = await fs.promises.stat(filePath);
    } catch {
      res.writeHead(404);
      res.end('Build not found. Run npm run build first.');
      return;
    }
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = mimeTypes[ext] || 'application/octet-stream';
  const isHashedAsset = filePath.startsWith(assetsDir + path.sep);
  const cacheControl = isHashedAsset ? 'public, max-age=31536000, immutable' : 'no-cache';
  const isCompressible =
    COMPRESSIBLE_EXTENSIONS.has(ext) &&
    stat.size >= MIN_COMPRESS_BYTES &&
    stat.size <= MAX_CACHEABLE_FILE_BYTES;
  const encoding = isCompressible ? selectEncoding(req.headers['accept-encoding']) : 'identity';
  const etag = computeEtag(stat, encoding);

  const headers = {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
    ETag: etag,
  };
  if (isCompressible) {
    headers.Vary = 'Accept-Encoding';
  }

  if (ifNoneMatchMatches(req.headers['if-none-match'], etag)) {
    res.writeHead(304, headers);
    res.end();
    return;
  }

  if (isCompressible) {
    try {
      const payload = await getStaticAssetBuffer(filePath, stat, encoding);
      if (encoding !== 'identity') {
        headers['Content-Encoding'] = encoding;
      }
      headers['Content-Length'] = payload.length;
      res.writeHead(200, headers);
      if (req.method === 'HEAD') {
        res.end();
      } else {
        res.end(payload);
      }
    } catch {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
    return;
  }

  headers['Content-Length'] = stat.size;
  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  const stream = fs.createReadStream(filePath);
  stream.on('error', () => {
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
  stream.pipe(res);
});

const wss = new WebSocketServer({ noServer: true });
const rooms = new Map();

server.on('upgrade', (request, socket, head) => {
  let url;
  try {
    url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
  } catch {
    socket.destroy();
    return;
  }
  if (url.pathname !== '/ws-whiteboard') {
    socket.destroy();
    return;
  }

  wss.handleUpgrade(request, socket, head, (ws) => {
    ws.on('error', () => {});
    const roomId = (url.searchParams.get('room') || 'studio-main').slice(0, 64);
    const peerId = (url.searchParams.get('peerId') || Math.random().toString(36).slice(2, 10)).slice(0, 40);
    const name = (url.searchParams.get('name') || 'Designer').slice(0, 32);
    const color = (url.searchParams.get('color') || '#6366f1').slice(0, 16);

    if (!rooms.has(roomId)) {
      if (rooms.size >= 500) {
        for (const [k, r] of rooms.entries()) {
          if (r.peers.size === 0) {
            rooms.delete(k);
            if (rooms.size < 500) break;
          }
        }
      }
      rooms.set(roomId, { elements: Object.create(null), peers: new Map() });
    }
    const room = rooms.get(roomId);
    const prevPeer = room.peers.get(peerId);
    if (prevPeer && prevPeer.ws !== ws) {
      try {
        prevPeer.ws.close();
      } catch {}
    }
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
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'cursor') {
          const sanitized = sanitizeCursorPayload(msg, peer);
          peer.x = sanitized.x;
          peer.y = sanitized.y;
          peer.name = sanitized.name;
          peer.color = sanitized.color;
          peer.chatText = sanitized.chatText;
          if (sanitized.viewport) peer.viewport = sanitized.viewport;
          broadcast(peerId, {
            type: 'cursor',
            peerId,
            name: peer.name,
            color: peer.color,
            x: peer.x,
            y: peer.y,
            chatText: peer.chatText,
            selectedIds: sanitized.selectedIds,
            viewport: peer.viewport,
          });
        } else if (msg.type === 'element-upsert' && isValidCanvasElement(msg.element)) {
          room.elements[msg.element.id] = msg.element;
          broadcast(peerId, { type: 'element-upsert', peerId, element: msg.element });
        } else if (msg.type === 'elements-batch' && Array.isArray(msg.elements)) {
          const validElements = filterValidElements(msg.elements);
          const replaceAll = Boolean(msg.replaceAll);
          if (replaceAll && (msg.elements.length === 0 || validElements.length > 0)) {
            room.elements = Object.create(null);
          }
          for (const el of validElements) {
            room.elements[el.id] = el;
          }
          if (validElements.length > 0 || (replaceAll && msg.elements.length === 0)) {
            broadcast(peerId, {
              type: 'elements-batch',
              peerId,
              elements: validElements,
              replaceAll,
            });
          }
        } else if (msg.type === 'element-delete' && Array.isArray(msg.ids)) {
          const safeIds = filterSafeIds(msg.ids);
          for (const id of safeIds) {
            delete room.elements[id];
          }
          if (safeIds.length > 0) {
            broadcast(peerId, { type: 'element-delete', peerId, ids: safeIds });
          }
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
      if (room.peers.get(peerId) === peer) {
        room.peers.delete(peerId);
        broadcast(peerId, { type: 'peer-leave', peerId });
      }
      if (room.peers.size === 0 && Object.keys(room.elements).length === 0) {
        rooms.delete(roomId);
      }
    });
  });
});

server.listen(port, '0.0.0.0', () => {
  const address = server.address();
  const actualPort = typeof address === 'object' && address ? address.port : port;
  console.log(`Atelier Collaborative Whiteboard running at http://localhost:${actualPort}`);
});
