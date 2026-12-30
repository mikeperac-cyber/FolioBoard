import type { IncomingMessage, ServerResponse } from 'node:http';

export interface ManagedSessionApiOptions {
  now?: () => number;
  fetch?: typeof fetch;
  env?: Record<string, string | undefined>;
  authSecret?: string;
  oidcHs256Secret?: string;
  oidcPublicKey?: string;
  oidcIssuer?: string;
  oidcAudience?: string;
  trustProxy?: boolean;
  openAiApiKey?: string;
  openRouterApiKey?: string;
  allowedModels?: string[] | string;
  maxManagedSessions?: number;
  maxSessionsPerUser?: number;
  sessionTtlMs?: number;
  initialUserCredits?: number;
  authRateLimitMax?: number;
  authRateLimitWindowMs?: number;
  aiRateLimitMax?: number;
  aiRateLimitWindowMs?: number;
}

export interface ManagedSessionApi {
  handleRequest: (req: IncomingMessage, res: ServerResponse) => Promise<boolean>;
  purgeExpiredSessions: (now: number) => void;
  getSessionCount: () => number;
  getUserCredits: (userId: string) => number | undefined;
  reset: () => void;
}

export declare const DEFAULT_MAX_MANAGED_SESSIONS: number;
export declare const DEFAULT_MAX_SESSIONS_PER_USER: number;
export declare const DEFAULT_SESSION_TTL_MS: number;
export declare const DEFAULT_INITIAL_USER_CREDITS: number;
export declare const DEFAULT_AUTH_RATE_LIMIT_MAX: number;
export declare const DEFAULT_AUTH_RATE_LIMIT_WINDOW_MS: number;
export declare const DEFAULT_AI_RATE_LIMIT_MAX: number;
export declare const DEFAULT_AI_RATE_LIMIT_WINDOW_MS: number;
export declare const DEFAULT_OPENAI_ALLOWED_MODELS: readonly string[];
export declare const DEFAULT_OPENROUTER_ALLOWED_MODELS: readonly string[];

export declare function createManagedSessionApi(
  options?: ManagedSessionApiOptions
): ManagedSessionApi;

export declare const defaultManagedSessionApi: ManagedSessionApi;

export declare function handleManagedSessionApiRequest(
  req: IncomingMessage,
  res: ServerResponse
): Promise<boolean>;
