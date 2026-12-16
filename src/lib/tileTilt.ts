import type { PointerEvent } from 'react';

const MAX_TILT_DEG = 4;

/** Compute clamped X/Y CSS tilt angles (max 4deg) toward the cursor for clickable tiles. */
export function computeTiltDegrees(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  maxDeg = MAX_TILT_DEG,
): { rx: number; ry: number } {
  if (rect.width <= 0 || rect.height <= 0) return { rx: 0, ry: 0 };
  const nx = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width) * 2 - 1));
  const ny = Math.max(-1, Math.min(1, ((clientY - rect.top) / rect.height) * 2 - 1));
  return {
    rx: Number((-ny * maxDeg).toFixed(2)),
    ry: Number((nx * maxDeg).toFixed(2)),
  };
}

function canTilt(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return (
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    window.matchMedia('(prefers-reduced-motion: no-preference)').matches
  );
}

/** Lightweight DOM-only tilt handlers for interactive tiles (zero React re-renders, sharp text). */
export const tileTiltHandlers = {
  onPointerMove(e: PointerEvent<HTMLElement>) {
    if (!canTilt()) return;
    const el = e.currentTarget;
    const { rx, ry } = computeTiltDegrees(e.clientX, e.clientY, el.getBoundingClientRect());
    el.style.setProperty('--tilt-rx', `${rx}deg`);
    el.style.setProperty('--tilt-ry', `${ry}deg`);
  },
  onPointerLeave(e: PointerEvent<HTMLElement>) {
    const el = e.currentTarget;
    el.style.removeProperty('--tilt-rx');
    el.style.removeProperty('--tilt-ry');
  },
};
