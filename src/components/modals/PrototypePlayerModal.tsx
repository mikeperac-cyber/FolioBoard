import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Monitor,
  MousePointerClick,
  Play,
  RotateCcw,
  Smartphone,
  X,
} from 'lucide-react';
import type { CanvasElement } from '../../types/whiteboard';
import {
  buildPrototypeFlowGraph,
  getPrototypeScreenLabel,
  resolveNextPrototypeTarget,
} from '../../services/prototypeGraph';
import { UIPreviewCard } from '../canvas/UIPreviewCard';
import { exportCanvasToSvg } from '../../utils/exportBoard';
import { getChildIdsInsideFrame } from '../../utils/geometry';

interface PrototypePlayerModalProps {
  open: boolean;
  darkMode: boolean;
  boardTitle: string;
  elements: CanvasElement[];
  onClose: () => void;
}

export const PrototypePlayerModal: React.FC<PrototypePlayerModalProps> = ({
  open,
  darkMode,
  boardTitle,
  elements,
  onClose,
}) => {
  const graph = useMemo(() => buildPrototypeFlowGraph(elements), [elements]);
  const [history, setHistory] = useState<string[]>([]);
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [flashHotspots, setFlashHotspots] = useState(false);

  useEffect(() => {
    if (open && graph.startScreenId) {
      setHistory([graph.startScreenId]);
    }
  }, [open, graph.startScreenId]);

  const currentId = history[history.length - 1] || graph.startScreenId;
  const currentScreen = useMemo(
    () => graph.screens.find((s) => s.id === currentId) || null,
    [graph.screens, currentId]
  );

  const outgoing = currentId ? graph.transitionsBySource[currentId] || [] : [];

  const navigate = (targetId: string) => {
    setHistory((prev) => [...prev, targetId]);
  };

  const triggerAction = (kind: 'click' | 'primary-cta' | 'secondary-cta') => {
    if (!currentId) return;
    const next = resolveNextPrototypeTarget(currentId, kind, elements);
    if (next) {
      navigate(next.id);
    } else {
      setFlashHotspots(true);
      setTimeout(() => setFlashHotspots(false), 750);
    }
  };

  const frameSvgUri = useMemo(() => {
    if (!currentScreen || currentScreen.type !== 'frame') return null;
    const childIds = new Set(getChildIdsInsideFrame(currentScreen, elements));
    const subEls = elements.filter(
      (e) => e.id === currentScreen.id || childIds.has(e.id)
    );
    const svg = exportCanvasToSvg(currentScreen.title, subEls, darkMode);
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  }, [currentScreen, elements, darkMode]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-zinc-950/92 backdrop-blur-xl text-zinc-100 flex flex-col"
        >
          {/* Top Player Header */}
          <div className="h-14 px-5 border-b border-zinc-800 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
                <Play className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold">{boardTitle} · Interactive Prototype</div>
                <div className="text-[11px] text-zinc-400">
                  {graph.screens.length} screens · Step {history.length}
                </div>
              </div>
            </div>

            {/* History + Device Controls */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setHistory((h) => (h.length > 1 ? h.slice(0, -1) : h))}
                disabled={history.length <= 1}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 disabled:opacity-40"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button
                onClick={() => graph.startScreenId && setHistory([graph.startScreenId])}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-zinc-900 border border-zinc-800 hover:bg-zinc-800"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restart
              </button>

              {graph.screens.length > 0 && (
                <select
                  value={currentId || ''}
                  onChange={(e) => setHistory([e.target.value])}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-zinc-900 border border-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)]"
                >
                  {graph.screens.map((s) => (
                    <option key={s.id} value={s.id}>
                      {getPrototypeScreenLabel(s)}
                    </option>
                  ))}
                </select>
              )}

              <div className="inline-flex p-0.5 rounded-xl bg-zinc-900 border border-zinc-800">
                <button
                  onClick={() => setDevice('desktop')}
                  className={`p-1.5 rounded-lg ${
                    device === 'desktop' ? 'bg-indigo-600 text-white' : 'text-zinc-400'
                  }`}
                  title="Desktop Frame"
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setDevice('mobile')}
                  className={`p-1.5 rounded-lg ${
                    device === 'mobile' ? 'bg-indigo-600 text-white' : 'text-zinc-400'
                  }`}
                  title="Mobile Frame"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                onClick={onClose}
                className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800"
                title="Exit Prototype Player"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Stage */}
          <div className="flex-1 flex flex-col items-center justify-center p-6 overflow-auto">
            {!currentScreen ? (
              <div className="text-center space-y-2 max-w-md">
                <p className="text-sm font-semibold">No Prototype Screens Found Yet</p>
                <p className="text-xs text-zinc-400">
                  Add UI Preview Cards, Section Frames, or Shapes on the canvas and connect them
                  with magnetic wires to play an interactive flow.
                </p>
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentScreen.id}
                  initial={{ opacity: 0, x: 28, scale: 0.98 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -28, scale: 0.98 }}
                  transition={{ duration: 0.2 }}
                  className={`relative rounded-3xl border-2 shadow-2xl overflow-hidden flex flex-col justify-between transition-all ${
                    flashHotspots
                      ? 'border-indigo-400 ring-4 ring-indigo-500/35'
                      : 'border-zinc-800'
                  } ${
                    device === 'mobile'
                      ? 'w-[375px] min-h-[560px]'
                      : 'w-[min(90vw,780px)] min-h-[460px]'
                  } bg-zinc-900`}
                >
                  {currentScreen.type === 'ui-preview' ? (
                    <div className="flex-1 flex">
                      <UIPreviewCard
                        element={currentScreen}
                        darkMode={darkMode}
                        onTriggerPrimaryCta={() => triggerAction('primary-cta')}
                        onTriggerSecondaryCta={() => triggerAction('secondary-cta')}
                      />
                    </div>
                  ) : currentScreen.type === 'frame' && frameSvgUri ? (
                    <button
                      type="button"
                      onClick={() => triggerAction('click')}
                      aria-label={`Advance from ${getPrototypeScreenLabel(currentScreen)}`}
                      className="flex-1 w-full flex items-center justify-center p-4 bg-zinc-950 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-400"
                    >
                      <img
                        src={frameSvgUri}
                        alt={currentScreen.title}
                        className="max-w-full max-h-[440px] object-contain rounded-xl"
                      />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => triggerAction('click')}
                      aria-label={`Advance from ${getPrototypeScreenLabel(currentScreen)}`}
                      className="flex-1 w-full flex flex-col items-center justify-center p-8 text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-400"
                    >
                      <span
                        className="px-6 py-4 rounded-2xl text-base font-bold text-white shadow-lg"
                        style={{ backgroundColor: currentScreen.color }}
                      >
                        {getPrototypeScreenLabel(currentScreen)}
                      </span>
                    </button>
                  )}

                  {/* Wired Hotspot Action Strip */}
                  {outgoing.length > 0 && (
                    <div className="px-4 py-3 border-t border-zinc-800 bg-zinc-950/90 flex items-center justify-between gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-indigo-400 font-semibold">
                        <MousePointerClick className="w-3.5 h-3.5" />
                        Interactive Hotspots:
                      </span>
                      <div className="flex items-center gap-2 flex-wrap">
                        {outgoing.map((tr) => (
                          <button
                            key={tr.connectorId}
                            type="button"
                            onClick={() => navigate(tr.targetId)}
                            className={`px-3 py-1 rounded-xl text-xs font-semibold transition ${
                              flashHotspots
                                ? 'bg-indigo-500 text-white scale-105'
                                : 'bg-indigo-500/20 text-indigo-300 hover:bg-indigo-500 hover:text-white'
                            }`}
                          >
                            {tr.label} →
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
