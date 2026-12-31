import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, X } from 'lucide-react';
import { DESIGNER_WIDGETS, type WidgetCategory } from '../../data/widgetsRegistry';
import type { WidgetKind } from '../../types/whiteboard';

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

  if (!open) return null;

  return (
    <motion.div
      aria-label="Studio Widgets"
      data-dock-panel="widgets-drawer"
      data-chrome-occluder="bottom"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }
      }}
      initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16 }}
      className={`w-full flex flex-col min-h-0 max-h-[34vh] px-4 py-3 ${
        darkMode ? 'text-zinc-100' : 'text-zinc-900'
      }`}
    >
      <div className="shrink-0 flex items-center justify-between mb-2">
        <div>
          <h2 className="text-xs font-semibold tracking-tight">
            Studio Widgets — Design, Lessons & Meetings
          </h2>
          <p className="text-[11px] text-zinc-500">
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

      <div className="shrink-0 flex items-center gap-1.5 mb-2.5">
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

      <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 overflow-y-auto dock-scroll-container pr-1">
        {visibleWidgets.map((w, idx) => (
          <button
            key={w.kind}
            type="button"
            onClick={() => {
              onSpawnWidget(w.kind);
              onClose();
            }}
            className={`group text-left p-2.5 rounded-2xl border flex items-start justify-between gap-2.5 transition-all hover:scale-[1.01] ${
              darkMode
                ? 'bg-zinc-800/60 border-zinc-700/80 hover:border-indigo-500/60'
                : 'bg-zinc-50/80 border-zinc-200/90 hover:bg-white hover:border-indigo-400'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <span
                className="w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-mono font-bold text-white shrink-0 mt-0.5"
                style={{ backgroundColor: w.accent }}
              >
                {String(idx + 1).padStart(2, '0')}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{w.title}</div>
                <div className="text-[11px] text-zinc-500 leading-snug">{w.subtitle}</div>
              </div>
            </div>
            <span className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-500 opacity-70 group-hover:opacity-100 shrink-0">
              <Plus className="w-3.5 h-3.5" />
            </span>
          </button>
        ))}
      </div>
    </motion.div>
  );
};
