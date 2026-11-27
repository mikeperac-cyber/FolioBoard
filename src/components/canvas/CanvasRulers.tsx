import React, { useEffect, useState } from 'react';
import type { Viewport } from '../../types/whiteboard';

interface CanvasRulersProps {
  visible: boolean;
  viewport: Viewport;
  darkMode: boolean;
  accentColor: string;
  hairlineXRef: React.RefObject<HTMLDivElement | null>;
  hairlineYRef: React.RefObject<HTMLDivElement | null>;
}

function getNiceStep(zoom: number): number {
  const raw = 80 / Math.max(0.15, zoom);
  const candidates = [20, 40, 50, 100, 200, 400, 500, 1000];
  return candidates.find((c) => c >= raw) || 1000;
}

export const CanvasRulers: React.FC<CanvasRulersProps> = ({
  visible,
  viewport,
  darkMode,
  accentColor,
  hairlineXRef,
  hairlineYRef,
}) => {
  const [size, setSize] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  useEffect(() => {
    if (!visible) return;
    const onResize = () => {
      setSize({ w: window.innerWidth, h: window.innerHeight });
    };
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [visible]);

  if (!visible) return null;

  const { w, h } = size;
  const step = getNiceStep(viewport.zoom);

  const minWorldX = Math.floor((-viewport.x) / viewport.zoom / step) * step;
  const maxWorldX = Math.ceil((w - viewport.x) / viewport.zoom / step) * step;
  const xTicks: number[] = [];
  for (let wx = minWorldX; wx <= maxWorldX && xTicks.length < 48; wx += step) {
    xTicks.push(wx);
  }

  const minWorldY = Math.floor((-viewport.y) / viewport.zoom / step) * step;
  const maxWorldY = Math.ceil((h - viewport.y) / viewport.zoom / step) * step;
  const yTicks: number[] = [];
  for (let wy = minWorldY; wy <= maxWorldY && yTicks.length < 40; wy += step) {
    yTicks.push(wy);
  }

  const barCls = darkMode
    ? 'bg-zinc-950/88 border-zinc-800 text-zinc-400'
    : 'bg-white/88 border-zinc-200 text-zinc-500';

  return (
    <>
      {/* Top Horizontal Ruler */}
      <div
        className={`fixed top-0 left-5 right-0 h-5 z-20 border-b pointer-events-none overflow-hidden font-mono text-[9px] select-none backdrop-blur-md ${barCls}`}
      >
        {xTicks.map((wx) => {
          const sx = wx * viewport.zoom + viewport.x - 20;
          return (
            <div
              key={wx}
              style={{ transform: `translate3d(${sx}px, 0, 0)` }}
              className="absolute top-0 bottom-0 border-l border-zinc-500/35 pl-1 flex items-center"
            >
              {wx}
            </div>
          );
        })}
        <div
          ref={hairlineXRef}
          className="absolute top-0 bottom-0 w-0.5 opacity-85"
          style={{ backgroundColor: accentColor, transform: 'translate3d(-100px,0,0)' }}
        />
      </div>

      {/* Left Vertical Ruler */}
      <div
        className={`fixed top-5 left-0 bottom-0 w-5 z-20 border-r pointer-events-none overflow-hidden font-mono text-[9px] select-none backdrop-blur-md ${barCls}`}
      >
        {yTicks.map((wy) => {
          const sy = wy * viewport.zoom + viewport.y - 20;
          return (
            <div
              key={wy}
              style={{ transform: `translate3d(0, ${sy}px, 0)` }}
              className="absolute left-0 right-0 border-t border-zinc-500/35 pt-0.5 flex justify-center"
            >
              <span style={{ writingMode: 'vertical-rl' }} className="rotate-180 leading-none">
                {wy}
              </span>
            </div>
          );
        })}
        <div
          ref={hairlineYRef}
          className="absolute left-0 right-0 h-0.5 opacity-85"
          style={{ backgroundColor: accentColor, transform: 'translate3d(0,-100px,0)' }}
        />
      </div>

      {/* Corner Origin Badge */}
      <div
        className={`fixed top-0 left-0 w-5 h-5 z-20 border-r border-b pointer-events-none flex items-center justify-center text-[8px] font-mono ${barCls}`}
      >
        px
      </div>
    </>
  );
};
