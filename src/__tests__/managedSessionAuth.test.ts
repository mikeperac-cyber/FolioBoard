import { describe, expect, it, vi, afterEach } from 'vitest';
import http from 'node:http';
import crypto from 'node:crypto';
import {
  createManagedSessionApi,
  type ManagedSessionApiOptions,
} from '../../atelier-session-api.mjs';
import {
  ManagedAuthError,
  signInWithManagedAccount,
  callSignedInAISession,
  loadSavedAuthSession,
  saveAuthSession,
} from '../services/aiAuth';

function base64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function signHs256Jwt(payload: Record<string, unknown>, secret: string): string {
  const header = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64Url(JSON.stringify(payload));
  const sig = base64Url(
    crypto.createHmac('sha256', secret).update(`${header}.${body}`, 'utf8').digest()
  );
  return `${header}.${body}.${sig}`;
}

async function startTestServer(options: ManagedSessionApiOptions = {}) {
  const api = createManagedSessionApi({
    env: {},
    ...options,
  });
  const server = http.createServer(async (req, res) => {
    const handled = await api.handleRequest(req, res);
    if (!handled) {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;
  const close = () => new Promise<void>((resolve) => server.close(() => resolve()));
  return { api, baseUrl, close };
}

describe('Managed Session Security & Rate Limiting', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    saveAuthSession(null);
  });

  it('rejects unauthenticated POST /api/auth/session with HTTP 403 when auth is unconfigured and HTTP 401 when secret is missing/wrong', async () => {
    const unconfigured = await startTestServer({});
    try {
      const res = await fetch(`${unconfigured.baseUrl}/api/auth/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: 'AuditUser',
          email: 'audit@example.org',
          providerBadge: 'Google',
        }),
      });
      expect(res.status).toBe(403);
      expect(unconfigured.api.getSessionCount()).toBe(0);
    } finally {
      await unconfigured.close();
    }

    const configured = await startTestServer({ authSecret: 'super-secret-host-key' });
    try {
      const noCred = await fetch(`${configured.baseUrl}/api/auth/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: 'AuditUser',
          email: 'audit@example.org',
          providerBadge: 'Google',
        }),
      });
      expect(noCred.status).toBe(401);

      const wrongCred = await fetch(`${configured.baseUrl}/api/auth/session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Atelier-Auth-Secret': 'wrong-secret',
        },
        body: JSON.stringify({
          displayName: 'AuditUser',
          email: 'audit@example.org',
          providerBadge: 'Google',
        }),
      });
      expect(wrongCred.status).toBe(401);
      expect(configured.api.getSessionCount()).toBe(0);
    } finally {
      await configured.close();
    }
  });

  it('verifies signed OIDC/OAuth JWT ID tokens and binds AI credits to the verified user identity across sessions', async () => {
    let now = 1_700_000_000_000;
    const jwtSecret = 'oidc-signing-secret-123';
    const srv = await startTestServer({
      now: () => now,
      oidcHs256Secret: jwtSecret,
      oidcIssuer: 'https://accounts.example.org',
      oidcAudience: 'atelier-web',
      initialUserCredits: 5,
    });

    try {
      const validJwt = signHs256Jwt(
        {
          sub: 'google-user-42',
          email: 'alice@example.org',
          name: 'Alice Verified',
          iss: 'https://accounts.example.org',
          aud: 'atelier-web',
          exp: Math.floor(now / 1000) + 3600,
        },
        jwtSecret
      );

      const expiredJwt = signHs256Jwt(
        {
          sub: 'google-user-42',
          email: 'alice@example.org',
          iss: 'https://accounts.example.org',
          aud: 'atelier-web',
          exp: Math.floor(now / 1000) - 10,
        },
        jwtSecret
      );

      const expiredRes = await fetch(`${srv.baseUrl}/api/auth/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: expiredJwt }),
      });
      expect(expiredRes.status).toBe(401);

      // Sign in session 1
      const s1Res = await fetch(`${srv.baseUrl}/api/auth/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: validJwt, providerBadge: 'Google' }),
      });
      expect(s1Res.status).toBe(200);
      const s1 = await s1Res.json();
      expect(s1.creditsRemaining).toBe(5);
      expect(s1.email).toBe('alice@example.org');

      // Spend 2 credits using session 1
      for (let i = 0; i < 2; i++) {
        const aiRes = await fetch(`${srv.baseUrl}/api/ai/assist`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${s1.accessToken}`,
          },
          body: JSON.stringify({ systemPrompt: 'Review', userPrompt: 'Hero layout' }),
        });
        expect(aiRes.status).toBe(200);
      }

      // Sign in session 2 for the same verified user -> credits must remain 3 (not reset to 5!)
      const s2Res = await fetch(`${srv.baseUrl}/api/auth/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: validJwt, providerBadge: 'Google' }),
      });
      expect(s2Res.status).toBe(200);
      const s2 = await s2Res.json();
      expect(s2.userId).toBe(s1.userId);
      expect(s2.creditsRemaining).toBe(3);
    } finally {
      await srv.close();
    }
  });

  it('enforces per-IP sliding-window rate limits (HTTP 429) on /api/auth/session and /api/ai/assist without evicting active sessions', async () => {
    let now = 1_700_000_000_000;
    const srv = await startTestServer({
      now: () => now,
      authSecret: 'host-secret',
      authRateLimitMax: 3,
      authRateLimitWindowMs: 60_000,
      aiRateLimitMax: 2,
      aiRateLimitWindowMs: 60_000,
      maxManagedSessions: 10,
    });

    try {
      // 1 valid session created
      const validRes = await fetch(`${srv.baseUrl}/api/auth/session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Atelier-Auth-Secret': 'host-secret',
        },
        body: JSON.stringify({ email: 'legit@example.org', displayName: 'Legit User' }),
      });
      expect(validRes.status).toBe(200);
      const validSession = await validRes.json();

      // 2 more auth attempts hit the limit (total 3 in window)
      for (let i = 0; i < 2; i++) {
        const badRes = await fetch(`${srv.baseUrl}/api/auth/session`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: `attacker${i}@example.org` }),
        });
        expect(badRes.status).toBe(401);
      }

      // 4th attempt in same window returns HTTP 429
      const throttledAuth = await fetch(`${srv.baseUrl}/api/auth/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'attacker3@example.org' }),
      });
      expect(throttledAuth.status).toBe(429);
      expect(throttledAuth.headers.get('retry-after')).toBeTruthy();

      // Existing valid session must still work on /api/ai/assist
      const ai1 = await fetch(`${srv.baseUrl}/api/ai/assist`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${validSession.accessToken}`,
        },
        body: JSON.stringify({ systemPrompt: 'Review', userPrompt: 'Check 1' }),
      });
      expect(ai1.status).toBe(200);

      const ai2 = await fetch(`${srv.baseUrl}/api/ai/assist`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${validSession.accessToken}`,
        },
        body: JSON.stringify({ systemPrompt: 'Review', userPrompt: 'Check 2' }),
      });
      expect(ai2.status).toBe(200);

      // 3rd AI assist in same window returns HTTP 429
      const ai3 = await fetch(`${srv.baseUrl}/api/ai/assist`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${validSession.accessToken}`,
        },
        body: JSON.stringify({ systemPrompt: 'Review', userPrompt: 'Check 3' }),
      });
      expect(ai3.status).toBe(429);

      // Advancing clock past sliding window allows requests again
      now += 61_000;
      const ai4 = await fetch(`${srv.baseUrl}/api/ai/assist`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${validSession.accessToken}`,
        },
        body: JSON.stringify({ systemPrompt: 'Review', userPrompt: 'Check 4' }),
      });
      expect(ai4.status).toBe(200);
    } finally {
      await srv.close();
    }
  });

  it('enforces per-user session caps, global capacity rejection (503) without evicting active sessions, and purges expired sessions before capacity checks', async () => {
    let now = 1_700_000_000_000;
    const srv = await startTestServer({
      now: () => now,
      authSecret: 'host-secret',
      maxManagedSessions: 3,
      maxSessionsPerUser: 2,
      sessionTtlMs: 10_000,
      authRateLimitMax: 100,
    });

    try {
      // User A creates 2 sessions (reaches per-user cap of 2)
      const a1 = await (
        await fetch(`${srv.baseUrl}/api/auth/session`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Atelier-Auth-Secret': 'host-secret',
          },
          body: JSON.stringify({ email: 'a@example.org', displayName: 'User A' }),
        })
      ).json();
      const a2Res = await fetch(`${srv.baseUrl}/api/auth/session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Atelier-Auth-Secret': 'host-secret',
        },
        body: JSON.stringify({ email: 'a@example.org', displayName: 'User A' }),
      });
      expect(a2Res.status).toBe(200);

      // User A 3rd session is rejected with 429 (per-user cap), a1 remains valid
      const a3Res = await fetch(`${srv.baseUrl}/api/auth/session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Atelier-Auth-Secret': 'host-secret',
        },
        body: JSON.stringify({ email: 'a@example.org', displayName: 'User A' }),
      });
      expect(a3Res.status).toBe(429);

      // User B creates 1 session (global store now full at 3/3)
      const b1Res = await fetch(`${srv.baseUrl}/api/auth/session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Atelier-Auth-Secret': 'host-secret',
        },
        body: JSON.stringify({ email: 'b@example.org', displayName: 'User B' }),
      });
      expect(b1Res.status).toBe(200);

      // User C is rejected with 503 when global store is full of unexpired sessions
      const c1Res = await fetch(`${srv.baseUrl}/api/auth/session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Atelier-Auth-Secret': 'host-secret',
        },
        body: JSON.stringify({ email: 'c@example.org', displayName: 'User C' }),
      });
      expect(c1Res.status).toBe(503);

      // Verify User A's original session was NEVER evicted
      const a1Check = await fetch(`${srv.baseUrl}/api/ai/assist`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${a1.accessToken}`,
        },
        body: JSON.stringify({ systemPrompt: 'Review', userPrompt: 'Still active' }),
      });
      expect(a1Check.status).toBe(200);

      // Advance time past TTL -> expired sessions purged before capacity check, so User C succeeds!
      now += 15_000;
      const c2Res = await fetch(`${srv.baseUrl}/api/auth/session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Atelier-Auth-Secret': 'host-secret',
        },
        body: JSON.stringify({ email: 'c@example.org', displayName: 'User C' }),
      });
      expect(c2Res.status).toBe(200);

      // Expired session a1 is rejected with 401
      const a1Expired = await fetch(`${srv.baseUrl}/api/ai/assist`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${a1.accessToken}`,
        },
        body: JSON.stringify({ systemPrompt: 'Review', userPrompt: 'Expired check' }),
      });
      expect(a1Expired.status).toBe(401);
    } finally {
      await srv.close();
    }
  });

  it('rejects unallowlisted upstream models on POST /api/ai/assist when server AI keys are configured', async () => {
    const upstreamMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'Allowlisted upstream response' } }],
      }),
    }));

    const srv = await startTestServer({
      authSecret: 'host-secret',
      openAiApiKey: 'sk-server-only-secret-key',
      allowedModels: ['gpt-4o-mini', 'gpt-4.1-mini'],
      fetch: upstreamMock as unknown as typeof fetch,
    });

    try {
      const authRes = await fetch(`${srv.baseUrl}/api/auth/session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Atelier-Auth-Secret': 'host-secret',
        },
        body: JSON.stringify({ email: 'designer@example.org', displayName: 'Designer' }),
      });
      const session = await authRes.json();

      // Unallowlisted expensive model must be rejected with 400 and never hit upstream
      const blockedRes = await fetch(`${srv.baseUrl}/api/ai/assist`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({
          systemPrompt: 'Review',
          userPrompt: 'Audit',
          model: 'o1-pro-ultra-expensive',
        }),
      });
      expect(blockedRes.status).toBe(400);
      const blockedBody = await blockedRes.text();
      expect(blockedBody).not.toContain('sk-server-only-secret-key');
      expect(upstreamMock).not.toHaveBeenCalled();

      // Allowlisted model succeeds and calls upstream
      const allowedRes = await fetch(`${srv.baseUrl}/api/ai/assist`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({
          systemPrompt: 'Review',
          userPrompt: 'Audit',
          model: 'gpt-4o-mini',
        }),
      });
      expect(allowedRes.status).toBe(200);
      const allowedJson = await allowedRes.json();
      expect(allowedJson.text).toBe('Allowlisted upstream response');
      expect(allowedJson.mode).toBe('cloud-gateway');
      expect(upstreamMock).toHaveBeenCalledTimes(1);
    } finally {
      await srv.close();
    }
  });

  it('updates client signInWithManagedAccount to send credentials, throw on 401/429, and preserve offline fallback', async () => {
    // 1. Sends X-Atelier-Auth-Secret and returns session on 200
    const okFetch = vi.fn(async (_url: string, init?: RequestInit) => {
      const hdrs = init?.headers as Record<string, string>;
      expect(hdrs['X-Atelier-Auth-Secret']).toBe('host-pass-123');
      return new Response(
        JSON.stringify({
          userId: 'usr_verified',
          displayName: 'Maya',
          email: 'maya@example.org',
          providerBadge: 'Google',
          method: 'managed-session',
          accessToken: 'atl_sess_verified_token',
          creditsRemaining: 100,
          signedInAt: Date.now(),
          expiresAt: Date.now() + 60_000,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });
    vi.stubGlobal('fetch', okFetch);

    const session = await signInWithManagedAccount({
      displayName: 'Maya',
      email: 'maya@example.org',
      providerBadge: 'Google',
      authSecret: 'host-pass-123',
    });
    expect(session.accessToken).toBe('atl_sess_verified_token');

    // 2. Throws ManagedAuthError on HTTP 401 (does NOT mint fake fallback)
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: 'Authentication required' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          })
      )
    );
    await expect(
      signInWithManagedAccount({
        displayName: 'Maya',
        email: 'maya@example.org',
        providerBadge: 'Google',
      })
    ).rejects.toMatchObject({ name: 'ManagedAuthError', status: 401 });

    // 3. Throws ManagedAuthError on HTTP 429 with Retry-After
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: 'Too many authentication requests' }), {
            status: 429,
            headers: { 'Content-Type': 'application/json', 'Retry-After': '45' },
          })
      )
    );
    await expect(
      signInWithManagedAccount({
        displayName: 'Maya',
        email: 'maya@example.org',
        providerBadge: 'Google',
      })
    ).rejects.toMatchObject({ status: 429, retryAfterSeconds: 45 });

    // 4. Preserves offline / standalone fallback when server is unreachable
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      })
    );
    const offlineSession = await signInWithManagedAccount({
      displayName: 'Offline Designer',
      email: 'offline@example.org',
      providerBadge: 'GitHub',
    });
    expect(offlineSession.accessToken).toMatch(/^atl_local_/);

    // 5. Clears saved session on HTTP 401 during callSignedInAISession
    saveAuthSession(session);
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: 'Sign-in session expired or invalid' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          })
      )
    );
    const assistRes = await callSignedInAISession(session, 'Review', 'Test');
    expect(assistRes).toBeNull();
    expect(loadSavedAuthSession()).toBeNull();
    expect(new ManagedAuthError('test', 401)).toBeInstanceOf(Error);
  });
});
