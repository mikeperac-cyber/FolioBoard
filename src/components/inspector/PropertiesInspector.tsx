import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpToLine,
  Columns3,
  Expand,
  Group,
  LayoutGrid,
  Lock,
  Paintbrush,
  Pipette,
  Sliders,
  Ungroup,
  Unlock,
} from 'lucide-react';
import type {
  CanvasElement,
  ConnectorEndCap,
  ConnectorRouting,
  ConnectorStartCap,
  CopiedElementStyle,
} from '../../types/whiteboard';
import type { AlignMode, DistributeAxis, MatchSizeMode, ZOrderAction } from '../../services/layoutOperations';
import {
  buildElementCssSnippet,
  buildElementTailwindClasses,
} from '../../services/studioWorkflows';

export type ElementPatchInput =
  | Partial<CanvasElement>
  | ((el: CanvasElement) => Partial<CanvasElement>);

interface PropertiesInspectorProps {
  selectedElements: CanvasElement[];
  darkMode: boolean;
  copiedStyle: CopiedElementStyle | null;
  onPatchElements: (ids: string[], patch: ElementPatchInput, actionLabel?: string) => void;
  onPreviewPatchElements?: (ids: string[], patch: ElementPatchInput, actionLabel?: string) => void;
  onAlign: (mode: AlignMode) => void;
  onDistribute: (axis: DistributeAxis) => void;
  onMatchSize: (dim: MatchSizeMode) => void;
  onTidyGrid: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onToggleLock: () => void;
  onReorderZ: (action: ZOrderAction) => void;
  onCopyStyle: () => void;
  onPasteStyle: () => void;
  onFlip?: (axis: 'horizontal' | 'vertical') => void;
  onBeautifyStroke?: () => void;
  onSaveAsComponent?: () => void;
  suppressed?: boolean;
}

export const PropertiesInspector: React.FC<PropertiesInspectorProps> = React.memo(({
  selectedElements,
  darkMode,
  copiedStyle,
  onPatchElements,
  onPreviewPatchElements,
  onAlign,
  onDistribute,
  onMatchSize,
  onTidyGrid,
  onGroup,
  onUngroup,
  onToggleLock,
  onReorderZ,
  onCopyStyle,
  onPasteStyle,
  onFlip,
  onBeautifyStroke,
  onSaveAsComponent,
  suppressed = false,
}) => {
  const first = selectedElements[0];
  const [geomDraft, setGeomDraft] = useState({ x: '', y: '', w: '', h: '' });
  const [multiStep, setMultiStep] = useState<number>(16);
  const [multiSizeDraft, setMultiSizeDraft] = useState({ w: '', h: '' });
  const [copiedToken, setCopiedToken] = useState<'css' | 'tw' | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const activeSliderRef = useRef<{
    ids: string[];
    patch: Partial<CanvasElement>;
    actionLabel: string;
  } | null>(null);

  useEffect(() => {
    setCopiedToken(null);
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, [first?.id]);

  useEffect(() => {
    if (selectedElements.length === 1 && first && first.type !== 'connector') {
      const nextX = String(Math.round(first.x));
      const nextY = String(Math.round(first.y));
      const nextW = String(Math.round(first.width));
      const nextH = String(Math.round(first.height));
      setGeomDraft((prev) =>
        prev.x === nextX && prev.y === nextY && prev.w === nextW && prev.h === nextH
          ? prev
          : { x: nextX, y: nextY, w: nextW, h: nextH }
      );
    } else if (selectedElements.length > 1) {
      const resizable = selectedElements.filter((e) => e.type !== 'connector');
      if (resizable.length > 0) {
        const sameW = resizable.every((e) => Math.round(e.width) === Math.round(resizable[0].width));
        const sameH = resizable.every((e) => Math.round(e.height) === Math.round(resizable[0].height));
        const nextW = sameW ? String(Math.round(resizable[0].width)) : '';
        const nextH = sameH ? String(Math.round(resizable[0].height)) : '';
        setMultiSizeDraft((prev) =>
          prev.w === nextW && prev.h === nextH ? prev : { w: nextW, h: nextH }
        );
      }
    }
  }, [selectedElements, first?.id, first?.x, first?.y, first?.width, first?.height, first?.type]);

  if (selectedElements.length === 0 || suppressed) return null;

  const ids = selectedElements.map((e) => e.id);
  const movableIds = selectedElements
    .filter((e) => e.type !== 'connector')
    .map((e) => e.id);
  const cornerIds = selectedElements
    .filter((e) => e.type !== 'connector' && e.type !== 'pen')
    .map((e) => e.id);
  const stickyIds = selectedElements.filter((e) => e.type === 'sticky').map((e) => e.id);
  const connectorIds = selectedElements.filter((e) => e.type === 'connector').map((e) => e.id);
  const allLocked = selectedElements.every((e) => Boolean(e.locked));
  const hasGroup = selectedElements.some((e) => Boolean(e.groupId));
  const hasConnector = connectorIds.length > 0;
  const hasSticky = stickyIds.length > 0;

  const handleSliderChange = (
    targetIds: string[],
    patch: Partial<CanvasElement>,
    actionLabel: string
  ) => {
    if (onPreviewPatchElements) {
      activeSliderRef.current = { ids: targetIds, patch, actionLabel };
      onPreviewPatchElements(targetIds, patch, actionLabel);
    } else {
      onPatchElements(targetIds, patch, actionLabel);
    }
  };

  const handleSliderCommit = () => {
    const active = activeSliderRef.current;
    if (!active) return;
    activeSliderRef.current = null;
    onPatchElements(active.ids, active.patch, active.actionLabel);
  };

  const commitGeom = (field: 'x' | 'y' | 'w' | 'h', raw: string) => {
    const trimmed = raw.trim();
    const parsed = trimmed === '' ? NaN : Number(trimmed);
    if (!Number.isFinite(parsed)) {
      setGeomDraft({
        x: String(Math.round(first.x)),
        y: String(Math.round(first.y)),
        w: String(Math.round(first.width)),
        h: String(Math.round(first.height)),
      });
      return;
    }
    if (field === 'x') onPatchElements(ids, { x: Math.round(parsed) }, 'Inspector position');
    else if (field === 'y') onPatchElements(ids, { y: Math.round(parsed) }, 'Inspector position');
    else if (field === 'w') onPatchElements(ids, { width: Math.max(24, Math.round(parsed)) }, 'Inspector size');
    else onPatchElements(ids, { height: Math.max(24, Math.round(parsed)) }, 'Inspector size');
  };

  const inputCls = `w-full px-2 py-1 rounded-lg border text-[11px] font-mono focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
    darkMode
      ? 'bg-zinc-800/85 border-zinc-700 text-zinc-100'
      : 'bg-zinc-50 border-zinc-200 text-zinc-900'
  }`;

  const btnCls = `p-1.5 rounded-lg border text-[11px] transition flex items-center justify-center ${
    darkMode
      ? 'border-zinc-700/80 hover:bg-zinc-800 text-zinc-300'
      : 'border-zinc-200 hover:bg-zinc-100 text-zinc-700'
  }`;

  return (
    <div
      aria-label="Properties Inspector"
      data-dock-panel="properties-inspector"
      data-chrome-occluder="right"
      aria-hidden={suppressed || undefined}
      inert={suppressed || undefined}
      className={`w-full h-full flex flex-col min-h-0 overflow-hidden ${
        darkMode ? 'text-zinc-100' : 'text-zinc-900'
      }`}
    >
      <div className="shrink-0 px-3.5 py-2.5 border-b border-zinc-500/15 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-semibold">
          <Sliders className="w-3.5 h-3.5 text-indigo-500" />
          <span>
            {selectedElements.length === 1
              ? `${first.type} Inspector`
              : `${selectedElements.length} Selected`}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Copy Style (Alt+C)"
            onClick={onCopyStyle}
            className={btnCls}
          >
            <Pipette className="w-3 h-3" />
          </button>
          {copiedStyle && (
            <button
              type="button"
              title="Paste Style (Alt+V)"
              onClick={onPasteStyle}
              className="p-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 transition"
            >
              <Paintbrush className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            title={allLocked ? 'Unlock (Ctrl+Shift+L)' : 'Lock (Ctrl+Shift+L)'}
            onClick={onToggleLock}
            className={`${btnCls} ${allLocked ? 'bg-amber-500/20 text-amber-500 border-amber-500/40' : ''}`}
          >
            {allLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto dock-scroll-container p-3.5 space-y-3">

      {/* Locked Notice */}
      {allLocked && (
        <div className="px-2.5 py-1.5 rounded-xl bg-amber-500/12 border border-amber-500/30 text-amber-500 text-[10px] font-semibold">
          Locked — unlock to edit properties
        </div>
      )}

      {/* Numeric Geometry */}
      {selectedElements.length === 1 && first.type !== 'connector' && (
        <fieldset
          disabled={allLocked}
          className={`grid grid-cols-2 gap-1.5 border-0 p-0 m-0 ${allLocked ? 'opacity-50 pointer-events-none' : ''}`}
        >
          <label className="text-[10px] text-zinc-500">
            X
            <input
              type="number"
              value={geomDraft.x}
              onChange={(e) => setGeomDraft((d) => ({ ...d, x: e.target.value }))}
              onBlur={() => commitGeom('x', geomDraft.x)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitGeom('x', geomDraft.x);
              }}
              className={inputCls}
            />
          </label>
          <label className="text-[10px] text-zinc-500">
            Y
            <input
              type="number"
              value={geomDraft.y}
              onChange={(e) => setGeomDraft((d) => ({ ...d, y: e.target.value }))}
              onBlur={() => commitGeom('y', geomDraft.y)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitGeom('y', geomDraft.y);
              }}
              className={inputCls}
            />
          </label>
          <label className="text-[10px] text-zinc-500">
            W
            <input
              type="number"
              min={24}
              value={geomDraft.w}
              onChange={(e) => setGeomDraft((d) => ({ ...d, w: e.target.value }))}
              onBlur={() => commitGeom('w', geomDraft.w)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitGeom('w', geomDraft.w);
              }}
              className={inputCls}
            />
          </label>
          <label className="text-[10px] text-zinc-500">
            H
            <input
              type="number"
              min={24}
              value={geomDraft.h}
              onChange={(e) => setGeomDraft((d) => ({ ...d, h: e.target.value }))}
              onBlur={() => commitGeom('h', geomDraft.h)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitGeom('h', geomDraft.h);
              }}
              className={inputCls}
            />
          </label>
          <label className="text-[10px] text-zinc-500 col-span-2">
            Rotation ({first.rotation ?? 0}°)
            <input
              type="range"
              min={-180}
              max={180}
              value={first.rotation ?? 0}
              onChange={(e) =>
                handleSliderChange(ids, { rotation: Number(e.target.value) }, 'Inspector rotation')
              }
              onPointerUp={handleSliderCommit}
              onPointerCancel={handleSliderCommit}
              onKeyUp={handleSliderCommit}
              onBlur={handleSliderCommit}
              className="w-full accent-indigo-600"
            />
          </label>
        </fieldset>
      )}

      {/* Multi-Element Relative Move, Resize & Rotation Controls (SC 2.5.7) */}
      {selectedElements.length > 1 && movableIds.length > 0 && (
        <fieldset
          disabled={allLocked}
          className={`space-y-2 border-0 p-0 m-0 ${allLocked ? 'opacity-50 pointer-events-none' : ''}`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Multi-Element Transform
            </span>
            <div className="flex items-center gap-0.5" role="group" aria-label="Move step size">
              {[1, 16, 48].map((stepVal) => (
                <button
                  key={stepVal}
                  type="button"
                  aria-pressed={multiStep === stepVal}
                  onClick={() => setMultiStep(stepVal)}
                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold border transition ${
                    multiStep === stepVal
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : darkMode
                      ? 'border-zinc-700 text-zinc-400 hover:text-zinc-200'
                      : 'border-zinc-200 text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {stepVal}px
                </button>
              ))}
            </div>
          </div>

          {/* Relative X / Y Move Steppers */}
          <div className="grid grid-cols-4 gap-1" role="group" aria-label="Move selected elements">
            <button
              type="button"
              aria-label={`Move selection left by ${multiStep}px`}
              title={`Move left (-${multiStep}px)`}
              onClick={() =>
                onPatchElements(
                  movableIds,
                  (el) => ({ x: Math.round(el.x - multiStep) }),
                  'Inspector multi-move'
                )
              }
              className={btnCls}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label={`Move selection right by ${multiStep}px`}
              title={`Move right (+${multiStep}px)`}
              onClick={() =>
                onPatchElements(
                  movableIds,
                  (el) => ({ x: Math.round(el.x + multiStep) }),
                  'Inspector multi-move'
                )
              }
              className={btnCls}
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label={`Move selection up by ${multiStep}px`}
              title={`Move up (-${multiStep}px)`}
              onClick={() =>
                onPatchElements(
                  movableIds,
                  (el) => ({ y: Math.round(el.y - multiStep) }),
                  'Inspector multi-move'
                )
              }
              className={btnCls}
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label={`Move selection down by ${multiStep}px`}
              title={`Move down (+${multiStep}px)`}
              onClick={() =>
                onPatchElements(
                  movableIds,
                  (el) => ({ y: Math.round(el.y + multiStep) }),
                  'Inspector multi-move'
                )
              }
              className={btnCls}
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Multi-Element Width & Height Steppers + Shared Inputs */}
          <div className="grid grid-cols-2 gap-1.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] text-zinc-500">
                <span>W</span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    aria-label={`Decrease width by ${multiStep}px`}
                    onClick={() =>
                      onPatchElements(
                        movableIds,
                        (el) => ({ width: Math.max(24, Math.round(el.width - multiStep)) }),
                        'Inspector multi-size'
                      )
                    }
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-mono ${btnCls}`}
                  >
                    −
                  </button>
                  <button
                    type="button"
                    aria-label={`Increase width by ${multiStep}px`}
                    onClick={() =>
                      onPatchElements(
                        movableIds,
                        (el) => ({ width: Math.max(24, Math.round(el.width + multiStep)) }),
                        'Inspector multi-size'
                      )
                    }
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-mono ${btnCls}`}
                  >
                    +
                  </button>
                </div>
              </div>
              <input
                type="number"
                min={24}
                aria-label="Set width for all selected elements"
                placeholder="Mixed"
                value={multiSizeDraft.w}
                onChange={(e) => setMultiSizeDraft((d) => ({ ...d, w: e.target.value }))}
                onBlur={() => {
                  const parsed = Number(multiSizeDraft.w.trim());
                  if (multiSizeDraft.w.trim() !== '' && Number.isFinite(parsed)) {
                    onPatchElements(
                      movableIds,
                      { width: Math.max(24, Math.round(parsed)) },
                      'Inspector multi-size'
                    );
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const parsed = Number(multiSizeDraft.w.trim());
                    if (multiSizeDraft.w.trim() !== '' && Number.isFinite(parsed)) {
                      onPatchElements(
                        movableIds,
                        { width: Math.max(24, Math.round(parsed)) },
                        'Inspector multi-size'
                      );
                    }
                  }
                }}
                className={inputCls}
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] text-zinc-500">
                <span>H</span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    aria-label={`Decrease height by ${multiStep}px`}
                    onClick={() =>
                      onPatchElements(
                        movableIds,
                        (el) => ({ height: Math.max(24, Math.round(el.height - multiStep)) }),
                        'Inspector multi-size'
                      )
                    }
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-mono ${btnCls}`}
                  >
                    −
                  </button>
                  <button
                    type="button"
                    aria-label={`Increase height by ${multiStep}px`}
                    onClick={() =>
                      onPatchElements(
                        movableIds,
                        (el) => ({ height: Math.max(24, Math.round(el.height + multiStep)) }),
                        'Inspector multi-size'
                      )
                    }
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-mono ${btnCls}`}
                  >
                    +
                  </button>
                </div>
              </div>
              <input
                type="number"
                min={24}
                aria-label="Set height for all selected elements"
                placeholder="Mixed"
                value={multiSizeDraft.h}
                onChange={(e) => setMultiSizeDraft((d) => ({ ...d, h: e.target.value }))}
                onBlur={() => {
                  const parsed = Number(multiSizeDraft.h.trim());
                  if (multiSizeDraft.h.trim() !== '' && Number.isFinite(parsed)) {
                    onPatchElements(
                      movableIds,
                      { height: Math.max(24, Math.round(parsed)) },
                      'Inspector multi-size'
                    );
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const parsed = Number(multiSizeDraft.h.trim());
                    if (multiSizeDraft.h.trim() !== '' && Number.isFinite(parsed)) {
                      onPatchElements(
                        movableIds,
                        { height: Math.max(24, Math.round(parsed)) },
                        'Inspector multi-size'
                      );
                    }
                  }
                }}
                className={inputCls}
              />
            </div>
          </div>

          {/* Multi-Element Rotation */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] text-zinc-500">
              <span>Rotation ({Math.round(first.rotation ?? 0)}°)</span>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  aria-label="Rotate selection counter-clockwise by 15 degrees"
                  onClick={() =>
                    onPatchElements(
                      movableIds,
                      (el) => {
                        const raw = (el.rotation ?? 0) - 15;
                        const norm = ((raw + 180) % 360 + 360) % 360 - 180;
                        return { rotation: Math.round(norm) };
                      },
                      'Inspector multi-rotation'
                    )
                  }
                  className={`px-1.5 py-0.5 rounded border text-[9px] font-mono ${btnCls}`}
                >
                  −15°
                </button>
                <button
                  type="button"
                  aria-label="Rotate selection clockwise by 15 degrees"
                  onClick={() =>
                    onPatchElements(
                      movableIds,
                      (el) => {
                        const raw = (el.rotation ?? 0) + 15;
                        const norm = ((raw + 180) % 360 + 360) % 360 - 180;
                        return { rotation: Math.round(norm) };
                      },
                      'Inspector multi-rotation'
                    )
                  }
                  className={`px-1.5 py-0.5 rounded border text-[9px] font-mono ${btnCls}`}
                >
                  +15°
                </button>
              </div>
            </div>
            <input
              type="range"
              aria-label="Set rotation for selected elements"
              min={-180}
              max={180}
              value={first.rotation ?? 0}
              onChange={(e) =>
                onPatchElements(
                  movableIds,
                  { rotation: Number(e.target.value) },
                  'Inspector multi-rotation'
                )
              }
              className="w-full accent-indigo-600"
            />
          </div>
        </fieldset>
      )}

      {/* Opacity & Radius */}
      <fieldset
        disabled={allLocked}
        className={`space-y-2 pt-1 border-0 border-t border-zinc-500/15 p-0 m-0 ${allLocked ? 'opacity-50 pointer-events-none' : ''}`}
      >
        <label className="block text-[10px] text-zinc-500">
          Opacity ({Math.round((first.opacity ?? 1) * 100)}%)
          <input
            type="range"
            min={0.15}
            max={1}
            step={0.05}
            value={first.opacity ?? 1}
            onChange={(e) =>
              handleSliderChange(ids, { opacity: Number(e.target.value) }, 'Inspector opacity')
            }
            onPointerUp={handleSliderCommit}
            onPointerCancel={handleSliderCommit}
            onKeyUp={handleSliderCommit}
            onBlur={handleSliderCommit}
            className="w-full accent-indigo-600"
          />
        </label>

        {cornerIds.length > 0 && (
          <label className="block text-[10px] text-zinc-500">
            Corner Radius ({first.cornerRadius ?? 16}px)
            <input
              type="range"
              min={0}
              max={48}
              step={2}
              value={first.cornerRadius ?? 16}
              onChange={(e) =>
                handleSliderChange(cornerIds, { cornerRadius: Number(e.target.value) }, 'Inspector radius')
              }
              onPointerUp={handleSliderCommit}
              onPointerCancel={handleSliderCommit}
              onKeyUp={handleSliderCommit}
              onBlur={handleSliderCommit}
              className="w-full accent-indigo-600"
            />
          </label>
        )}

        {hasSticky && first.type === 'sticky' && (
          <label className="block text-[10px] text-zinc-500">
            Note Font Size ({first.fontSize ?? 14}px)
            <input
              type="range"
              min={11}
              max={28}
              step={1}
              value={first.fontSize ?? 14}
              onChange={(e) =>
                handleSliderChange(
                  stickyIds,
                  { fontSize: Number(e.target.value) } as Partial<CanvasElement>,
                  'Inspector font size'
                )
              }
              onPointerUp={handleSliderCommit}
              onPointerCancel={handleSliderCommit}
              onKeyUp={handleSliderCommit}
              onBlur={handleSliderCommit}
              className="w-full accent-indigo-600"
            />
          </label>
        )}

        <div className="grid grid-cols-2 gap-1.5">
          <label className="text-[10px] text-zinc-500">
            Border
            <select
              value={first.borderStyle ?? 'solid'}
              onChange={(e) =>
                onPatchElements(ids, {
                  borderStyle: e.target.value as CanvasElement['borderStyle'],
                })
              }
              className={inputCls}
            >
              <option value="solid">Solid</option>
              <option value="dashed">Dashed</option>
              <option value="dotted">Dotted</option>
            </select>
          </label>
          <label className="text-[10px] text-zinc-500">
            Shadow
            <select
              value={first.shadowPreset ?? 'soft'}
              onChange={(e) =>
                onPatchElements(ids, {
                  shadowPreset: e.target.value as CanvasElement['shadowPreset'],
                })
              }
              className={inputCls}
            >
              <option value="none">None</option>
              <option value="soft">Soft</option>
              <option value="elevated">Elevated</option>
              <option value="glow">Accent Glow</option>
            </select>
          </label>
        </div>
      </fieldset>

      {/* Connector Routing & Caps */}
      {hasConnector && first.type === 'connector' && (
        <fieldset
          disabled={allLocked}
          className={`space-y-1.5 pt-2 border-0 border-t border-zinc-500/15 p-0 m-0 ${allLocked ? 'opacity-50 pointer-events-none' : ''}`}
        >
          <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Connector Routing & Caps
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(['curved', 'elbow', 'straight'] as ConnectorRouting[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() =>
                  onPatchElements(connectorIds, { routing: r } as Partial<CanvasElement>, 'Connector routing')
                }
                className={`py-1 rounded-lg text-[10px] font-semibold capitalize border ${
                  (first.routing || 'curved') === r
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : darkMode
                    ? 'border-zinc-700 text-zinc-300'
                    : 'border-zinc-200 text-zinc-700'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <label className="text-[10px] text-zinc-500">
              Start Cap
              <select
                value={first.startCap || 'dot'}
                onChange={(e) =>
                  onPatchElements(
                    connectorIds,
                    { startCap: e.target.value as ConnectorStartCap } as Partial<CanvasElement>,
                    'Connector cap'
                  )
                }
                className={inputCls}
              >
                <option value="dot">Dot</option>
                <option value="arrow">Solid Dot</option>
                <option value="none">None</option>
              </select>
            </label>
            <label className="text-[10px] text-zinc-500">
              End Cap
              <select
                value={first.endCap || 'arrow'}
                onChange={(e) =>
                  onPatchElements(
                    connectorIds,
                    { endCap: e.target.value as ConnectorEndCap } as Partial<CanvasElement>,
                    'Connector cap'
                  )
                }
                className={inputCls}
              >
                <option value="arrow">Arrow</option>
                <option value="diamond">Diamond</option>
                <option value="dot">Dot</option>
                <option value="none">None</option>
              </select>
            </label>
          </div>
        </fieldset>
      )}

      {/* Multi-Select Alignment & Distribution */}
      {selectedElements.length >= 2 && (
        <fieldset
          disabled={allLocked}
          className={`space-y-1.5 pt-2 border-0 border-t border-zinc-500/15 p-0 m-0 ${allLocked ? 'opacity-50 pointer-events-none' : ''}`}
        >
          <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Pro Layout & Group
          </div>
          <div className="grid grid-cols-6 gap-1">
            <button type="button" title="Align Left" onClick={() => onAlign('left')} className={btnCls}>
              <AlignStartVertical className="w-3.5 h-3.5" />
            </button>
            <button type="button" title="Align Center" onClick={() => onAlign('center-h')} className={btnCls}>
              <AlignCenterVertical className="w-3.5 h-3.5" />
            </button>
            <button type="button" title="Align Right" onClick={() => onAlign('right')} className={btnCls}>
              <AlignEndVertical className="w-3.5 h-3.5" />
            </button>
            <button type="button" title="Align Top" onClick={() => onAlign('top')} className={btnCls}>
              <AlignStartHorizontal className="w-3.5 h-3.5" />
            </button>
            <button type="button" title="Align Middle" onClick={() => onAlign('middle-v')} className={btnCls}>
              <AlignCenterHorizontal className="w-3.5 h-3.5" />
            </button>
            <button type="button" title="Align Bottom" onClick={() => onAlign('bottom')} className={btnCls}>
              <AlignEndHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {selectedElements.length >= 3 && (
              <>
                <button
                  type="button"
                  title="Distribute Horizontally"
                  onClick={() => onDistribute('horizontal')}
                  className={btnCls}
                >
                  <Columns3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Distribute Vertically"
                  onClick={() => onDistribute('vertical')}
                  className={btnCls}
                >
                  <Columns3 className="w-3.5 h-3.5 rotate-90" />
                </button>
              </>
            )}
            <button
              type="button"
              title="Match Size"
              onClick={() => onMatchSize('both')}
              className={btnCls}
            >
              <Expand className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Tidy into Grid"
              onClick={onTidyGrid}
              className={btnCls}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onGroup}
              className={`flex-1 py-1 rounded-lg border text-[10px] font-semibold flex items-center justify-center gap-1 ${btnCls}`}
            >
              <Group className="w-3 h-3" /> Group
            </button>
            {hasGroup && (
              <button
                type="button"
                onClick={onUngroup}
                className={`flex-1 py-1 rounded-lg border text-[10px] font-semibold flex items-center justify-center gap-1 ${btnCls}`}
              >
                <Ungroup className="w-3 h-3" /> Ungroup
              </button>
            )}
          </div>
        </fieldset>
      )}

      {/* Layer Order */}
      <div className="flex items-center gap-1 pt-2 border-t border-zinc-500/15">
        <button
          type="button"
          onClick={() => onReorderZ('front')}
          className={`flex-1 py-1 rounded-lg border text-[10px] font-semibold flex items-center justify-center gap-1 ${btnCls}`}
        >
          <ArrowUpToLine className="w-3 h-3" /> Front
        </button>
        <button
          type="button"
          onClick={() => onReorderZ('back')}
          className={`flex-1 py-1 rounded-lg border text-[10px] font-semibold flex items-center justify-center gap-1 ${btnCls}`}
        >
          <ArrowDownToLine className="w-3 h-3" /> Back
        </button>
      </div>

      {/* Flip, Magic Ink & Component Save */}
      <div className="flex flex-wrap items-center gap-1 pt-2 border-t border-zinc-500/15">
        {onFlip && !allLocked && (
          <>
            <button
              type="button"
              onClick={() => onFlip('horizontal')}
              className={`flex-1 py-1 rounded-lg border text-[10px] font-semibold ${btnCls}`}
            >
              Flip H
            </button>
            <button
              type="button"
              onClick={() => onFlip('vertical')}
              className={`flex-1 py-1 rounded-lg border text-[10px] font-semibold ${btnCls}`}
            >
              Flip V
            </button>
          </>
        )}
        {onBeautifyStroke && !allLocked && selectedElements.length === 1 && first.type === 'pen' && (
          <button
            type="button"
            onClick={onBeautifyStroke}
            className="w-full py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-semibold"
          >
            ✨ Magic Ink: Convert to Shape
          </button>
        )}
        {onSaveAsComponent && (
          <button
            type="button"
            onClick={onSaveAsComponent}
            className={`w-full py-1 rounded-lg border text-[10px] font-semibold ${btnCls}`}
          >
            + Save to Component Library
          </button>
        )}
      </div>

      {/* Design Handoff: 1-Click Copy CSS / Tailwind */}
      {selectedElements.length === 1 && first.type !== 'connector' && (
        <div className="flex items-center gap-1 pt-2 border-t border-zinc-500/15">
          <button
            type="button"
            onClick={() => {
              if (!navigator.clipboard?.writeText) return;
              navigator.clipboard
                .writeText(buildElementCssSnippet(first))
                .then(() => {
                  setCopiedToken('css');
                  if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
                  copyTimerRef.current = window.setTimeout(() => setCopiedToken(null), 1400);
                })
                .catch(() => {});
            }}
            className={`flex-1 py-1 rounded-lg border text-[10px] font-mono font-semibold ${btnCls}`}
          >
            {copiedToken === 'css' ? '✓ CSS Copied' : 'Copy CSS'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (!navigator.clipboard?.writeText) return;
              navigator.clipboard
                .writeText(buildElementTailwindClasses(first))
                .then(() => {
                  setCopiedToken('tw');
                  if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
                  copyTimerRef.current = window.setTimeout(() => setCopiedToken(null), 1400);
                })
                .catch(() => {});
            }}
            className={`flex-1 py-1 rounded-lg border text-[10px] font-mono font-semibold ${btnCls}`}
          >
            {copiedToken === 'tw' ? '✓ TW Copied' : 'Copy Tailwind'}
          </button>
        </div>
      )}
      </div>
    </div>
  );
});
