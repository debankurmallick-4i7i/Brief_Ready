import { buildHighlightSegments } from '../../shared/highlight';
import type { Item } from '../../shared/types';
import { CheckCircleIcon, QuestionCircleIcon } from './Icons';

/** The client's message, unchanged, with each evidence phrase highlighted. */
export function OriginalPanel({ original, items, activeId }: { original: string; items: Item[]; activeId: string | null }) {
  const segments = buildHighlightSegments(original, items, activeId);
  return (
    <section aria-label="Original request" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600">Client&apos;s exact words</h2>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1 text-emerald-800">
            <CheckCircleIcon className="h-3.5 w-3.5 text-emerald-700" />
            <span className="rounded-xs bg-emerald-100 px-1">Confirmed</span>
          </span>
          <span className="inline-flex items-center gap-1 text-amber-900">
            <QuestionCircleIcon className="h-3.5 w-3.5 text-amber-700" />
            <span className="rounded-xs bg-amber-200 px-1 underline decoration-amber-700 decoration-2 underline-offset-2">
              Unclear
            </span>
          </span>
        </div>
      </div>
      <p className="mt-3 whitespace-pre-wrap font-mono text-sm leading-7 text-slate-900">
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
      <p className="mt-2 text-xs text-slate-500">Click any item on the right to jump to its quote here.</p>
    </section>
  );
}
