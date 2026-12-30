import React from 'react';
import { AlertTriangle, Bot, CheckCircle2, Loader2, Play } from 'lucide-react';
import type { AgentNodeElement, AIProviderId } from '../../types/whiteboard';
import { AI_PROVIDERS } from '../../data/aiProviders';
import { AccessibleInput, AccessibleSelect, AccessibleTextarea } from '../ui/FormField';

interface AgentNodeCardProps {
  element: AgentNodeElement;
  darkMode: boolean;
  onChange: (patch: Partial<AgentNodeElement>) => void;
  onRunChain: () => void;
}

export const AgentNodeCard: React.FC<AgentNodeCardProps> = ({
  element,
  darkMode,
  onChange,
  onRunChain,
}) => {
  const providerDef =
    AI_PROVIDERS.find((p) => p.id === element.providerId) || AI_PROVIDERS[0];

  const statusBadge = () => {
    if (element.status === 'running') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-500">
          <Loader2 className="w-3 h-3 animate-spin" />
          Running
        </span>
      );
    }
    if (element.status === 'done') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-500">
          <CheckCircle2 className="w-3 h-3" />
          Done
        </span>
      );
    }
    if (element.status === 'error') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-500">
          <AlertTriangle className="w-3 h-3" />
          Error
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-500/15 opacity-70">
        Idle
      </span>
    );
  };

  return (
    <div
      className={`w-full h-full rounded-2xl border-2 flex flex-col overflow-hidden shadow-lg select-none ${
        darkMode
          ? 'bg-zinc-950/95 text-zinc-100'
          : 'bg-white/95 text-zinc-900'
      }`}
      style={{ borderColor: element.color || providerDef.accentColor }}
    >
      {/* Header */}
      <div
        className="px-3 py-2 flex items-center justify-between gap-2 border-b border-zinc-500/15"
        style={{ backgroundColor: `${element.color || providerDef.accentColor}16` }}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <Bot className="w-4 h-4 shrink-0" style={{ color: element.color }} aria-hidden="true" />
          <AccessibleInput
            srOnlyLabel="Agent role title"
            type="text"
            value={element.roleTitle}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => onChange({ roleTitle: e.target.value })}
            className="bg-transparent text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] truncate w-full"
            placeholder="Agent Role…"
          />
        </div>
        {statusBadge()}
      </div>

      {/* Controls */}
      <div
        className="p-2.5 flex-1 flex flex-col gap-2 overflow-y-auto text-[11px]"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="grid grid-cols-2 gap-1.5">
          <AccessibleSelect
            srOnlyLabel="Agent AI provider"
            value={element.providerId}
            onChange={(e) => {
              const nextId = e.target.value as AIProviderId;
              const nextDef = AI_PROVIDERS.find((p) => p.id === nextId) || AI_PROVIDERS[0];
              onChange({ providerId: nextId, model: nextDef.defaultModel });
            }}
            className={`px-2 py-1 rounded-lg border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] truncate ${
              darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
            }`}
          >
            {AI_PROVIDERS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </AccessibleSelect>

          <AccessibleSelect
            srOnlyLabel="Agent AI model"
            value={element.model}
            onChange={(e) => onChange({ model: e.target.value })}
            className={`px-2 py-1 rounded-lg border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] truncate ${
              darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
            }`}
          >
            {providerDef.models.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </AccessibleSelect>
        </div>

        <div className="flex items-center justify-between gap-1.5">
          <span className="opacity-65 font-medium">Output:</span>
          <AccessibleSelect
            srOnlyLabel="Agent output mode"
            value={element.outputMode}
            onChange={(e) =>
              onChange({
                outputMode: e.target.value as AgentNodeElement['outputMode'],
              })
            }
            className={`flex-1 px-2 py-1 rounded-lg border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
              darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
            }`}
          >
            <option value="markdown">Markdown Synthesis</option>
            <option value="visual">Editable Visual Diagram</option>
            <option value="stickies">Sticky Note Cluster</option>
            <option value="ui-card">Interactive UI Card</option>
          </AccessibleSelect>
        </div>

        <AccessibleTextarea
          srOnlyLabel="Agent prompt instructions"
          rows={2}
          value={element.promptTemplate}
          onChange={(e) => onChange({ promptTemplate: e.target.value })}
          placeholder="Prompt instructions for upstream inputs…"
          className={`w-full px-2 py-1.5 rounded-lg border resize-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] text-[11px] ${
            darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
          }`}
        />

        {element.errorMessage && (
          <div className="px-2 py-1 rounded-lg bg-rose-500/15 text-rose-500 text-[10px] font-medium">
            {element.errorMessage}
          </div>
        )}

        {element.lastOutput && !element.errorMessage && (
          <div
            className={`px-2 py-1.5 rounded-lg text-[10px] line-clamp-3 ${
              darkMode ? 'bg-zinc-900/90 text-zinc-300' : 'bg-zinc-100 text-zinc-700'
            }`}
          >
            {element.lastOutput}
          </div>
        )}
      </div>

      {/* Footer Run Button */}
      <div
        className="px-2.5 py-2 border-t border-zinc-500/15 flex items-center justify-between"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <span className="text-[10px] opacity-55">Wire ports to chain →</span>
        <button
          onClick={onRunChain}
          disabled={element.status === 'running'}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-50 transition"
        >
          <Play className="w-3 h-3" />
          Run Chain
        </button>
      </div>
    </div>
  );
};
