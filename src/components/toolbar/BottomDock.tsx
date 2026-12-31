import React, { useRef, useState } from 'react';
import {
  AlignCenterVertical,
  AppWindow,
  ArrowUpRight,
  Award,
  Blocks,
  Bot,
  Cable,
  Circle,
  Code2,
  Columns3,
  Copy,
  Diamond,
  Eraser,
  Frame,
  GitBranch,
  Globe,
  Group,
  Hand,
  Highlighter,
  ImagePlus,
  LayoutGrid,
  Lock,
  MessageCircle,
  MousePointer2,
  Network,
  Paintbrush,
  Pencil,
  Pipette,
  Pointer,
  Redo2,
  RectangleHorizontal,
  Sparkles,
  Square,
  StickyNote,
  Trash2,
  Triangle,
  Type,
  Undo2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type {
  CopiedElementStyle,
  CustomColorPalette,
  DockDensity,
  DockPosition,
  ShapeKind,
  StampKind,
  ToolType,
} from '../../types/whiteboard';
import { DESIGN_PALETTE } from '../../data/settingsRegistry';
import { STUDIO_STAMPS } from '../../services/embedAndCodeEngine';
import { IconButton } from '../ui/IconButton';
import { AccessibleInput } from '../ui/FormField';

interface BottomDockProps {
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  onInsertImageFiles: (files: FileList | File[]) => void;
  activeColor: string;
  onSelectColor: (hex: string) => void;
  activeStampKind: StampKind;
  onSelectStampKind: (kind: StampKind) => void;
  strokeWidth: number;
  onSelectStrokeWidth: (w: number) => void;
  shapeFilled: boolean;
  onToggleShapeFilled: () => void;
  selectedCount: number;
  connectableSelectedCount: number;
  hasSelectedConnector: boolean;
  copiedStyle: CopiedElementStyle | null;
  onConnectSelected: () => void;
  onToggleSelectedConnectorFlow: () => void;
  onAIBranchSelected: () => void;
  onAISketchToUISelected: () => void;
  onQuickAlignCenter: () => void;
  onQuickTidyGrid: () => void;
  onGroupSelected: () => void;
  onToggleLockSelected: () => void;
  onCopyStyle: () => void;
  onPasteStyle: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  isWidgetsOpen: boolean;
  onToggleWidgetsDrawer: () => void;
  isAICopilotOpen: boolean;
  onToggleAICopilot: () => void;
  pinnedTools: ToolType[];
  dockPosition: DockPosition;
  dockDensity: DockDensity;
  customPalettes: CustomColorPalette[];
  darkMode: boolean;
  glassmorphism: boolean;
  reducedMotion: boolean;
}

const SHAPE_TOOLS: { id: ShapeKind; label: string; shortcut: string; icon: React.ReactNode }[] = [
  { id: 'rect', label: 'Rectangle', shortcut: 'R', icon: <Square className="w-4 h-4" /> },
  {
    id: 'rounded',
    label: 'Rounded Card',
    shortcut: 'C',
    icon: <RectangleHorizontal className="w-4 h-4" />,
  },
  { id: 'ellipse', label: 'Circle / Ellipse', shortcut: 'O', icon: <Circle className="w-4 h-4" /> },
  { id: 'diamond', label: 'Decision Diamond', shortcut: 'D', icon: <Diamond className="w-4 h-4" /> },
  { id: 'triangle', label: 'Triangle', shortcut: 'G', icon: <Triangle className="w-4 h-4" /> },
  {
    id: 'arrow',
    label: 'Standalone Arrow',
    shortcut: 'A',
    icon: <ArrowUpRight className="w-4 h-4" />,
  },
  { id: 'text', label: 'Display Text', shortcut: 'T', icon: <Type className="w-4 h-4" /> },
];

const CORE_DOCK_ITEMS: { id: ToolType; label: string; icon: React.ReactNode }[] = [
  { id: 'select', label: 'Select (V)', icon: <MousePointer2 className="w-4 h-4" /> },
  { id: 'hand', label: 'Pan Canvas (H)', icon: <Hand className="w-4 h-4" /> },
  { id: 'frame', label: 'Section Frame (F)', icon: <Frame className="w-4 h-4" /> },
  { id: 'pen', label: 'Freehand Pen (P)', icon: <Pencil className="w-4 h-4" /> },
  { id: 'highlighter', label: 'Highlighter (M)', icon: <Highlighter className="w-4 h-4" /> },
  { id: 'eraser', label: 'Eraser (E)', icon: <Eraser className="w-4 h-4" /> },
  { id: 'sticky', label: 'Sticky Note (S)', icon: <StickyNote className="w-4 h-4" /> },
  { id: 'connector', label: 'Connector (L)', icon: <Cable className="w-4 h-4" /> },
  { id: 'laser', label: 'Laser Pointer (K)', icon: <Pointer className="w-4 h-4" /> },
  { id: 'mindmap', label: 'Mind-Map Node (X)', icon: <Network className="w-4 h-4" /> },
  { id: 'code', label: 'Code Block (J)', icon: <Code2 className="w-4 h-4" /> },
  { id: 'embed', label: 'Web Embed (U)', icon: <Globe className="w-4 h-4" /> },
  { id: 'stamp', label: 'Vector Stamps (Alt+I)', icon: <Award className="w-4 h-4" /> },
  { id: 'eyedropper', label: 'Style Eyedropper (Y)', icon: <Pipette className="w-4 h-4" /> },
  { id: 'agent', label: 'AI Agent Node (N)', icon: <Bot className="w-4 h-4" /> },
  { id: 'swimlane', label: 'Kanban Swimlane (B)', icon: <Columns3 className="w-4 h-4" /> },
  { id: 'comment', label: 'Comment Pin (Q)', icon: <MessageCircle className="w-4 h-4" /> },
];

export const BottomDock: React.FC<BottomDockProps> = React.memo(({
  activeTool,
  onSelectTool,
  onInsertImageFiles,
  activeColor,
  onSelectColor,
  activeStampKind,
  onSelectStampKind,
  strokeWidth,
  onSelectStrokeWidth,
  shapeFilled,
  onToggleShapeFilled,
  selectedCount,
  connectableSelectedCount,
  hasSelectedConnector,
  copiedStyle,
  onConnectSelected,
  onToggleSelectedConnectorFlow,
  onAIBranchSelected,
  onAISketchToUISelected,
  onQuickAlignCenter,
  onQuickTidyGrid,
  onGroupSelected,
  onToggleLockSelected,
  onCopyStyle,
  onPasteStyle,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onDuplicateSelected,
  onDeleteSelected,
  isWidgetsOpen,
  onToggleWidgetsDrawer,
  isAICopilotOpen,
  onToggleAICopilot,
  pinnedTools,
  dockPosition,
  dockDensity,
  customPalettes,
  darkMode,
  glassmorphism,
  reducedMotion,
}) => {
  const [shapesMenuOpen, setShapesMenuOpen] = useState(false);
  const [stampsMenuOpen, setStampsMenuOpen] = useState(false);
  const [lastShapeTool, setLastShapeTool] = useState<ShapeKind>('rounded');
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const isShapeActive = SHAPE_TOOLS.some((s) => s.id === activeTool);
  const showStyleBar =
    selectedCount > 0 ||
    activeTool === 'frame' ||
    activeTool === 'pen' ||
    activeTool === 'highlighter' ||
    activeTool === 'sticky' ||
    activeTool === 'connector' ||
    activeTool === 'mindmap' ||
    activeTool === 'code' ||
    activeTool === 'embed' ||
    isShapeActive;

  const surfaceCls = [
    'border transition-all',
    glassmorphism ? 'backdrop-blur-md' : '',
    darkMode
      ? 'bg-zinc-900/92 border-zinc-800/90 text-zinc-100 shadow-[0_20px_50px_rgba(0,0,0,0.6)] ring-1 ring-white/5'
      : 'bg-white/92 border-zinc-200/85 text-zinc-900 shadow-[0_18px_44px_rgba(15,23,42,0.12)] ring-1 ring-black/[0.03]',
  ].join(' ');

  const currentShapeMeta =
    SHAPE_TOOLS.find((s) => s.id === activeTool) ||
    SHAPE_TOOLS.find((s) => s.id === lastShapeTool) ||
    SHAPE_TOOLS[0];

  const visibleDockItems = CORE_DOCK_ITEMS.filter((item) =>
    pinnedTools.includes(item.id)
  );
  const padCls = dockDensity === 'compact' ? 'p-1.5' : 'p-2';
  const isLeftDock = dockPosition === 'left';

  const customSwatches = customPalettes[0]?.colors || [];

  return (
    <>
      {showStyleBar && isLeftDock && (
        <div className="fixed bottom-4 inset-x-0 z-40 pointer-events-none flex justify-center px-3">
          <div
            data-chrome-occluder="bottom"
            className={`pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-2xl flex-wrap justify-center max-w-[92vw] ${surfaceCls}`}
          >
            {DESIGN_PALETTE.map((swatch) => {
              const selected = activeColor.toLowerCase() === swatch.hex.toLowerCase();
              return (
                <IconButton
                  key={swatch.hex}
                  label={`${swatch.name} (${swatch.hex})`}
                  pressed={selected}
                  onClick={() => onSelectColor(swatch.hex)}
                  className={`w-5 h-5 rounded-full transition-transform ${
                    selected
                      ? 'scale-125 ring-2 ring-offset-2 ring-indigo-500'
                      : 'hover:scale-110'
                  } ${darkMode ? 'ring-offset-zinc-900' : 'ring-offset-white'}`}
                  style={{
                    backgroundColor: swatch.hex,
                    border: '1px solid rgba(0,0,0,0.12)',
                  }}
                />
              );
            })}
            {selectedCount > 0 && (
              <div className="flex items-center gap-1 pl-2 border-l border-zinc-500/20">
                <IconButton
                  onClick={onCopyStyle}
                  label="Copy Style"
                  tooltip="Copy Style (Alt+C)"
                  className="p-1.5 rounded-lg hover:bg-zinc-500/15 transition"
                >
                  <Pipette className="w-3.5 h-3.5" />
                </IconButton>
                {copiedStyle && (
                  <IconButton
                    onClick={onPasteStyle}
                    label="Paste Style"
                    tooltip="Paste Style (Alt+V)"
                    className="p-1.5 rounded-lg bg-indigo-500/15 text-indigo-500 hover:bg-indigo-500/25 transition"
                  >
                    <Paintbrush className="w-3.5 h-3.5" />
                  </IconButton>
                )}
                <IconButton
                  onClick={onDuplicateSelected}
                  label="Duplicate selected"
                  tooltip="Duplicate (Ctrl+D)"
                  className="p-1.5 rounded-lg hover:bg-zinc-500/15 transition"
                >
                  <Copy className="w-3.5 h-3.5" />
                </IconButton>
                <IconButton
                  onClick={onDeleteSelected}
                  label="Delete selected"
                  tooltip="Delete"
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </IconButton>
              </div>
            )}
          </div>
        </div>
      )}

      <div
        className={
          isLeftDock
            ? 'fixed left-6 top-1/2 -translate-y-1/2 z-40 pointer-events-none flex items-center gap-2'
            : 'fixed bottom-4 inset-x-0 z-40 pointer-events-none flex flex-col items-center gap-2 px-3'
        }
      >
      {/* Contextual Color, Stroke, Layout & AI Style Bar */}
      <AnimatePresence>
        {showStyleBar && !isLeftDock && (
          <motion.div
            data-chrome-occluder="bottom"
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            className={`pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-2xl flex-wrap justify-center max-w-[96vw] ${surfaceCls}`}
          >
            {/* Color Swatches + Custom Brand Palette */}
            <div className="flex items-center gap-1.5">
              {DESIGN_PALETTE.map((swatch) => {
                const selected = activeColor.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <IconButton
                    key={swatch.hex}
                    label={`${swatch.name} (${swatch.hex})`}
                    pressed={selected}
                    onClick={() => onSelectColor(swatch.hex)}
                    className={`w-5 h-5 rounded-full transition-transform relative ${
                      selected
                        ? 'scale-125 ring-2 ring-offset-2 ring-indigo-500'
                        : 'hover:scale-110'
                    } ${darkMode ? 'ring-offset-zinc-900' : 'ring-offset-white'}`}
                    style={{
                      backgroundColor: swatch.hex,
                      border: '1px solid rgba(0,0,0,0.12)',
                    }}
                  />
                );
              })}

              {customSwatches.slice(0, 4).map((hex, i) => (
                <IconButton
                  key={`${hex}-${i}`}
                  label={`Brand Swatch (${hex})`}
                  pressed={activeColor.toLowerCase() === hex.toLowerCase()}
                  onClick={() => onSelectColor(hex)}
                  className="w-4 h-4 rounded-md border border-black/15 hover:scale-110 transition-transform"
                  style={{ backgroundColor: hex }}
                />
              ))}

              <div
                title="Custom Color Wheel"
                className="w-5 h-5 rounded-full overflow-hidden border border-zinc-400/40 cursor-pointer flex items-center justify-center ml-0.5"
                style={{
                  background:
                    'conic-gradient(from 90deg, #f43f5e, #f59e0b, #fde047, #10b981, #0ea5e9, #6366f1, #ec4899, #f43f5e)',
                }}
              >
                <AccessibleInput
                  type="color"
                  value={activeColor}
                  onChange={(e) => onSelectColor(e.target.value)}
                  srOnlyLabel="Custom Color Wheel"
                  className="opacity-0 w-full h-full cursor-pointer"
                />
              </div>
            </div>

            {/* Stroke Width Selector */}
            {(activeTool === 'pen' ||
              activeTool === 'highlighter' ||
              activeTool === 'connector' ||
              isShapeActive ||
              selectedCount > 0) && (
              <div className="flex items-center gap-1 pl-2 border-l border-zinc-500/20">
                {[2, 4, 8].map((w) => (
                  <IconButton
                    key={w}
                    onClick={() => onSelectStrokeWidth(w)}
                    label={`Stroke ${w}px`}
                    pressed={strokeWidth === w}
                    className={`w-7 h-6 rounded-lg flex items-center justify-center transition ${
                      strokeWidth === w
                        ? 'bg-indigo-500/15 text-indigo-500'
                        : 'opacity-60 hover:opacity-100'
                    }`}
                  >
                    <span
                      className="rounded-full bg-current"
                      style={{ width: 14, height: Math.max(2, w * 0.75) }}
                    />
                  </IconButton>
                ))}
              </div>
            )}

            {isShapeActive && (
              <IconButton
                onClick={onToggleShapeFilled}
                label={shapeFilled ? 'Shape style: Filled' : 'Shape style: Outline'}
                pressed={shapeFilled}
                className={`px-2 py-0.5 rounded-lg text-[11px] font-medium border transition ${
                  shapeFilled
                    ? 'bg-indigo-500 text-white border-indigo-500'
                    : 'border-zinc-500/25 opacity-75 hover:opacity-100'
                }`}
              >
                {shapeFilled ? 'Filled' : 'Outline'}
              </IconButton>
            )}

            {hasSelectedConnector && (
              <IconButton
                onClick={onToggleSelectedConnectorFlow}
                label="Toggle Flow Pulse"
                className="px-2.5 py-0.5 rounded-lg text-[11px] font-semibold bg-indigo-500/12 text-indigo-500 hover:bg-indigo-500/20 transition"
              >
                Toggle Flow Pulse
              </IconButton>
            )}

            {connectableSelectedCount >= 2 && (
              <IconButton
                onClick={onConnectSelected}
                label={`Chain-connect ${connectableSelectedCount} selected items`}
                tooltip="Chain-connect selected items"
                className="px-2.5 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold flex items-center gap-1 shadow-xs transition"
              >
                <Cable className="w-3 h-3" /> Link {connectableSelectedCount}
              </IconButton>
            )}

            {selectedCount >= 2 && (
              <div className="flex items-center gap-1 pl-2 border-l border-zinc-500/20">
                <IconButton
                  onClick={onQuickAlignCenter}
                  label="Align Centers"
                  className="p-1.5 rounded-lg hover:bg-zinc-500/15 transition"
                >
                  <AlignCenterVertical className="w-3.5 h-3.5" />
                </IconButton>
                <IconButton
                  onClick={onQuickTidyGrid}
                  label="Tidy into Grid"
                  className="p-1.5 rounded-lg hover:bg-zinc-500/15 transition"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </IconButton>
                <IconButton
                  onClick={onGroupSelected}
                  label="Group selected"
                  tooltip="Group (Ctrl+G)"
                  className="p-1.5 rounded-lg hover:bg-zinc-500/15 transition"
                >
                  <Group className="w-3.5 h-3.5" />
                </IconButton>
              </div>
            )}

            {connectableSelectedCount >= 1 && (
              <>
                <IconButton
                  onClick={onAIBranchSelected}
                  label="AI-generate 4 connected sticky branches"
                  className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:opacity-95 text-white text-[11px] font-semibold flex items-center gap-1 shadow-xs transition"
                >
                  <GitBranch className="w-3 h-3" /> AI Branch
                </IconButton>
                <IconButton
                  onClick={onAISketchToUISelected}
                  label="Synthesize a live interactive UI card from selection"
                  className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 hover:opacity-95 text-white text-[11px] font-semibold flex items-center gap-1 shadow-xs transition"
                >
                  <AppWindow className="w-3 h-3" /> Sketch → UI
                </IconButton>
              </>
            )}

            {selectedCount > 0 && (
              <div className="flex items-center gap-1 pl-2 border-l border-zinc-500/20">
                <span className="text-[10px] font-mono opacity-65 px-1">{selectedCount} sel</span>
                <IconButton
                  onClick={onCopyStyle}
                  label="Copy Style"
                  tooltip="Copy Style (Alt+C)"
                  className="p-1.5 rounded-lg hover:bg-zinc-500/15 transition"
                >
                  <Pipette className="w-3.5 h-3.5" />
                </IconButton>
                {copiedStyle && (
                  <IconButton
                    onClick={onPasteStyle}
                    label="Paste Style"
                    tooltip="Paste Style (Alt+V)"
                    className="p-1.5 rounded-lg bg-indigo-500/15 text-indigo-500 hover:bg-indigo-500/25 transition"
                  >
                    <Paintbrush className="w-3.5 h-3.5" />
                  </IconButton>
                )}
                <IconButton
                  onClick={onToggleLockSelected}
                  label="Lock or unlock selected"
                  tooltip="Lock/Unlock (Ctrl+Shift+L)"
                  className="p-1.5 rounded-lg hover:bg-zinc-500/15 transition"
                >
                  <Lock className="w-3.5 h-3.5" />
                </IconButton>
                <IconButton
                  onClick={onDuplicateSelected}
                  label="Duplicate selected"
                  tooltip="Duplicate (Ctrl+D)"
                  className="p-1.5 rounded-lg hover:bg-zinc-500/15 transition"
                >
                  <Copy className="w-3.5 h-3.5" />
                </IconButton>
                <IconButton
                  onClick={onDeleteSelected}
                  label="Delete selected"
                  tooltip="Delete (Backspace / Del)"
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </IconButton>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stamp Picker Popover */}
      <AnimatePresence>
        {stampsMenuOpen && (
          <motion.div
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.15 }}
            className={`pointer-events-auto flex items-center gap-1.5 p-2 rounded-2xl flex-wrap justify-center max-w-[92vw] ${
              isLeftDock ? 'order-2 max-w-[260px]' : ''
            } ${surfaceCls}`}
          >
            {STUDIO_STAMPS.map((st) => (
              <IconButton
                key={st.kind}
                label={`Stamp: ${st.label}`}
                pressed={activeStampKind === st.kind && activeTool === 'stamp'}
                onClick={() => {
                  onSelectStampKind(st.kind);
                  onSelectTool('stamp');
                  setStampsMenuOpen(false);
                }}
                className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border transition hover:scale-105 ${
                  activeStampKind === st.kind && activeTool === 'stamp'
                    ? 'ring-2 ring-indigo-500'
                    : ''
                }`}
                style={{ backgroundColor: st.bg, color: st.fg, borderColor: st.border }}
              >
                {st.label}
              </IconButton>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Shapes Popover */}
      <AnimatePresence>
        {shapesMenuOpen && (
          <motion.div
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.15 }}
            className={`pointer-events-auto flex items-center gap-1 p-1.5 rounded-2xl ${
              isLeftDock ? 'order-2 flex-col items-stretch' : ''
            } ${surfaceCls}`}
          >
            {SHAPE_TOOLS.map((st) => {
              const active = activeTool === st.id;
              return (
                <IconButton
                  key={st.id}
                  label={`${st.label} (${st.shortcut})`}
                  pressed={active}
                  onClick={() => {
                    setLastShapeTool(st.id);
                    onSelectTool(st.id);
                    setShapesMenuOpen(false);
                  }}
                  className={`px-2.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : darkMode
                      ? 'hover:bg-zinc-800 text-zinc-300'
                      : 'hover:bg-zinc-100 text-zinc-700'
                  }`}
                >
                  {st.icon}
                  <span className="hidden sm:inline">{st.label}</span>
                  <kbd className="text-[10px] font-mono opacity-60">{st.shortcut}</kbd>
                </IconButton>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Primary Toolbox Dock */}
      <nav
        aria-label="Canvas Toolbox"
        data-chrome-occluder={isLeftDock ? 'left' : 'bottom'}
        className={`pointer-events-auto flex ${
          isLeftDock
            ? 'order-1 flex-col max-h-[82vh] overflow-y-auto'
            : 'flex-row flex-nowrap overflow-x-auto max-w-[96vw]'
        } items-center gap-0.5 p-1.5 rounded-2xl ${surfaceCls}`}
      >
        {visibleDockItems.map((item) => {
          const isActive = activeTool === item.id && !isWidgetsOpen;
          return (
            <IconButton
              key={item.id}
              label={item.label}
              pressed={isActive}
              expanded={item.id === 'stamp' ? stampsMenuOpen : undefined}
              onClick={() => {
                setShapesMenuOpen(false);
                if (item.id === 'stamp') {
                  setStampsMenuOpen((v) => !v);
                } else {
                  setStampsMenuOpen(false);
                }
                onSelectTool(item.id);
              }}
              className={`relative ${padCls} rounded-xl transition-colors ${
                isActive
                  ? 'text-white'
                  : darkMode
                  ? 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
                  : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/80'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="dockActivePill"
                  transition={
                    reducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 500, damping: 34 }
                  }
                  className="absolute inset-0 rounded-xl bg-indigo-600 shadow-xs"
                />
              )}
              <span className="relative z-10">{item.icon}</span>
            </IconButton>
          );
        })}

        {/* Shapes Group Button */}
        <IconButton
          label={`Shapes (${currentShapeMeta.label})`}
          pressed={isShapeActive && !isWidgetsOpen}
          expanded={shapesMenuOpen}
          onClick={() => {
            setStampsMenuOpen(false);
            if (!isShapeActive) {
              onSelectTool(lastShapeTool);
            }
            setShapesMenuOpen((v) => !v);
          }}
          className={`relative ${padCls} rounded-xl flex items-center gap-1 transition-colors ${
            isShapeActive && !isWidgetsOpen
              ? 'text-white'
              : darkMode
              ? 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
              : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/80'
          }`}
        >
          {isShapeActive && !isWidgetsOpen && (
            <motion.span
              layoutId="dockActivePill"
              transition={
                reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 34 }
              }
              className="absolute inset-0 rounded-xl bg-indigo-600 shadow-xs"
            />
          )}
          <span className="relative z-10 flex items-center gap-1">
            {currentShapeMeta.icon}
            <span className="text-[9px] opacity-70" aria-hidden="true">▾</span>
          </span>
        </IconButton>

        {/* Insert Image / Screenshot Tool (I) */}
        <IconButton
          label="Insert Image"
          tooltip="Insert Image / PDF / CSV (or Paste Ctrl+V)"
          onClick={() => {
            setShapesMenuOpen(false);
            setStampsMenuOpen(false);
            imageInputRef.current?.click();
          }}
          className={`${padCls} rounded-xl transition-colors ${
            darkMode
              ? 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
              : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/80'
          }`}
        >
          <ImagePlus className="w-4 h-4" />
        </IconButton>
        <AccessibleInput
          ref={imageInputRef}
          type="file"
          accept="image/*,.pdf,application/pdf,.csv,text/csv"
          multiple
          srOnlyLabel="Insert Image, PDF, or CSV file"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onInsertImageFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />

        <div className={isLeftDock ? 'h-px w-6 bg-zinc-500/20 my-1' : 'w-px h-6 bg-zinc-500/20 mx-1'} />

        {/* 10 Designer Widgets Launcher */}
        <IconButton
          data-slot-trigger="widgets"
          onClick={() => {
            setShapesMenuOpen(false);
            setStampsMenuOpen(false);
            onToggleWidgetsDrawer();
          }}
          label="Designer Widgets"
          tooltip="10 Designer Widgets (W)"
          expanded={isWidgetsOpen}
          className={`px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
            isWidgetsOpen
              ? 'bg-indigo-600 text-white shadow-xs'
              : darkMode
              ? 'text-zinc-300 hover:bg-zinc-800'
              : 'text-zinc-700 hover:bg-zinc-100'
          }`}
        >
          <Blocks
            className="w-4 h-4 text-indigo-500"
            style={isWidgetsOpen ? { color: '#fff' } : undefined}
          />
          {!isLeftDock && <span className="hidden sm:inline">Widgets</span>}
          {!isLeftDock && (
            <span
              className={`text-[10px] font-mono px-1.5 rounded-full ${
                isWidgetsOpen ? 'bg-white/20 text-white' : 'bg-indigo-500/12 text-indigo-500'
              }`}
            >
              10
            </span>
          )}
        </IconButton>

        {/* AI Copilot Dock Pill */}
        <IconButton
          data-slot-trigger="aiCopilot"
          onClick={() => {
            setShapesMenuOpen(false);
            setStampsMenuOpen(false);
            onToggleAICopilot();
          }}
          label="AI Design & Ideation Copilot"
          tooltip="AI Design & Ideation Copilot (Ctrl/Cmd + K)"
          expanded={isAICopilotOpen}
          className={`px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
            isAICopilotOpen
              ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-xs'
              : darkMode
              ? 'text-violet-300 hover:bg-zinc-800'
              : 'text-violet-700 hover:bg-violet-50'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          {!isLeftDock && <span className="hidden md:inline">AI</span>}
        </IconButton>

        <div className={isLeftDock ? 'h-px w-6 bg-zinc-500/20 my-1' : 'w-px h-6 bg-zinc-500/20 mx-1'} />

        {/* Undo / Redo */}
        <IconButton
          disabled={!canUndo}
          onClick={onUndo}
          label="Undo"
          tooltip="Undo (Ctrl+Z)"
          className={`${padCls} rounded-xl disabled:opacity-30 hover:bg-zinc-500/15 transition`}
        >
          <Undo2 className="w-4 h-4" />
        </IconButton>
        <IconButton
          disabled={!canRedo}
          onClick={onRedo}
          label="Redo"
          tooltip="Redo (Ctrl+Y)"
          className={`${padCls} rounded-xl disabled:opacity-30 hover:bg-zinc-500/15 transition`}
        >
          <Redo2 className="w-4 h-4" />
        </IconButton>
      </nav>
    </div>
    </>
  );
});
