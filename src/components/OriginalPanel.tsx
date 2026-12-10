import { buildHighlightSegments } from '../../shared/highlight';
import type { Item } from '../../shared/types';

/** The client's message, unchanged, with each evidence phrase highlighted. */
export function OriginalPanel({ original, items, activeId }: { original: string; items: Item[]; activeId: string | null }) {
  const segments = buildHighlightSegments(original, items, activeId);
  return (
    <section aria-label="Original request" className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">The client's message</h2>
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-emerald-100 ring-1 ring-emerald-300" aria-hidden="true" />
            Confirmed
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-amber-200 underline decoration-amber-700" aria-hidden="true" />
            <span className="underline decoration-amber-700 decoration-2 underline-offset-2">Unclear</span>
          </span>
          <span>unchanged</span>
        </div>
      </div>
      <p className="mt-2 whitespace-pre-wrap font-mono text-sm leading-7">
        {segments.map((seg, idx) => {
          if (!seg.confirmed && !seg.unclear) return <span key={idx}>{seg.text}</span>;
          const classes = [
            'hl',
            seg.confirmed ? 'hl-confirmed' : '',
            seg.unclear ? 'hl-unclear' : '',
            seg.active ? 'hl-active' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <mark
              key={idx}
              className={classes}
              data-confirmed={seg.confirmed ? 'true' : undefined}
              data-unclear={seg.unclear ? 'true' : undefined}
              data-active={seg.active ? 'true' : undefined}
            >
              {seg.text}
            </mark>
          );
        })}
      </p>
    </section>
  );
}
