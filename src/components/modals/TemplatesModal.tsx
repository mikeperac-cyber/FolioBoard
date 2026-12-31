import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Frame,
  LayoutTemplate,
  PlusCircle,
  Presentation,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { BOARD_TEMPLATES, TEMPLATE_CATEGORIES } from '../../data/templates';
import type { BoardTemplate, CanvasElement } from '../../types/whiteboard';
import { StatusBadge, ThemePill } from '../ui/ContrastBadges';

interface TemplatesModalProps {
  open: boolean;
  onClose: () => void;
  onApplyTemplate: (template: BoardTemplate, mode: 'replace' | 'append') => void;
  darkMode: boolean;
  reducedMotion: boolean;
}

const MiniBoardPreview: React.FC<{
  elements: CanvasElement[];
  accent: string;
  darkMode: boolean;
}> = ({ elements, accent, darkMode }) => {
  const { minX, minY, w, h, nodes, links } = useMemo(() => {
    const items = elements.filter((e) => e.type !== 'connector');
    if (items.length === 0) {
      return { minX: 0, minY: 0, w: 1000, h: 600, nodes: [], links: [] };
    }
    const byId = new Map(items.map((el) => [el.id, el]));
    let x1 = Infinity;
    let y1 = Infinity;
    let x2 = -Infinity;
    let y2 = -Infinity;
    for (const el of items) {
      x1 = Math.min(x1, el.x);
      y1 = Math.min(y1, el.y);
      x2 = Math.max(x2, el.x + el.width);
      y2 = Math.max(y2, el.y + el.height);
    }

    const resolvedLinks = elements
      .filter((e) => e.type === 'connector')
      .map((conn) => {
        if (conn.type !== 'connector') return null;
        const a = byId.get(conn.fromId);
        const b = byId.get(conn.toId);
        if (!a || !b) return null;
        return {
          id: conn.id,
          x1: a.x + a.width / 2,
          y1: a.y + a.height / 2,
          x2: b.x + b.width / 2,
          y2: b.y + b.height / 2,
          color: conn.color || accent,
        };
      })
      .filter(Boolean) as Array<{
      id: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      color: string;
    }>;

    return {
      minX: x1 - 40,
      minY: y1 - 40,
      w: Math.max(300, x2 - x1 + 80),
      h: Math.max(180, y2 - y1 + 80),
      nodes: items,
      links: resolvedLinks,
    };
  }, [elements, accent]);

  return (
    <div
      className={`w-full h-26 rounded-xl border overflow-hidden flex items-center justify-center ${
        darkMode ? 'bg-zinc-950/75 border-zinc-800' : 'bg-white border-zinc-200/80'
      }`}
    >
      <svg viewBox={`${minX} ${minY} ${w} ${h}`} className="w-full h-full">
        {nodes
          .filter((el) => el.type === 'frame')
          .map((el) => (
            <rect
              key={el.id}
              x={el.x}
              y={el.y}
              width={el.width}
              height={el.height}
              rx={18}
              fill={el.color}
              fillOpacity={0.06}
              stroke={el.color}
              strokeWidth={5}
              strokeDasharray="16 12"
            />
          ))}

        {links.map((lk) => (
          <line
            key={lk.id}
            x1={lk.x1}
            y1={lk.y1}
            x2={lk.x2}
            y2={lk.y2}
            stroke={lk.color}
            strokeWidth={4.5}
            strokeOpacity={0.65}
          />
        ))}

        {nodes
          .filter((el) => el.type !== 'frame')
          .map((el) => {
            if (el.type === 'shape' && el.shape === 'diamond') {
              const cx = el.x + el.width / 2;
              const cy = el.y + el.height / 2;
              return (
                <polygon
                  key={el.id}
                  points={`${cx},${el.y} ${el.x + el.width},${cy} ${cx},${
                    el.y + el.height
                  } ${el.x},${cy}`}
                  fill={el.color}
                  fillOpacity={0.88}
                />
              );
            }
            if (el.type === 'shape' && el.shape === 'ellipse') {
              return (
                <ellipse
                  key={el.id}
                  cx={el.x + el.width / 2}
                  cy={el.y + el.height / 2}
                  rx={el.width / 2}
                  ry={el.height / 2}
                  fill={el.color}
                  fillOpacity={0.88}
                />
              );
            }
            return (
              <rect
                key={el.id}
                x={el.x}
                y={el.y}
                width={el.width}
                height={el.height}
                rx={12}
                fill={
                  el.type === 'widget' || el.type === 'ui-preview' ? accent : el.color
                }
                fillOpacity={el.type === 'widget' ? 0.26 : 0.86}
                stroke={el.color}
                strokeWidth={3}
              />
            );
          })}
      </svg>
    </div>
  );
};

export const TemplatesModal: React.FC<TemplatesModalProps> = ({
  open,
  onClose,
  onApplyTemplate,
  darkMode,
  reducedMotion,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const summaries = useMemo(() => {
    if (!open) return [];
    return BOARD_TEMPLATES.map((tpl) => {
      const sample = tpl.buildElements();
      const frames = sample.filter((e) => e.type === 'frame').length;
      return { tpl, sample, frames, total: sample.length };
    });
  }, [open]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: BOARD_TEMPLATES.length };
    for (const cat of TEMPLATE_CATEGORIES) {
      counts[cat] = 0;
    }
    for (const tpl of BOARD_TEMPLATES) {
      counts[tpl.category] = (counts[tpl.category] || 0) + 1;
    }
    return counts;
  }, []);

  const filteredSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summaries.filter(({ tpl }) => {
      if (selectedCategory !== 'All' && tpl.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        tpl.name,
        tpl.category,
        tpl.description,
        ...tpl.previewBadges,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [summaries, selectedCategory, searchQuery]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
          />

          <motion.div
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className={`relative z-10 w-[min(96vw,1140px)] max-h-[90vh] rounded-3xl border flex flex-col overflow-hidden ${
              darkMode
                ? 'bg-zinc-900 border-zinc-800 text-zinc-100 shadow-2xl'
                : 'bg-white border-zinc-200 text-zinc-900 shadow-2xl'
            }`}
          >
            {/* Header */}
            <div className="px-6 pt-4 pb-3.5 border-b border-zinc-500/15 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-2xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center shrink-0">
                    <LayoutTemplate className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-sm font-semibold">
                        {BOARD_TEMPLATES.length} Studio Templates Across{' '}
                        {TEMPLATE_CATEGORIES.length} Disciplines
                      </h2>
                      <StatusBadge
                        tone="emerald"
                        darkMode={darkMode}
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1"
                      >
                        <Presentation className="w-3 h-3" /> Slide-Walkthrough Ready
                      </StatusBadge>
                    </div>
                    <p className="text-xs text-[var(--studio-text-muted)]">
                      Every template includes numbered Section Frames, magnetic connectors, and domain-tailored studio tools
                    </p>
                  </div>
                </div>

                {/* Search Input + Close */}
                <div className="flex items-center gap-2">
                  <div
                    className={`relative flex items-center rounded-xl border px-2.5 py-1.5 w-48 sm:w-68 ${
                      darkMode
                        ? 'bg-zinc-800/80 border-zinc-700 text-zinc-100'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                    }`}
                  >
                    <Search className="w-3.5 h-3.5 text-zinc-400 mr-2 shrink-0" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search SWOT, Kanban, Org, UX, KWL..."
                      aria-label="Search templates"
                      className="bg-transparent text-xs focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] w-full placeholder:text-zinc-400"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="text-zinc-400 hover:text-zinc-200 ml-1"
                        title="Clear search"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={onClose}
                    className="p-1.5 rounded-xl hover:bg-zinc-500/15 transition"
                    aria-label="Close templates modal"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Category Filter Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {(['All', ...TEMPLATE_CATEGORIES] as const).map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`shrink-0 px-2.5 py-1 rounded-xl text-[11px] font-medium flex items-center gap-1.5 transition border ${
                        active
                          ? 'bg-indigo-600 border-indigo-500 text-white shadow-xs'
                          : darkMode
                          ? 'bg-zinc-800/60 border-zinc-700/70 text-zinc-300 hover:bg-zinc-800'
                          : 'bg-zinc-100/80 border-zinc-200 text-zinc-700 hover:bg-zinc-200/70'
                      }`}
                    >
                      <span>{cat}</span>
                      <ThemePill
                        active={active}
                        tone="indigo"
                        darkMode={darkMode}
                        className="text-[10px] font-mono px-1.5 rounded-full"
                      >
                        {categoryCounts[cat] || 0}
                      </ThemePill>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Template Cards Grid */}
            <div className="p-5 overflow-y-auto flex-1">
              {filteredSummaries.length === 0 ? (
                <div className="py-16 text-center space-y-2">
                  <p className="text-sm font-medium text-[var(--studio-text-muted)]">
                    No templates matched "{searchQuery}" in {selectedCategory}.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('All');
                      setSearchQuery('');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredSummaries.map(({ tpl, sample, frames, total }) => (
                    <div
                      key={tpl.id}
                      className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-3 transition ${
                        darkMode
                          ? 'bg-zinc-800/45 border-zinc-700/80 hover:border-indigo-500/60'
                          : 'bg-zinc-50/75 border-zinc-200 hover:bg-white hover:border-indigo-400'
                      }`}
                    >
                      <div className="space-y-2">
                        <MiniBoardPreview
                          elements={sample}
                          accent={tpl.accent}
                          darkMode={darkMode}
                        />

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <StatusBadge
                            customColor={tpl.accent}
                            className="text-[9px] font-mono font-semibold uppercase px-2 py-0.5 rounded-full truncate max-w-[195px]"
                            title={tpl.category}
                          >
                            {tpl.category}
                          </StatusBadge>
                          <span className="text-[10px] font-mono text-[var(--studio-text-muted)] flex items-center gap-1 shrink-0">
                            <Frame className="w-3 h-3 text-indigo-500" />
                            {frames}F · {total} el
                          </span>
                        </div>

                        <h3 className="text-xs sm:text-sm font-bold tracking-tight leading-snug">
                          {tpl.name}
                        </h3>
                        <p className="text-[11px] text-[var(--studio-text-muted)] leading-relaxed line-clamp-2">
                          {tpl.description}
                        </p>

                        <div className="flex items-center gap-1 flex-wrap pt-0.5">
                          {tpl.previewBadges.map((b) => (
                            <StatusBadge
                              key={b}
                              tone="neutral"
                              darkMode={darkMode}
                              className="text-[9px] font-mono px-1.5 py-0.5 rounded-md"
                            >
                              {b}
                            </StatusBadge>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            onApplyTemplate(tpl, 'replace');
                            onClose();
                          }}
                          className="flex-1 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                        >
                          <Sparkles className="w-3.5 h-3.5" /> Load
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onApplyTemplate(tpl, 'append');
                            onClose();
                          }}
                          className="px-2.5 py-1.5 rounded-xl border border-zinc-500/25 hover:bg-zinc-500/10 text-xs font-medium flex items-center gap-1 transition"
                          title="Add alongside current elements"
                        >
                          <PlusCircle className="w-3.5 h-3.5" /> Append
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
