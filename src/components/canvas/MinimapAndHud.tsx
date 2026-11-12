import React, { useEffect, useState } from 'react';
import type { CanvasElement, Viewport } from '../../types/whiteboard';

interface MinimapAndHudProps {
  elements: CanvasElement[];
  renderedCount: number;
  viewport: Viewport;
  onJumpToWorld: (worldX: number, worldY: number) => void;
  showMinimap: boolean;
  showFps: boolean;
  darkMode: boolean;
  glassmorphism: boolean;
}

export const MinimapAndHud: React.FC<MinimapAndHudProps> = ({
  elements,
  renderedCount,
  viewport,
  onJumpToWorld,
  showMinimap,
  showFps,
  darkMode,
  glassmorphism,
}) => {
  const [fps, setFps] = useState(60);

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

  const mapW = 176;
  const mapH = 116;
  const worldSpanX = 2400;
  const worldSpanY = 1600;
  const worldOriginX = -400;
  const worldOriginY = -300;

  const toMapX = (wx: number) => ((wx - worldOriginX) / worldSpanX) * mapW;
  const toMapY = (wy: number) => ((wy - worldOriginY) / worldSpanY) * mapH;

  const camWorldX = -viewport.x / viewport.zoom;
  const camWorldY = -viewport.y / viewport.zoom;
  const camWorldW = (typeof window !== 'undefined' ? window.innerWidth : 1280) / viewport.zoom;
  const camWorldH = (typeof window !== 'undefined' ? window.innerHeight : 800) / viewport.zoom;

  return (
    <>
      {/* Live FPS & Telemetry HUD */}
      {showFps && (
        <div
          className={`fixed left-4 bottom-5 z-30 px-3 py-1.5 rounded-xl border text-[11px] font-mono flex items-center gap-3 pointer-events-none ${
            glassmorphism ? 'backdrop-blur-xl' : ''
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

      {/* Interactive Radar Minimap */}
      {showMinimap && (
        <div
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const rx = (e.clientX - rect.left) / mapW;
            const ry = (e.clientY - rect.top) / mapH;
            const targetWorldX = worldOriginX + rx * worldSpanX;
            const targetWorldY = worldOriginY + ry * worldSpanY;
            onJumpToWorld(targetWorldX, targetWorldY);
          }}
          title="Click to jump camera"
          className={`fixed right-4 bottom-5 z-30 hidden lg:block rounded-2xl border overflow-hidden cursor-crosshair transition ${
            glassmorphism ? 'backdrop-blur-xl' : ''
          } ${
            darkMode
              ? 'bg-zinc-900/85 border-zinc-800 shadow-xl'
              : 'bg-white/85 border-zinc-200 shadow-lg'
          }`}
          style={{ width: mapW, height: mapH }}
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
              fill="rgba(99,102,241,0.12)"
              stroke="#6366f1"
              strokeWidth={1.5}
              rx={3}
            />
          </svg>
        </div>
      )}
    </>
  );
};
