import crypto from 'node:crypto';

export const DEFAULT_MAX_MANAGED_SESSIONS = 2000;
export const DEFAULT_MAX_SESSIONS_PER_USER = 5;
export const DEFAULT_SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const DEFAULT_INITIAL_USER_CREDITS = 100;
export const DEFAULT_AUTH_RATE_LIMIT_MAX = 10;
export const DEFAULT_AUTH_RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
export const DEFAULT_AI_RATE_LIMIT_MAX = 30;
export const DEFAULT_AI_RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute

export const DEFAULT_OPENAI_ALLOWED_MODELS = Object.freeze([
  'gpt-4o-mini',
  'gpt-4o',
  'gpt-4.1-mini',
  'gpt-4.1-nano',
]);

export const DEFAULT_OPENROUTER_ALLOWED_MODELS = Object.freeze([
  'openai/gpt-4o-mini',
  'openai/gpt-4o',
  'anthropic/claude-3.5-haiku',
  'google/gemini-2.0-flash-001',
]);

function readJsonBody(req, maxBytes = 512_000) {
  return new Promise((resolve) => {
    let raw = '';
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    req.on('data', (chunk) => {
      if (settled) return;
      raw += chunk.toString();
      if (raw.length > maxBytes) {
        finish({});
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        const parsed = raw ? JSON.parse(raw) : {};
        finish(parsed && typeof parsed === 'object' ? parsed : {});
      } catch {
        finish({});
      }
    });
    req.on('error', () => finish({}));
    req.on('close', () => finish({}));
  });
}

function sendJson(res, status, payload, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

function parsePositiveInt(val, fallback) {
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : fallback;
}

function sha256Buffer(value) {
  return crypto.createHash('sha256').update(String(value), 'utf8').digest();
}

function constantTimeStringEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length === 0 || b.length === 0) {
    return false;
  }
  return crypto.timingSafeEqual(sha256Buffer(a), sha256Buffer(b));
}

function base64UrlToBuffer(input) {
  if (typeof input !== 'string' || !/^[A-Za-z0-9_-]+$/.test(input)) {
    return null;
  }
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64');
}

function extractClientIp(req, trustProxy) {
  if (trustProxy) {
    const xff = req.headers['x-forwarded-for'];
    const raw = Array.isArray(xff) ? xff[0] : xff;
    if (typeof raw === 'string' && raw.trim()) {
      const first = raw.split(',')[0].trim();
      if (first) return first;
    }
  }
  const remote = req.socket?.remoteAddress || 'unknown';
  return String(remote).replace(/^::ffff:/, '');
}

function parseAllowedModels(raw) {
  if (Array.isArray(raw)) {
    const cleaned = raw.map((m) => String(m || '').trim()).filter(Boolean);
    return cleaned.length > 0 ? cleaned : null;
  }
  if (typeof raw === 'string' && raw.trim()) {
    const cleaned = raw
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);
    return cleaned.length > 0 ? cleaned : null;
  }
  return null;
}

function verifySignedIdToken(token, config, nowMs) {
  if (typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, sigB64] = parts;
  const headerBuf = base64UrlToBuffer(headerB64);
  const payloadBuf = base64UrlToBuffer(payloadB64);
  const sigBuf = base64UrlToBuffer(sigB64);
  if (!headerBuf || !payloadBuf || !sigBuf || sigBuf.length === 0) return null;

  let header;
  let payload;
  try {
    header = JSON.parse(headerBuf.toString('utf8'));
    payload = JSON.parse(payloadBuf.toString('utf8'));
  } catch {
    return null;
  }
  if (!header || typeof header !== 'object' || !payload || typeof payload !== 'object') {
    return null;
  }

  const signingInput = `${headerB64}.${payloadB64}`;
  let signatureValid = false;

  if (header.alg === 'HS256') {
    const hmacSecret = config.oidcHs256Secret || config.authSecret;
    if (!hmacSecret) return null;
    const expected = crypto.createHmac('sha256', hmacSecret).update(signingInput, 'utf8').digest();
    signatureValid =
      sigBuf.length === expected.length && crypto.timingSafeEqual(sigBuf, expected);
  } else if (header.alg === 'RS256') {
    if (!config.oidcPublicKey) return null;
    try {
      signatureValid = crypto.verify(
        'RSA-SHA256',
        Buffer.from(signingInput, 'utf8'),
        config.oidcPublicKey,
        sigBuf
      );
    } catch {
      return null;
    }
  } else {
    return null;
  }

  if (!signatureValid) return null;

  // Require numeric exp and verify not expired
  if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
    return null;
  }
  if (payload.exp * 1000 <= nowMs) {
    return null;
  }

  // Optional nbf check with 60s skew tolerance
  if (payload.nbf !== undefined) {
    if (typeof payload.nbf !== 'number' || !Number.isFinite(payload.nbf)) return null;
    if (payload.nbf * 1000 > nowMs + 60_000) return null;
  }

  // Optional issuer check
  if (config.oidcIssuer && payload.iss !== config.oidcIssuer) {
    return null;
  }

  // Optional audience check
  if (config.oidcAudience) {
    const aud = payload.aud;
    const audMatches = Array.isArray(aud)
      ? aud.includes(config.oidcAudience)
      : aud === config.oidcAudience;
    if (!audMatches) return null;
  }

  const sub = typeof payload.sub === 'string' ? payload.sub.trim() : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const subjectKey = sub || email;
  if (!subjectKey) return null;

  const issuerPrefix = typeof payload.iss === 'string' && payload.iss.trim() ? payload.iss.trim() : 'oidc';
  const userId = `usr_${crypto
    .createHash('sha256')
    .update(`oidc:${issuerPrefix}:${subjectKey}`, 'utf8')
    .digest('hex')
    .slice(0, 16)}`;

  return {
    userId,
    email: (email || `${sub}@verified.local`).slice(0, 80),
    displayName: String(payload.name || payload.preferred_username || email || 'Studio Designer').slice(0, 40),
    providerBadge: String(payload.provider || 'OIDC').slice(0, 24),
  };
}

function createSlidingWindowLimiter(maxRequests, windowMs, maxTrackedIps = 10_000) {
  const buckets = new Map();

  function pruneStale(now) {
    const cutoff = now - windowMs;
    for (const [ip, timestamps] of buckets.entries()) {
      const kept = timestamps.filter((ts) => ts > cutoff);
      if (kept.length === 0) {
        buckets.delete(ip);
      } else if (kept.length !== timestamps.length) {
        buckets.set(ip, kept);
      }
    }
  }

  return {
    check(ip, now) {
      if (buckets.size >= maxTrackedIps) {
        pruneStale(now);
      }
      const cutoff = now - windowMs;
      const existing = buckets.get(ip) || [];
      const recent = existing.filter((ts) => ts > cutoff);
      if (recent.length >= maxRequests) {
        buckets.set(ip, recent);
        const oldest = recent[0];
        const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
        return { allowed: false, retryAfterSec };
      }
      recent.push(now);
      buckets.set(ip, recent);
      return { allowed: true, retryAfterSec: 0 };
    },
    reset() {
      buckets.clear();
    },
  };
}

export function createManagedSessionApi(options = {}) {
  const nowFn = typeof options.now === 'function' ? options.now : () => Date.now();
  const fetchFn = typeof options.fetch === 'function' ? options.fetch : (...args) => fetch(...args);
  const env = options.env || process.env;

  const maxManagedSessions = parsePositiveInt(
    options.maxManagedSessions ?? env.ATELIER_MAX_MANAGED_SESSIONS,
    DEFAULT_MAX_MANAGED_SESSIONS
  );
  const maxSessionsPerUser = parsePositiveInt(
    options.maxSessionsPerUser ?? env.ATELIER_MAX_SESSIONS_PER_USER,
    DEFAULT_MAX_SESSIONS_PER_USER
  );
  const sessionTtlMs = parsePositiveInt(
    options.sessionTtlMs ?? env.ATELIER_SESSION_TTL_MS,
    DEFAULT_SESSION_TTL_MS
  );
  const initialUserCredits = parsePositiveInt(
    options.initialUserCredits ?? env.ATELIER_INITIAL_USER_CREDITS,
    DEFAULT_INITIAL_USER_CREDITS
  );
  const authRateLimitMax = parsePositiveInt(
    options.authRateLimitMax ?? env.ATELIER_AUTH_RATE_LIMIT_MAX,
    DEFAULT_AUTH_RATE_LIMIT_MAX
  );
  const authRateLimitWindowMs = parsePositiveInt(
    options.authRateLimitWindowMs ?? env.ATELIER_AUTH_RATE_LIMIT_WINDOW_MS,
    DEFAULT_AUTH_RATE_LIMIT_WINDOW_MS
  );
  const aiRateLimitMax = parsePositiveInt(
    options.aiRateLimitMax ?? env.ATELIER_AI_RATE_LIMIT_MAX,
    DEFAULT_AI_RATE_LIMIT_MAX
  );
  const aiRateLimitWindowMs = parsePositiveInt(
    options.aiRateLimitWindowMs ?? env.ATELIER_AI_RATE_LIMIT_WINDOW_MS,
    DEFAULT_AI_RATE_LIMIT_WINDOW_MS
  );

  const managedSessions = new Map();
  const userCredits = new Map();
  const authLimiter = createSlidingWindowLimiter(authRateLimitMax, authRateLimitWindowMs);
  const aiLimiter = createSlidingWindowLimiter(aiRateLimitMax, aiRateLimitWindowMs);

  function getAuthConfig() {
    return {
      authSecret: String(options.authSecret ?? env.ATELIER_AUTH_SECRET ?? '').trim(),
      oidcHs256Secret: String(options.oidcHs256Secret ?? env.ATELIER_OIDC_HS256_SECRET ?? '').trim(),
      oidcPublicKey: String(options.oidcPublicKey ?? env.ATELIER_OIDC_PUBLIC_KEY ?? '').trim(),
      oidcIssuer: String(options.oidcIssuer ?? env.ATELIER_OIDC_ISSUER ?? '').trim(),
      oidcAudience: String(options.oidcAudience ?? env.ATELIER_OIDC_AUDIENCE ?? '').trim(),
      trustProxy:
        options.trustProxy === true ||
        env.ATELIER_TRUST_PROXY === 'true' ||
        env.ATELIER_TRUST_PROXY === '1',
    };
  }

  function getUpstreamConfig() {
    const openAiKey = String(options.openAiApiKey ?? env.OPENAI_API_KEY ?? '').trim();
    const openRouterKey = String(options.openRouterApiKey ?? env.OPENROUTER_API_KEY ?? '').trim();
    const customAllowed = parseAllowedModels(options.allowedModels ?? env.ATELIER_ALLOWED_MODELS);

    if (openAiKey) {
      const allowedModels = customAllowed || [...DEFAULT_OPENAI_ALLOWED_MODELS];
      return {
        apiKey: openAiKey,
        endpoint: 'https://api.openai.com/v1/chat/completions',
        allowedModels,
        defaultModel: allowedModels.includes('gpt-4o-mini') ? 'gpt-4o-mini' : allowedModels[0],
      };
    }
    if (openRouterKey) {
      const allowedModels = customAllowed || [...DEFAULT_OPENROUTER_ALLOWED_MODELS];
      return {
        apiKey: openRouterKey,
        endpoint: 'https://openrouter.ai/api/v1/chat/completions',
        allowedModels,
        defaultModel: allowedModels.includes('openai/gpt-4o-mini')
          ? 'openai/gpt-4o-mini'
          : allowedModels[0],
      };
    }
    return null;
  }

  function purgeExpiredSessions(now) {
    for (const [token, record] of managedSessions.entries()) {
      if (record.expiresAt <= now) {
        managedSessions.delete(token);
      }
    }
  }

  function countActiveSessionsForUser(userId) {
    let count = 0;
    for (const record of managedSessions.values()) {
      if (record.userId === userId) count += 1;
    }
    return count;
  }

  function getOrInitUserCredits(userId) {
    if (!userCredits.has(userId)) {
      userCredits.set(userId, initialUserCredits);
    }
    return userCredits.get(userId);
  }

  function authenticateSessionRequest(req, body, authConfig, now) {
    const hasConfiguredAuth = Boolean(
      authConfig.authSecret || authConfig.oidcHs256Secret || authConfig.oidcPublicKey
    );
    if (!hasConfiguredAuth) {
      return {
        ok: false,
        status: 403,
        error: 'Managed session authentication is not configured on this server',
      };
    }

    const authHeader = String(req.headers.authorization || '').trim();
    const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    const bearerValue = bearerMatch ? bearerMatch[1].trim() : '';

    // Path 1: Signed OIDC/OAuth JWT ID token
    const candidateIdToken =
      (typeof body.idToken === 'string' && body.idToken.trim()) ||
      (bearerValue.split('.').length === 3 ? bearerValue : '');

    if (candidateIdToken) {
      const verified = verifySignedIdToken(candidateIdToken, authConfig, now);
      if (!verified) {
        return {
          ok: false,
          status: 401,
          error: 'Invalid or expired identity token',
        };
      }
      const displayName =
        typeof body.displayName === 'string' && body.displayName.trim()
          ? body.displayName.trim().slice(0, 40)
          : verified.displayName;
      const providerBadge =
        typeof body.providerBadge === 'string' && body.providerBadge.trim()
          ? body.providerBadge.trim().slice(0, 24)
          : verified.providerBadge;
      return {
        ok: true,
        identity: {
          userId: verified.userId,
          email: verified.email,
          displayName,
          providerBadge,
        },
      };
    }

    // Path 2: Host-configured shared secret (ATELIER_AUTH_SECRET)
    const headerSecret = Array.isArray(req.headers['x-atelier-auth-secret'])
      ? req.headers['x-atelier-auth-secret'][0]
      : req.headers['x-atelier-auth-secret'];
    const candidateSecret =
      (typeof headerSecret === 'string' && headerSecret.trim()) ||
      (typeof body.authSecret === 'string' && body.authSecret.trim()) ||
      (typeof body.credential === 'string' && body.credential.trim()) ||
      (bearerValue && bearerValue.split('.').length !== 3 ? bearerValue : '');

    if (!candidateSecret) {
      return {
        ok: false,
        status: 401,
        error: 'Authentication required',
      };
    }

    if (!authConfig.authSecret || !constantTimeStringEqual(candidateSecret, authConfig.authSecret)) {
      return {
        ok: false,
        status: 401,
        error: 'Invalid authentication credentials',
      };
    }

    const normalizedEmail =
      typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 80) : '';
    const explicitUserId =
      typeof body.userId === 'string' ? body.userId.trim().slice(0, 64) : '';
    const identityKey = normalizedEmail || explicitUserId;
    if (!identityKey) {
      return {
        ok: false,
        status: 400,
        error: 'A valid user email is required for managed session sign-in',
      };
    }

    const userId = `usr_${crypto
      .createHash('sha256')
      .update(`host:${identityKey}`, 'utf8')
      .digest('hex')
      .slice(0, 16)}`;

    return {
      ok: true,
      identity: {
        userId,
        email: normalizedEmail || `${explicitUserId}@atelier.studio`,
        displayName: String(body.displayName || 'Studio Designer').trim().slice(0, 40) || 'Studio Designer',
        providerBadge: String(body.providerBadge || 'Google').trim().slice(0, 24) || 'Google',
      },
    };
  }

  async function handleRequest(req, res) {
    let url;
    try {
      url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    } catch {
      sendJson(res, 400, { error: 'Malformed request URL or Host header' });
      return true;
    }

    // 1. Verified Managed Session Issuer
    if (req.method === 'POST' && url.pathname === '/api/auth/session') {
      const now = nowFn();
      const authConfig = getAuthConfig();
      const clientIp = extractClientIp(req, authConfig.trustProxy);

      const rate = authLimiter.check(clientIp, now);
      if (!rate.allowed) {
        sendJson(
          res,
          429,
          { error: 'Too many authentication requests. Please try again later.' },
          { 'Retry-After': String(rate.retryAfterSec) }
        );
        return true;
      }

      const body = await readJsonBody(req);
      const authResult = authenticateSessionRequest(req, body, authConfig, now);
      if (!authResult.ok) {
        sendJson(res, authResult.status, { error: authResult.error });
        return true;
      }

      // Purge expired sessions BEFORE enforcing per-user and global capacity caps
      purgeExpiredSessions(now);

      const { userId, displayName, email, providerBadge } = authResult.identity;
      if (countActiveSessionsForUser(userId) >= maxSessionsPerUser) {
        sendJson(res, 429, {
          error: 'Maximum active sessions reached for this user. Sign out of an existing session or wait for expiry.',
        });
        return true;
      }

      if (managedSessions.size >= maxManagedSessions) {
        sendJson(res, 503, {
          error: 'Managed session store is at capacity. Please try again later.',
        });
        return true;
      }

      const token = `atl_sess_${crypto.randomBytes(18).toString('hex')}`;
      const expiresAt = now + sessionTtlMs;
      const creditsRemaining = getOrInitUserCredits(userId);

      const record = {
        token,
        userId,
        displayName,
        email,
        providerBadge,
        createdAt: now,
        expiresAt,
      };
      managedSessions.set(token, record);

      sendJson(res, 200, {
        userId,
        displayName,
        email,
        providerBadge,
        method: 'managed-session',
        accessToken: token,
        creditsRemaining,
        signedInAt: now,
        expiresAt,
      });
      return true;
    }

    // 2. Managed AI Proxy Gateway (keys stay strictly on server)
    if (req.method === 'POST' && url.pathname === '/api/ai/assist') {
      const now = nowFn();
      const authConfig = getAuthConfig();
      const clientIp = extractClientIp(req, authConfig.trustProxy);

      const rate = aiLimiter.check(clientIp, now);
      if (!rate.allowed) {
        sendJson(
          res,
          429,
          { error: 'Too many AI assist requests. Please try again later.' },
          { 'Retry-After': String(rate.retryAfterSec) }
        );
        return true;
      }

      const authHeader = String(req.headers.authorization || '');
      const token = authHeader.replace(/^Bearer\s+/i, '').trim();
      const session = managedSessions.get(token);

      if (!session || !token.startsWith('atl_sess_')) {
        sendJson(res, 401, { error: 'Sign-in session expired or invalid' });
        return true;
      }

      if (session.expiresAt <= now) {
        managedSessions.delete(token);
        sendJson(res, 401, { error: 'Sign-in session expired or invalid' });
        return true;
      }

      const currentCredits = getOrInitUserCredits(session.userId);
      if (currentCredits <= 0) {
        sendJson(res, 429, { error: 'Daily studio AI credits exhausted' });
        return true;
      }

      const body = await readJsonBody(req);
      const systemPrompt = String(body.systemPrompt || 'You are a helpful product design assistant.');
      const userPrompt = String(body.userPrompt || '');
      const requestedModel = String(body.model || '').trim();

      const upstreamConfig = getUpstreamConfig();
      let selectedUpstreamModel = '';
      if (upstreamConfig) {
        if (requestedModel) {
          if (!upstreamConfig.allowedModels.includes(requestedModel)) {
            sendJson(res, 400, {
              error: 'Requested model is not permitted by the server allowlist',
              allowedModels: upstreamConfig.allowedModels,
            });
            return true;
          }
          selectedUpstreamModel = requestedModel;
        } else {
          selectedUpstreamModel = upstreamConfig.defaultModel;
        }
      }

      const nextCredits = Math.max(0, currentCredits - 1);
      userCredits.set(session.userId, nextCredits);

      if (upstreamConfig) {
        try {
          const upstream = await fetchFn(upstreamConfig.endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${upstreamConfig.apiKey}`,
            },
            body: JSON.stringify({
              model: selectedUpstreamModel,
              messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt },
              ],
            }),
          });
          if (upstream.ok) {
            const json = await upstream.json();
            const text = json?.choices?.[0]?.message?.content || '';
            sendJson(res, 200, {
              text,
              creditsRemaining: nextCredits,
              mode: 'cloud-gateway',
            });
            return true;
          }
        } catch {
          // Fall through to studio gateway synthesizer without exposing upstream errors or keys
        }
      }

      if (systemPrompt.includes('VISUAL_SCENE_DSL')) {
        sendJson(res, 200, {
          text: '',
          creditsRemaining: nextCredits,
          mode: 'client-visual-synthesizer',
        });
        return true;
      }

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
        creditsRemaining: nextCredits,
        mode: 'managed-studio',
      });
      return true;
    }

    return false;
  }

  return {
    handleRequest,
    purgeExpiredSessions,
    getSessionCount: () => managedSessions.size,
    getUserCredits: (userId) => userCredits.get(userId),
    reset() {
      managedSessions.clear();
      userCredits.clear();
      authLimiter.reset();
      aiLimiter.reset();
    },
  };
}

export const defaultManagedSessionApi = createManagedSessionApi();

export function handleManagedSessionApiRequest(req, res) {
  return defaultManagedSessionApi.handleRequest(req, res);
}
