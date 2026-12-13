import type { CSSProperties, ReactNode } from 'react';
import { usePointerVars } from '../../lib/effects';

const STRIPS = 10;

/** One headline letter. The letters drift toward the cursor like cloth. */
export function FollowText({ text }: { text: string }) {
  const chars = Array.from(text);
  const mid = (chars.length - 1) / 2;
  let index = 0;

  return (
    <span className="fx-follow">
      {chars.map((char, i) => {
        if (char === ' ') return <span key={i}>{'\u00a0'}</span>;
        const d = mid === 0 ? 0 : (index++ - mid) / mid;
        return (
          <span key={i} className="fx-letter" style={{ '--d': d.toFixed(2) } as CSSProperties}>
            {char}
          </span>
        );
      })}
    </span>
  );
}

/**
 * The landing hero: hanging silk that the cursor pulls, a sun that sets on scroll,
 * and a night veil that follows the page scroll.
 */
export function HeroStage({ live, children }: { live: boolean; children: ReactNode }) {
  const ref = usePointerVars<HTMLDivElement>(live);

  return (
    <div ref={ref} className={`fx-hero ${live ? 'is-live' : ''}`}>
      <div className="fx-silk" aria-hidden="true">
        {Array.from({ length: STRIPS }, (_, i) => (
          <span
            key={i}
            style={
              {
                '--lag': `${8 + ((i * 5) % 14)}px`,
                '--lag2': `${5 + ((i * 3) % 9)}px`,
                '--tilt': `${((i % 3) - 1) * 0.6}deg`,
                '--sheen': `${8 + i * 7}%`,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <div className="fx-sun" aria-hidden="true" />
      <div className="fx-hero-inner">{children}</div>
    </div>
  );
}
