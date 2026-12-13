import { useEffect, useRef, useState } from 'react';

type NavWithMemory = Navigator & { deviceMemory?: number };

/**
 * Live cursor/scroll effects run only on a real desktop pointer, with motion allowed
 * and enough memory. Phones and slow devices get the still version instead.
 */
export function canRunLiveFx(): boolean {
  if (typeof window === 'undefined') return false;
  if (!window.matchMedia('(pointer: fine)').matches) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (window.innerWidth < 900) return false;
  const memory = (navigator as NavWithMemory).deviceMemory;
  if (typeof memory === 'number' && memory <= 2) return false;
  return true;
}

export function useLiveFx(): boolean {
  const [on, setOn] = useState(false);

  useEffect(() => {
    const update = () => setOn(canRunLiveFx());
    update();
    const pointers = window.matchMedia('(pointer: fine)');
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const size = window.matchMedia('(min-width: 900px)');
    pointers.addEventListener('change', update);
    motion.addEventListener('change', update);
    size.addEventListener('change', update);
    return () => {
      pointers.removeEventListener('change', update);
      motion.removeEventListener('change', update);
      size.removeEventListener('change', update);
    };
  }, []);

  return on;
}

/**
 * Writes the pointer position of an element into two CSS variables, --px and --py,
 * in the range -1..1. One requestAnimationFrame per move; no React re-render.
 */
export function usePointerVars<T extends HTMLElement>(enabled: boolean) {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;

    let frame = 0;
    let x = 0;
    let y = 0;

    const apply = () => {
      frame = 0;
      el.style.setProperty('--px', x.toFixed(3));
      el.style.setProperty('--py', y.toFixed(3));
    };

    const onMove = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      x = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2));
      y = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2));
      if (!frame) frame = requestAnimationFrame(apply);
    };

    const reset = () => {
      x = 0;
      y = 0;
      if (!frame) frame = requestAnimationFrame(apply);
    };

    el.addEventListener('pointermove', onMove, { passive: true });
    el.addEventListener('pointerleave', reset);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', reset);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [enabled]);

  return ref;
}

/**
 * Page scroll progress as --scroll (0..1) on <html>, plus data-night for the sunset.
 * One passive listener, coalesced into a single frame.
 */
export function usePageScrollFx() {
  useEffect(() => {
    const root = document.documentElement;
    let frame = 0;

    const update = () => {
      frame = 0;
      const max = root.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      root.style.setProperty('--scroll', progress.toFixed(4));
      const night = progress > 0.62 ? 'true' : 'false';
      if (root.dataset.night !== night) root.dataset.night = night;
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
      root.style.removeProperty('--scroll');
      delete root.dataset.night;
    };
  }, []);
}
