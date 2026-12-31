import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Map as MapIcon,
  Maximize2,
} from 'lucide-react';
import type { CanvasElement, Viewport } from '../../types/whiteboard';
import { computeDynamicMinimapBounds } from '../../utils/geometry';

interface MinimapAndHudProps {
  elements: CanvasElement[];
  renderedCount: number;
  viewport: Viewport;
  onJumpToWorld: (worldX: number, worldY: number) => void;
  onFitBoard?: () => void;
  showMinimap: boolean;
  showFps: boolean;
  darkMode: boolean;
  glassmorphism: boolean;
}

export const MinimapAndHud: React.FC<MinimapAndHudProps> = React.memo(({
  elements,
  renderedCount,
  viewport,
  onJumpToWorld,
  onFitBoard,
  showMinimap,
  showFps,
  darkMode,
  glassmorphism,
}) => {
  const [fps, setFps] = useState(60);
  const [draggingMap, setDraggingMap] = useState(false);
  const [mobileMapOpen, setMobileMapOpen] = useState(false);
  const [screenSize, setScreenSize] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const dragBoundsRef = useRef<{
    originX: number;
    originY: number;
    spanX: number;
    spanY: number;
  } | null>(null);

  useEffect(() => {
    const onResize = () =>
      setScreenSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!showFps) return;
    let frames = 0;
    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      frames += 1;
      if (now - last >= 500) {
        setFps(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [showFps]);

  const mapW = 188;
  const mapH = 122;
  const screenW = screenSize.w;
  const screenH = screenSize.h;

  const liveBounds = computeDynamicMinimapBounds(elements, viewport, screenW, screenH);
  const activeBounds = draggingMap && dragBoundsRef.current ? dragBoundsRef.current : liveBounds;
  const {
    originX: worldOriginX,
    originY: worldOriginY,
    spanX: worldSpanX,
    spanY: worldSpanY,
  } = activeBounds;

  const toMapX = (wx: number) => ((wx - worldOriginX) / worldSpanX) * mapW;
  const toMapY = (wy: number) => ((wy - worldOriginY) / worldSpanY) * mapH;

  const camWorldX = -viewport.x / viewport.zoom;
  const camWorldY = -viewport.y / viewport.zoom;
  const camWorldW = screenW / viewport.zoom;
  const camWorldH = screenH / viewport.zoom;

  const jumpFromPointer = (
    e: React.PointerEvent<HTMLDivElement>,
    bounds = activeBounds
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = Math.max(0, Math.min(1, (e.clientX - rect.left) / mapW));
    const ry = Math.max(0, Math.min(1, (e.clientY - rect.top) / mapH));
    onJumpToWorld(
      bounds.originX + rx * bounds.spanX,
      bounds.originY + ry * bounds.spanY
    );
  };

  const panByDirection = (dirX: number, dirY: number) => {
    const centerWorldX = (screenW / 2 - viewport.x) / viewport.zoom;
    const centerWorldY = (screenH / 2 - viewport.y) / viewport.zoom;
    const stepWorld = 240 / Math.max(0.2, viewport.zoom);
    onJumpToWorld(centerWorldX + dirX * stepWorld, centerWorldY + dirY * stepWorld);
  };

  const panBtnCls = `w-7 h-7 rounded-lg border flex items-center justify-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
    darkMode
      ? 'bg-zinc-900/90 border-zinc-700 text-zinc-200 hover:bg-zinc-800 hover:text-white'
      : 'bg-white/90 border-zinc-200 text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950'
  }`;

  return (
    <>
      {showFps && (
        <div
          data-chrome-occluder="overlay"
          className={`fixed left-6 bottom-5 z-30 px-3 py-1.5 rounded-xl border text-[11px] font-mono flex items-center gap-3 pointer-events-none ${
            glassmorphism ? 'backdrop-blur-md' : ''
          } ${
            darkMode
              ? 'bg-zinc-900/85 border-zinc-800 text-emerald-400'
              : 'bg-white/85 border-zinc-200 text-zinc-700'
          }`}
        >
          <span>{fps} FPS</span>
          <span>·</span>
          <span>
            {renderedCount}/{elements.length} nodes
          </span>
          <span>·</span>
          <span>{(viewport.zoom * 100).toFixed(0)}%</span>
        </div>
      )}

      {/* Single-Pointer Pan Controls + Responsive Minimap (SC 2.5.7) */}
      <div
        data-chrome-occluder="overlay"
        className="fixed right-4 bottom-24 lg:bottom-5 z-30 flex flex-col items-end gap-2"
      >
        {showMinimap && (
          <div
            className={`${mobileMapOpen ? 'block' : 'hidden lg:block'} relative rounded-2xl border overflow-hidden transition ${
              glassmorphism ? 'backdrop-blur-md' : ''
            } ${
              darkMode
                ? 'bg-zinc-900/85 border-zinc-800 shadow-xl'
                : 'bg-white/85 border-zinc-200 shadow-lg'
            }`}
            style={{ width: mapW, height: mapH }}
          >
            <div
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                dragBoundsRef.current = liveBounds;
                setDraggingMap(true);
                jumpFromPointer(e, liveBounds);
              }}
              onPointerMove={(e) => {
                if (draggingMap) jumpFromPointer(e);
              }}
              onPointerUp={() => {
                setDraggingMap(false);
                dragBoundsRef.current = null;
              }}
              onPointerCancel={() => {
                setDraggingMap(false);
                dragBoundsRef.current = null;
              }}
              title="Click or drag to pan camera"
              className="w-full h-full cursor-crosshair"
            >
              <svg width={mapW} height={mapH} className="block">
                {elements
                  .filter((el) => el.type !== 'connector')
                  .map((el) => (
                    <rect
                      key={el.id}
                      x={toMapX(el.x)}
                      y={toMapY(el.y)}
                      width={Math.max(3, (el.width / worldSpanX) * mapW)}
                      height={Math.max(3, (el.height / worldSpanY) * mapH)}
                      rx={1.5}
                      fill={el.type === 'frame' ? 'none' : el.color}
                      fillOpacity={el.type === 'frame' ? 0 : 0.78}
                      stroke={el.type === 'frame' ? el.color : 'none'}
                      strokeWidth={el.type === 'frame' ? 1 : 0}
                      strokeDasharray={el.type === 'frame' ? '2 2' : undefined}
                    />
                  ))}
                <rect
                  x={toMapX(camWorldX)}
                  y={toMapY(camWorldY)}
                  width={Math.max(14, (camWorldW / worldSpanX) * mapW)}
                  height={Math.max(10, (camWorldH / worldSpanY) * mapH)}
                  fill="rgba(99,102,241,0.14)"
                  stroke="#6366f1"
                  strokeWidth={1.5}
                  rx={3}
                />
              </svg>
            </div>
            {onFitBoard && (
              <button
                type="button"
                aria-label="Fit all elements to view"
                onClick={onFitBoard}
                title="Fit all elements to view (Shift+1)"
                className={`target-hit-area absolute top-1.5 right-1.5 p-1 rounded-lg border text-[10px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  darkMode
                    ? 'bg-zinc-900/90 border-zinc-700 text-zinc-300 hover:text-white'
                    : 'bg-white/90 border-zinc-200 text-zinc-700 hover:text-zinc-950'
                }`}
              >
                <Maximize2 className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        {/* Single-Pointer Pan Controls (always visible, including <1024px viewports) */}
        <div
          role="group"
          aria-label="Canvas pan controls"
          className={`flex items-center gap-1 p-1 rounded-xl border ${
            glassmorphism ? 'backdrop-blur-md' : ''
          } ${
            darkMode
              ? 'bg-zinc-900/85 border-zinc-800 shadow-lg'
              : 'bg-white/90 border-zinc-200 shadow-md'
          }`}
        >
          <button
            type="button"
            aria-label="Pan canvas left"
            title="Pan canvas left"
            onClick={() => panByDirection(-1, 0)}
            className={panBtnCls}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Pan canvas up"
            title="Pan canvas up"
            onClick={() => panByDirection(0, -1)}
            className={panBtnCls}
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Pan canvas down"
            title="Pan canvas down"
            onClick={() => panByDirection(0, 1)}
            className={panBtnCls}
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Pan canvas right"
            title="Pan canvas right"
            onClick={() => panByDirection(1, 0)}
            className={panBtnCls}
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          {showMinimap && (
            <button
              type="button"
              aria-label={mobileMapOpen ? 'Hide minimap' : 'Show minimap'}
              aria-expanded={mobileMapOpen}
              title={mobileMapOpen ? 'Hide minimap' : 'Show minimap'}
              onClick={() => setMobileMapOpen((o) => !o)}
              className={`lg:hidden ${panBtnCls} ${
                mobileMapOpen ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-500' : ''
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
            </button>
          )}
          {onFitBoard && (
            <button
              type="button"
              aria-label="Fit board to screen"
              title="Fit all elements to view (Shift+1)"
              onClick={onFitBoard}
              className={`lg:hidden ${panBtnCls}`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </>
  );
});
