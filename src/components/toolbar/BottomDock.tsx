import React, { useRef, useState } from 'react';
import {
  AppWindow,
  ArrowUpRight,
  Blocks,
  Bot,
  Cable,
  Circle,
  Columns3,
  Copy,
  Diamond,
  Eraser,
  Frame,
  GitBranch,
  Hand,
  Highlighter,
  ImagePlus,
  MessageCircle,
  MousePointer2,
  Pencil,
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
import type { ShapeKind, ToolType } from '../../types/whiteboard';
import { DESIGN_PALETTE } from '../../data/settingsRegistry';

interface BottomDockProps {
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  onInsertImageFiles: (files: FileList | File[]) => void;
  activeColor: string;
  onSelectColor: (hex: string) => void;
  strokeWidth: number;
  onSelectStrokeWidth: (w: number) => void;
  shapeFilled: boolean;
  onToggleShapeFilled: () => void;
  selectedCount: number;
  connectableSelectedCount: number;
  hasSelectedConnector: boolean;
  onConnectSelected: () => void;
  onToggleSelectedConnectorFlow: () => void;
  onAIBranchSelected: () => void;
  onAISketchToUISelected: () => void;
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

export const BottomDock: React.FC<BottomDockProps> = ({
  activeTool,
  onSelectTool,
  onInsertImageFiles,
  activeColor,
  onSelectColor,
  strokeWidth,
  onSelectStrokeWidth,
  shapeFilled,
  onToggleShapeFilled,
  selectedCount,
  connectableSelectedCount,
  hasSelectedConnector,
  onConnectSelected,
  onToggleSelectedConnectorFlow,
  onAIBranchSelected,
  onAISketchToUISelected,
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
  darkMode,
  glassmorphism,
  reducedMotion,
}) => {
  const [shapesMenuOpen, setShapesMenuOpen] = useState(false);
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
    isShapeActive;

  const surfaceCls = [
    'border transition-all',
    glassmorphism ? 'backdrop-blur-2xl' : '',
    darkMode
      ? 'bg-zinc-900/92 border-zinc-800/90 text-zinc-100 shadow-[0_20px_50px_rgba(0,0,0,0.6)] ring-1 ring-white/5'
      : 'bg-white/92 border-zinc-200/85 text-zinc-900 shadow-[0_18px_44px_rgba(15,23,42,0.12)] ring-1 ring-black/[0.03]',
  ].join(' ');

  const currentShapeMeta =
    SHAPE_TOOLS.find((s) => s.id === activeTool) ||
    SHAPE_TOOLS.find((s) => s.id === lastShapeTool) ||
    SHAPE_TOOLS[0];

  return (
    <div className="fixed bottom-4 inset-x-0 z-40 pointer-events-none flex flex-col items-center gap-2 px-3">
      {/* Contextual Color, Stroke, Connection & AI Style Bar */}
      <AnimatePresence>
        {showStyleBar && (
          <motion.div
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            className={`pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-2xl flex-wrap justify-center ${surfaceCls}`}
          >
            {/* Color Swatches */}
            <div className="flex items-center gap-1.5">
              {DESIGN_PALETTE.map((swatch) => {
                const selected = activeColor.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    title={`${swatch.name} (${swatch.hex})`}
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

              <label
                title="Custom Color Wheel"
                className="w-5 h-5 rounded-full overflow-hidden border border-zinc-400/40 cursor-pointer flex items-center justify-center ml-0.5"
                style={{
                  background:
                    'conic-gradient(from 90deg, #f43f5e, #f59e0b, #fde047, #10b981, #0ea5e9, #6366f1, #ec4899, #f43f5e)',
                }}
              >
                <input
                  type="color"
                  value={activeColor}
                  onChange={(e) => onSelectColor(e.target.value)}
                  className="opacity-0 w-full h-full cursor-pointer"
                />
              </label>
            </div>

            {/* Stroke Width Selector */}
            {(activeTool === 'pen' ||
              activeTool === 'highlighter' ||
              activeTool === 'connector' ||
              isShapeActive ||
              selectedCount > 0) && (
              <div className="flex items-center gap-1 pl-2 border-l border-zinc-500/20">
                {[2, 4, 8].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => onSelectStrokeWidth(w)}
                    title={`Stroke ${w}px`}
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
                  </button>
                ))}
              </div>
            )}

            {/* Fill Toggle for Shapes */}
            {isShapeActive && (
              <button
                type="button"
                onClick={onToggleShapeFilled}
                className={`px-2 py-0.5 rounded-lg text-[11px] font-medium border transition ${
                  shapeFilled
                    ? 'bg-indigo-500 text-white border-indigo-500'
                    : 'border-zinc-500/25 opacity-75 hover:opacity-100'
                }`}
              >
                {shapeFilled ? 'Filled' : 'Outline'}
              </button>
            )}

            {/* Connector Flow Toggle when a connector is selected */}
            {hasSelectedConnector && (
              <button
                type="button"
                onClick={onToggleSelectedConnectorFlow}
                className="px-2.5 py-0.5 rounded-lg text-[11px] font-semibold bg-indigo-500/12 text-indigo-500 hover:bg-indigo-500/20 transition"
              >
                Toggle Flow Pulse
              </button>
            )}

            {/* Quick Link 2+ Selected Stickies/Shapes */}
            {connectableSelectedCount >= 2 && (
              <button
                type="button"
                onClick={onConnectSelected}
                title="Chain-connect selected stickies/shapes"
                className="px-2.5 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold flex items-center gap-1 shadow-xs transition"
              >
                <Cable className="w-3 h-3" /> Link {connectableSelectedCount}
              </button>
            )}

            {/* Quick AI Mind-Map Branch & Sketch -> UI when 1+ Connectable Item Selected */}
            {connectableSelectedCount >= 1 && (
              <>
                <button
                  type="button"
                  onClick={onAIBranchSelected}
                  title="AI-generate 4 connected sticky branches"
                  className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:opacity-95 text-white text-[11px] font-semibold flex items-center gap-1 shadow-xs transition"
                >
                  <GitBranch className="w-3 h-3" /> AI Branch
                </button>
                <button
                  type="button"
                  onClick={onAISketchToUISelected}
                  title="Synthesize a live interactive UI card from selection"
                  className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 hover:opacity-95 text-white text-[11px] font-semibold flex items-center gap-1 shadow-xs transition"
                >
                  <AppWindow className="w-3 h-3" /> Sketch → UI
                </button>
              </>
            )}

            {/* Selection Actions */}
            {selectedCount > 0 && (
              <div className="flex items-center gap-1 pl-2 border-l border-zinc-500/20">
                <span className="text-[10px] font-mono opacity-65 px-1">{selectedCount} sel</span>
                <button
                  type="button"
                  onClick={onDuplicateSelected}
                  title="Duplicate (Ctrl+D)"
                  className="p-1.5 rounded-lg hover:bg-zinc-500/15 transition"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onDeleteSelected}
                  title="Delete (Backspace / Del)"
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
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
            className={`pointer-events-auto flex items-center gap-1 p-1.5 rounded-2xl ${surfaceCls}`}
          >
            {SHAPE_TOOLS.map((st) => {
              const active = activeTool === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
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
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Primary Bottom Toolbox Dock */}
      <nav
        aria-label="Canvas Toolbox"
        className={`pointer-events-auto flex items-center gap-0.5 p-1.5 rounded-2xl ${surfaceCls}`}
      >
        {[
          { id: 'select' as ToolType, label: 'Select (V)', icon: <MousePointer2 className="w-4 h-4" /> },
          { id: 'hand' as ToolType, label: 'Pan Canvas (H)', icon: <Hand className="w-4 h-4" /> },
          { id: 'frame' as ToolType, label: 'Section Frame (F)', icon: <Frame className="w-4 h-4" /> },
          { id: 'pen' as ToolType, label: 'Freehand Pen (P)', icon: <Pencil className="w-4 h-4" /> },
          {
            id: 'highlighter' as ToolType,
            label: 'Marker Highlighter (M)',
            icon: <Highlighter className="w-4 h-4" />,
          },
          { id: 'eraser' as ToolType, label: 'Eraser (E)', icon: <Eraser className="w-4 h-4" /> },
          { id: 'sticky' as ToolType, label: 'Sticky Note (S)', icon: <StickyNote className="w-4 h-4" /> },
          {
            id: 'connector' as ToolType,
            label: 'Magnetic Sticky Connector (L)',
            icon: <Cable className="w-4 h-4" />,
          },
          {
            id: 'agent' as ToolType,
            label: 'AI Agent Pipeline Node (N)',
            icon: <Bot className="w-4 h-4" />,
          },
          {
            id: 'swimlane' as ToolType,
            label: 'Smart Kanban Swimlane / Table (B)',
            icon: <Columns3 className="w-4 h-4" />,
          },
          {
            id: 'comment' as ToolType,
            label: 'Spatial Pin Comment (Q)',
            icon: <MessageCircle className="w-4 h-4" />,
          },
        ].map((item) => {
          const isActive = activeTool === item.id && !isWidgetsOpen;
          return (
            <button
              key={item.id}
              type="button"
              title={item.label}
              aria-label={item.label}
              onClick={() => {
                setShapesMenuOpen(false);
                onSelectTool(item.id);
              }}
              className={`relative p-2.5 rounded-xl transition-colors ${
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
            </button>
          );
        })}

        {/* Shapes Group Button */}
        <button
          type="button"
          title={`Shapes (${currentShapeMeta.label})`}
          aria-label="Shapes"
          onClick={() => {
            if (!isShapeActive) {
              onSelectTool(lastShapeTool);
            }
            setShapesMenuOpen((v) => !v);
          }}
          className={`relative px-2.5 py-2.5 rounded-xl flex items-center gap-1 transition-colors ${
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
            <span className="text-[9px] opacity-70">▾</span>
          </span>
        </button>

        {/* Insert Image / Screenshot Tool (I) */}
        <button
          type="button"
          title="Insert Image / Screenshot (I or Paste Ctrl+V)"
          aria-label="Insert Image"
          onClick={() => {
            setShapesMenuOpen(false);
            imageInputRef.current?.click();
          }}
          className={`p-2.5 rounded-xl transition-colors ${
            darkMode
              ? 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
              : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/80'
          }`}
        >
          <ImagePlus className="w-4 h-4" />
        </button>
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*,.pdf,application/pdf,.csv,text/csv"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onInsertImageFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />

        <div className="w-px h-6 bg-zinc-500/20 mx-1" />

        {/* 10 Designer Widgets Launcher */}
        <button
          type="button"
          onClick={() => {
            setShapesMenuOpen(false);
            onToggleWidgetsDrawer();
          }}
          title="10 Designer Widgets (W)"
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
          <span className="hidden sm:inline">Widgets</span>
          <span
            className={`text-[10px] font-mono px-1.5 rounded-full ${
              isWidgetsOpen ? 'bg-white/20 text-white' : 'bg-indigo-500/12 text-indigo-500'
            }`}
          >
            10
          </span>
        </button>

        {/* AI Copilot Dock Pill */}
        <button
          type="button"
          onClick={() => {
            setShapesMenuOpen(false);
            onToggleAICopilot();
          }}
          title="AI Design & Ideation Copilot (Ctrl/Cmd + K)"
          className={`px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
            isAICopilotOpen
              ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-xs'
              : darkMode
              ? 'text-violet-300 hover:bg-zinc-800'
              : 'text-violet-700 hover:bg-violet-50'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span className="hidden md:inline">AI</span>
        </button>

        <div className="w-px h-6 bg-zinc-500/20 mx-1" />

        {/* Undo / Redo */}
        <button
          type="button"
          disabled={!canUndo}
          onClick={onUndo}
          title="Undo (Ctrl+Z)"
          className="p-2.5 rounded-xl disabled:opacity-30 hover:bg-zinc-500/15 transition"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={!canRedo}
          onClick={onRedo}
          title="Redo (Ctrl+Y)"
          className="p-2.5 rounded-xl disabled:opacity-30 hover:bg-zinc-500/15 transition"
        >
          <Redo2 className="w-4 h-4" />
        </button>
      </nav>
    </div>
  );
};
