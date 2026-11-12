import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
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
