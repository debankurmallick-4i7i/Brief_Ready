import { useEffect, useMemo } from 'react';
import type { CSSProperties } from 'react';

const COLS = 5;
const ROWS = 4;

function shards() {
  const list: CSSProperties[] = [];
  let seed = 7;
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const w = 100 / COLS;
      const h = 100 / ROWS;
      const j = (n: number) => (n + (rand() - 0.5) * 6).toFixed(1);
      list.push({
        left: `${col * w}%`,
        top: `${row * h}%`,
        width: `${w}%`,
        height: `${h}%`,
        clipPath: `polygon(${j(0)}% ${j(0)}%, ${j(100)}% 0%, 100% ${j(100)}%, ${j(100)}% 100%, 0% ${j(100)}%)`,
        '--dx': `${(rand() - 0.5) * 46}vw`,
        '--dy': `${28 + rand() * 48}vh`,
        '--rot': `${(rand() - 0.5) * 90}deg`,
        '--delay': `${rand() * 160}ms`,
      } as CSSProperties);
    }
  }
  return list;
}

/**
 * Effect 1: the page shatters like glass on a click, and the next screen is behind it.
 * The shards are glass, not a screenshot, so the new screen is already underneath.
 */
export function ShatterOverlay({ live, onDone }: { live: boolean; onDone: () => void }) {
  const pieces = useMemo(shards, []);

  useEffect(() => {
    const timer = window.setTimeout(onDone, live ? 1250 : 460);
    return () => window.clearTimeout(timer);
  }, [live, onDone]);

  return (
    <div className={`fx-shatter ${live ? 'is-live' : ''}`} aria-hidden="true">
      {pieces.map((style, i) => (
        <span key={i} className="fx-shard" style={style} />
      ))}
    </div>
  );
}
