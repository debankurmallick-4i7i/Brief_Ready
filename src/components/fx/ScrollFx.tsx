import { useEffect, useRef, useState } from 'react';

interface Ripple {
  id: number;
  x: number;
  y: number;
}

/** Effect 5: the page ripples like water under the cursor. Desktop pointer only. */
export function PondRipples({ live }: { live: boolean }) {
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    if (!live) {
      setRipples([]);
      return;
    }
    let last = 0;
    let id = 0;

    const onMove = (event: PointerEvent) => {
      const now = performance.now();
      if (now - last < 130) return;
      last = now;
      const next = { id: ++id, x: event.clientX, y: event.clientY };
      setRipples((prev) => [...prev.slice(-5), next]);
      timers.current.push(
        window.setTimeout(() => {
          setRipples((prev) => prev.filter((r) => r.id !== next.id));
        }, 1200),
      );
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    };
  }, [live]);

  if (!live) return null;

  return (
    <div className="fx-ripples" aria-hidden="true">
      {ripples.map((r) => (
        <span key={r.id} className="fx-ripple" style={{ left: r.x, top: r.y }} />
      ))}
    </div>
  );
}

/** Effect 4: scrolling pours liquid into the page, with waves. */
export function LiquidPour() {
  return (
    <div className="fx-liquid" aria-hidden="true">
      <div className="fx-liquid-body">
        <svg className="fx-wave fx-wave-a" viewBox="0 0 1440 120" preserveAspectRatio="none">
          <path d="M0 44 C 180 96 360 4 540 36 C 720 70 900 8 1080 34 C 1260 60 1360 28 1440 50 L1440 120 L0 120 Z" />
        </svg>
        <svg className="fx-wave fx-wave-b" viewBox="0 0 1440 120" preserveAspectRatio="none">
          <path d="M0 58 C 200 20 340 92 540 62 C 740 32 880 96 1080 66 C 1240 42 1360 78 1440 60 L1440 120 L0 120 Z" />
        </svg>
      </div>
    </div>
  );
}
