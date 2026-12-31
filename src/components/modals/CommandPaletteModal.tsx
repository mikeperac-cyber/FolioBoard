import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Command, CornerDownLeft, Search } from 'lucide-react';
import {
  fuzzyFilterCommands,
  type CommandPaletteItem,
} from '../../services/commandAndSearch';
import { ThemePill } from '../ui/ContrastBadges';

interface CommandPaletteModalProps {
  open: boolean;
  darkMode: boolean;
  commands: CommandPaletteItem[];
  onClose: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  open,
  darkMode,
  commands,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const filtered = useMemo(
    () => fuzzyFilterCommands(commands, query).slice(0, 18),
    [commands, query]
  );

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    setActiveIndex((i) => Math.min(i, Math.max(0, filtered.length - 1)));
  }, [filtered.length]);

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
            initial={{ opacity: 0, y: -16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.97 }}
            className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,560px)] rounded-3xl border overflow-hidden shadow-2xl ${
              darkMode
                ? 'bg-zinc-900 border-zinc-700 text-zinc-100'
                : 'bg-white border-zinc-200 text-zinc-900'
            }`}
          >
            <div className="px-4 py-3 border-b border-zinc-500/15 flex items-center gap-2.5">
              <Search className="w-4 h-4 text-indigo-500 shrink-0" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    onClose();
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActiveIndex((i) => Math.min(Math.max(0, filtered.length - 1), i + 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActiveIndex((i) => Math.max(0, i - 1));
                  } else if (e.key === 'Enter' && filtered[activeIndex]) {
                    e.preventDefault();
                    filtered[activeIndex].run();
                    onClose();
                  }
                }}
                placeholder="Jump to tool, theme, grid, bookmark, or element..."
                className="w-full bg-transparent text-sm focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)]"
              />
              <ThemePill
                as="kbd"
                tone="neutral"
                darkMode={darkMode}
                className="px-1.5 py-0.5 rounded text-[10px] font-mono"
              >
                ESC
              </ThemePill>
            </div>

            <div className="max-h-80 overflow-y-auto p-2 space-y-0.5">
              {filtered.length === 0 ? (
                <div className="py-10 text-center text-xs text-[var(--studio-text-muted)]">
                  No matching studio command found.
                </div>
              ) : (
                filtered.map((cmd, idx) => {
                  const active = idx === activeIndex;
                  return (
                    <button
                      key={cmd.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        cmd.run();
                        onClose();
                      }}
                      className={`w-full px-3 py-2 rounded-xl flex items-center justify-between gap-3 text-left text-xs transition ${
                        active
                          ? 'bg-indigo-600 text-white'
                          : darkMode
                          ? 'hover:bg-zinc-800 text-zinc-200'
                          : 'hover:bg-zinc-100 text-zinc-800'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Command className="w-3.5 h-3.5 opacity-65 shrink-0" />
                        <span className="truncate font-medium">{cmd.label}</span>
                        <ThemePill
                          active={active}
                          tone={active ? 'indigo' : 'neutral'}
                          darkMode={darkMode}
                          className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded"
                        >
                          {cmd.category}
                        </ThemePill>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {cmd.shortcut && (
                          <ThemePill
                            as="kbd"
                            active={active}
                            tone={active ? 'indigo' : 'neutral'}
                            darkMode={darkMode}
                            className="text-[10px] font-mono px-1.5 py-0.5 rounded"
                          >
                            {cmd.shortcut}
                          </ThemePill>
                        )}
                        {active && <CornerDownLeft className="w-3 h-3" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
