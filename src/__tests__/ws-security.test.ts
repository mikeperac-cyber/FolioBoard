import { describe, expect, it, vi, afterEach } from 'vitest';
import http from 'node:http';
import { WebSocket } from 'ws';
import { attachMultiplayerWss, handleAtelierApiRequest } from '../../vite-multiplayer-plugin';
import {
  createWhiteboardAuthStore,
  attachSecureWhiteboardWss,
  validateWsOrigin,
  WS_SUBPROTOCOL,
} from '../../ws-whiteboard-security.mjs';
import { MultiplayerSessionClient } from '../services/multiplayer';

async function startTestServer(options?: { allowedOrigins?: string | string[] }) {
  const server = http.createServer(async (req, res) => {
    if (!(await handleAtelierApiRequest(req, res))) {
      res.writeHead(404);
      res.end();
    }
  });
  attachMultiplayerWss(server, options);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;
  return { server, port, baseUrl };
}

async function createSessionAndTicket(baseUrl: string, displayName: string, roomId: string) {
  const sessRes = await fetch(`${baseUrl}/api/auth/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ displayName, email: `${displayName.toLowerCase()}@atelier.studio` }),
  });
  expect(sessRes.status).toBe(200);
  const session = await sessRes.json();

  const tktRes = await fetch(`${baseUrl}/api/ws/ticket`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.accessToken}`,
    },
    body: JSON.stringify({ roomId }),
  });
  expect(tktRes.status).toBe(200);
  const ticketPayload = await tktRes.json();
  return { session, ...ticketPayload };
}

function expectUpgradeRejected(
  wsUrl: string,
  headers?: Record<string, string>,
  protocols?: string[]
): Promise<number> {
  return new Promise((resolve, reject) => {
    const ws = protocols
      ? new WebSocket(wsUrl, protocols, { headers })
      : new WebSocket(wsUrl, { headers });
    let settled = false;
    ws.once('unexpected-response', (_req, res) => {
      settled = true;
      resolve(res.statusCode || 0);
      ws.terminate();
    });
    ws.once('open', () => {
      if (!settled) {
        settled = true;
        ws.close();
        reject(new Error('Expected WebSocket upgrade to be rejected, but it opened'));
      }
    });
    ws.once('error', (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
  });
}

describe('WebSocket whiteboard security hardening', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects foreign Origin and missing Origin headers with HTTP 403 before handleUpgrade', async () => {
    const { server, port, baseUrl } = await startTestServer();
    try {
      const { ticket } = await createSessionAndTicket(baseUrl, 'Owner', 'sec-origin-room');

      // Foreign Origin without ticket -> 403
      const foreignNoTicket = await expectUpgradeRejected(
        `ws://127.0.0.1:${port}/ws-whiteboard?room=sec-origin-room&peerId=audit-peer-1&name=Audit`,
        { Origin: 'https://example.org' }
      );
      expect(foreignNoTicket).toBe(403);

      // Foreign Origin even with valid ticket -> 403 (ticket must not be consumed on 403)
      const foreignWithTicket = await expectUpgradeRejected(
        `ws://127.0.0.1:${port}/ws-whiteboard?room=sec-origin-room`,
        { Origin: 'https://example.org' },
        [WS_SUBPROTOCOL, `ws-ticket.${ticket}`]
      );
      expect(foreignWithTicket).toBe(403);

      // Missing Origin -> 403
      const missingOrigin = await expectUpgradeRejected(
        `ws://127.0.0.1:${port}/ws-whiteboard?room=sec-origin-room`,
        undefined,
        [WS_SUBPROTOCOL, `ws-ticket.${ticket}`]
      );
      expect(missingOrigin).toBe(403);
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  });

  it('allows explicitly configured ALLOWED_ORIGINS and rejects others', () => {
    const okAllowed = validateWsOrigin(
      { headers: { host: 'internal:4173', origin: 'https://app.folioboard.dev' } } as any,
      { allowedOrigins: 'https://app.folioboard.dev, https://staging.folioboard.dev' }
    );
    expect(okAllowed.ok).toBe(true);

    const rejected = validateWsOrigin(
      { headers: { host: 'internal:4173', origin: 'https://evil.example.org' } } as any,
      { allowedOrigins: 'https://app.folioboard.dev' }
    );
    expect(rejected.ok).toBe(false);
  });

  it('rejects missing, invalid, reused, expired, and room-mismatched tickets with HTTP 401', async () => {
    const { server, port, baseUrl } = await startTestServer();
    try {
      // Unauthenticated ticket request -> 401
      const unauthTicketRes = await fetch(`${baseUrl}/api/ws/ticket`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: 'sec-ticket-room' }),
      });
      expect(unauthTicketRes.status).toBe(401);

      // Missing ticket on WS upgrade -> 401
      const noTicket = await expectUpgradeRejected(
        `ws://127.0.0.1:${port}/ws-whiteboard?room=sec-ticket-room`,
        { Origin: baseUrl }
      );
      expect(noTicket).toBe(401);

      // Invalid ticket -> 401
      const badTicket = await expectUpgradeRejected(
        `ws://127.0.0.1:${port}/ws-whiteboard?room=sec-ticket-room`,
        { Origin: baseUrl },
        [WS_SUBPROTOCOL, 'ws-ticket.ws_tkt_invalid']
      );
      expect(badTicket).toBe(401);

      // Room mismatch -> 401
      const { ticket: roomATicket } = await createSessionAndTicket(baseUrl, 'Alice', 'room-alpha');
      const wrongRoom = await expectUpgradeRejected(
        `ws://127.0.0.1:${port}/ws-whiteboard?room=room-beta`,
        { Origin: baseUrl },
        [WS_SUBPROTOCOL, `ws-ticket.${roomATicket}`]
      );
      expect(wrongRoom).toBe(401);

      // Single-use ticket: first connection succeeds, second reuse fails with 401
      const { ticket: singleUseTicket } = await createSessionAndTicket(baseUrl, 'Bob', 'room-single');
      const ws = new WebSocket(
        `ws://127.0.0.1:${port}/ws-whiteboard?room=room-single`,
        [WS_SUBPROTOCOL, `ws-ticket.${singleUseTicket}`],
        { headers: { Origin: baseUrl } }
      );
      await new Promise<void>((r) => ws.once('open', () => r()));
      expect(ws.protocol).toBe(WS_SUBPROTOCOL);

      const reuseStatus = await expectUpgradeRejected(
        `ws://127.0.0.1:${port}/ws-whiteboard?room=room-single`,
        { Origin: baseUrl },
        [WS_SUBPROTOCOL, `ws-ticket.${singleUseTicket}`]
      );
      expect(reuseStatus).toBe(401);
      ws.close();

      // Expired ticket fails with 401
      const shortLivedStore = createWhiteboardAuthStore({ ticketTtlMs: 15 });
      const shortServer = http.createServer();
      attachSecureWhiteboardWss(shortServer, shortLivedStore);
      await new Promise<void>((r) => shortServer.listen(0, '127.0.0.1', () => r()));
      const shortPort = (shortServer.address() as any).port;
      const shortSess = shortLivedStore.issueManagedSession({ displayName: 'Short' });
      const shortTkt = shortLivedStore.issueWsTicket(shortSess.accessToken, 'room-exp');
      expect(shortTkt.ok).toBe(true);
      await new Promise((r) => setTimeout(r, 30));
      const expiredStatus = await expectUpgradeRejected(
        `ws://127.0.0.1:${shortPort}/ws-whiteboard?room=room-exp`,
        { Origin: `http://127.0.0.1:${shortPort}` },
        [WS_SUBPROTOCOL, `ws-ticket.${shortTkt.ok ? shortTkt.ticket : ''}`]
      );
      expect(expiredStatus).toBe(401);
      await new Promise<void>((r) => shortServer.close(() => r()));
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  });

  it('ignores client-supplied peerId, never closes existing peer sockets, and blocks non-owner replaceAll wipes', async () => {
    const { server, port, baseUrl } = await startTestServer();
    try {
      const roomId = 'sec-peer-room';
      const ownerTkt = await createSessionAndTicket(baseUrl, 'Owner', roomId);
      const memberTkt = await createSessionAndTicket(baseUrl, 'Member', roomId);

      const ownerMsgs: any[] = [];
      let ownerClosed = false;
      const ownerWs = new WebSocket(
        `ws://127.0.0.1:${port}/ws-whiteboard?room=${roomId}&peerId=legit-peer-1&name=Owner`,
        [WS_SUBPROTOCOL, `ws-ticket.${ownerTkt.ticket}`],
        { headers: { Origin: baseUrl } }
      );
      ownerWs.on('message', (d) => ownerMsgs.push(JSON.parse(d.toString())));
      ownerWs.on('close', () => {
        ownerClosed = true;
      });
      await new Promise<void>((r) => ownerWs.once('open', () => r()));
      await new Promise((r) => setTimeout(r, 40));

      const ownerInit = ownerMsgs.find((m) => m.type === 'room-init');
      expect(ownerInit).toBeTruthy();
      expect(ownerInit.peerId).not.toBe('legit-peer-1');
      expect(ownerInit.role).toBe('owner');

      // Owner adds an element
      ownerWs.send(
        JSON.stringify({
          type: 'element-upsert',
          element: {
            id: 'legit-note-1',
            type: 'sticky',
            x: 10,
            y: 20,
            width: 180,
            height: 120,
            zIndex: 1,
            color: '#fef08a',
            text: 'Keep me',
            updatedAt: Date.now(),
          },
        })
      );
      await new Promise((r) => setTimeout(r, 30));

      // Second client supplies owner's exact peerId in query string
      const memberMsgs: any[] = [];
      const memberWs = new WebSocket(
        `ws://127.0.0.1:${port}/ws-whiteboard?room=${roomId}&peerId=${encodeURIComponent(ownerInit.peerId)}&name=Member`,
        [WS_SUBPROTOCOL, `ws-ticket.${memberTkt.ticket}`],
        { headers: { Origin: baseUrl } }
      );
      memberWs.on('message', (d) => memberMsgs.push(JSON.parse(d.toString())));
      await new Promise<void>((r) => memberWs.once('open', () => r()));
      await new Promise((r) => setTimeout(r, 40));

      const memberInit = memberMsgs.find((m) => m.type === 'room-init');
      expect(memberInit).toBeTruthy();
      expect(memberInit.peerId).not.toBe(ownerInit.peerId);
      expect(memberInit.role).toBe('member');
      // Owner socket must remain open!
      expect(ownerClosed).toBe(false);
      expect(ownerWs.readyState).toBe(WebSocket.OPEN);

      // Non-owner attempts replaceAll wipe -> blocked
      memberWs.send(JSON.stringify({ type: 'elements-batch', elements: [], replaceAll: true }));
      await new Promise((r) => setTimeout(r, 40));

      expect(memberMsgs.some((m) => m.type === 'error' && m.code === 'FORBIDDEN_REPLACE_ALL')).toBe(true);
      expect(ownerMsgs.some((m) => m.type === 'elements-batch' && m.replaceAll === true)).toBe(false);

      // Verify legit-note-1 is still intact for a newly joining peer
      const verifierTkt = await createSessionAndTicket(baseUrl, 'Verifier', roomId);
      const verifierMsgs: any[] = [];
      const verifierWs = new WebSocket(
        `ws://127.0.0.1:${port}/ws-whiteboard?room=${roomId}`,
        [WS_SUBPROTOCOL, `ws-ticket.${verifierTkt.ticket}`],
        { headers: { Origin: baseUrl } }
      );
      verifierWs.on('message', (d) => verifierMsgs.push(JSON.parse(d.toString())));
      await new Promise<void>((r) => verifierWs.once('open', () => r()));
      await new Promise((r) => setTimeout(r, 40));
      const verifierInit = verifierMsgs.find((m) => m.type === 'room-init');
      expect(verifierInit.elements.some((e: any) => e.id === 'legit-note-1')).toBe(true);

      // Owner replaceAll succeeds
      ownerWs.send(
        JSON.stringify({
          type: 'elements-batch',
          elements: [
            {
              id: 'owner-reset-1',
              type: 'sticky',
              x: 40,
              y: 50,
              width: 180,
              height: 120,
              zIndex: 1,
              color: '#fef08a',
              text: 'Owner reset',
              updatedAt: Date.now(),
            },
          ],
          replaceAll: true,
        })
      );
      await new Promise((r) => setTimeout(r, 40));
      expect(
        memberMsgs.some(
          (m) =>
            m.type === 'elements-batch' &&
            m.replaceAll === true &&
            m.elements[0]?.id === 'owner-reset-1'
        )
      ).toBe(true);

      ownerWs.close();
      memberWs.close();
      verifierWs.close();
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  });

  it('MultiplayerSessionClient requests a ticket, passes subprotocol, and adopts server-assigned peerId', async () => {
    localStorage.clear();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url === '/api/auth/session') {
        return new Response(
          JSON.stringify({
            userId: 'usr_test1',
            displayName: 'Alex',
            email: 'alex@atelier.studio',
            providerBadge: 'Google',
            method: 'managed-session',
            accessToken: 'atl_sess_testtoken123',
            creditsRemaining: 100,
            signedInAt: Date.now(),
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url === '/api/ws/ticket') {
        return new Response(
          JSON.stringify({
            ticket: 'ws_tkt_mockticket999',
            roomId: 'client-test-room',
            userId: 'usr_test1',
            role: 'owner',
            expiresAt: Date.now() + 30_000,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 404 });
    });

    const createdSockets: Array<{ url: string; protocols: unknown; instance: any }> = [];
    const OriginalWS = globalThis.WebSocket;
    class MockWebSocket {
      static OPEN = 1;
      readyState = 1;
      onopen: (() => void) | null = null;
      onmessage: ((ev: { data: string }) => void) | null = null;
      onerror: (() => void) | null = null;
      onclose: (() => void) | null = null;
      constructor(url: string, protocols?: string | string[]) {
        createdSockets.push({ url, protocols, instance: this });
      }
      send() {}
      close() {}
    }
    (globalThis as any).WebSocket = MockWebSocket;

    try {
      let assignedPeerId = '';
      const client = new MultiplayerSessionClient(
        'client-test-room',
        { peerId: 'client-local-id', name: 'Alex', color: '#6366f1' },
        {
          onConnectionChange: () => {},
          onPeerIdAssigned: (pid) => {
            assignedPeerId = pid;
          },
          onInitRoom: () => {},
          onPeerJoin: () => {},
          onPeerLeave: () => {},
          onRemoteCursor: () => {},
          onElementUpsert: () => {},
          onElementsBatch: () => {},
          onElementDelete: () => {},
        }
      );

      client.connect();
      await new Promise((r) => setTimeout(r, 30));

      expect(fetchSpy).toHaveBeenCalled();
      expect(createdSockets.length).toBe(1);
      expect(createdSockets[0].url).not.toContain('peerId=');
      expect(createdSockets[0].url).not.toContain('atl_sess_');
      expect(createdSockets[0].protocols).toEqual([
        WS_SUBPROTOCOL,
        'ws-ticket.ws_tkt_mockticket999',
      ]);

      createdSockets[0].instance.onmessage?.({
        data: JSON.stringify({
          type: 'room-init',
          roomId: 'client-test-room',
          peerId: 'server-uuid-1234',
          elements: [],
          peers: [],
        }),
      });
      expect(assignedPeerId).toBe('server-uuid-1234');
      client.disconnect();
    } finally {
      (globalThis as any).WebSocket = OriginalWS;
    }
  });
});
