import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X } from 'lucide-react';
import { DESIGNER_WIDGETS, type WidgetCategory } from '../../data/widgetsRegistry';
import type { WidgetKind } from '../../types/whiteboard';
import { StatusBadge } from '../ui/ContrastBadges';

interface WidgetsDrawerProps {
  open: boolean;
  onClose: () => void;
  onSpawnWidget: (kind: WidgetKind) => void;
  darkMode: boolean;
  reducedMotion: boolean;
}

const CATEGORY_TABS: { id: 'all' | WidgetCategory; label: string }[] = [
  { id: 'all', label: `All (${DESIGNER_WIDGETS.length})` },
  { id: 'design', label: 'Design' },
  { id: 'lesson', label: 'Lessons' },
  { id: 'meeting', label: 'Meetings' },
];

export const WidgetsDrawer: React.FC<WidgetsDrawerProps> = ({
  open,
  onClose,
  onSpawnWidget,
  darkMode,
  reducedMotion,
}) => {
  const [category, setCategory] = useState<'all' | WidgetCategory>('all');
  const visibleWidgets =
    category === 'all'
      ? DESIGNER_WIDGETS
      : DESIGNER_WIDGETS.filter((w) => w.category === category);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-label="Studio Widgets"
          data-chrome-occluder="bottom"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              onClose();
            }
          }}
          initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          className={`fixed bottom-24 left-1/2 -translate-x-1/2 z-50 w-[min(94vw,780px)] rounded-3xl border p-5 backdrop-blur-2xl ${
            darkMode
              ? 'bg-zinc-900/95 border-zinc-700/90 text-zinc-100 shadow-[0_24px_70px_rgba(0,0,0,0.65)]'
              : 'bg-white/95 border-zinc-200 text-zinc-900 shadow-[0_24px_70px_rgba(15,23,42,0.16)]'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold tracking-tight">
                Studio Widgets — Design, Lessons & Meetings
              </h2>
              <p className="text-xs text-[var(--studio-text-muted)]">
                Drop live, interactive craft, teaching, and facilitation tools straight onto the canvas
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Studio Widgets"
              className="p-1.5 rounded-xl hover:bg-zinc-500/15 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 mb-3">
            {CATEGORY_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCategory(t.id)}
                className={`px-3 py-1 rounded-xl text-xs font-semibold transition ${
                  category === t.id
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : darkMode
                    ? 'bg-zinc-800/80 text-zinc-300 hover:bg-zinc-700'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[52vh] overflow-y-auto drawer-scroll-region pr-1">
            {visibleWidgets.map((w, idx) => (
              <button
                key={w.kind}
                type="button"
                onClick={() => {
                  onSpawnWidget(w.kind);
                  onClose();
                }}
                className={`group text-left p-3 rounded-2xl border flex items-start justify-between gap-3 transition-all hover:scale-[1.01] ${
                  darkMode
                    ? 'bg-zinc-800/60 border-zinc-700/80 hover:border-indigo-500/60'
                    : 'bg-zinc-50/80 border-zinc-200/90 hover:bg-white hover:border-indigo-400'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <StatusBadge
                    customColor={w.accent}
                    className="w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-mono font-bold shrink-0 mt-0.5"
                  >
                    {String(idx + 1).padStart(2, '0')}
                  </StatusBadge>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{w.title}</div>
                    <div className="text-[11px] text-[var(--studio-text-muted)] leading-snug">{w.subtitle}</div>
                  </div>
                </div>
                <span
                  className={`p-1.5 rounded-lg opacity-85 group-hover:opacity-100 shrink-0 ${
                    darkMode ? 'bg-indigo-950 text-indigo-200' : 'bg-indigo-100 text-indigo-800'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                </span>
              </button>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
