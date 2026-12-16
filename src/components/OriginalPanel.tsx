import { useMemo } from 'react';
import { buildHighlightSegments } from '../../shared/highlight';
import type { Item } from '../../shared/types';
import { CheckCircleIcon, QuestionCircleIcon } from './Icons';

const HAS_INDIC_SCRIPT = /[\u0900-\u09FF]/;

/** The client's message, unchanged, with each evidence phrase highlighted at grapheme boundaries. */
export function OriginalPanel({ original, items, activeId }: { original: string; items: Item[]; activeId: string | null }) {
  const segments = useMemo(
    () => buildHighlightSegments(original, items, activeId),
    [original, items, activeId],
  );
  // Monospace fonts break Indic conjuncts/vowel signs; keep font-mono for Latin and use sans for Indic/mixed text.
  const textFontClass = HAS_INDIC_SCRIPT.test(original) ? 'font-sans' : 'font-mono';

  return (
    <section aria-label="Original request" className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-600 dark:text-zinc-400">Client&apos;s exact words</h2>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
            <CheckCircleIcon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Confirmed</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-medium text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300">
            <QuestionCircleIcon className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            <span>Unclear</span>
          </span>
        </div>
      </div>
      <p dir="auto" className={`mt-3 whitespace-pre-wrap ${textFontClass} text-sm leading-7 text-zinc-900 dark:text-zinc-100`}>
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
      <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">Each step of the review highlights its quote here.</p>
    </section>
  );
}
