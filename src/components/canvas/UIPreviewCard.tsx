import React, { useState } from 'react';
import { AppWindow, Check, Code2, Copy, Sparkles } from 'lucide-react';
import type { UIPreviewElement } from '../../types/whiteboard';

interface UIPreviewCardProps {
  element: UIPreviewElement;
  darkMode: boolean;
  onTriggerPrimaryCta?: () => void;
  onTriggerSecondaryCta?: () => void;
}

export const UIPreviewCard: React.FC<UIPreviewCardProps> = ({
  element,
  darkMode,
  onTriggerPrimaryCta,
  onTriggerSecondaryCta,
}) => {
  const [mode, setMode] = useState<'preview' | 'code'>('preview');
  const [ctaClicked, setCtaClicked] = useState(false);
  const [annualBilling, setAnnualBilling] = useState(true);
  const [copied, setCopied] = useState(false);

  const stop = (e: React.PointerEvent | React.MouseEvent) => e.stopPropagation();

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(element.codeSnippet).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      className={`w-full h-full rounded-2xl border flex flex-col overflow-hidden backdrop-blur-md transition-colors ${
        darkMode
          ? 'bg-zinc-900/95 border-zinc-700/85 text-zinc-100'
          : 'bg-white/95 border-zinc-200/95 text-zinc-900'
      }`}
      style={{ borderTopWidth: 3, borderTopColor: element.color }}
    >
      {/* Top Drag Header + Live / Code Switcher */}
      <div className="px-3.5 py-2 border-b border-zinc-500/15 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing">
        <div className="flex items-center gap-1.5 min-w-0">
          <AppWindow className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          <span className="text-[11px] font-bold tracking-tight truncate">{element.title}</span>
        </div>

        <div
          onPointerDown={stop}
          className={`inline-flex p-0.5 rounded-lg border text-[10px] font-semibold ${
            darkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-zinc-100 border-zinc-200'
          }`}
        >
          <button
            type="button"
            onClick={() => setMode('preview')}
            className={`px-2 py-0.5 rounded-md transition ${
              mode === 'preview' ? 'bg-indigo-600 text-white' : 'text-zinc-500'
            }`}
          >
            Live UI
          </button>
          <button
            type="button"
            onClick={() => setMode('code')}
            className={`px-2 py-0.5 rounded-md flex items-center gap-1 transition ${
              mode === 'code' ? 'bg-indigo-600 text-white' : 'text-zinc-500'
            }`}
          >
            <Code2 className="w-2.5 h-2.5" /> JSX
          </button>
        </div>
      </div>

      {/* Body */}
      {mode === 'preview' ? (
        <div
          onPointerDown={stop}
          className="flex-1 p-4 flex flex-col justify-between gap-2.5 cursor-default overflow-y-auto"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/12 text-indigo-500 font-semibold">
                {element.variant} component
              </span>

              {element.variant === 'pricing' && (
                <button
                  type="button"
                  onClick={() => setAnnualBilling((b) => !b)}
                  className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 font-semibold"
                >
                  {annualBilling ? '$19/mo · Save 20%' : '$24/mo · Monthly'}
                </button>
              )}
            </div>

            <h4 className="text-sm font-bold tracking-tight leading-snug">
              {element.headline}
            </h4>
            <p className="text-[11px] text-zinc-500 leading-relaxed">
              {element.subheadline}
            </p>
          </div>

          {element.variant === 'dashboard' && (
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {[
                { k: 'Sync', v: '14ms' },
                { k: 'Active', v: '28' },
                { k: 'NPS', v: '+74' },
              ].map((stat) => (
                <div
                  key={stat.k}
                  className={`rounded-xl border p-2 text-center ${
                    darkMode ? 'bg-zinc-800/70 border-zinc-700' : 'bg-zinc-50 border-zinc-200'
                  }`}
                >
                  <div className="text-xs font-mono font-bold text-indigo-500">{stat.v}</div>
                  <div className="text-[9px] text-zinc-500">{stat.k}</div>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setCtaClicked(true);
                setTimeout(() => setCtaClicked(false), 1600);
                onTriggerPrimaryCta?.();
              }}
              className={`flex-1 py-2 px-3 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition active:scale-[0.98] ${
                ctaClicked
                  ? 'bg-emerald-600'
                  : 'bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95'
              }`}
            >
              {ctaClicked ? (
                <>
                  <Check className="w-3.5 h-3.5" /> State Verified!
                </>
              ) : (
                <>
                  <Sparkles className="w-3 h-3" /> {element.primaryCta}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                if (onTriggerSecondaryCta) {
                  onTriggerSecondaryCta();
                } else {
                  setMode('code');
                }
              }}
              className={`px-2.5 py-2 rounded-xl border text-[11px] font-medium transition ${
                darkMode
                  ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-300'
                  : 'border-zinc-200 hover:bg-zinc-100 text-zinc-700'
              }`}
            >
              {element.secondaryCta}
            </button>
          </div>
        </div>
      ) : (
        <div
          onPointerDown={stop}
          className="flex-1 p-3 flex flex-col justify-between gap-2 bg-zinc-950 text-zinc-100 font-mono text-[10px] overflow-hidden cursor-default"
        >
          <pre className="flex-1 overflow-auto whitespace-pre-wrap text-indigo-200 leading-relaxed">
            {element.codeSnippet}
          </pre>
          <button
            type="button"
            onClick={handleCopyCode}
            className="self-end px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-sans font-semibold flex items-center gap-1"
          >
            {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Copied JSX' : 'Copy React JSX'}
          </button>
        </div>
      )}
    </div>
  );
};
