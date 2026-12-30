import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  Cpu,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  LogIn,
  LogOut,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { FormFieldError } from '../common/FormFieldError';
import { useTwoStepConfirm } from '../../hooks/useTwoStepConfirm';
import {
  AI_PROVIDERS,
  generateDesignStickies,
  isProviderReady,
  validateProviderKeyFormat,
} from '../../data/aiProviders';
import {
  signInWithManagedAccount,
  startOpenRouterOAuthSignIn,
} from '../../services/aiAuth';
import type {
  AIAuthSession,
  AIProviderId,
  AIProvidersVault,
  AIProviderUserConfig,
} from '../../types/whiteboard';

interface AIProvidersModalProps {
  open: boolean;
  onClose: () => void;
  vault: AIProvidersVault;
  activeProviderId: AIProviderId;
  onSelectActiveProvider: (id: AIProviderId) => void;
  onUpdateProviderConfig: (id: AIProviderId, patch: Partial<AIProviderUserConfig>) => void;
  authSession: AIAuthSession | null;
  onChangeAuthSession: (session: AIAuthSession | null) => void;
  defaultUserName: string;
  onSpawnAIStickies: (notes: string[]) => void;
  darkMode: boolean;
  reducedMotion: boolean;
}

export const AIProvidersModal: React.FC<AIProvidersModalProps> = ({
  open,
  onClose,
  vault,
  activeProviderId,
  onSelectActiveProvider,
  onUpdateProviderConfig,
  authSession,
  onChangeAuthSession,
  defaultUserName,
  onSpawnAIStickies,
  darkMode,
  reducedMotion,
}) => {
  const [tab, setTab] = useState<'signin' | 'vault'>('signin');
  const [selectedId, setSelectedId] = useState<AIProviderId>(activeProviderId);
  const [search, setSearch] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [statusNote, setStatusNote] = useState<{
    kind: 'error' | 'success' | 'info';
    message: string;
  } | null>(null);
  const [quickPrompt, setQuickPrompt] = useState('Mobile design system token naming strategy');
  const [generating, setGenerating] = useState(false);
  const clearKeyConfirm = useTwoStepConfirm();

  useEffect(() => {
    clearKeyConfirm.reset();
    setStatusNote(null);
  }, [selectedId, open, clearKeyConfirm.reset]);

  // Quick Sign-In Identity fields
  const [signInName, setSignInName] = useState(defaultUserName || 'Studio Designer');
  const [signInEmail, setSignInEmail] = useState('designer@atelier.studio');
  const [signInCredential, setSignInCredential] = useState('');
  const [signInError, setSignInError] = useState<string | null>(null);
  const [signingInProvider, setSigningInProvider] = useState<string | null>(null);

  const filteredProviders = AI_PROVIDERS.filter((p) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.tagline.toLowerCase().includes(q) ||
      p.id.toLowerCase().includes(q)
    );
  });

  const currentDef = AI_PROVIDERS.find((p) => p.id === selectedId) || AI_PROVIDERS[0];
  const currentCfg = vault[currentDef.id] || {
    apiKey: '',
    model: currentDef.defaultModel,
    customEndpoint: currentDef.baseUrl,
    enabled: false,
  };

  const configuredCount = AI_PROVIDERS.filter((p) => isProviderReady(p.id, vault)).length;

  const handleQuickBrowserSignIn = async (badge: 'Google' | 'GitHub' | 'Microsoft') => {
    setSigningInProvider(badge);
    setSignInError(null);
    const trimmedCredential = signInCredential.trim();
    const isJwt = trimmedCredential.split('.').length === 3;
    try {
      const session = await signInWithManagedAccount({
        displayName: signInName.trim() || defaultUserName || 'Studio Designer',
        email: signInEmail.trim() || 'designer@atelier.studio',
        providerBadge: badge,
        ...(trimmedCredential
          ? isJwt
            ? { idToken: trimmedCredential }
            : { authSecret: trimmedCredential }
          : {}),
      });
      onChangeAuthSession(session);
      setSignInCredential('');
    } catch (err) {
      setSignInError(
        err instanceof Error ? err.message : 'Unable to complete managed sign-in.'
      );
    } finally {
      setSigningInProvider(null);
    }
  };

  const handleOpenRouterPkce = async () => {
    const authUrl = await startOpenRouterOAuthSignIn();
    window.location.href = authUrl;
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
          />

          <motion.div
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className={`relative z-10 w-[min(95vw,940px)] h-[min(88vh,680px)] rounded-3xl border flex flex-col overflow-hidden ${
              darkMode
                ? 'bg-zinc-900 border-zinc-800 text-zinc-100 shadow-2xl'
                : 'bg-white border-zinc-200 text-zinc-900 shadow-2xl'
            }`}
          >
            {/* Header + Segmented Mode Switcher */}
            <div className="px-6 py-4 border-b border-zinc-500/15 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white flex items-center justify-center shadow-sm">
                  <Cpu className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold">
                    AI Studio Access · Browser Sign-In or {AI_PROVIDERS.length}-Provider Key Vault
                  </h2>
                  <p className="text-xs text-zinc-500">
                    {authSession
                      ? `Signed in via ${authSession.providerBadge} (${authSession.displayName}) — pick any of the ${AI_PROVIDERS.length} providers & models in chat`
                      : `Sign in with 1 click on browser, or bring your own API key (${configuredCount}/${AI_PROVIDERS.length} ready)`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div
                  className={`inline-flex p-1 rounded-2xl border text-xs font-semibold ${
                    darkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-zinc-100 border-zinc-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setTab('signin')}
                    className={`px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition ${
                      tab === 'signin'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    Quick Sign-In (No Key)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('vault')}
                    className={`px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition ${
                      tab === 'vault'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    API Key Vault ({AI_PROVIDERS.length})
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-xl hover:bg-zinc-500/15 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* TAB 1: ZERO-API-KEY BROWSER SIGN-IN */}
            {tab === 'signin' ? (
              <div className="flex-1 p-6 overflow-y-auto flex flex-col justify-between gap-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Left Card: Managed Browser Account Sign-In */}
                  <div
                    className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
                      darkMode
                        ? 'bg-zinc-800/55 border-zinc-700/80'
                        : 'bg-zinc-50/80 border-zinc-200'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono font-semibold uppercase px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3" /> Zero API Key Required
                        </span>
                        <span className="text-[10px] font-mono text-zinc-400">
                          Server Session Proxy
                        </span>
                      </div>

                      <div>
                        <h3 className="text-base font-bold">
                          Sign In with Atelier Studio Account
                        </h3>
                        <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
                          Sign in directly in your browser so teammates never have to paste or expose personal API keys. Requests route through Atelier’s session token endpoint.
                        </p>
                      </div>

                      {authSession ? (
                        <div
                          className={`p-4 rounded-2xl border space-y-2.5 ${
                            darkMode
                              ? 'bg-emerald-950/30 border-emerald-500/40'
                              : 'bg-emerald-50/80 border-emerald-200'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <UserCheck className="w-4 h-4 text-emerald-500" />
                              <span className="text-xs font-bold">
                                {authSession.displayName}
                              </span>
                            </div>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500 text-white">
                              {authSession.providerBadge}
                            </span>
                          </div>
                          {authSession.email && (
                            <div className="text-[11px] text-zinc-500">{authSession.email}</div>
                          )}
                          <div className="flex items-center justify-between pt-1 text-[11px]">
                            <span className="font-mono text-emerald-600 dark:text-emerald-400">
                              {typeof authSession.creditsRemaining === 'number'
                                ? `${authSession.creditsRemaining} Studio AI credits available`
                                : 'Connected OAuth Token Active'}
                            </span>
                            <button
                              type="button"
                              onClick={() => onChangeAuthSession(null)}
                              className="px-2.5 py-1 rounded-xl bg-rose-500/15 text-rose-500 hover:bg-rose-500/25 font-semibold flex items-center gap-1 transition"
                            >
                              <LogOut className="w-3 h-3" /> Sign Out
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2.5 pt-1">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={signInName}
                              onChange={(e) => setSignInName(e.target.value)}
                              placeholder="Your display name"
                              aria-label="Sign-in display name"
                              className={`px-3 py-2 rounded-xl border text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                                darkMode
                                  ? 'bg-zinc-900 border-zinc-700'
                                  : 'bg-white border-zinc-200'
                              }`}
                            />
                            <input
                              type="email"
                              value={signInEmail}
                              onChange={(e) => setSignInEmail(e.target.value)}
                              placeholder="work@studio.design"
                              aria-label="Sign-in email"
                              className={`px-3 py-2 rounded-xl border text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                                darkMode
                                  ? 'bg-zinc-900 border-zinc-700'
                                  : 'bg-white border-zinc-200'
                              }`}
                            />
                          </div>

                          <input
                            type="password"
                            value={signInCredential}
                            onChange={(e) => setSignInCredential(e.target.value)}
                            placeholder="Host sign-in secret or verified ID token"
                            aria-label="Host sign-in credential"
                            autoComplete="off"
                            className={`w-full px-3 py-2 rounded-xl border text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                              darkMode
                                ? 'bg-zinc-900 border-zinc-700'
                                : 'bg-white border-zinc-200'
                            }`}
                          />

                          {signInError && (
                            <div
                              role="alert"
                              className="px-3 py-2 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-500 text-[11px] font-medium"
                            >
                              {signInError}
                            </div>
                          )}

                          <div className="space-y-2 pt-1">
                            {(['Google', 'GitHub', 'Microsoft'] as const).map((provider) => (
                              <button
                                key={provider}
                                type="button"
                                disabled={Boolean(signingInProvider)}
                                onClick={() => handleQuickBrowserSignIn(provider)}
                                className={`w-full py-2.5 px-4 rounded-xl border text-xs font-semibold flex items-center justify-between transition ${
                                  provider === 'Google'
                                    ? 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-600'
                                    : darkMode
                                    ? 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700 text-zinc-100'
                                    : 'bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-900'
                                }`}
                              >
                                <span className="flex items-center gap-2">
                                  <LogIn className="w-3.5 h-3.5" />
                                  {signingInProvider === provider
                                    ? `Signing in with ${provider}…`
                                    : `Continue with ${provider} (Browser Sign-In)`}
                                </span>
                                <span className="text-[10px] font-mono opacity-80">1-Click</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Card: OpenRouter Browser OAuth2 PKCE */}
                  <div
                    className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
                      darkMode
                        ? 'bg-zinc-800/55 border-zinc-700/80'
                        : 'bg-zinc-50/80 border-zinc-200'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono font-semibold uppercase px-2.5 py-0.5 rounded-full bg-violet-500/15 text-violet-500">
                          OAuth2 PKCE (S256)
                        </span>
                        <span className="text-[10px] font-mono text-zinc-400">
                          300+ Cloud Models
                        </span>
                      </div>

                      <div>
                        <h3 className="text-base font-bold">
                          Connect OpenRouter via Browser OAuth
                        </h3>
                        <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
                          Prefer using your own OpenRouter account without copying API keys? Authorize Atelier in your browser via RFC 7636 PKCE and return automatically with a scoped session token.
                        </p>
                      </div>

                      <div
                        className={`p-3.5 rounded-xl border text-[11px] space-y-1 ${
                          darkMode
                            ? 'bg-zinc-900/70 border-zinc-700/70 text-zinc-400'
                            : 'bg-white border-zinc-200/80 text-zinc-600'
                        }`}
                      >
                        <div className="font-semibold text-zinc-800 dark:text-zinc-200">
                          How Browser PKCE Works:
                        </div>
                        <div>1. Generates a cryptographic SHA-256 `code_challenge` locally</div>
                        <div>2. Signs you in on `openrouter.ai/auth` in your browser</div>
                        <div>3. Exchanges `?code=` on redirect — zero manual key paste</div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={handleOpenRouterPkce}
                        className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:opacity-95 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Authorize in Browser with OpenRouter OAuth
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('vault')}
                        className="w-full py-2 rounded-xl text-[11px] text-zinc-500 hover:underline"
                      >
                        Or configure any of the {AI_PROVIDERS.length} providers & models manually →
                      </button>
                    </div>
                  </div>
                </div>

                {/* Test AI Generator Bar */}
                <div
                  className={`p-4 rounded-2xl border space-y-2.5 ${
                    darkMode
                      ? 'bg-indigo-950/30 border-indigo-500/30'
                      : 'bg-indigo-50/70 border-indigo-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                      {authSession
                        ? `Ready (${authSession.displayName}) — Generate 4 AI Stickies onto Canvas`
                        : 'Try Instant AI Brainstorm — Drop 4 Stickies onto Canvas'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={quickPrompt}
                      onChange={(e) => setQuickPrompt(e.target.value)}
                      placeholder="Enter brainstorm topic..."
                      className={`flex-1 px-3 py-2 rounded-xl border text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                        darkMode ? 'bg-zinc-900 border-zinc-700' : 'bg-white border-zinc-200'
                      }`}
                    />
                    <button
                      type="button"
                      disabled={generating}
                      onClick={async () => {
                        setGenerating(true);
                        const res = await generateDesignStickies(
                          quickPrompt,
                          activeProviderId,
                          vault,
                          authSession
                        );
                        onSpawnAIStickies(res.notes);
                        setGenerating(false);
                        onClose();
                      }}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shrink-0"
                    >
                      {generating ? 'Synthesizing...' : 'Drop 4 Stickies'}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* TAB 2: 25-PROVIDER BYOK API KEY VAULT */
              <div className="flex-1 flex flex-col md:flex-row min-h-0">
                <div className="w-full md:w-72 border-b md:border-b-0 md:border-r border-zinc-500/15 flex flex-col min-h-0">
                  <div className="p-3 border-b border-zinc-500/15">
                    <div
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border ${
                        darkMode ? 'bg-zinc-800 border-zinc-700' : 'bg-zinc-50 border-zinc-200'
                      }`}
                    >
                      <Search className="w-3.5 h-3.5 text-zinc-400" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={`Search ${AI_PROVIDERS.length} AI providers...`}
                        className="bg-transparent text-xs focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] w-full"
                      />
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-2 space-y-1">
                    {filteredProviders.map((prov, index) => {
                      const hasKey = isProviderReady(prov.id, vault);
                      const isSelected = prov.id === currentDef.id;
                      const isDefault = prov.id === activeProviderId;
                      return (
                        <button
                          key={prov.id}
                          type="button"
                          onClick={() => {
                            setSelectedId(prov.id);
                            setStatusNote(null);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-2 transition ${
                            isSelected
                              ? 'bg-indigo-600 text-white'
                              : darkMode
                              ? 'hover:bg-zinc-800/80 text-zinc-200'
                              : 'hover:bg-zinc-100 text-zinc-800'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{
                                backgroundColor: isSelected ? '#fff' : prov.accentColor,
                              }}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">
                                {index + 1}. {prov.name}
                              </div>
                              <div
                                className={`text-[10px] truncate ${
                                  isSelected ? 'text-indigo-100' : 'text-zinc-500'
                                }`}
                              >
                                {vault[prov.id]?.model || prov.defaultModel}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {isDefault && (
                              <span
                                className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                                  isSelected
                                    ? 'bg-white/20 text-white'
                                    : 'bg-indigo-500/15 text-indigo-500'
                                }`}
                              >
                                ACTIVE
                              </span>
                            )}
                            <span
                              className={`w-2 h-2 rounded-full ${
                                hasKey ? 'bg-emerald-400' : 'bg-zinc-400/40'
                              }`}
                              title={hasKey ? 'Configured' : 'No key saved'}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex-1 p-6 overflow-y-auto flex flex-col justify-between gap-5">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: currentDef.accentColor }}
                          />
                          <h3 className="text-base font-bold">{currentDef.name}</h3>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-zinc-500/15">
                            {currentDef.protocol}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500 mt-0.5">{currentDef.tagline}</p>
                      </div>

                      <div className="flex items-center gap-2">
                        <a
                          href={currentDef.docsUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1.5 rounded-xl border border-zinc-500/25 text-xs font-medium flex items-center gap-1 hover:bg-zinc-500/10"
                        >
                          Get Key <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => onSelectActiveProvider(currentDef.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                            activeProviderId === currentDef.id
                              ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                              : 'bg-indigo-600 text-white hover:bg-indigo-500'
                          }`}
                        >
                          {activeProviderId === currentDef.id
                            ? 'Active Canvas Provider'
                            : 'Set as Active'}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="ai-provider-api-key-input"
                        className="text-xs font-semibold flex items-center gap-1.5"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-indigo-500" />
                        API Key ({currentDef.name})
                      </label>
                      <div className="flex items-center gap-2">
                        <div
                          className={`flex-1 flex items-center gap-2 px-3 py-2 rounded-xl border ${
                            statusNote?.kind === 'error'
                              ? 'border-rose-500 bg-rose-500/5'
                              : darkMode
                              ? 'bg-zinc-800 border-zinc-700'
                              : 'bg-zinc-50 border-zinc-200'
                          }`}
                        >
                          <input
                            id="ai-provider-api-key-input"
                            type={showKey ? 'text' : 'password'}
                            value={currentCfg.apiKey}
                            aria-invalid={statusNote?.kind === 'error' ? true : undefined}
                            aria-describedby={
                              statusNote?.kind === 'error'
                                ? 'ai-provider-api-key-error'
                                : undefined
                            }
                            onChange={(e) => {
                              if (statusNote?.kind === 'error') {
                                setStatusNote(null);
                              }
                              onUpdateProviderConfig(currentDef.id, {
                                apiKey: e.target.value,
                                enabled: true,
                              });
                            }}
                            placeholder={currentDef.keyPlaceholder}
                            className="bg-transparent text-xs font-mono focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] w-full"
                          />
                          <button
                            type="button"
                            aria-label={showKey ? 'Hide API key' : 'Show API key'}
                            onClick={() => setShowKey((s) => !s)}
                            className="text-zinc-400 hover:text-zinc-600"
                          >
                            {showKey ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            const check = validateProviderKeyFormat(
                              currentDef.id,
                              currentCfg.apiKey
                            );
                            if (check.valid) {
                              onUpdateProviderConfig(currentDef.id, {
                                verifiedAt: Date.now(),
                              });
                              setStatusNote({ kind: 'success', message: check.reason });
                            } else {
                              setStatusNote({ kind: 'error', message: check.reason });
                            }
                          }}
                          className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                        >
                          Verify & Save
                        </button>

                        {currentCfg.apiKey && (() => {
                          const armed = clearKeyConfirm.isArmed(currentDef.id);
                          const clearBtnProps = clearKeyConfirm.getButtonProps(currentDef.id, {
                            idleLabel: `Clear saved API key for ${currentDef.name}`,
                            armedLabel: `Confirm clear saved API key for ${currentDef.name}`,
                            onConfirm: () => {
                              onUpdateProviderConfig(currentDef.id, {
                                apiKey: '',
                                verifiedAt: undefined,
                              });
                              setStatusNote({
                                kind: 'info',
                                message: 'Cleared API key from local vault.',
                              });
                            },
                          });
                          return (
                            <button
                              type="button"
                              {...clearBtnProps}
                              className={`rounded-xl text-xs font-semibold flex items-center gap-1.5 transition shrink-0 ${
                                armed
                                  ? 'px-2.5 py-2 bg-rose-600 text-white hover:bg-rose-500'
                                  : 'p-2 text-rose-500 hover:bg-rose-500/10'
                              }`}
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                              {armed && <span>Confirm?</span>}
                            </button>
                          );
                        })()}
                      </div>
                      {statusNote?.kind === 'error' && (
                        <FormFieldError
                          id="ai-provider-api-key-error"
                          message={statusNote.message}
                        />
                      )}
                      {statusNote?.kind === 'success' && (
                        <div className="text-[11px] text-emerald-500 flex items-center gap-1 pt-0.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />{' '}
                          <span>{statusNote.message}</span>
                        </div>
                      )}
                      {statusNote?.kind === 'info' && (
                        <div className="text-[11px] text-zinc-500 flex items-center gap-1 pt-0.5">
                          <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />{' '}
                          <span>{statusNote.message}</span>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold">Selected Model (or Custom ID)</label>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={
                              currentDef.models.includes(currentCfg.model || currentDef.defaultModel)
                                ? currentCfg.model || currentDef.defaultModel
                                : '__custom__'
                            }
                            onChange={(e) => {
                              if (e.target.value === '__custom__') return;
                              onUpdateProviderConfig(currentDef.id, { model: e.target.value });
                            }}
                            className={`w-1/2 px-2.5 py-2 rounded-xl border text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                              darkMode ? 'bg-zinc-800 border-zinc-700' : 'bg-zinc-50 border-zinc-200'
                            }`}
                          >
                            {currentDef.models.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                            <option value="__custom__">Custom…</option>
                          </select>
                          <input
                            type="text"
                            value={currentCfg.model || currentDef.defaultModel}
                            onChange={(e) =>
                              onUpdateProviderConfig(currentDef.id, { model: e.target.value })
                            }
                            placeholder="Model ID..."
                            className={`w-1/2 px-2.5 py-2 rounded-xl border text-xs font-mono focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                              darkMode ? 'bg-zinc-800 border-zinc-700' : 'bg-zinc-50 border-zinc-200'
                            }`}
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold">Endpoint Base URL</label>
                        <input
                          type="text"
                          value={currentCfg.customEndpoint || currentDef.baseUrl}
                          onChange={(e) =>
                            onUpdateProviderConfig(currentDef.id, {
                              customEndpoint: e.target.value,
                            })
                          }
                          className={`w-full px-3 py-2 rounded-xl border text-xs font-mono focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                            darkMode ? 'bg-zinc-800 border-zinc-700' : 'bg-zinc-50 border-zinc-200'
                          }`}
                        />
                      </div>
                    </div>
                  </div>

                  <div
                    className={`p-4 rounded-2xl border space-y-2.5 ${
                      darkMode
                        ? 'bg-indigo-950/30 border-indigo-500/30'
                        : 'bg-indigo-50/70 border-indigo-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                        Test {currentDef.name} — Generate Stickies onto Canvas
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={quickPrompt}
                        onChange={(e) => setQuickPrompt(e.target.value)}
                        placeholder="Enter brainstorm topic..."
                        className={`flex-1 px-3 py-2 rounded-xl border text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                          darkMode ? 'bg-zinc-900 border-zinc-700' : 'bg-white border-zinc-200'
                        }`}
                      />
                      <button
                        type="button"
                        disabled={generating}
                        onClick={async () => {
                          setGenerating(true);
                          onSelectActiveProvider(currentDef.id);
                          const res = await generateDesignStickies(
                            quickPrompt,
                            currentDef.id,
                            vault,
                            authSession
                          );
                          onSpawnAIStickies(res.notes);
                          setGenerating(false);
                          onClose();
                        }}
                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shrink-0"
                      >
                        {generating ? 'Synthesizing...' : 'Drop 4 Stickies'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
