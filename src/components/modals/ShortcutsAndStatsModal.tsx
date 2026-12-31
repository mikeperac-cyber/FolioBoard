import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BarChart3, Keyboard, X } from 'lucide-react';
import type { CanvasElement } from '../../types/whiteboard';
import { computeBoardAnalytics } from '../../services/commandAndSearch';
import { IconButton } from '../ui/IconButton';

interface ShortcutsAndStatsModalProps {
  open: boolean;
  darkMode: boolean;
  elements: CanvasElement[];
  onClose: () => void;
}

const SHORTCUT_GROUPS = [
  {
    title: 'Tools',
    items: [
      ['V / H', 'Select / Hand Pan'],
      ['P / M / E', 'Pen / Highlighter / Eraser'],
      ['S / L / F', 'Sticky / Connector / Frame'],
      ['K / X / J', 'Laser / Mind-Map / Code Block'],
      ['U / Y / N', 'Embed / Eyedropper / AI Node'],
      ['B / Q / W', 'Swimlane / Comment / Widgets'],
    ],
  },
  {
    title: 'Studio & Pro Layout',
    items: [
      ['⌘P / ⌘⇧K', 'Spotlight Command Palette'],
      ['⌘F', 'Find & Replace on Canvas'],
      ['⌘⇧O', 'Layers & Camera Bookmarks'],
      ['⇧1 / ⇧2', 'Fit Board / Zoom to Selection'],
      ['⇧Z / ⇧R', 'Zen Focus Mode / Pixel Rulers'],
      ['⌘G / ⇧⌘G', 'Group / Ungroup Selected'],
      ['⇧⌘L', 'Lock / Unlock Selected'],
      ['⌥C / ⌥V', 'Copy Style / Paste Style'],
      ['[ / ] / ⇧[ / ⇧]', 'Layer Z-Order Controls'],
    ],
  },
];

export const ShortcutsAndStatsModal: React.FC<ShortcutsAndStatsModalProps> = ({
  open,
  darkMode,
  elements,
  onClose,
}) => {
  const stats = useMemo(() => computeBoardAnalytics(elements), [elements]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            className={`fixed inset-0 m-auto z-50 w-[min(94vw,660px)] h-[min(86vh,560px)] rounded-3xl border flex flex-col overflow-hidden shadow-2xl ${
              darkMode
                ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
                : 'bg-white border-zinc-200 text-zinc-900'
            }`}
          >
            <div className="px-5 py-4 border-b border-zinc-500/15 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-indigo-500" />
                <h2 className="text-sm font-semibold">Keyboard Shortcuts & Live Board Telemetry</h2>
              </div>
              <IconButton
                label="Close Keyboard Shortcuts & Live Board Telemetry"
                onClick={onClose}
                className="p-1.5 rounded-xl hover:bg-zinc-500/15"
              >
                <X className="w-4 h-4" />
              </IconButton>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Live Board Analytics */}
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold mb-2.5">
                  <BarChart3 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Board Analytics</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    ['Elements', stats.totalElements],
                    ['Words', stats.wordCount],
                    ['Frames', stats.frameCount],
                    ['Connectors', stats.connectorCount],
                    ['Stickies', stats.stickyCount],
                    ['Open Comments', stats.openComments],
                    ['Groups', stats.groupCount],
                    ['Locked', stats.lockedCount],
                  ].map(([label, val]) => (
                    <div
                      key={String(label)}
                      className={`p-2.5 rounded-2xl border ${
                        darkMode ? 'bg-zinc-800/55 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                      }`}
                    >
                      <div className="text-[10px] text-zinc-500">{label}</div>
                      <div className="text-base font-bold font-mono">{val}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Shortcuts Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {SHORTCUT_GROUPS.map((grp) => (
                  <div key={grp.title} className="space-y-1.5">
                    <div className="text-xs font-semibold text-indigo-500">{grp.title}</div>
                    {grp.items.map(([k, desc]) => (
                      <div
                        key={k}
                        className="flex items-center justify-between gap-2 py-1 border-b border-zinc-500/10 text-[11px]"
                      >
                        <span className="opacity-85">{desc}</span>
                        <kbd
                          className={`px-1.5 py-0.5 rounded font-mono text-[10px] shrink-0 ${
                            darkMode ? 'bg-zinc-800 text-zinc-200' : 'bg-zinc-100 text-zinc-700'
                          }`}
                        >
                          {k}
                        </kbd>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
