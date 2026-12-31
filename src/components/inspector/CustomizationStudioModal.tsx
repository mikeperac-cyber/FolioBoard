import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Grid, Layout, Palette, Plus, RotateCcw, Sparkles, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { useTwoStepConfirm } from '../../hooks/useTwoStepConfirm';
import type {
  CanvasGridPattern,
  DockDensity,
  DockPosition,
  StudioCustomizationConfig,
  StudioThemeId,
  ToolType,
} from '../../types/whiteboard';
import {
  ALL_DOCK_TOOLS,
  DEFAULT_CUSTOMIZATION_CONFIG,
  STUDIO_THEMES,
} from '../../services/studioCustomization';
import {
  AccessibleTab,
  AccessibleTabList,
  AccessibleTabPanel,
  AccessibleTabs,
} from '../a11y/AccessibleTabs';

const CUSTOMIZATION_TABS = ['themes', 'grid', 'dock', 'palettes'] as const;

interface CustomizationStudioModalProps {
  open: boolean;
  darkMode?: boolean;
  onClose: () => void;
  config: StudioCustomizationConfig;
  onChangeConfig: (next: StudioCustomizationConfig) => void;
  onSyncDarkMode: (dark: boolean) => void;
}

const TOOL_LABELS: Partial<Record<ToolType, string>> = {
  select: 'Select (V)',
  hand: 'Hand Pan (H)',
  frame: 'Section Frame (F)',
  pen: 'Freehand Pen (P)',
  highlighter: 'Highlighter (M)',
  eraser: 'Eraser (E)',
  sticky: 'Sticky Note (S)',
  connector: 'Connector (L)',
  laser: 'Laser Pointer (K)',
  mindmap: 'Mind-Map Node (X)',
  code: 'Code Block (J)',
  embed: 'Web Embed (U)',
  stamp: 'Vector Stamps (Alt+I)',
  eyedropper: 'Style Eyedropper (Y)',
  agent: 'AI Agent Node (N)',
  swimlane: 'Kanban Swimlane (B)',
  comment: 'Comment Pin (Q)',
};

export const CustomizationStudioModal: React.FC<CustomizationStudioModalProps> = ({
  open,
  darkMode: darkModeProp,
  onClose,
  config,
  onChangeConfig,
  onSyncDarkMode,
}) => {
  const [tab, setTab] = useState<'themes' | 'grid' | 'dock' | 'palettes'>('themes');
  const [newPalName, setNewPalName] = useState('');
  const [newPalColors, setNewPalColors] = useState('#6366f1,#ec4899,#f59e0b,#10b981,#0ea5e9');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const paletteConfirm = useTwoStepConfirm();

  useEffect(() => {
    if (!open) {
      setConfirmResetOpen(false);
      paletteConfirm.reset();
    }
  }, [open, paletteConfirm.reset]);

  const theme = STUDIO_THEMES[config.themeId] || STUDIO_THEMES.alabaster;
  const darkMode = typeof darkModeProp === 'boolean' ? darkModeProp : theme.isDark;

  const togglePinnedTool = (tool: ToolType) => {
    const exists = config.pinnedTools.includes(tool);
    if (exists && config.pinnedTools.length <= 4) return;
    const next = exists
      ? config.pinnedTools.filter((t) => t !== tool)
      : [...config.pinnedTools, tool];
    onChangeConfig({ ...config, pinnedTools: next });
  };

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
            className={`fixed inset-0 m-auto z-50 w-[min(94vw,680px)] h-[min(86vh,580px)] rounded-3xl border flex flex-col overflow-hidden shadow-2xl ${
              darkMode
                ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
                : 'bg-white border-zinc-200 text-zinc-900'
            }`}
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-zinc-500/15 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center text-white"
                  style={{ backgroundColor: config.accentColor }}
                >
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold">Customize Studio</h2>
                  <p className="text-[11px] text-zinc-500">
                    Themes, grid geometry, precision rulers, dock layout & brand palettes
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl hover:bg-zinc-500/15 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tabs & Tab Content */}
            <AccessibleTabs
              tabs={CUSTOMIZATION_TABS}
              activeTab={tab}
              onChange={setTab}
            >
              <AccessibleTabList
                aria-label="Studio customization sections"
                className="px-5 py-2.5 border-b border-zinc-500/15 flex items-center gap-1.5 overflow-x-auto"
              >
                {[
                  { id: 'themes' as const, label: 'Surface Themes', icon: <Palette className="w-3.5 h-3.5" /> },
                  { id: 'grid' as const, label: 'Grid & Rulers', icon: <Grid className="w-3.5 h-3.5" /> },
                  { id: 'dock' as const, label: 'Dock & Tools', icon: <Layout className="w-3.5 h-3.5" /> },
                  { id: 'palettes' as const, label: 'Brand Palettes', icon: <Sparkles className="w-3.5 h-3.5" /> },
                ].map((item) => (
                  <AccessibleTab
                    key={item.id}
                    value={item.id}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 transition ${
                      tab === item.id
                        ? 'bg-indigo-600 text-white'
                        : darkMode
                        ? 'text-zinc-400 hover:bg-zinc-800'
                        : 'text-zinc-600 hover:bg-zinc-100'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </AccessibleTab>
                ))}
              </AccessibleTabList>

              <AccessibleTabPanel value="themes" className="flex-1 overflow-y-auto p-5 space-y-5">
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(Object.keys(STUDIO_THEMES) as StudioThemeId[]).map((id) => {
                      const t = STUDIO_THEMES[id];
                      const active = config.themeId === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            onChangeConfig({
                              ...config,
                              themeId: id,
                              accentColor: t.defaultAccent,
                            });
                            onSyncDarkMode(t.isDark);
                          }}
                          className={`p-3 rounded-2xl border text-left transition ${
                            active
                              ? 'border-indigo-500 ring-2 ring-indigo-500/30'
                              : darkMode
                              ? 'border-zinc-800 hover:border-zinc-700'
                              : 'border-zinc-200 hover:border-zinc-300'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex -space-x-1">
                              {t.previewSwatches.map((hex, i) => (
                                <span
                                  key={i}
                                  className="w-4 h-4 rounded-full border border-black/15"
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </div>
                            {active && <Check className="w-3.5 h-3.5 text-indigo-500" />}
                          </div>
                          <div className="text-xs font-semibold truncate">{t.name}</div>
                          <div className="text-[10px] text-zinc-500 truncate">{t.tagline}</div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="p-3.5 rounded-2xl border border-zinc-500/20 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold">Studio Accent Color</div>
                      <div className="text-[11px] text-zinc-500">
                        Customizes highlights, active tools, and glow shadows
                      </div>
                    </div>
                    <input
                      type="color"
                      value={config.accentColor}
                      onChange={(e) =>
                        onChangeConfig({ ...config, accentColor: e.target.value })
                      }
                      className="w-9 h-9 rounded-xl border-0 cursor-pointer bg-transparent"
                    />
                  </div>
                </>
              </AccessibleTabPanel>

              <AccessibleTabPanel value="grid" className="flex-1 overflow-y-auto p-5 space-y-5">
                <div className="space-y-4">
                  <div>
                    <div className="text-xs font-semibold mb-2">Grid Geometry</div>
                    <div className="grid grid-cols-5 gap-2">
                      {(['dots', 'graph', 'isometric', 'ruled', 'blank'] as CanvasGridPattern[]).map(
                        (pat) => (
                          <button
                            key={pat}
                            type="button"
                            onClick={() => onChangeConfig({ ...config, gridPattern: pat })}
                            className={`py-2 rounded-xl border text-xs font-semibold capitalize transition ${
                              config.gridPattern === pat
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : darkMode
                                ? 'border-zinc-700 text-zinc-300'
                                : 'border-zinc-200 text-zinc-700'
                            }`}
                          >
                            {pat}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-xs font-semibold mb-1.5">Grid Spacing</div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {([16, 24, 32, 48] as const).map((sp) => (
                          <button
                            key={sp}
                            type="button"
                            onClick={() => onChangeConfig({ ...config, gridSpacing: sp })}
                            className={`py-1.5 rounded-xl border text-xs font-mono ${
                              config.gridSpacing === sp
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : darkMode
                                ? 'border-zinc-700'
                                : 'border-zinc-200'
                            }`}
                          >
                            {sp}px
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="text-xs font-semibold block">
                      Grid Contrast ({Math.round(config.gridOpacity * 100)}%)
                      <input
                        type="range"
                        min={0.05}
                        max={0.45}
                        step={0.02}
                        value={config.gridOpacity}
                        onChange={(e) =>
                          onChangeConfig({ ...config, gridOpacity: Number(e.target.value) })
                        }
                        className="w-full mt-2 accent-indigo-600"
                      />
                    </label>
                  </div>

                  <label className="p-3.5 rounded-2xl border border-zinc-500/20 flex items-center justify-between cursor-pointer">
                    <div>
                      <div className="text-xs font-semibold">Precision Pixel Rulers (Shift+R)</div>
                      <div className="text-[11px] text-zinc-500">
                        Top & left world-coordinate rulers with live cursor hairlines
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={config.showRulers}
                      onChange={(e) =>
                        onChangeConfig({ ...config, showRulers: e.target.checked })
                      }
                      className="w-4 h-4 accent-indigo-600"
                    />
                  </label>
                </div>
              </AccessibleTabPanel>

              <AccessibleTabPanel value="dock" className="flex-1 overflow-y-auto p-5 space-y-5">
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-xs font-semibold mb-1.5">Dock Placement</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['bottom', 'left'] as DockPosition[]).map((pos) => (
                          <button
                            key={pos}
                            type="button"
                            onClick={() => onChangeConfig({ ...config, dockPosition: pos })}
                            className={`py-1.5 rounded-xl border text-xs font-semibold capitalize ${
                              config.dockPosition === pos
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : darkMode
                                ? 'border-zinc-700'
                                : 'border-zinc-200'
                            }`}
                          >
                            {pos}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold mb-1.5">Dock Density</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['comfortable', 'compact'] as DockDensity[]).map((dens) => (
                          <button
                            key={dens}
                            type="button"
                            onClick={() => onChangeConfig({ ...config, dockDensity: dens })}
                            className={`py-1.5 rounded-xl border text-xs font-semibold capitalize ${
                              config.dockDensity === dens
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : darkMode
                                ? 'border-zinc-700'
                                : 'border-zinc-200'
                            }`}
                          >
                            {dens}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold mb-2">
                      Pinned Toolbox Items ({config.pinnedTools.length} visible)
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {ALL_DOCK_TOOLS.map((tool) => {
                        const pinned = config.pinnedTools.includes(tool);
                        return (
                          <button
                            key={tool}
                            type="button"
                            onClick={() => togglePinnedTool(tool)}
                            className={`px-2.5 py-2 rounded-xl border text-left text-[11px] font-medium flex items-center justify-between transition ${
                              pinned
                                ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500'
                                : darkMode
                                ? 'border-zinc-800 text-zinc-400'
                                : 'border-zinc-200 text-zinc-500'
                            }`}
                          >
                            <span className="truncate">{TOOL_LABELS[tool] || tool}</span>
                            {pinned && <Check className="w-3 h-3 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </AccessibleTabPanel>

              <AccessibleTabPanel value="palettes" className="flex-1 overflow-y-auto p-5 space-y-5">
                <div className="space-y-4">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const colors = newPalColors
                        .split(',')
                        .map((c) => c.trim())
                        .filter((c) => /^#[0-9a-fA-F]{3,8}$/.test(c));
                      if (colors.length === 0) return;
                      const created = {
                        id: `pal-${Date.now()}`,
                        name: newPalName.trim() || 'Custom Brand',
                        colors: colors.slice(0, 8),
                      };
                      onChangeConfig({
                        ...config,
                        customPalettes: [...config.customPalettes, created],
                      });
                      setNewPalName('');
                    }}
                    className="p-3.5 rounded-2xl border border-zinc-500/20 space-y-2"
                  >
                    <div className="text-xs font-semibold">Add Custom Brand Palette</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={newPalName}
                        onChange={(e) => setNewPalName(e.target.value)}
                        placeholder="Palette name"
                        className={`px-2.5 py-1.5 rounded-xl border text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                          darkMode ? 'bg-zinc-800 border-zinc-700' : 'bg-zinc-50 border-zinc-200'
                        }`}
                      />
                      <input
                        type="text"
                        value={newPalColors}
                        onChange={(e) => setNewPalColors(e.target.value)}
                        placeholder="#6366f1,#ec4899,#10b981"
                        className={`sm:col-span-2 px-2.5 py-1.5 rounded-xl border text-xs font-mono focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                          darkMode ? 'bg-zinc-800 border-zinc-700' : 'bg-zinc-50 border-zinc-200'
                        }`}
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Save Palette
                    </button>
                  </form>

                  <div className="space-y-2">
                    {config.customPalettes.map((pal) => {
                      const armed = paletteConfirm.isArmed(pal.id);
                      const deleteBtnProps = paletteConfirm.getButtonProps(pal.id, {
                        idleLabel: `Delete palette ${pal.name}`,
                        armedLabel: `Confirm delete palette ${pal.name}`,
                        onConfirm: () =>
                          onChangeConfig({
                            ...config,
                            customPalettes: config.customPalettes.filter((p) => p.id !== pal.id),
                          }),
                      });
                      return (
                        <div
                          key={pal.id}
                          className="p-3 rounded-2xl border border-zinc-500/20 flex items-center justify-between gap-3"
                        >
                          <div>
                            <div className="text-xs font-semibold">{pal.name}</div>
                            <div className="flex items-center gap-1.5 mt-1.5">
                              {pal.colors.map((hex, i) => (
                                <span
                                  key={i}
                                  title={hex}
                                  className="w-5 h-5 rounded-full border border-black/15"
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </div>
                          </div>
                          <button
                            type="button"
                            {...deleteBtnProps}
                            className={`rounded-xl text-[11px] font-semibold flex items-center gap-1 transition ${
                              armed
                                ? 'px-2.5 py-1 bg-rose-600 text-white hover:bg-rose-500'
                                : 'p-1.5 text-rose-500 hover:bg-rose-500/12'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            {armed && <span>Confirm?</span>}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </AccessibleTabPanel>
            </AccessibleTabs>

            {/* Footer */}
            <div className="px-5 py-3 border-t border-zinc-500/15 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="px-3 py-1.5 rounded-xl text-indigo-500 hover:bg-indigo-500/10 font-semibold flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Studio Defaults
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
              >
                Done
              </button>
            </div>
          </motion.div>

          <ConfirmDialog
            open={confirmResetOpen}
            darkMode={darkMode}
            variant="warning"
            title="Reset studio defaults?"
            description="Restore default theme, grid, dock layout, and light mode settings. Your saved bookmarks and custom palettes will be kept."
            confirmLabel="Reset Defaults"
            cancelLabel="Cancel"
            onCancel={() => setConfirmResetOpen(false)}
            onConfirm={() => {
              setConfirmResetOpen(false);
              onChangeConfig({
                ...structuredClone(DEFAULT_CUSTOMIZATION_CONFIG),
                soloMode: config.soloMode,
                bookmarks: config.bookmarks,
                customPalettes: config.customPalettes,
              });
              onSyncDarkMode(false);
            }}
          />
        </>
      )}
    </AnimatePresence>
  );
};
