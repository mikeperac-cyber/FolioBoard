import React, { useEffect, useId, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { ConfirmDialog } from '../common/ConfirmDialog';
import {
  DEFAULT_FEATURE_SETTINGS,
  FEATURE_TOGGLES,
} from '../../data/settingsRegistry';
import type {
  FeatureSettingKey,
  FeatureSettings,
  SettingCategory,
} from '../../types/whiteboard';
import { IconButton } from '../ui/IconButton';
import { AccessibleInput } from '../ui/FormField';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  settings: FeatureSettings;
  onToggleSetting: (key: FeatureSettingKey) => void;
  onApplyPreset: (next: FeatureSettings) => void;
}

const CATEGORIES: SettingCategory[] = ['Performance', 'Style', 'Control', 'Collaboration'];

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  open,
  onClose,
  settings,
  onToggleSetting,
  onApplyPreset,
}) => {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<SettingCategory | 'All'>('All');
  const baseId = useId();
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmResetOpen(false);
    }
  }, [open]);

  const darkMode = settings.darkMode;
  const reducedMotion = settings.reducedMotion;

  const filtered = FEATURE_TOGGLES.filter((item) => {
    const matchesCat = activeCategory === 'All' || item.category === activeCategory;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      item.label.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  const enabledCount = Object.values(settings).filter(Boolean).length;

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[2px]"
          />
          <motion.aside
            aria-label="Studio Feature Toggles"
            data-chrome-occluder="right"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                onClose();
              }
            }}
            initial={reducedMotion ? { opacity: 1 } : { x: 420, opacity: 0.6 }}
            animate={{ x: 0, opacity: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { x: 420, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            className={`fixed top-3 right-3 bottom-3 z-50 w-[min(94vw,430px)] rounded-3xl border flex flex-col overflow-hidden ${
              darkMode
                ? 'bg-zinc-900 border-zinc-800 text-zinc-100 shadow-2xl'
                : 'bg-white border-zinc-200 text-zinc-900 shadow-2xl'
            }`}
          >
            {/* Header */}
            <div className="p-5 border-b border-zinc-500/15 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center">
                  <SlidersHorizontal className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold">Studio Feature Toggles</h2>
                  <p className="text-xs text-zinc-500">
                    {enabledCount} of {FEATURE_TOGGLES.length} capabilities active
                  </p>
                </div>
              </div>
              <IconButton
                label="Close Studio Feature Toggles"
                onClick={onClose}
                className="p-1.5 rounded-xl hover:bg-zinc-500/15 transition"
              >
                <X className="w-4 h-4" />
              </IconButton>
            </div>

            {/* Search & Quick Profiles */}
            <div className="px-5 pt-3.5 pb-2 space-y-2.5 border-b border-zinc-500/15">
              <div
                className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${
                  darkMode ? 'bg-zinc-800/80 border-zinc-700' : 'bg-zinc-50 border-zinc-200'
                }`}
              >
                <Search className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                <AccessibleInput
                  srOnlyLabel="Filter studio feature toggles"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Filter ${FEATURE_TOGGLES.length} performance, style & control flags...`}
                  className="bg-transparent text-xs focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] w-full"
                />
              </div>

              {/* Category Filter Pills */}
              <div className="flex items-center gap-1 overflow-x-auto pb-1">
                {(['All', ...CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={activeCategory === cat}
                    onClick={() => setActiveCategory(cat)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium shrink-0 transition ${
                      activeCategory === cat
                        ? 'bg-indigo-600 text-white'
                        : darkMode
                        ? 'bg-zinc-800 text-zinc-400 hover:text-white'
                        : 'bg-zinc-100 text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* 20 Toggle Items */}
            <div className="flex-1 overflow-y-auto drawer-scroll-region p-4 space-y-2">
              {filtered.map((item) => {
                const active = settings[item.key];
                const labelId = `${baseId}-${item.key}-label`;
                const descId = `${baseId}-${item.key}-desc`;
                return (
                  <div
                    key={item.key}
                    className={`p-3 rounded-2xl border flex items-center justify-between gap-3 transition ${
                      darkMode
                        ? 'bg-zinc-800/45 border-zinc-800 hover:border-zinc-700'
                        : 'bg-zinc-50/70 border-zinc-200/75 hover:bg-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span id={labelId} className="text-xs font-semibold">
                          {item.label}
                        </span>
                        <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-zinc-500/12 text-zinc-500">
                          {item.category}
                        </span>
                        {item.badge && (
                          <span className="text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-500">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <p id={descId} className="text-[11px] text-zinc-500 mt-0.5 leading-snug">
                        {item.description}
                      </p>
                    </div>

                    {/* Tactile Switch */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={active}
                      aria-label={item.label}
                      aria-labelledby={labelId}
                      aria-describedby={descId}
                      onClick={() => onToggleSetting(item.key)}
                      className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                        active ? 'bg-indigo-600' : darkMode ? 'bg-zinc-700' : 'bg-zinc-300'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                          active ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Footer Presets */}
            <div className="p-4 border-t border-zinc-500/15 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onApplyPreset({
                      ...settings,
                      hardwareAcceleration: true,
                      reducedMotion: true,
                      strokeSimplification: true,
                      viewportCulling: true,
                      glassmorphism: false,
                      dropShadows: false,
                      fpsOverlay: true,
                    })
                  }
                  className="px-2.5 py-1.5 rounded-xl border border-zinc-500/25 hover:bg-zinc-500/10 font-medium text-[11px]"
                >
                  Max FPS Mode
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onApplyPreset({
                      ...DEFAULT_FEATURE_SETTINGS,
                      darkMode: true,
                      sketchyHandDrawn: true,
                    })
                  }
                  className="px-2.5 py-1.5 rounded-xl border border-zinc-500/25 hover:bg-zinc-500/10 font-medium text-[11px]"
                >
                  Dark Sketch
                </button>
              </div>
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="px-2.5 py-1.5 rounded-xl text-indigo-500 hover:bg-indigo-500/10 font-medium flex items-center gap-1 text-[11px]"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset All
              </button>
            </div>
          </motion.aside>

          <ConfirmDialog
            open={confirmResetOpen}
            darkMode={darkMode}
            variant="warning"
            title="Reset all feature toggles?"
            description="Restore all 20 performance, style, control, and collaboration toggles to their default studio values."
            confirmLabel="Reset All"
            cancelLabel="Cancel"
            onCancel={() => setConfirmResetOpen(false)}
            onConfirm={() => {
              setConfirmResetOpen(false);
              onApplyPreset(DEFAULT_FEATURE_SETTINGS);
            }}
          />
        </>
      )}
    </AnimatePresence>
  );
};
