import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Replace, Search, X } from 'lucide-react';
import type { CanvasElement } from '../../types/whiteboard';
import {
  replaceCanvasText,
  searchCanvasElements,
  type CanvasSearchMatch,
} from '../../services/commandAndSearch';
import { useAnnounce } from '../a11y/LiveAnnouncer';

interface FindReplaceBarProps {
  open: boolean;
  darkMode: boolean;
  elements: CanvasElement[];
  onClose: () => void;
  onFocusMatch: (match: CanvasSearchMatch) => void;
  onApplyReplace: (nextElements: CanvasElement[], changed: CanvasElement[], count: number) => void;
}

export const FindReplaceBar: React.FC<FindReplaceBarProps> = ({
  open,
  darkMode,
  elements,
  onClose,
  onFocusMatch,
  onApplyReplace,
}) => {
  const [query, setQuery] = useState('');
  const [replacement, setReplacement] = useState('');
  const [matchIndex, setMatchIndex] = useState(0);
  const announce = useAnnounce();

  const matches = useMemo(
    () => searchCanvasElements(elements, query),
    [elements, query]
  );

  useEffect(() => {
    if (!open || !query.trim()) return;
    const count = matches.length;
    const message =
      count === 0
        ? 'No matches'
        : `1 of ${count} ${count === 1 ? 'match' : 'matches'}`;
    announce(message, { politeness: 'polite', debounceMs: 300 });
    // Intentionally announce settled match counts when the search query changes,
    // without re-announcing on element edits from replacements or match stepping.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, query, announce]);

  if (!open) return null;

  const safeIdx = matches.length > 0 ? matchIndex % matches.length : 0;
  const activeMatch = matches[safeIdx];

  const stepMatch = (delta: number) => {
    if (matches.length === 0) return;
    const nextIdx = (safeIdx + delta + matches.length) % matches.length;
    setMatchIndex(nextIdx);
    onFocusMatch(matches[nextIdx]);
    announce(
      `${nextIdx + 1} of ${matches.length} ${matches.length === 1 ? 'match' : 'matches'}`,
      { politeness: 'polite' }
    );
  };

  const applyReplace = (res: ReturnType<typeof replaceCanvasText>) => {
    if (res.replacedCount > 0) {
      onApplyReplace(res.nextElements, res.changedElements, res.replacedCount);
      announce(
        `Replaced ${res.replacedCount} ${res.replacedCount === 1 ? 'match' : 'matches'}`,
        { politeness: 'polite' }
      );
    }
  };

  const inputCls = `px-2.5 py-1.5 rounded-xl border text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] w-full ${
    darkMode ? 'bg-zinc-800 border-zinc-700 text-zinc-100' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
  }`;

  return (
    <div
      className={`fixed top-20 left-1/2 -translate-x-1/2 z-40 w-[min(94vw,430px)] rounded-2xl border p-3 backdrop-blur-md shadow-2xl space-y-2 ${
        darkMode
          ? 'bg-zinc-900/95 border-zinc-700 text-zinc-100'
          : 'bg-white/95 border-zinc-200 text-zinc-900'
      }`}
    >
      <div className="flex items-center gap-1.5">
        <Search className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
        <input
          autoFocus
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setMatchIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              stepMatch(e.shiftKey ? -1 : 1);
            } else if (e.key === 'Escape') {
              onClose();
            }
          }}
          placeholder="Find text on canvas..."
          className={inputCls}
        />
        <span className="text-[10px] font-mono opacity-65 whitespace-nowrap px-1">
          {matches.length === 0 ? '0/0' : `${safeIdx + 1}/${matches.length}`}
        </span>
        <button
          type="button"
          onClick={() => stepMatch(-1)}
          title="Previous match"
          className="p-1.5 rounded-lg hover:bg-zinc-500/15"
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => stepMatch(1)}
          title="Next match"
          className="p-1.5 rounded-lg hover:bg-zinc-500/15"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-zinc-500/15"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <Replace className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
        <input
          type="text"
          value={replacement}
          onChange={(e) => setReplacement(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              onClose();
            } else if (e.key === 'Enter' && activeMatch) {
              e.preventDefault();
              const res = replaceCanvasText(elements, query, replacement, [activeMatch.elementId]);
              applyReplace(res);
            }
          }}
          placeholder="Replace with..."
          className={inputCls}
        />
        <button
          type="button"
          disabled={!activeMatch}
          onClick={() => {
            if (!activeMatch) return;
            const res = replaceCanvasText(elements, query, replacement, [activeMatch.elementId]);
            applyReplace(res);
          }}
          className="px-2.5 py-1.5 rounded-xl border border-zinc-500/25 text-[11px] font-semibold disabled:opacity-40 hover:bg-zinc-500/10 whitespace-nowrap"
        >
          Replace
        </button>
        <button
          type="button"
          disabled={matches.length === 0}
          onClick={() => {
            const res = replaceCanvasText(elements, query, replacement);
            applyReplace(res);
          }}
          className="px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold disabled:opacity-40 whitespace-nowrap"
        >
          All
        </button>
      </div>
    </div>
  );
};
