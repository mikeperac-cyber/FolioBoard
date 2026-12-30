import type { AIAuthSession } from '../types/whiteboard';

const AUTH_STORAGE_KEY = 'atelier_ai_auth_session_v1';
const PKCE_VERIFIER_KEY = 'atelier_openrouter_pkce_verifier';

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Generates an RFC 7636 OAuth2 PKCE verifier + SHA-256 code_challenge
 */
export async function generatePkceChallenge(): Promise<{
  verifier: string;
  challenge: string;
}> {
  const randomBytes = new Uint8Array(32);
  crypto.getRandomValues(randomBytes);
  const verifier = base64UrlEncode(randomBytes);

  const encoded = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  const challenge = base64UrlEncode(new Uint8Array(digest));

  return { verifier, challenge };
}

export function loadSavedAuthSession(): AIAuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AIAuthSession;
    if (parsed && typeof parsed.accessToken === 'string' && parsed.accessToken.length > 0) {
      if (typeof parsed.expiresAt === 'number' && parsed.expiresAt <= Date.now()) {
        localStorage.removeItem(AUTH_STORAGE_KEY);
        return null;
      }
      return parsed;
    }
  } catch {}
  return null;
}

export function saveAuthSession(session: AIAuthSession | null) {
  try {
    if (!session) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } else {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {}
}

export class ManagedAuthError extends Error {
  status: number;
  retryAfterSeconds?: number;

  constructor(message: string, status: number, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ManagedAuthError';
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/**
 * Path A: Verified Sign-In via Atelier Managed Server Session (/api/auth/session)
 * Sends a verified OIDC/OAuth ID token or host-configured sign-in secret without exposing raw AI API keys.
 */
export async function signInWithManagedAccount(params: {
  displayName: string;
  email: string;
  providerBadge: 'Google' | 'GitHub' | 'Microsoft';
  authSecret?: string;
  idToken?: string;
}): Promise<AIAuthSession> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const trimmedSecret = params.authSecret?.trim();
  const trimmedIdToken = params.idToken?.trim();

  if (trimmedSecret) {
    headers['X-Atelier-Auth-Secret'] = trimmedSecret;
  } else if (trimmedIdToken) {
    headers.Authorization = `Bearer ${trimmedIdToken}`;
  }

  const payload: Record<string, string> = {
    displayName: params.displayName,
    email: params.email,
    providerBadge: params.providerBadge,
  };
  if (trimmedIdToken) {
    payload.idToken = trimmedIdToken;
  }

  let res: Response;
  try {
    res = await fetch('/api/auth/session', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
  } catch {
    // Offline / desktop standalone fallback session when no managed server is reachable
    const fallback: AIAuthSession = {
      userId: `usr_${Math.random().toString(36).slice(2, 10)}`,
      displayName: params.displayName || 'Studio Designer',
      email: params.email || 'designer@atelier.studio',
      providerBadge: params.providerBadge,
      method: 'managed-session',
      accessToken: `atl_local_${Math.random().toString(36).slice(2, 18)}`,
      creditsRemaining: 100,
      signedInAt: Date.now(),
    };
    saveAuthSession(fallback);
    return fallback;
  }

  if (res.ok) {
    const session = (await res.json()) as AIAuthSession;
    saveAuthSession(session);
    return session;
  }

  if (res.status === 404) {
    // Static / desktop standalone host without /api/auth/session endpoint
    const fallback: AIAuthSession = {
      userId: `usr_${Math.random().toString(36).slice(2, 10)}`,
      displayName: params.displayName || 'Studio Designer',
      email: params.email || 'designer@atelier.studio',
      providerBadge: params.providerBadge,
      method: 'managed-session',
      accessToken: `atl_local_${Math.random().toString(36).slice(2, 18)}`,
      creditsRemaining: 100,
      signedInAt: Date.now(),
    };
    saveAuthSession(fallback);
    return fallback;
  }

  let serverError = '';
  try {
    const errJson = (await res.json()) as { error?: string };
    if (typeof errJson?.error === 'string') {
      serverError = errJson.error;
    }
  } catch {}

  const retryAfterHeader = res.headers.get('retry-after');
  const retryAfterSeconds = retryAfterHeader ? Number(retryAfterHeader) || undefined : undefined;

  if (res.status === 401 || res.status === 403) {
    throw new ManagedAuthError(
      serverError || 'Authentication required: provide a valid host sign-in credential or verified ID token.',
      res.status
    );
  }
  if (res.status === 429) {
    throw new ManagedAuthError(
      serverError || 'Too many sign-in attempts. Please wait a moment and try again.',
      429,
      retryAfterSeconds
    );
  }
  if (res.status === 503) {
    throw new ManagedAuthError(
      serverError || 'Managed session service is temporarily at capacity. Please try again later.',
      503
    );
  }
  throw new ManagedAuthError(
    serverError || `Managed sign-in failed (HTTP ${res.status}).`,
    res.status
  );
}

/**
 * Path B: Zero-Backend OAuth2 PKCE One-Click Sign-In with OpenRouter
 * Redirects user to OpenRouter login & returns a scoped token without manual key copy-paste.
 */
export async function startOpenRouterOAuthSignIn(): Promise<string> {
  const { verifier, challenge } = await generatePkceChallenge();
  try {
    sessionStorage.setItem(PKCE_VERIFIER_KEY, verifier);
  } catch {}
  const callbackUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}${window.location.search}`
      : 'http://localhost:5173/';
  const authUrl = `https://openrouter.ai/auth?callback_url=${encodeURIComponent(
    callbackUrl
  )}&code_challenge=${encodeURIComponent(challenge)}&code_challenge_method=S256`;
  return authUrl;
}

/**
 * Checks URL for `?code=...` returned by OpenRouter OAuth PKCE redirect and exchanges it
 */
export async function consumeOAuthRedirectIfPresent(): Promise<AIAuthSession | null> {
  if (typeof window === 'undefined') return null;
  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  if (!code) return null;

  const verifier = sessionStorage.getItem(PKCE_VERIFIER_KEY);
  url.searchParams.delete('code');
  window.history.replaceState({}, '', url.toString());
  if (!verifier) return null;

  try {
    sessionStorage.removeItem(PKCE_VERIFIER_KEY);
    const res = await fetch('https://openrouter.ai/api/v1/auth/keys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        code_verifier: verifier,
        code_challenge_method: 'S256',
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.key) return null;

    const session: AIAuthSession = {
      userId: 'openrouter-oauth',
      displayName: 'OpenRouter Connected',
      providerBadge: 'OpenRouter OAuth',
      method: 'openrouter-pkce',
      accessToken: String(data.key),
      signedInAt: Date.now(),
    };
    saveAuthSession(session);
    return session;
  } catch {
    return null;
  }
}

/**
 * Executes an AI prompt using an active Sign-In Session (Managed Proxy or OpenRouter PKCE)
 */
export async function callSignedInAISession(
  session: AIAuthSession,
  systemPrompt: string,
  userPrompt: string,
  preferredProvider?: string,
  preferredModel?: string
): Promise<{ text: string; updatedCredits?: number; mode?: string } | null> {
  if (session.method === 'openrouter-pkce') {
    try {
      const orModel =
        preferredModel && preferredModel.includes('/')
          ? preferredModel
          : preferredProvider && preferredModel
          ? `${preferredProvider}/${preferredModel}`
          : 'openai/gpt-4o-mini';
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({
          model: orModel,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!res.ok) return null;
      const json = await res.json();
      const text = json?.choices?.[0]?.message?.content || '';
      return text ? { text, mode: 'openrouter-pkce' } : null;
    } catch {
      return null;
    }
  }

  // Managed session -> call server /api/ai/assist proxy
  if (session.accessToken.startsWith('atl_sess_')) {
    try {
      const res = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({
          systemPrompt,
          userPrompt,
          providerId: preferredProvider,
          model: preferredModel,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (typeof json?.creditsRemaining === 'number') {
          saveAuthSession({ ...session, creditsRemaining: json.creditsRemaining });
        }
        return {
          text: json?.text ? String(json.text) : '',
          updatedCredits: json?.creditsRemaining,
          mode: json?.mode,
        };
      }
      if (res.status === 401) {
        saveAuthSession(null);
        return null;
      }
      if (res.status === 429) {
        return null;
      }
    } catch {
      // fall through
    }
  }

  return null;
}
