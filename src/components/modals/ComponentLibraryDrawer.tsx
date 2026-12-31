import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Box, Layers, Plus, Search, Trash2, X } from 'lucide-react';
import { useTwoStepConfirm } from '../../hooks/useTwoStepConfirm';
import type { SavedStudioComponent } from '../../services/premiumStudioEngine';
import { IconButton } from '../ui/IconButton';
import { AccessibleInput, AccessibleSelect } from '../ui/FormField';

interface ComponentLibraryDrawerProps {
  open: boolean;
  darkMode: boolean;
  components: SavedStudioComponent[];
  selectedCount: number;
  onClose: () => void;
  onSaveSelection: (name: string, category: string) => void;
  onInsertComponent: (component: SavedStudioComponent) => void;
  onDeleteComponent: (id: string) => void;
}

export const ComponentLibraryDrawer: React.FC<ComponentLibraryDrawerProps> = ({
  open,
  darkMode,
  components,
  selectedCount,
  onClose,
  onSaveSelection,
  onInsertComponent,
  onDeleteComponent,
}) => {
  const [nameDraft, setNameDraft] = useState('');
  const [categoryDraft, setCategoryDraft] = useState('UI Kit');
  const [query, setQuery] = useState('');
  const deleteConfirm = useTwoStepConfirm();

  useEffect(() => {
    if (!open) {
      deleteConfirm.reset();
    }
  }, [open, deleteConfirm.reset]);

  const filtered = components.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q)
    );
  });

  const surfaceCls = darkMode
    ? 'bg-zinc-900/95 border-zinc-700 text-zinc-100'
    : 'bg-white/96 border-zinc-200 text-zinc-900';
  const inputCls = darkMode
    ? 'bg-zinc-800 border-zinc-700 text-zinc-100'
    : 'bg-zinc-50 border-zinc-200 text-zinc-900';

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/35 backdrop-blur-xs"
          />
          <motion.aside
            aria-label="Component Library"
            data-chrome-occluder="right"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                onClose();
              }
            }}
            initial={{ x: 380, opacity: 0.7 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 380, opacity: 0.7 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className={`relative z-10 w-full max-w-sm h-full border-l flex flex-col shadow-2xl ${surfaceCls}`}
          >
            <div className="px-4 py-3.5 border-b border-zinc-500/15 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Box className="w-4 h-4 text-indigo-500" />
                <div>
                  <h2 className="text-sm font-semibold">Component Library</h2>
                  <p className="text-[11px] text-zinc-500">
                    Reusable multi-element symbols across all boards
                  </p>
                </div>
              </div>
              <IconButton
                label="Close Component Library"
                onClick={onClose}
                className="p-1.5 rounded-xl hover:bg-zinc-500/15 transition"
              >
                <X className="w-4 h-4" />
              </IconButton>
            </div>

            {/* Save Current Selection */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (selectedCount === 0) return;
                onSaveSelection(nameDraft.trim() || `Component ${components.length + 1}`, categoryDraft);
                setNameDraft('');
              }}
              className="p-4 border-b border-zinc-500/15 space-y-2"
            >
              <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Save Selected Canvas Items ({selectedCount})
              </div>
              <div className="flex gap-1.5">
                <AccessibleInput
                  srOnlyLabel="Component name"
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="Component name (e.g. Pricing Card)..."
                  className={`flex-1 px-2.5 py-1.5 rounded-xl border text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${inputCls}`}
                />
                <AccessibleSelect
                  srOnlyLabel="Component category"
                  value={categoryDraft}
                  onChange={(e) => setCategoryDraft(e.target.value)}
                  className={`px-2 py-1.5 rounded-xl border text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${inputCls}`}
                >
                  <option value="UI Kit">UI Kit</option>
                  <option value="Lesson">Lesson</option>
                  <option value="Meeting">Meeting</option>
                  <option value="Diagram">Diagram</option>
                </AccessibleSelect>
              </div>
              <button
                type="submit"
                disabled={selectedCount === 0}
                className="w-full py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Save Selection as Component
              </button>
            </form>

            {/* Search */}
            <div className="px-4 pt-3 pb-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <AccessibleInput
                  srOnlyLabel="Filter saved components"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter saved components..."
                  className={`w-full pl-8 pr-2.5 py-1.5 rounded-xl border text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${inputCls}`}
                />
              </div>
            </div>

            {/* Saved Components Grid */}
            <div className="flex-1 overflow-y-auto drawer-scroll-region p-4 space-y-2">
              {filtered.length === 0 ? (
                <div className="py-12 text-center space-y-2 text-xs text-zinc-500">
                  <Layers className="w-6 h-6 mx-auto opacity-45" />
                  <p>
                    {components.length === 0
                      ? 'Select any elements on the canvas and click "Save Selection as Component" to reuse them anywhere.'
                      : 'No components match your filter.'}
                  </p>
                </div>
              ) : (
                filtered.map((comp) => {
                  const armed = deleteConfirm.isArmed(comp.id);
                  const deleteBtnProps = deleteConfirm.getButtonProps(comp.id, {
                    idleLabel: `Delete component ${comp.name}`,
                    armedLabel: `Confirm delete component ${comp.name}`,
                    onConfirm: () => onDeleteComponent(comp.id),
                  });
                  return (
                    <div
                      key={comp.id}
                      className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                        darkMode
                          ? 'bg-zinc-800/65 border-zinc-700/80'
                          : 'bg-zinc-50 border-zinc-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{comp.name}</div>
                        <div className="text-[10px] font-mono text-zinc-500">
                          {comp.category} · {comp.elements.length} item(s) · {comp.width}×{comp.height}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onInsertComponent(comp);
                            onClose();
                          }}
                          className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold"
                        >
                          Drop
                        </button>
                        <button
                          type="button"
                          {...deleteBtnProps}
                          className={`rounded-lg text-[11px] font-semibold flex items-center gap-1 transition ${
                            armed
                              ? 'px-2 py-1 bg-rose-600 text-white hover:bg-rose-500'
                              : 'p-1.5 text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          {armed && <span>Confirm?</span>}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
