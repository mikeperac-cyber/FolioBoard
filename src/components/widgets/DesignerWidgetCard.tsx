import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Frame,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  StickyNote,
  Vote,
} from 'lucide-react';
import type {
  AIAuthSession,
  AIProviderId,
  AIProvidersVault,
  AIProviderUserConfig,
  VoteOption,
  WidgetElement,
} from '../../types/whiteboard';
import { generateHarmonyPalette, getContrastRatio } from '../../utils/geometry';
import { AI_PROVIDERS, generateDesignStickies, isProviderReady } from '../../data/aiProviders';
import { DEVICE_ARTBOARD_PRESETS } from '../../services/studioWorkflows';
import {
  MATH_PRESETS,
  formatMathExpression,
} from '../../services/premiumStudioEngine';
import { IconButton } from '../ui/IconButton';
import {
  AccessibleInput,
  AccessibleSelect,
  AccessibleTextarea,
} from '../ui/FormField';

interface DesignerWidgetCardProps {
  element: WidgetElement;
  darkMode: boolean;
  activeProviderId: AIProviderId;
  aiVault: AIProvidersVault;
  authSession?: AIAuthSession | null;
  onChangeActiveProvider: (id: AIProviderId) => void;
  onUpdateProviderConfig?: (id: AIProviderId, patch: Partial<AIProviderUserConfig>) => void;
  onOpenAIModal: () => void;
  onUpdateData: (id: string, patch: Record<string, any>) => void;
  onLiveUpdateData?: (id: string, patch: Record<string, any>) => void;
  onSelectColor: (hex: string) => void;
  onSpawnStickyCluster: (notes: string[], anchorX: number, anchorY: number, color?: string) => void;
  onSpawnArtboardFrame: (w: number, h: number, label: string, anchorX: number, anchorY: number) => void;
}

const MICROCOPY_BANK: Record<string, string[]> = {
  cta: [
    'Start collaborating — free forever, zero setup.',
    'Invite your team with a single instant link.',
    'Ship pixel-accurate specs in half the sprint.',
    'Try interactive canvas mode — no credit card.',
  ],
  headline: [
    'Where product ideas take spatial form.',
    'Think together at the speed of a sketch.',
    'Crafted for designers who sweat every frame.',
    'From messy brainstorm to crisp system tokens.',
  ],
  empty: [
    'Your canvas is wide open — press S to drop your first sticky.',
    'No critique notes yet. Share your room link to start!',
    'Nothing selected — drag across elements to group-style.',
  ],
  persona: [
    ' Elena, 29 · Staff Product Designer · Runs 3 async critiques/wk across timezones.',
    ' Marcus, 34 · Design Systems Lead · Audits AA contrast & 8pt spacing daily.',
    ' Priya, 26 · Founding Engineer · Needs unambiguous flow states & copy specs.',
  ],
};

const EASING_PRESETS = [
  { name: 'Snappy Out', bezier: 'cubic-bezier(0.16, 1, 0.3, 1)', pts: [0.16, 1, 0.3, 1] },
  { name: 'Silk InOut', bezier: 'cubic-bezier(0.65, 0, 0.35, 1)', pts: [0.65, 0, 0.35, 1] },
  { name: 'Overshoot', bezier: 'cubic-bezier(0.34, 1.56, 0.64, 1)', pts: [0.34, 1.35, 0.64, 1] },
  { name: 'Crisp Fast', bezier: 'cubic-bezier(0.2, 0, 0, 1)', pts: [0.2, 0, 0, 1] },
];

export const DesignerWidgetCard: React.FC<DesignerWidgetCardProps> = ({
  element,
  darkMode,
  activeProviderId,
  aiVault,
  authSession,
  onChangeActiveProvider,
  onUpdateProviderConfig,
  onOpenAIModal,
  onUpdateData,
  onLiveUpdateData,
  onSelectColor,
  onSpawnStickyCluster,
  onSpawnArtboardFrame,
}) => {
  const { id, widgetKind, data, color } = element;
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [newOptionText, setNewOptionText] = useState('');
  const [newOwnerText, setNewOwnerText] = useState('');
  const [newCardAnswer, setNewCardAnswer] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [easingReplayKey, setEasingReplayKey] = useState(0);
  const copyTimerRef = useRef<number | null>(null);
  const remainingRef = useRef<number>(Number(data.remainingSec) || 0);
  remainingRef.current = Number(data.remainingSec) || 0;
  const liveUpdateRef = useRef(onLiveUpdateData || onUpdateData);
  liveUpdateRef.current = onLiveUpdateData || onUpdateData;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const copyToClipboard = (val: string) => {
    if (!navigator.clipboard?.writeText) return;
    navigator.clipboard
      .writeText(val)
      .then(() => {
        setCopiedText(val);
        if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = window.setTimeout(() => setCopiedText(null), 1400);
      })
      .catch(() => {});
  };

  // Timer tick for pomodoro-timer and meeting-agenda widgets (live mutate only, never floods undo!)
  useEffect(() => {
    if (
      element.locked ||
      (widgetKind !== 'pomodoro-timer' && widgetKind !== 'meeting-agenda') ||
      !data.running
    ) {
      return;
    }
    const interval = window.setInterval(() => {
      const next = Math.max(0, remainingRef.current - 1);
      remainingRef.current = next;
      liveUpdateRef.current(id, {
        remainingSec: next,
        running: next > 0,
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [widgetKind, data.running, id, element.locked]);

  const stopProp = (e: React.PointerEvent | React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
  };

  const surfaceCls = darkMode
    ? 'bg-zinc-900/95 text-zinc-100 border-zinc-700/80'
    : 'bg-white/95 text-zinc-900 border-zinc-200/90';
  const mutedCls = darkMode ? 'text-zinc-400' : 'text-zinc-500';
  const subSurfaceCls = darkMode ? 'bg-zinc-800/80 border-zinc-700' : 'bg-zinc-50 border-zinc-200';

  return (
    <div
      className={`w-full h-full rounded-2xl border flex flex-col overflow-hidden backdrop-blur-md transition-colors ${surfaceCls}`}
      style={{ borderTopWidth: 3, borderTopColor: color }}
    >
      {/* Header drag bar */}
      <div className="px-3.5 py-2.5 flex items-center justify-between border-b border-inherit select-none cursor-grab active:cursor-grabbing">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: color }}
          />
          <span className="text-xs font-semibold tracking-tight truncate">
            {widgetKind === 'contrast-checker' && 'WCAG Contrast Lab'}
            {widgetKind === 'palette-generator' && 'Color Harmony Studio'}
            {widgetKind === 'type-scale' && 'Modular Type Scale'}
            {widgetKind === 'spacing-tokens' && 'Spatial 4/8pt Grid'}
            {widgetKind === 'pomodoro-timer' && 'Critique & Sprint Timer'}
            {widgetKind === 'dot-voting' && 'Team Dot Voting Poll'}
            {widgetKind === 'aspect-ratio' && 'Artboard & Ratio Sizer'}
            {widgetKind === 'easing-preview' && 'Motion & Bezier Lab'}
            {widgetKind === 'microcopy-gen' && 'UX Microcopy Deck'}
            {widgetKind === 'ai-codesigner' && 'AI Co-Designer'}
            {widgetKind === 'device-artboards' && 'Device Artboard Spawner'}
            {widgetKind === 'design-critique' && 'Design Critique Scorecard'}
            {widgetKind === 'lesson-flashcard' && 'Interactive Flashcards'}
            {widgetKind === 'lesson-objectives' && 'Lesson Objectives & Rubric'}
            {widgetKind === 'meeting-agenda' && 'Meeting Agenda & Timeboxer'}
            {widgetKind === 'action-items' && 'Action Items & Owners'}
            {widgetKind === 'confidence-meter' && 'Confidence & Fist-of-Five'}
            {widgetKind === 'math-formula' && 'Math & Equation Renderer'}
          </span>
        </div>
        <span className={`text-[10px] font-mono uppercase tracking-wider ${mutedCls}`}>
          Widget
        </span>
      </div>

      {/* Interactive body */}
      <div
        className={`flex-1 p-3.5 flex flex-col justify-between gap-2.5 overflow-y-auto text-xs cursor-default ${
          element.locked ? 'pointer-events-none opacity-65' : ''
        }`}
        onPointerDown={stopProp}
        onDoubleClick={stopProp}
      >
        {/* 1. WCAG Contrast Checker */}
        {widgetKind === 'contrast-checker' && (() => {
          const fg = data.fg || '#18181b';
          const bg = data.bg || '#fde047';
          const ratio = getContrastRatio(fg, bg);
          const passAA = ratio >= 4.5;
          const passAAA = ratio >= 7.0;
          const passLarge = ratio >= 3.0;
          return (
            <>
              <div
                className="rounded-xl p-3 flex items-center justify-between border border-black/10 transition-colors"
                style={{ backgroundColor: bg, color: fg }}
              >
                <div>
                  <div className="text-sm font-bold leading-tight">Aa Studio Legibility</div>
                  <div className="text-[11px] opacity-85">The quick brown fox jumps</div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-mono font-bold">{ratio}:1</div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    passAA ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'
                  }`}
                >
                  AA {passAA ? 'PASS' : 'FAIL'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    passAAA ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'
                  }`}
                >
                  AAA {passAAA ? 'PASS' : 'FAIL'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    passLarge ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'
                  }`}
                >
                  Large {passLarge ? 'PASS' : 'FAIL'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <label className={`flex-1 flex items-center gap-1.5 px-2 py-1.5 rounded-lg border ${subSurfaceCls}`}>
                  <AccessibleInput
                    srOnlyLabel="Foreground color"
                    type="color"
                    value={fg}
                    onChange={(e) => onUpdateData(id, { fg: e.target.value })}
                    className="w-4 h-4 rounded cursor-pointer border-0 bg-transparent"
                  />
                  <span className="font-mono text-[11px] uppercase">{fg}</span>
                </label>
                <IconButton
                  label="Swap Foreground & Background"
                  onClick={() => onUpdateData(id, { fg: bg, bg: fg })}
                  className={`p-1.5 rounded-lg border hover:opacity-80 ${subSurfaceCls}`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                </IconButton>
                <label className={`flex-1 flex items-center gap-1.5 px-2 py-1.5 rounded-lg border ${subSurfaceCls}`}>
                  <AccessibleInput
                    srOnlyLabel="Background color"
                    type="color"
                    value={bg}
                    onChange={(e) => onUpdateData(id, { bg: e.target.value })}
                    className="w-4 h-4 rounded cursor-pointer border-0 bg-transparent"
                  />
                  <span className="font-mono text-[11px] uppercase">{bg}</span>
                </label>
              </div>
            </>
          );
        })()}

        {/* 2. Palette Generator */}
        {widgetKind === 'palette-generator' && (() => {
          const seed = data.seed || '#6366f1';
          const mode = data.mode || 'analogous';
          const swatches = generateHarmonyPalette(seed, mode);
          return (
            <>
              <div className="flex items-center gap-1.5">
                <AccessibleInput
                  srOnlyLabel="Seed color"
                  type="color"
                  value={seed}
                  onChange={(e) => onUpdateData(id, { seed: e.target.value })}
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent shrink-0"
                />
                <AccessibleSelect
                  srOnlyLabel="Color harmony mode"
                  value={mode}
                  onChange={(e) => onUpdateData(id, { mode: e.target.value })}
                  className={`flex-1 px-2 py-1 rounded-lg border text-[11px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${subSurfaceCls}`}
                >
                  <option value="analogous">Analogous</option>
                  <option value="complementary">Complementary</option>
                  <option value="triadic">Triadic</option>
                  <option value="monochromatic">Monochromatic</option>
                  <option value="pastel">Pastel Studio</option>
                </AccessibleSelect>
                <IconButton
                  label="Randomize Seed"
                  onClick={() => {
                    const rand = `#${Math.floor(Math.random() * 0xffffff)
                      .toString(16)
                      .padStart(6, '0')}`;
                    onUpdateData(id, { seed: rand });
                  }}
                  className={`p-1.5 rounded-lg border hover:opacity-80 ${subSurfaceCls}`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </IconButton>
              </div>

              <div className="grid grid-cols-5 gap-1.5 flex-1 min-h-[92px]">
                {swatches.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => {
                      onSelectColor(hex);
                      copyToClipboard(hex);
                    }}
                    className="group relative rounded-xl flex flex-col justify-end p-1.5 border border-black/10 transition-transform hover:scale-[1.04]"
                    style={{ backgroundColor: hex }}
                    title={`Use & Copy ${hex}`}
                  >
                    <span className="text-[9px] font-mono bg-black/55 text-white px-1 py-0.5 rounded truncate w-full text-center">
                      {copiedText === hex ? 'Copied' : hex.toUpperCase()}
                    </span>
                  </button>
                ))}
              </div>
              <div className={`text-[10px] ${mutedCls} flex justify-between`}>
                <span>Click any swatch to set active brush/shape color</span>
              </div>
            </>
          );
        })()}

        {/* 3. Modular Type Scale */}
        {widgetKind === 'type-scale' && (() => {
          const base = Number(data.basePx) || 16;
          const ratio = Number(data.ratio) || 1.25;
          const steps = [
            { label: 'H1', pow: 3 },
            { label: 'H2', pow: 2 },
            { label: 'H3', pow: 1 },
            { label: 'Body', pow: 0 },
            { label: 'Small', pow: -1 },
          ];
          return (
            <>
              <div className="flex items-center gap-2">
                <label className={`flex items-center gap-1 px-2 py-1 rounded-lg border ${subSurfaceCls}`}>
                  <span className={mutedCls}>Base</span>
                  <AccessibleInput
                    srOnlyLabel="Base font size in pixels"
                    type="number"
                    min={12}
                    max={24}
                    value={base}
                    onChange={(e) => onUpdateData(id, { basePx: Number(e.target.value) || 16 })}
                    className="w-10 font-mono text-right bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)]"
                  />
                  <span className={mutedCls}>px</span>
                </label>
                <AccessibleSelect
                  srOnlyLabel="Type scale ratio"
                  value={String(ratio)}
                  onChange={(e) => onUpdateData(id, { ratio: Number(e.target.value) })}
                  className={`flex-1 px-2 py-1 rounded-lg border text-[11px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${subSurfaceCls}`}
                >
                  <option value="1.125">1.125 · Major 2nd</option>
                  <option value="1.2">1.200 · Minor 3rd</option>
                  <option value="1.25">1.250 · Major 3rd</option>
                  <option value="1.333">1.333 · Perfect 4th</option>
                  <option value="1.618">1.618 · Golden Ratio</option>
                </AccessibleSelect>
              </div>
              <div className="space-y-1">
                {steps.map((st) => {
                  const px = Math.round(base * Math.pow(ratio, st.pow) * 10) / 10;
                  const rem = (px / 16).toFixed(2);
                  return (
                    <div
                      key={st.label}
                      onClick={() => copyToClipboard(`${px}px`)}
                      className={`flex items-center justify-between px-2 py-1 rounded-lg cursor-pointer hover:bg-indigo-500/10 transition-colors`}
                    >
                      <span className="font-semibold w-11 text-[11px]">{st.label}</span>
                      <span
                        className="truncate flex-1 font-medium"
                        style={{ fontSize: `${Math.min(22, Math.max(10, px * 0.72))}px` }}
                      >
                        Atelier Studio
                      </span>
                      <span className={`font-mono text-[10px] ${mutedCls}`}>
                        {copiedText === `${px}px` ? 'Copied!' : `${px}px · ${rem}rem`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          );
        })()}

        {/* 4. Spatial 4/8pt Grid */}
        {widgetKind === 'spacing-tokens' && (() => {
          const unit = Number(data.unit) || 8;
          const showRem = Boolean(data.showRem);
          const multipliers = [
            { token: 'xs', m: 0.5 },
            { token: 'sm', m: 1 },
            { token: 'md', m: 2 },
            { token: 'lg', m: 3 },
            { token: 'xl', m: 4 },
            { token: '2xl', m: 6 },
          ];
          return (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className={`inline-flex rounded-lg p-0.5 border ${subSurfaceCls}`}>
                  {[4, 8].map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => onUpdateData(id, { unit: u })}
                      className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium transition ${
                        unit === u ? 'bg-indigo-500 text-white' : ''
                      }`}
                    >
                      {u}pt Base
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateData(id, { showRem: !showRem })}
                  className={`px-2 py-1 rounded-lg border text-[10px] font-mono ${subSurfaceCls}`}
                >
                  {showRem ? 'REM' : 'PX'}
                </button>
              </div>
              <div className="space-y-1.5">
                {multipliers.map(({ token, m }) => {
                  const px = unit * m;
                  const label = showRem ? `${(px / 16).toFixed(2)}rem` : `${px}px`;
                  return (
                    <div
                      key={token}
                      onClick={() => copyToClipboard(label)}
                      className="flex items-center gap-2 cursor-pointer group"
                    >
                      <span className="w-8 font-mono text-[10px] font-semibold uppercase">
                        {token}
                      </span>
                      <div className="flex-1 h-3 rounded-full bg-indigo-500/10 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.min(100, (px / 48) * 100)}%`,
                            backgroundColor: color,
                          }}
                        />
                      </div>
                      <span className={`w-14 text-right font-mono text-[10px] ${mutedCls}`}>
                        {copiedText === label ? 'Copied' : label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          );
        })()}

        {/* 5. Critique & Sprint Timer */}
        {widgetKind === 'pomodoro-timer' && (() => {
          const duration = Math.max(1, Number(data.durationSec) || 1500);
          const rawRem = Number(data.remainingSec ?? duration);
          const remaining = Number.isFinite(rawRem) ? Math.max(0, Math.floor(rawRem)) : duration;
          const running = Boolean(data.running);
          const mins = String(Math.floor(remaining / 60)).padStart(2, '0');
          const secs = String(remaining % 60).padStart(2, '0');
          const pct = Math.max(0, Math.min(100, ((duration - remaining) / duration) * 100));
          return (
            <>
              <div className="flex items-center justify-center gap-1">
                {[
                  { label: 'Focus 25m', sec: 1500 },
                  { label: 'Critique 10m', sec: 600 },
                  { label: 'Break 5m', sec: 300 },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() =>
                      onUpdateData(id, {
                        durationSec: p.sec,
                        remainingSec: p.sec,
                        running: false,
                        presetLabel: p.label,
                      })
                    }
                    className={`px-2 py-0.5 rounded-md text-[10px] font-medium border transition ${
                      data.presetLabel === p.label
                        ? 'bg-orange-500 text-white border-orange-500'
                        : subSurfaceCls
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between px-2 py-2">
                <div>
                  <div className="text-3xl font-mono font-bold tracking-tight">
                    {mins}:{secs}
                  </div>
                  <div className={`text-[10px] ${mutedCls}`}>
                    {running ? 'Live session timer syncing' : 'Paused · Ready for team'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <IconButton
                    label={running ? 'Pause sprint timer' : 'Start sprint timer'}
                    pressed={running}
                    onClick={() => onUpdateData(id, { running: !running })}
                    className="p-2.5 rounded-xl text-white shadow-sm transition hover:opacity-90"
                    style={{ backgroundColor: color }}
                  >
                    {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </IconButton>
                  <IconButton
                    label="Reset sprint timer"
                    onClick={() =>
                      onUpdateData(id, { remainingSec: duration, running: false })
                    }
                    className={`p-2.5 rounded-xl border ${subSurfaceCls}`}
                  >
                    <RotateCcw className="w-4 h-4" />
                  </IconButton>
                </div>
              </div>

              <div className="w-full h-2 rounded-full bg-zinc-500/15 overflow-hidden">
                <div
                  className="h-full transition-all duration-500"
                  style={{ width: `${pct}%`, backgroundColor: color }}
                />
              </div>
            </>
          );
        })()}

        {/* 6. Team Dot Voting Poll */}
        {widgetKind === 'dot-voting' && (() => {
          const options: VoteOption[] = Array.isArray(data.options) ? data.options : [];
          const totalVotes = Math.max(
            1,
            options.reduce((sum, o) => sum + (o.votes || 0), 0)
          );
          return (
            <>
              <AccessibleInput
                srOnlyLabel="Poll question"
                type="text"
                value={data.question || ''}
                onChange={(e) => onUpdateData(id, { question: e.target.value })}
                placeholder="Poll question..."
                className="font-semibold text-xs bg-transparent border-b border-transparent focus:border-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] pb-0.5"
              />
              <div className="space-y-1.5 max-h-[125px] overflow-y-auto pr-0.5">
                {options.map((opt) => {
                  const pct = Math.round(((opt.votes || 0) / totalVotes) * 100);
                  return (
                    <div
                      key={opt.id}
                      className={`relative rounded-lg border px-2.5 py-1.5 overflow-hidden ${subSurfaceCls}`}
                    >
                      <div
                        className="absolute inset-y-0 left-0 opacity-15 transition-all"
                        style={{ width: `${pct}%`, backgroundColor: color }}
                      />
                      <div className="relative flex items-center justify-between gap-2">
                        <span className="truncate font-medium text-[11px]">{opt.label}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = options.map((o) =>
                              o.id === opt.id ? { ...o, votes: (o.votes || 0) + 1 } : o
                            );
                            onUpdateData(id, { options: updated });
                          }}
                          className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25 shrink-0 flex items-center gap-1"
                        >
                          <Vote className="w-3 h-3" /> {opt.votes}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center gap-1.5">
                <AccessibleInput
                  srOnlyLabel="New poll option"
                  type="text"
                  value={newOptionText}
                  onChange={(e) => setNewOptionText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newOptionText.trim()) {
                      onUpdateData(id, {
                        options: [
                          ...options,
                          {
                            id: `opt-${Date.now()}`,
                            label: newOptionText.trim(),
                            votes: 1,
                          },
                        ],
                      });
                      setNewOptionText('');
                    }
                  }}
                  placeholder="Add option..."
                  className={`flex-1 px-2 py-1 rounded-lg border text-[11px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${subSurfaceCls}`}
                />
                <IconButton
                  label="Add poll option"
                  onClick={() => {
                    if (!newOptionText.trim()) return;
                    onUpdateData(id, {
                      options: [
                        ...options,
                        { id: `opt-${Date.now()}`, label: newOptionText.trim(), votes: 1 },
                      ],
                    });
                    setNewOptionText('');
                  }}
                  className={`p-1.5 rounded-lg border ${subSurfaceCls}`}
                >
                  <Plus className="w-3.5 h-3.5" />
                </IconButton>
              </div>
            </>
          );
        })()}

        {/* 7. Aspect Ratio & Frame Sizer */}
        {widgetKind === 'aspect-ratio' && (() => {
          const ratios: Record<string, number> = {
            '16:9': 16 / 9,
            '4:3': 4 / 3,
            '1:1': 1,
            '9:16': 9 / 16,
          };
          const preset = data.preset || '16:9';
          const w = Number(data.w) || 1280;
          const h = Number(data.h) || 720;
          const r = ratios[preset] || 16 / 9;

          return (
            <>
              <div className="grid grid-cols-4 gap-1">
                {Object.keys(ratios).map((rp) => (
                  <button
                    key={rp}
                    type="button"
                    onClick={() => {
                      const nextRatio = ratios[rp];
                      onUpdateData(id, { preset: rp, h: Math.round(w / nextRatio) });
                    }}
                    className={`py-1 rounded-lg text-[11px] font-mono border transition ${
                      preset === rp ? 'bg-sky-500 text-white border-sky-500' : subSurfaceCls
                    }`}
                  >
                    {rp}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <label className={`flex-1 flex items-center justify-between px-2 py-1.5 rounded-lg border ${subSurfaceCls}`}>
                  <span className={mutedCls}>W</span>
                  <AccessibleInput
                    srOnlyLabel="Frame width"
                    type="number"
                    value={w}
                    onChange={(e) => {
                      const nw = Math.max(64, Number(e.target.value) || 320);
                      onUpdateData(id, { w: nw, h: Math.round(nw / r) });
                    }}
                    className="w-16 font-mono text-right bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)]"
                  />
                </label>
                <span className={mutedCls}>×</span>
                <label className={`flex-1 flex items-center justify-between px-2 py-1.5 rounded-lg border ${subSurfaceCls}`}>
                  <span className={mutedCls}>H</span>
                  <AccessibleInput
                    srOnlyLabel="Frame height"
                    type="number"
                    value={h}
                    onChange={(e) => {
                      const nh = Math.max(64, Number(e.target.value) || 320);
                      onUpdateData(id, { h: nh, w: Math.round(nh * r) });
                    }}
                    className="w-16 font-mono text-right bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)]"
                  />
                </label>
              </div>

              <button
                type="button"
                onClick={() =>
                  onSpawnArtboardFrame(
                    Math.min(640, Math.round(w * 0.35)),
                    Math.min(520, Math.round(h * 0.35)),
                    `${preset} Frame · ${w}×${h}`,
                    element.x + element.width + 40,
                    element.y
                  )
                }
                className="w-full py-2 rounded-xl text-white font-medium text-[11px] flex items-center justify-center gap-1.5 shadow-sm hover:opacity-95 transition"
                style={{ backgroundColor: color }}
              >
                <Frame className="w-3.5 h-3.5" /> Spawn {preset} Frame on Canvas
              </button>
            </>
          );
        })()}

        {/* 8. Motion & Bezier Lab */}
        {widgetKind === 'easing-preview' && (() => {
          const bezier = data.bezier || 'cubic-bezier(0.16, 1, 0.3, 1)';
          const pts: number[] = Array.isArray(data.points) ? data.points : [0.16, 1, 0.3, 1];
          return (
            <>
              <div className="grid grid-cols-2 gap-1">
                {EASING_PRESETS.map((ep) => (
                  <button
                    key={ep.name}
                    type="button"
                    onClick={() => {
                      onUpdateData(id, {
                        preset: ep.name,
                        bezier: ep.bezier,
                        points: ep.pts,
                      });
                      setEasingReplayKey((k) => k + 1);
                    }}
                    className={`py-1 px-2 rounded-lg text-[10px] font-medium border truncate ${
                      data.preset === ep.name
                        ? 'bg-rose-500 text-white border-rose-500'
                        : subSurfaceCls
                    }`}
                  >
                    {ep.name}
                  </button>
                ))}
              </div>

              <div className={`rounded-xl border p-2.5 flex items-center gap-3 ${subSurfaceCls}`}>
                <svg viewBox="0 0 60 60" className="w-12 h-12 shrink-0 overflow-visible">
                  <line x1="6" y1="54" x2="54" y2="6" stroke="currentColor" strokeOpacity="0.18" strokeDasharray="2 2" />
                  <path
                    d={`M 6 54 C ${6 + pts[0] * 48} ${54 - pts[1] * 48}, ${6 + pts[2] * 48} ${54 - pts[3] * 48}, 54 6`}
                    fill="none"
                    stroke={color}
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                </svg>
                <div className="flex-1 space-y-2">
                  <div
                    className="w-full h-3 rounded-full bg-zinc-500/15 p-0.5 overflow-hidden cursor-pointer"
                    onClick={() => setEasingReplayKey((k) => k + 1)}
                    title="Click to replay curve"
                  >
                    <div
                      key={easingReplayKey}
                      className="w-2 h-2 rounded-full animate-[atelierSlide_1.5s_infinite_alternate]"
                      style={{
                        backgroundColor: color,
                        animationTimingFunction: bezier,
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(bezier)}
                    className="flex items-center gap-1 text-[10px] font-mono hover:underline"
                  >
                    {copiedText === bezier ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-500" /> Copied CSS
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> {bezier}
                      </>
                    )}
                  </button>
                </div>
              </div>
            </>
          );
        })()}

        {/* 9. UX Microcopy Deck */}
        {widgetKind === 'microcopy-gen' && (() => {
          const cat = data.category || 'cta';
          const text = data.currentText || MICROCOPY_BANK.cta[0];
          return (
            <>
              <div className="flex items-center gap-1">
                {(['cta', 'headline', 'empty', 'persona'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      const bank = MICROCOPY_BANK[c];
                      onUpdateData(id, { category: c, currentText: bank[0] });
                    }}
                    className={`flex-1 py-1 rounded-lg text-[10px] font-semibold uppercase border ${
                      cat === c ? 'bg-amber-500 text-white border-amber-500' : subSurfaceCls
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>

              <div className={`flex-1 rounded-xl border p-2.5 text-[11px] leading-relaxed ${subSurfaceCls}`}>
                “{text}”
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const bank = MICROCOPY_BANK[cat] || MICROCOPY_BANK.cta;
                    const idx = (bank.indexOf(text) + 1) % bank.length;
                    onUpdateData(id, { currentText: bank[idx] });
                  }}
                  className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-medium flex items-center gap-1 ${subSurfaceCls}`}
                >
                  <RefreshCw className="w-3 h-3" /> Shuffle
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSpawnStickyCluster([text], element.x + element.width + 32, element.y, '#fde047')
                  }
                  className="flex-1 py-1.5 rounded-xl text-white font-medium text-[11px] flex items-center justify-center gap-1 shadow-sm"
                  style={{ backgroundColor: color }}
                >
                  <StickyNote className="w-3.5 h-3.5" /> Drop as Sticky
                </button>
              </div>
            </>
          );
        })()}

        {/* 10. AI Co-Designer Prompt Widget */}
        {widgetKind === 'ai-codesigner' && (() => {
          const prompt = data.prompt || '';
          const activeDef = AI_PROVIDERS.find((p) => p.id === activeProviderId) || AI_PROVIDERS[0];
          const chosenModel = aiVault[activeDef.id]?.model || activeDef.defaultModel;
          const hasKey = Boolean(authSession) || isProviderReady(activeDef.id, aiVault);

          return (
            <>
              <div className="flex items-center gap-1">
                <AccessibleSelect
                  srOnlyLabel="Widget AI Provider"
                  value={activeDef.id}
                  onChange={(e) => onChangeActiveProvider(e.target.value as AIProviderId)}
                  className={`flex-1 min-w-0 px-1.5 py-1 rounded-lg border text-[10px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${subSurfaceCls}`}
                >
                  {AI_PROVIDERS.map((p, idx) => {
                    const configured = isProviderReady(p.id, aiVault) || Boolean(authSession);
                    return (
                      <option key={p.id} value={p.id}>
                        {configured ? '● ' : '○ '}
                        {idx + 1}. {p.name}
                      </option>
                    );
                  })}
                </AccessibleSelect>
                <AccessibleSelect
                  srOnlyLabel="Widget AI Model"
                  value={
                    activeDef.models.includes(chosenModel)
                      ? chosenModel
                      : activeDef.defaultModel
                  }
                  onChange={(e) =>
                    onUpdateProviderConfig?.(activeDef.id, { model: e.target.value })
                  }
                  className={`w-28 px-1.5 py-1 rounded-lg border text-[10px] font-mono focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] truncate ${subSurfaceCls}`}
                >
                  {activeDef.models.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </AccessibleSelect>
                <button
                  type="button"
                  onClick={onOpenAIModal}
                  className={`px-1.5 py-1 rounded-lg border text-[10px] font-semibold shrink-0 ${
                    hasKey
                      ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                      : subSurfaceCls
                  }`}
                >
                  {authSession ? 'Signed' : hasKey ? 'Ready' : 'Keys'}
                </button>
              </div>

              <AccessibleTextarea
                srOnlyLabel="AI co-designer prompt"
                rows={2}
                value={prompt}
                onChange={(e) => onUpdateData(id, { prompt: e.target.value })}
                placeholder="Describe UX challenge, flow, or brainstorm prompt..."
                className={`w-full rounded-xl border p-2 text-[11px] resize-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] focus:ring-1 focus:ring-indigo-500 ${subSurfaceCls}`}
              />

              <div className="flex items-center justify-between gap-2">
                <span className={`text-[10px] truncate flex-1 ${mutedCls}`}>
                  {data.lastStatus || `${activeDef.name} · ${chosenModel}`}
                </span>
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={async () => {
                    setAiLoading(true);
                    try {
                      const res = await generateDesignStickies(
                        prompt,
                        activeDef.id,
                        aiVault,
                        authSession,
                        chosenModel
                      );
                      onSpawnStickyCluster(
                        res.notes,
                        element.x + element.width + 36,
                        element.y,
                        '#c4b5fd'
                      );
                      onUpdateData(id, {
                        lastStatus: `Spawned ${res.notes.length} stickies via ${res.providerName}`,
                      });
                    } catch {
                      onUpdateData(id, {
                        lastStatus: 'AI request failed — check provider key or retry',
                      });
                    } finally {
                      setAiLoading(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl text-white font-semibold text-[11px] flex items-center gap-1.5 shadow-sm disabled:opacity-50 shrink-0"
                  style={{ backgroundColor: color }}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {aiLoading ? 'Thinking...' : 'Generate Stickies'}
                </button>
              </div>
            </>
          );
        })()}

        {/* 11. Design: Device Artboard Spawner */}
        {widgetKind === 'device-artboards' && (
          <div className="space-y-2">
            <div className={`text-[11px] ${mutedCls}`}>
              Spawn pixel-accurate Section Frames onto the canvas:
            </div>
            <div className="space-y-1.5">
              {DEVICE_ARTBOARD_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onSpawnArtboardFrame(
                      preset.width,
                      preset.height,
                      `${preset.label} (${preset.width}×${preset.height})`,
                      element.x + element.width + 44,
                      element.y
                    );
                    onUpdateData(id, { lastSpawned: preset.label });
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-xl border flex items-center justify-between transition hover:border-indigo-500 ${subSurfaceCls}`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Frame className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                    <span className="font-semibold text-[11px] truncate">{preset.label}</span>
                  </div>
                  <span className="text-[10px] font-mono opacity-65 shrink-0">
                    {preset.width}×{preset.height}
                  </span>
                </button>
              ))}
            </div>
            {data.lastSpawned && (
              <div className="text-[10px] text-emerald-500 font-medium">
                Spawned {data.lastSpawned} frame
              </div>
            )}
          </div>
        )}

        {/* 12. Design: Design Critique Scorecard */}
        {widgetKind === 'design-critique' && (() => {
          const scores: Record<string, number> = data.scores || {
            Clarity: 4,
            Hierarchy: 4,
            Contrast: 5,
            Consistency: 4,
          };
          const entries = Object.entries(scores);
          const avg =
            entries.length > 0
              ? (entries.reduce((s, [, v]) => s + Number(v || 0), 0) / entries.length).toFixed(1)
              : '0.0';
          return (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-xs">{data.title || 'UI Review Scorecard'}</span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-fuchsia-500/15 text-fuchsia-500">
                  {avg} / 5.0
                </span>
              </div>
              <div className="space-y-1.5">
                {entries.map(([metric, val]) => (
                  <div key={metric} className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium w-24 truncate">{metric}</span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() =>
                            onUpdateData(id, { scores: { ...scores, [metric]: n } })
                          }
                          className={`w-6 h-5 rounded-md text-[10px] font-mono font-bold transition ${
                            n <= val
                              ? 'bg-fuchsia-600 text-white'
                              : darkMode
                              ? 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                              : 'bg-zinc-100 text-zinc-500 hover:bg-zinc-200'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  onSpawnStickyCluster(
                    entries.map(([m, v]) => `Critique · ${m}: ${v}/5`),
                    element.x + element.width + 36,
                    element.y,
                    '#f5d0fe'
                  )
                }
                className="w-full py-1.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1.5"
              >
                <StickyNote className="w-3.5 h-3.5" /> Drop Critique Stickies
              </button>
            </div>
          );
        })()}

        {/* 13. Lesson: Interactive Flashcards */}
        {widgetKind === 'lesson-flashcard' && (() => {
          const savedCards: { id: string; q: string; a: string; mastered?: boolean }[] =
            Array.isArray(data.cards) ? data.cards : [];
          const hasSavedCards = savedCards.length > 0;
          const cards = hasSavedCards
            ? savedCards
            : [{ id: 'fc-0', q: 'Add your first study question below', a: 'Reveal answer here' }];
          const idx = Math.max(0, Math.min(cards.length - 1, Number(data.index) || 0));
          const card = cards[idx];
          const flipped = Boolean(data.flipped);
          const masteredCount = cards.filter((c) => c.mastered).length;
          return (
            <div className="space-y-2 flex flex-col h-full justify-between">
              <div className="flex items-center justify-between text-[10px] font-mono">
                <span className={mutedCls}>
                  Card {idx + 1}/{cards.length}
                </span>
                <span className="text-emerald-500 font-semibold">
                  {masteredCount}/{cards.length} Mastered
                </span>
              </div>

              <button
                type="button"
                onClick={() => onUpdateData(id, { flipped: !flipped })}
                className={`flex-1 min-h-[82px] p-3 rounded-xl border text-left transition flex flex-col justify-between ${
                  flipped
                    ? 'bg-teal-500/12 border-teal-500/40'
                    : subSurfaceCls
                }`}
              >
                <span className="text-[9px] font-mono uppercase tracking-wider opacity-60">
                  {flipped ? 'Answer · click to hide' : 'Question · click to reveal'}
                </span>
                <span className="text-xs font-semibold leading-snug mt-1">
                  {flipped ? card.a : card.q}
                </span>
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateData(id, {
                      index: (idx - 1 + cards.length) % cards.length,
                      flipped: false,
                    })
                  }
                  className={`px-2 py-1 rounded-lg border text-[10px] font-semibold ${subSurfaceCls}`}
                >
                  Prev
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateData(id, {
                      cards: cards.map((c, i) =>
                        i === idx ? { ...c, mastered: !c.mastered } : c
                      ),
                    })
                  }
                  className={`flex-1 py-1 rounded-lg text-[10px] font-semibold border transition ${
                    card.mastered
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-500'
                      : subSurfaceCls
                  }`}
                >
                  {card.mastered ? '✓ Mastered' : 'Mark Mastered'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateData(id, {
                      index: (idx + 1) % cards.length,
                      flipped: false,
                    })
                  }
                  className={`px-2 py-1 rounded-lg border text-[10px] font-semibold ${subSurfaceCls}`}
                >
                  Next
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = newOptionText.trim();
                  const a = newCardAnswer.trim();
                  if (!q || !a) return;
                  const nextCards = [
                    ...savedCards,
                    { id: `fc-${Date.now()}`, q, a, mastered: false },
                  ];
                  onUpdateData(id, { cards: nextCards, index: nextCards.length - 1, flipped: false });
                  setNewOptionText('');
                  setNewCardAnswer('');
                }}
                className="flex items-center gap-1"
              >
                <AccessibleInput
                  srOnlyLabel="Flashcard question"
                  type="text"
                  value={newOptionText}
                  onChange={(e) => setNewOptionText(e.target.value)}
                  placeholder="Question..."
                  className={`flex-1 min-w-0 px-2 py-1 rounded-lg border text-[10px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${subSurfaceCls}`}
                />
                <AccessibleInput
                  srOnlyLabel="Flashcard answer"
                  type="text"
                  value={newCardAnswer}
                  onChange={(e) => setNewCardAnswer(e.target.value)}
                  placeholder="Answer..."
                  className={`flex-1 min-w-0 px-2 py-1 rounded-lg border text-[10px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${subSurfaceCls}`}
                />
                <IconButton
                  type="submit"
                  label="Add Flashcard"
                  className="p-1.5 rounded-lg bg-teal-600 text-white hover:bg-teal-500 shrink-0"
                >
                  <Plus className="w-3 h-3" />
                </IconButton>
              </form>
            </div>
          );
        })()}

        {/* 14. Lesson: Objectives & Rubric Checklist */}
        {widgetKind === 'lesson-objectives' && (() => {
          const items: { id: string; text: string; done: boolean }[] = Array.isArray(data.items)
            ? data.items
            : [];
          const doneCount = items.filter((i) => i.done).length;
          const pct = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0;
          return (
            <div className="space-y-2 flex flex-col h-full justify-between">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <AccessibleInput
                    srOnlyLabel="Lesson objectives title"
                    type="text"
                    value={data.lessonTitle ?? 'Lesson Objectives'}
                    onChange={(e) => onUpdateData(id, { lessonTitle: e.target.value })}
                    className="bg-transparent font-semibold text-xs focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] flex-1 min-w-0"
                  />
                  <span className="text-[10px] font-mono font-bold text-emerald-500 shrink-0">
                    {pct}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-zinc-500/20 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1 flex-1 overflow-y-auto max-h-28">
                {items.map((item) => (
                  <label
                    key={item.id}
                    className="flex items-center gap-2 text-[11px] cursor-pointer py-0.5"
                  >
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() =>
                        onUpdateData(id, {
                          items: items.map((x) =>
                            x.id === item.id ? { ...x, done: !x.done } : x
                          ),
                        })
                      }
                      className="accent-emerald-600 shrink-0"
                    />
                    <span className={item.done ? 'line-through opacity-55' : ''}>{item.text}</span>
                  </label>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const txt = newOptionText.trim();
                  if (!txt) return;
                  onUpdateData(id, {
                    items: [...items, { id: `lo-${Date.now()}`, text: txt, done: false }],
                  });
                  setNewOptionText('');
                }}
                className="flex items-center gap-1"
              >
                <AccessibleInput
                  srOnlyLabel="Add learning goal"
                  type="text"
                  value={newOptionText}
                  onChange={(e) => setNewOptionText(e.target.value)}
                  placeholder="Add learning goal..."
                  className={`flex-1 px-2 py-1 rounded-lg border text-[11px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${subSurfaceCls}`}
                />
                <IconButton
                  type="submit"
                  label="Add learning goal"
                  className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500"
                >
                  <Plus className="w-3 h-3" />
                </IconButton>
              </form>
            </div>
          );
        })()}

        {/* 15. Meeting: Agenda & Timeboxer */}
        {widgetKind === 'meeting-agenda' && (() => {
          const items: { id: string; title: string; minutes: number; done: boolean }[] =
            Array.isArray(data.items) ? data.items : [];
          const activeIndex = Math.max(0, Math.min(items.length - 1, Number(data.activeIndex) || 0));
          const rem = Math.max(0, Number(data.remainingSec) || 0);
          const mm = String(Math.floor(rem / 60)).padStart(2, '0');
          const ss = String(rem % 60).padStart(2, '0');
          return (
            <div className="space-y-2 flex flex-col h-full justify-between">
              <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-orange-500/12 border border-orange-500/30">
                <div className="min-w-0">
                  <div className="text-[9px] font-mono uppercase text-orange-500">Active Topic</div>
                  <div className="text-[11px] font-semibold truncate">
                    {items[activeIndex]?.title || 'Agenda Complete'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono text-sm font-bold tabular-nums">
                    {mm}:{ss}
                  </span>
                  <IconButton
                    label={data.running ? 'Pause topic timer' : 'Start topic timer'}
                    pressed={Boolean(data.running)}
                    onClick={() => onUpdateData(id, { running: !data.running })}
                    className="p-1.5 rounded-lg bg-orange-600 text-white hover:bg-orange-500"
                  >
                    {data.running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  </IconButton>
                </div>
              </div>

              <div className="space-y-1 flex-1 overflow-y-auto max-h-28">
                {items.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg text-[11px] ${
                      idx === activeIndex ? 'bg-orange-500/10 font-semibold' : ''
                    }`}
                  >
                    <label className="flex items-center gap-1.5 min-w-0 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() =>
                          onUpdateData(id, {
                            items: items.map((x) =>
                              x.id === item.id ? { ...x, done: !x.done } : x
                            ),
                          })
                        }
                        className="accent-orange-600 shrink-0"
                      />
                      <span className={`truncate ${item.done ? 'line-through opacity-50' : ''}`}>
                        {item.title}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateData(id, {
                          activeIndex: idx,
                          remainingSec: (item.minutes || 5) * 60,
                          running: false,
                        })
                      }
                      className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-500/15 hover:bg-orange-500/20 shrink-0"
                    >
                      {item.minutes}m
                    </button>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const title = newOptionText.trim();
                  if (!title) return;
                  onUpdateData(id, {
                    items: [...items, { id: `ag-${Date.now()}`, title, minutes: 5, done: false }],
                  });
                  setNewOptionText('');
                }}
                className="flex items-center gap-1"
              >
                <AccessibleInput
                  srOnlyLabel="Add agenda topic"
                  type="text"
                  value={newOptionText}
                  onChange={(e) => setNewOptionText(e.target.value)}
                  placeholder="Add agenda topic (5m)..."
                  className={`flex-1 px-2 py-1 rounded-lg border text-[11px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${subSurfaceCls}`}
                />
                <IconButton
                  type="submit"
                  label="Add agenda topic"
                  className="p-1.5 rounded-lg bg-orange-600 text-white hover:bg-orange-500"
                >
                  <Plus className="w-3 h-3" />
                </IconButton>
              </form>
            </div>
          );
        })()}

        {/* 16. Meeting: Action Items & Owners */}
        {widgetKind === 'action-items' && (() => {
          const items: {
            id: string;
            text: string;
            owner: string;
            priority: string;
            done: boolean;
          }[] = Array.isArray(data.items) ? data.items : [];
          const md = items
            .map((i) => {
              const cleanText = (i.text || '').replace(/\s+/g, ' ').trim();
              const cleanOwner = (i.owner || '').replace(/\s+/g, ' ').trim();
              const prio = i.priority ? ` [${i.priority}]` : '';
              return `- [${i.done ? 'x' : ' '}] ${cleanText}${cleanOwner ? ` (@${cleanOwner})` : ''}${prio}`;
            })
            .join('\n');
          const copyPayload = md || 'No action items';
          return (
            <div className="space-y-2 flex flex-col h-full justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase opacity-65">
                  {items.filter((i) => !i.done).length} open action(s)
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(copyPayload)}
                  className="px-2 py-0.5 rounded-lg bg-sky-500/15 text-sky-500 hover:bg-sky-500/25 text-[10px] font-semibold flex items-center gap-1"
                >
                  {copiedText === copyPayload ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  Copy MD
                </button>
              </div>

              <div className="space-y-1 flex-1 overflow-y-auto max-h-32">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-1.5 text-[11px] py-0.5"
                  >
                    <label className="flex items-center gap-1.5 min-w-0 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() =>
                          onUpdateData(id, {
                            items: items.map((x) =>
                              x.id === item.id ? { ...x, done: !x.done } : x
                            ),
                          })
                        }
                        className="accent-sky-600 shrink-0"
                      />
                      <span className={`truncate ${item.done ? 'line-through opacity-50' : ''}`}>
                        {item.text}
                      </span>
                    </label>
                    {item.owner && (
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-sky-500/15 text-sky-500 shrink-0">
                        @{item.owner}
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const text = newOptionText.trim();
                  if (!text) return;
                  onUpdateData(id, {
                    items: [
                      ...items,
                      {
                        id: `ai-${Date.now()}`,
                        text,
                        owner: newOwnerText.trim() || 'Team',
                        priority: 'P1',
                        done: false,
                      },
                    ],
                  });
                  setNewOptionText('');
                  setNewOwnerText('');
                }}
                className="flex items-center gap-1"
              >
                <AccessibleInput
                  srOnlyLabel="Action item description"
                  type="text"
                  value={newOptionText}
                  onChange={(e) => setNewOptionText(e.target.value)}
                  placeholder="Action item..."
                  className={`flex-1 min-w-0 px-2 py-1 rounded-lg border text-[10px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${subSurfaceCls}`}
                />
                <AccessibleInput
                  srOnlyLabel="Action item owner"
                  type="text"
                  value={newOwnerText}
                  onChange={(e) => setNewOwnerText(e.target.value)}
                  placeholder="@owner"
                  className={`w-20 px-2 py-1 rounded-lg border text-[10px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${subSurfaceCls}`}
                />
                <IconButton
                  type="submit"
                  label="Add action item"
                  className="p-1.5 rounded-lg bg-sky-600 text-white hover:bg-sky-500 shrink-0"
                >
                  <Plus className="w-3 h-3" />
                </IconButton>
              </form>
            </div>
          );
        })()}

        {/* 17. Meeting / Lesson: Confidence Meter & Fist-of-Five */}
        {widgetKind === 'confidence-meter' && (() => {
          const votes: number[] =
            Array.isArray(data.votes) && data.votes.length === 5
              ? data.votes.map((v: unknown) => Math.max(0, Number(v) || 0))
              : [0, 0, 0, 0, 0];
          const total = votes.reduce((a, b) => a + b, 0);
          const avg =
            total > 0
              ? (votes.reduce((sum, count, i) => sum + count * (i + 1), 0) / total).toFixed(1)
              : '0.0';
          const maxBucket = Math.max(1, ...votes);
          return (
            <div className="space-y-2 flex flex-col h-full justify-between">
              <div className="flex items-center justify-between gap-2">
                <AccessibleInput
                  srOnlyLabel="Confidence meter prompt"
                  type="text"
                  value={data.prompt ?? 'How confident are we?'}
                  onChange={(e) => onUpdateData(id, { prompt: e.target.value })}
                  className="bg-transparent font-semibold text-xs focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] flex-1 min-w-0"
                />
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-violet-500/15 text-violet-500 shrink-0">
                  {avg} ★ ({total})
                </span>
              </div>

              <div className="grid grid-cols-5 gap-1.5 items-end h-20 pt-2">
                {votes.map((count, i) => {
                  const barPct = Math.round((count / maxBucket) * 100);
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        const next = votes.slice();
                        next[i] += 1;
                        onUpdateData(id, { votes: next });
                      }}
                      title={`Vote ${i + 1}/5`}
                      className="flex flex-col items-center gap-1 group h-full justify-end"
                    >
                      <span className="text-[9px] font-mono opacity-65">{count}</span>
                      <div className="w-full h-11 rounded-lg bg-zinc-500/15 overflow-hidden flex items-end">
                        <div
                          className="w-full bg-violet-600 group-hover:bg-violet-500 transition-all rounded-t-md"
                          style={{ height: `${Math.max(count > 0 ? 18 : 6, barPct)}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-mono font-bold">{i + 1}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateData(id, { votes: [0, 0, 0, 0, 0] })}
                  className={`px-2.5 py-1 rounded-lg border text-[10px] font-semibold ${subSurfaceCls}`}
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSpawnStickyCluster(
                      [`Pulse Check "${data.prompt || 'Confidence'}": ${avg}/5 across ${total} vote(s)`],
                      element.x + element.width + 36,
                      element.y,
                      '#ddd6fe'
                    )
                  }
                  className="flex-1 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[10px] font-semibold"
                >
                  Drop Summary Sticky
                </button>
              </div>
            </div>
          );
        })()}

        {/* 18. Lesson / Technical: Math & Equation Formula Renderer */}
        {widgetKind === 'math-formula' && (() => {
          const expr = String(data.expression ?? 'a^2 + b^2 = c^2');
          const pretty = formatMathExpression(expr);
          return (
            <div className="space-y-2 flex flex-col h-full justify-between">
              <div className="flex items-center justify-between gap-2">
                <AccessibleInput
                  srOnlyLabel="Formula title"
                  type="text"
                  value={data.title ?? 'Formula'}
                  onChange={(e) => onUpdateData(id, { title: e.target.value })}
                  className="bg-transparent font-semibold text-xs focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] flex-1 min-w-0"
                />
                <button
                  type="button"
                  onClick={() => copyToClipboard(pretty)}
                  className="px-2 py-0.5 rounded-lg bg-cyan-500/15 text-cyan-500 hover:bg-cyan-500/25 text-[10px] font-semibold flex items-center gap-1 shrink-0"
                >
                  {copiedText === pretty ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  Copy
                </button>
              </div>

              <div
                className={`p-3 rounded-xl border text-center font-serif text-base font-semibold tracking-wide break-words ${subSurfaceCls}`}
              >
                {pretty}
              </div>

              <AccessibleInput
                srOnlyLabel="Math equation expression"
                type="text"
                value={expr}
                onChange={(e) => onUpdateData(id, { expression: e.target.value })}
                placeholder="Type e.g. \sqrt{x^2 + y^2} or \sum_{i=1}^{n} x_i"
                className={`w-full px-2 py-1 rounded-lg border text-[10px] font-mono focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${subSurfaceCls}`}
              />

              <div className="flex items-center gap-1 flex-wrap">
                {MATH_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() =>
                      onUpdateData(id, { title: p.label, expression: p.expr })
                    }
                    className={`px-1.5 py-0.5 rounded-md border text-[9px] font-medium hover:border-cyan-500 ${subSurfaceCls}`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
