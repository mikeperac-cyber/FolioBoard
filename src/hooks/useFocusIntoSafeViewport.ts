import { useEffect, useRef, useState } from 'react';
import type { Viewport } from '../types/whiteboard';

export type ChromeOccluderEdge = 'top' | 'bottom' | 'left' | 'right' | 'overlay';

export interface OccluderRect {
  edge: ChromeOccluderEdge;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface RectLike {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface SafeViewportBounds {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

const DEFAULT_MARGIN = 16;

function rectsIntersect(
  a: { left: number; top: number; right: number; bottom: number },
  b: { left: number; top: number; right: number; bottom: number }
): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export function computeSafeViewportBounds(
  viewportWidth: number,
  viewportHeight: number,
  occluders: OccluderRect[],
  margin = DEFAULT_MARGIN
): SafeViewportBounds {
  let top = margin;
  let bottom = viewportHeight - margin;
  let left = margin;
  let right = viewportWidth - margin;

  for (const occ of occluders) {
    const w = occ.right - occ.left;
    const h = occ.bottom - occ.top;
    if (w <= 0 || h <= 0) continue;

    if (occ.edge === 'top') {
      top = Math.max(top, occ.bottom + margin);
    } else if (occ.edge === 'bottom') {
      bottom = Math.min(bottom, occ.top - margin);
    } else if (occ.edge === 'left') {
      left = Math.max(left, occ.right + margin);
    } else if (occ.edge === 'right') {
      right = Math.min(right, occ.left - margin);
    }
  }

  // Guard against degenerate viewports where opposing drawers meet
  if (left > right) {
    const midX = Math.round(viewportWidth / 2);
    left = midX;
    right = midX;
  }
  if (top > bottom) {
    const midY = Math.round(viewportHeight / 2);
    top = midY;
    bottom = midY;
  }

  return { top, right, bottom, left };
}

export function computeFocusPanDelta(
  focusedRect: RectLike,
  viewportSize: { width: number; height: number },
  occluders: OccluderRect[],
  margin = DEFAULT_MARGIN
): { dx: number; dy: number } {
  if (focusedRect.width <= 0 && focusedRect.height <= 0) {
    return { dx: 0, dy: 0 };
  }

  const safe = computeSafeViewportBounds(
    viewportSize.width,
    viewportSize.height,
    occluders,
    margin
  );

  let dx = 0;
  let dy = 0;

  const safeWidth = safe.right - safe.left;
  const safeHeight = safe.bottom - safe.top;

  // Horizontal adjustment into safe bounds
  if (focusedRect.width >= safeWidth) {
    if (focusedRect.left < safe.left || focusedRect.left > safe.right) {
      dx = safe.left - focusedRect.left;
    }
  } else {
    if (focusedRect.left < safe.left) {
      dx = safe.left - focusedRect.left;
    } else if (focusedRect.right > safe.right) {
      dx = safe.right - focusedRect.right;
    }
  }

  // Vertical adjustment into safe bounds
  if (focusedRect.height >= safeHeight) {
    if (focusedRect.top < safe.top || focusedRect.top > safe.bottom) {
      dy = safe.top - focusedRect.top;
    }
  } else {
    if (focusedRect.top < safe.top) {
      dy = safe.top - focusedRect.top;
    } else if (focusedRect.bottom > safe.bottom) {
      dy = safe.bottom - focusedRect.bottom;
    }
  }

  // Check corner / floating overlay occluders (e.g. MinimapAndHud, FPS HUD)
  const overlayOccluders = occluders.filter(
    (occ) => occ.edge === 'overlay' && occ.right - occ.left > 0 && occ.bottom - occ.top > 0
  );

  for (const occ of overlayOccluders) {
    const shifted = {
      left: focusedRect.left + dx,
      right: focusedRect.right + dx,
      top: focusedRect.top + dy,
      bottom: focusedRect.bottom + dy,
    };
    const expandedOcc = {
      left: occ.left - margin,
      right: occ.right + margin,
      top: occ.top - margin,
      bottom: occ.bottom + margin,
    };
    if (!rectsIntersect(shifted, expandedOcc)) continue;

    // Candidate minimal shifts to clear this overlay while remaining inside safe bounds
    const candidates: { ex: number; ey: number }[] = [
      { ex: 0, ey: expandedOcc.top - shifted.bottom }, // move above overlay
      { ex: 0, ey: expandedOcc.bottom - shifted.top }, // move below overlay
      { ex: expandedOcc.left - shifted.right, ey: 0 }, // move left of overlay
      { ex: expandedOcc.right - shifted.left, ey: 0 }, // move right of overlay
    ];

    const validCandidates = candidates.filter(({ ex, ey }) => {
      const nextLeft = shifted.left + ex;
      const nextRight = shifted.right + ex;
      const nextTop = shifted.top + ey;
      const nextBottom = shifted.bottom + ey;
      return (
        nextLeft >= safe.left - 1 &&
        nextRight <= safe.right + 1 &&
        nextTop >= safe.top - 1 &&
        nextBottom <= safe.bottom + 1
      );
    });

    const pool = validCandidates.length > 0 ? validCandidates : candidates;
    pool.sort((a, b) => Math.hypot(a.ex, a.ey) - Math.hypot(b.ex, b.ey));
    dx += pool[0].ex;
    dy += pool[0].ey;
  }

  return {
    dx: Math.abs(dx) < 0.5 ? 0 : Math.round(dx),
    dy: Math.abs(dy) < 0.5 ? 0 : Math.round(dy),
  };
}

function collectMountedOccluders(): OccluderRect[] {
  if (typeof document === 'undefined') return [];
  const nodes = document.querySelectorAll<HTMLElement>('[data-chrome-occluder]');
  const result: OccluderRect[] = [];

  for (const el of nodes) {
    if (el.hasAttribute('inert') || el.getAttribute('aria-hidden') === 'true') continue;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;

    const attr = el.getAttribute('data-chrome-occluder');
    const edge: ChromeOccluderEdge =
      attr === 'top' || attr === 'bottom' || attr === 'left' || attr === 'right'
        ? attr
        : 'overlay';

    result.push({
      edge,
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
    });
  }

  return result;
}

export interface UseFocusIntoSafeViewportOptions {
  stageRef: React.RefObject<HTMLElement | null>;
  viewportRef: React.RefObject<Viewport>;
  onViewportChange: (next: Viewport) => void;
  reducedMotion: boolean;
  shouldSkipPan?: () => boolean;
  margin?: number;
}

export function useFocusIntoSafeViewport({
  stageRef,
  viewportRef,
  onViewportChange,
  reducedMotion,
  shouldSkipPan,
  margin = DEFAULT_MARGIN,
}: UseFocusIntoSafeViewportOptions): { isFocusPanning: boolean } {
  const [isFocusPanning, setIsFocusPanning] = useState(false);
  const pointerDownActiveRef = useRef(false);
  const onViewportChangeRef = useRef(onViewportChange);
  onViewportChangeRef.current = onViewportChange;
  const shouldSkipPanRef = useRef(shouldSkipPan);
  shouldSkipPanRef.current = shouldSkipPan;
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;
  const panTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const onPointerDown = () => {
      pointerDownActiveRef.current = true;
      // Cancel any smooth focus-pan transition immediately when user starts pointer interaction
      if (panTimerRef.current !== null) {
        window.clearTimeout(panTimerRef.current);
        panTimerRef.current = null;
        setIsFocusPanning(false);
      }
    };
    const onPointerEnd = () => {
      pointerDownActiveRef.current = false;
    };

    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointerup', onPointerEnd, true);
    window.addEventListener('pointercancel', onPointerEnd, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('pointerup', onPointerEnd, true);
      window.removeEventListener('pointercancel', onPointerEnd, true);
    };
  }, []);

  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      if (!stageEl.contains(target)) return;

      // Skip pointer-initiated focus while dragging or pressing a card
      if (pointerDownActiveRef.current || shouldSkipPanRef.current?.()) {
        return;
      }

      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }

      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        if (!target.isConnected || document.activeElement !== target) return;
        if (pointerDownActiveRef.current || shouldSkipPanRef.current?.()) return;

        const focusedRect = target.getBoundingClientRect();
        const occluders = collectMountedOccluders();
        const { dx, dy } = computeFocusPanDelta(
          focusedRect,
          { width: window.innerWidth, height: window.innerHeight },
          occluders,
          margin
        );

        if (dx === 0 && dy === 0) return;

        const currentVp = viewportRef.current;
        if (!reducedMotionRef.current) {
          setIsFocusPanning(true);
          if (panTimerRef.current !== null) {
            window.clearTimeout(panTimerRef.current);
          }
          panTimerRef.current = window.setTimeout(() => {
            panTimerRef.current = null;
            setIsFocusPanning(false);
          }, 150);
        }

        onViewportChangeRef.current({
          ...currentVp,
          x: Math.round(currentVp.x + dx),
          y: Math.round(currentVp.y + dy),
        });
      });
    };

    stageEl.addEventListener('focusin', handleFocusIn);
    return () => {
      stageEl.removeEventListener('focusin', handleFocusIn);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (panTimerRef.current !== null) {
        window.clearTimeout(panTimerRef.current);
        panTimerRef.current = null;
      }
    };
  }, [stageRef, viewportRef, margin]);

  return { isFocusPanning };
}
