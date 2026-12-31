import React, { useRef, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AppWindow,
  BarChart3,
  GitBranch,
  KeyRound,
  LayoutGrid,
  Link2,
  MessageSquareHeart,
  Palette,
  PencilRuler,
  Send,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Wand2,
  Workflow,
  X,
} from 'lucide-react';
import { AI_PROVIDERS, isProviderReady } from '../../data/aiProviders';
import { useAnnounce } from '../a11y/LiveAnnouncer';
import {
  autoClusterStickies,
  runAIDesignAssistant,
  type AIAssistIntent,
  type AICoEditAction,
} from '../../services/aiAssistant';
import type {
  AIAuthSession,
  AIMessage,
  AIProviderId,
  AIProvidersVault,
  AIProviderUserConfig,
  CanvasElement,
} from '../../types/whiteboard';

interface AICopilotDrawerProps {
  open: boolean;
  onClose: () => void;
  elements: CanvasElement[];
  selectedIds: string[];
  activeProviderId: AIProviderId;
  aiVault: AIProvidersVault;
  authSession: AIAuthSession | null;
  onUpdateAuthCredits?: (credits: number) => void;
  onChangeActiveProvider: (id: AIProviderId) => void;
  onUpdateProviderConfig: (id: AIProviderId, patch: Partial<AIProviderUserConfig>) => void;
  onOpenAIKeyVault: () => void;
  onSpawnElements: (items: CanvasElement[]) => void;
  onUpdateElements: (items: CanvasElement[]) => void;
  onSpawnSuggestedStickies: (notes: string[]) => void;
  getViewportCenterWorld: () => { x: number; y: number };
  authorName: string;
  darkMode: boolean;
  glassmorphism: boolean;
  reducedMotion: boolean;
}

export const AICopilotDrawer: React.FC<AICopilotDrawerProps> = ({
  open,
  onClose,
  elements,
  selectedIds,
  activeProviderId,
  aiVault,
  authSession,
  onUpdateAuthCredits,
  onChangeActiveProvider,
  onUpdateProviderConfig,
  onOpenAIKeyVault,
  onSpawnElements,
  onUpdateElements,
  onSpawnSuggestedStickies,
  getViewportCenterWorld,
  authorName,
  darkMode,
  glassmorphism,
  reducedMotion,
}) => {
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [customModelMode, setCustomModelMode] = useState(false);

  const activeDef = AI_PROVIDERS.find((p) => p.id === activeProviderId) || AI_PROVIDERS[0];
  const activeModel = aiVault[activeDef.id]?.model || activeDef.defaultModel;
  const isCustomModelValue = !activeDef.models.includes(activeModel);

  const [messages, setMessages] = useState<AIMessage[]>([
    {
      id: 'welcome-ai',
      role: 'assistant',
      content:
        'Hi! I’m your **AI Visual Co-Creator**. Pick any of the **25 AI providers** & **exact model** above, then chat to build **custom connected diagrams**, **scalable SVG charts & illustrations**, **editable multi-part wireframes**, or **Live UI cards** — all crafted from editable primitives without canned frames.',
      actionSummary: `${AI_PROVIDERS.length} Providers · Custom Visual Engine`,
      timestamp: Date.now(),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, busy]);

  const selectedLabel = (() => {
    const first = elements.find(
      (e) => selectedIds.includes(e.id) && 'text' in e && Boolean((e as any).text)
    );
    if (first && 'text' in first && first.text) {
      return `Selected: “${String(first.text).slice(0, 32)}${
        String(first.text).length > 32 ? '…' : ''
      }”`;
    }
    if (selectedIds.length > 0) return `${selectedIds.length} item(s) selected for co-editing`;
    const shapeCount = elements.filter((e) => e.type === 'shape').length;
    const stickyCount = elements.filter((e) => e.type === 'sticky').length;
    return `Canvas · ${shapeCount} shapes, ${stickyCount} stickies`;
  })();

  const hasKey = isProviderReady(activeDef.id, aiVault);
  const announce = useAnnounce();

  const triggerIntent = async (
    intent: AIAssistIntent,
    customPrompt?: string,
    coEditAction?: AICoEditAction
  ) => {
    if (busy) return;
    const textToUse = (customPrompt ?? prompt).trim();

    const userDisplay =
      textToUse ||
      (intent === 'create-visual'
        ? 'Create a custom connected visual architecture on the canvas'
        : intent === 'chart-svg'
        ? 'Generate a scalable vector SVG data chart with linked insights'
        : intent === 'co-edit'
        ? `Co-edit selected canvas visuals (${coEditAction || 'arrange'})`
        : intent === 'branch'
        ? 'Expand into 4 connected mind-map sticky notes'
        : intent === 'sketch-to-ui'
        ? 'Synthesize a live interactive UI component card'
        : intent === 'flow'
        ? 'Architect a connected 4-step UX flow diagram'
        : intent === 'rewrite'
        ? 'Polish & tighten UX copy on selected items'
        : 'Review my visuals and suggest next design moves');

    const nextHistory: AIMessage[] = [
      ...messages,
      {
        id: `u-${Date.now()}`,
        role: 'user',
        content: userDisplay,
        timestamp: Date.now(),
      },
    ];
    setMessages(nextHistory);
    if (!customPrompt) setPrompt('');
    setBusy(true);
    announce(`Crafting visuals with ${activeDef.name} (${activeModel})…`, {
      politeness: 'polite',
    });

    const res = await runAIDesignAssistant({
      intent,
      prompt: textToUse,
      elements,
      selectedIds,
      providerId: activeDef.id,
      modelOverride: activeModel,
      vault: aiVault,
      authSession,
      anchorWorld: getViewportCenterWorld(),
      authorName,
      history: nextHistory,
      coEditAction,
    });

    if (typeof res.updatedCredits === 'number' && onUpdateAuthCredits) {
      onUpdateAuthCredits(res.updatedCredits);
    }
    if (res.spawnedElements && res.spawnedElements.length > 0) {
      onSpawnElements(res.spawnedElements);
    }
    if (res.updatedElements && res.updatedElements.length > 0) {
      onUpdateElements(res.updatedElements);
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        actionSummary: res.providerLabel,
        suggestedNotes: res.suggestedStickies,
        timestamp: Date.now(),
      },
    ]);
    setBusy(false);

    const spawnedCount = res.spawnedElements?.length ?? 0;
    const updatedCount = res.updatedElements?.length ?? 0;
    const completionDetails: string[] = [];
    if (spawnedCount > 0) {
      completionDetails.push(`added ${spawnedCount} canvas ${spawnedCount === 1 ? 'item' : 'items'}`);
    }
    if (updatedCount > 0) {
      completionDetails.push(`updated ${updatedCount} ${updatedCount === 1 ? 'item' : 'items'}`);
    }
    const providerLabel = res.providerLabel || activeDef.name;
    announce(
      completionDetails.length > 0
        ? `AI Copilot finished (${providerLabel}): ${completionDetails.join(', ')}.`
        : `AI Copilot response ready from ${providerLabel}.`,
      { politeness: 'polite' }
    );
  };

  const handleCluster = () => {
    const { updated, movedCount } = autoClusterStickies(elements);
    if (movedCount === 0) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content:
            'Drop or generate a few sticky notes first, and I’ll tidy them into color-coded columns!',
          timestamp: Date.now(),
        },
      ]);
      announce('No sticky notes available to cluster.', { politeness: 'polite' });
      return;
    }
    onUpdateElements(updated);
    setMessages((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: `Organized **${movedCount} sticky notes** into clean color-grouped columns.`,
        actionSummary: 'Spatial Layout Engine',
        timestamp: Date.now(),
      },
    ]);
    announce(`Organized ${movedCount} sticky notes into color-grouped columns.`, {
      politeness: 'polite',
    });
  };

  const renderFormatted = (raw: string) => {
    const parts = raw.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? (
        <strong key={i} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      ) : (
        <span key={i}>{part}</span>
      )
    );
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          aria-label="AI Visual Co-Creator Chat"
          data-chrome-occluder="left"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              onClose();
            }
          }}
          initial={reducedMotion ? { opacity: 1 } : { x: -410, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={reducedMotion ? { opacity: 0 } : { x: -410, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 410, damping: 34 }}
          className={`fixed top-20 left-4 bottom-24 z-40 w-[min(94vw,408px)] rounded-3xl border flex flex-col overflow-hidden ${
            glassmorphism ? 'backdrop-blur-2xl' : ''
          } ${
            darkMode
              ? 'bg-zinc-900/94 border-zinc-800/90 text-zinc-100 shadow-[0_24px_64px_rgba(0,0,0,0.62)] ring-1 ring-white/5'
              : 'bg-white/94 border-zinc-200/90 text-zinc-900 shadow-[0_24px_64px_rgba(15,23,42,0.14)] ring-1 ring-black/[0.03]'
          }`}
        >
          {/* Copilot Header */}
          <div className="px-4 py-3 border-b border-zinc-500/15 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white flex items-center justify-center shadow-sm shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-xs font-bold tracking-tight">AI Visual Co-Creator Chat</h2>
                  <kbd className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/12 text-indigo-500">
                    ⌘K
                  </kbd>
                </div>
                <p className="text-[10px] text-zinc-500 truncate">{selectedLabel}</p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onOpenAIKeyVault}
                className={`px-2 py-1 rounded-xl text-[10px] font-semibold flex items-center gap-1 transition ${
                  authSession || hasKey
                    ? 'bg-emerald-500/15 text-emerald-500'
                    : 'bg-indigo-500/12 text-indigo-500 hover:bg-indigo-500/20'
                }`}
                title="Manage Browser Sign-In or 25-Provider API Keys"
              >
                {authSession ? (
                  <ShieldCheck className="w-3 h-3" />
                ) : (
                  <KeyRound className="w-3 h-3" />
                )}
                <span>{authSession ? 'Signed In' : hasKey ? 'Ready' : 'Keys / Sign In'}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl hover:bg-zinc-500/15 transition"
                title="Close AI Chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* ALWAYS-VISIBLE 25-PROVIDER + MODEL PICKER BAR */}
          <div
            className={`px-3.5 py-2.5 border-b border-zinc-500/12 space-y-1.5 text-[11px] ${
              darkMode ? 'bg-zinc-950/50' : 'bg-zinc-50/90'
            }`}
          >
            <div className="grid grid-cols-2 gap-1.5">
              {/* Provider Dropdown (25 Providers) */}
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="text-[9px] font-mono uppercase tracking-wider text-zinc-400 px-0.5">
                  AI Provider ({AI_PROVIDERS.length})
                </span>
                <select
                  value={activeDef.id}
                  onChange={(e) => {
                    const nextId = e.target.value as AIProviderId;
                    setCustomModelMode(false);
                    onChangeActiveProvider(nextId);
                  }}
                  aria-label="Active AI Provider"
                  className={`w-full px-2 py-1.5 rounded-xl border text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] truncate cursor-pointer ${
                    darkMode
                      ? 'bg-zinc-900 border-zinc-700 text-zinc-100'
                      : 'bg-white border-zinc-200 text-zinc-900'
                  }`}
                >
                  {AI_PROVIDERS.map((p, idx) => {
                    const ready = isProviderReady(p.id, aiVault) || Boolean(authSession);
                    return (
                      <option
                        key={p.id}
                        value={p.id}
                        className={darkMode ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-900'}
                      >
                        {ready ? '● ' : '○ '}
                        {idx + 1}. {p.name}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Model Picker Dropdown + Custom Model Option */}
              <div className="flex flex-col gap-0.5 min-w-0">
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-[9px] font-mono uppercase tracking-wider text-zinc-400">
                    Model
                  </span>
                  <button
                    type="button"
                    onClick={() => setCustomModelMode((v) => !v)}
                    className="text-[9px] font-mono text-indigo-500 hover:underline"
                    title="Type any custom model ID"
                  >
                    {customModelMode || isCustomModelValue ? 'Presets' : 'Custom ID'}
                  </button>
                </div>

                {customModelMode || isCustomModelValue ? (
                  <input
                    type="text"
                    value={activeModel}
                    onChange={(e) =>
                      onUpdateProviderConfig(activeDef.id, { model: e.target.value })
                    }
                    placeholder={activeDef.defaultModel}
                    aria-label="Custom AI Model ID"
                    className={`w-full px-2 py-1.5 rounded-xl border text-[11px] font-mono focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                      darkMode
                        ? 'bg-zinc-900 border-indigo-500/60 text-zinc-100'
                        : 'bg-white border-indigo-400 text-zinc-900'
                    }`}
                  />
                ) : (
                  <select
                    value={activeModel}
                    onChange={(e) => {
                      if (e.target.value === '__custom__') {
                        setCustomModelMode(true);
                        return;
                      }
                      onUpdateProviderConfig(activeDef.id, { model: e.target.value });
                    }}
                    aria-label="Active AI Model"
                    className={`w-full px-2 py-1.5 rounded-xl border text-[11px] font-mono font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] truncate cursor-pointer ${
                      darkMode
                        ? 'bg-zinc-900 border-zinc-700 text-zinc-100'
                        : 'bg-white border-zinc-200 text-zinc-900'
                    }`}
                  >
                    {activeDef.models.map((m) => (
                      <option
                        key={m}
                        value={m}
                        className={darkMode ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-900'}
                      >
                        {m}
                      </option>
                    ))}
                    <option value="__custom__">+ Custom model ID…</option>
                  </select>
                )}
              </div>
            </div>
          </div>

          {/* Generative Visual Creation & Co-Editing Studio Controls */}
          <div className="p-2.5 border-b border-zinc-500/12 space-y-1.5">
            {/* Primary Generative Visual Creation Pair */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => triggerIntent('create-visual')}
                className="px-2.5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95 text-white text-left flex items-center gap-2 shadow-xs transition"
              >
                <PencilRuler className="w-3.5 h-3.5 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold truncate">Create Visual</div>
                  <div className="text-[9px] text-indigo-100 truncate">Custom shapes & wires</div>
                </div>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => triggerIntent('chart-svg')}
                className="px-2.5 py-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-pink-600 hover:opacity-95 text-white text-left flex items-center gap-2 shadow-xs transition"
              >
                <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold truncate">Chart / SVG</div>
                  <div className="text-[9px] text-pink-100 truncate">Bar, line, funnel, art</div>
                </div>
              </button>
            </div>

            {/* Secondary Visual Synthesizers */}
            <div className="grid grid-cols-4 gap-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => triggerIntent('sketch-to-ui')}
                className={`px-1.5 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition hover:border-indigo-500/60 ${
                  darkMode
                    ? 'bg-zinc-800/60 border-zinc-700/80'
                    : 'bg-zinc-50/90 border-zinc-200/80 hover:bg-white'
                }`}
                title="Synthesize interactive Live UI Card + JSX"
              >
                <AppWindow className="w-3.5 h-3.5 text-indigo-500" />
                <span className="text-[9px] font-semibold truncate">Live UI</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => triggerIntent('branch')}
                className={`px-1.5 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition hover:border-violet-500/60 ${
                  darkMode
                    ? 'bg-zinc-800/60 border-zinc-700/80'
                    : 'bg-zinc-50/90 border-zinc-200/80 hover:bg-white'
                }`}
                title="Expand into 4 connected mind-map stickies"
              >
                <GitBranch className="w-3.5 h-3.5 text-violet-500" />
                <span className="text-[9px] font-semibold truncate">Mind-Map</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => triggerIntent('flow')}
                className={`px-1.5 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition hover:border-sky-500/60 ${
                  darkMode
                    ? 'bg-zinc-800/60 border-zinc-700/80'
                    : 'bg-zinc-50/90 border-zinc-200/80 hover:bg-white'
                }`}
                title="Build connected UX decision flow"
              >
                <Workflow className="w-3.5 h-3.5 text-sky-500" />
                <span className="text-[9px] font-semibold truncate">UX Flow</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => triggerIntent('critique')}
                className={`px-1.5 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition hover:border-emerald-500/60 ${
                  darkMode
                    ? 'bg-zinc-800/60 border-zinc-700/80'
                    : 'bg-zinc-50/90 border-zinc-200/80 hover:bg-white'
                }`}
                title="Get visual design critique"
              >
                <MessageSquareHeart className="w-3.5 h-3.5 text-emerald-500" />
                <span className="text-[9px] font-semibold truncate">Critique</span>
              </button>
            </div>

            {/* Co-Edit Selection Strip (Arrange, Wire, Palette, Polish) */}
            <div className="flex items-center gap-1 overflow-x-auto pt-0.5">
              <span className="text-[9px] font-mono uppercase text-zinc-400 shrink-0 pr-0.5">
                Co-Edit:
              </span>
              {(
                [
                  { label: 'Ring', action: 'circle' as const },
                  { label: 'Row', action: 'row' as const },
                  { label: 'Grid', action: 'grid' as const },
                  { label: 'Wire', action: 'connect' as const, icon: Link2 },
                  { label: 'Sunset', action: 'palette-sunset' as const, icon: Palette },
                  { label: 'Ocean', action: 'palette-ocean' as const, icon: Palette },
                ] as const
              ).map((item) => (
                <button
                  key={item.label}
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    triggerIntent(
                      'co-edit',
                      `Co-edit selection: ${item.label}`,
                      item.action
                    )
                  }
                  className={`px-2 py-0.5 rounded-lg border text-[10px] font-medium shrink-0 flex items-center gap-1 transition ${
                    darkMode
                      ? 'bg-zinc-800/70 border-zinc-700 text-zinc-300 hover:text-white hover:border-indigo-500'
                      : 'bg-white border-zinc-200 text-zinc-700 hover:border-indigo-500'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                disabled={busy}
                onClick={() => triggerIntent('rewrite')}
                className={`px-2 py-0.5 rounded-lg border text-[10px] font-medium shrink-0 flex items-center gap-0.5 transition ${
                  darkMode
                    ? 'bg-zinc-800/70 border-zinc-700 text-amber-400 hover:border-amber-500'
                    : 'bg-white border-zinc-200 text-amber-600 hover:border-amber-500'
                }`}
                title="Polish UX copy on selected items"
              >
                <Wand2 className="w-2.5 h-2.5" /> Polish
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleCluster}
                className={`px-2 py-0.5 rounded-lg border text-[10px] font-medium shrink-0 flex items-center gap-0.5 transition ${
                  darkMode
                    ? 'bg-zinc-800/70 border-zinc-700 text-sky-400 hover:border-sky-500'
                    : 'bg-white border-zinc-200 text-sky-600 hover:border-sky-500'
                }`}
                title="Cluster sticky notes by color"
              >
                <LayoutGrid className="w-2.5 h-2.5" /> Cluster
              </button>
            </div>
          </div>

          {/* Conversation Stream */}
          <div
            ref={scrollRef}
            role="log"
            aria-live="polite"
            aria-label="AI Copilot conversation"
            className="flex-1 overflow-y-auto drawer-scroll-region p-3.5 space-y-3 text-xs"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${
                  m.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 whitespace-pre-wrap leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-indigo-600 text-white rounded-br-xs'
                      : darkMode
                      ? 'bg-zinc-800/90 text-zinc-100 border border-zinc-700/70 rounded-bl-xs'
                      : 'bg-zinc-100/90 text-zinc-800 border border-zinc-200/70 rounded-bl-xs'
                  }`}
                >
                  {renderFormatted(m.content)}

                  {m.suggestedNotes && m.suggestedNotes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onSpawnSuggestedStickies(m.suggestedNotes!)}
                      className="mt-2.5 w-full py-1.5 px-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 transition"
                    >
                      <StickyNote className="w-3 h-3" /> Drop {m.suggestedNotes.length} Action Stickies
                    </button>
                  )}
                </div>

                {m.actionSummary && (
                  <span className="text-[10px] font-mono text-zinc-400 mt-1 px-1">
                    {m.actionSummary}
                  </span>
                )}
              </div>
            ))}

            {busy && (
              <div className="flex items-center gap-2 text-xs text-indigo-500 font-medium px-2">
                <Sparkles className="w-3.5 h-3.5 animate-spin" />
                <span>
                  Crafting visuals with {activeDef.name} ({activeModel})…
                </span>
              </div>
            )}
          </div>

          {/* Prompt Composer */}
          <div className="p-3 border-t border-zinc-500/15 space-y-2">
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {[
                {
                  label: '+ Flow: Login → OTP → Workspace',
                  intent: 'create-visual' as const,
                  q: 'Login -> Verify OTP -> Team Workspace -> Billing',
                },
                {
                  label: '+ SVG Bar Chart',
                  intent: 'chart-svg' as const,
                  q: 'Create a bar chart: Q1 42, Q2 68, Q3 94, Q4 128',
                },
                {
                  label: '+ Editable Wireframe',
                  intent: 'create-visual' as const,
                  q: 'Wireframe an AI SaaS analytics landing page',
                },
                {
                  label: '+ Live UI Card',
                  intent: 'sketch-to-ui' as const,
                  q: 'Pro Team Pricing Plan',
                },
              ].map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  disabled={busy}
                  onClick={() => triggerIntent(chip.intent, chip.q)}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium border shrink-0 transition ${
                    darkMode
                      ? 'border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-500'
                      : 'border-zinc-200 text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!prompt.trim()) return;
                const lower = prompt.toLowerCase();
                const autoIntent: AIAssistIntent =
                  /\b(chart|graph|plot|funnel|radar|svg|bar|line|illustration|infographic)\b/.test(
                    lower
                  )
                    ? 'chart-svg'
                    : /\b(live ui|jsx|component card|pricing card|checkout card)\b/.test(lower)
                    ? 'sketch-to-ui'
                    : selectedIds.length >= 2 &&
                      /\b(circle|ring|row|grid|connect|wire|sunset|ocean|recolor|align)\b/.test(
                        lower
                      )
                    ? 'co-edit'
                    : /\b(critique|review|audit|feedback|advice)\b/.test(lower)
                    ? 'critique'
                    : /\b(polish|rewrite|tighten)\b/.test(lower) && selectedIds.length > 0
                    ? 'rewrite'
                    : /\b(mind-?map|stickies)\b/.test(lower)
                    ? 'branch'
                    : prompt.includes('->') ||
                      prompt.includes('→') ||
                      /\b(draw|create|build|visualize|diagram|map|wireframe|mockup|screen|architecture|hierarchy|tree|compare|vs\.?|flow|design|sketch|make)\b/.test(
                        lower
                      )
                    ? 'create-visual'
                    : 'chat';
                triggerIntent(autoIntent);
              }}
              className={`flex items-center gap-2 px-3 py-2 rounded-2xl border ${
                darkMode ? 'bg-zinc-800/90 border-zinc-700' : 'bg-zinc-50 border-zinc-200'
              }`}
            >
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe a visual, A -> B -> C flow, SVG chart, or ask AI…"
                className="bg-transparent text-xs focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] flex-1"
              />
              <button
                type="submit"
                disabled={busy || !prompt.trim()}
                aria-label="Send AI visual prompt"
                className="p-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-35 text-white transition"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
