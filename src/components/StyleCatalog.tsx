import { useEffect, useMemo, useState } from 'react';
import { localStyleIdeas } from '../../shared/styleBank';
import { requestStyleIdeas } from '../lib/api';
import {
  ideaToStyle,
  recommendStyles,
  STYLE_CATALOG,
  type StylePick,
  type StyleResult,
} from '../lib/styleCatalog';
import { CloseIcon } from './Icons';
import { tileTiltHandlers } from '../lib/tileTilt';
import { StyleMock } from './StyleMock';

export type StylePlatform = 'website' | 'apk';

function MatchBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
      {count === 1 ? 'Matches your words' : `${count} word matches`}
    </span>
  );
}

export function StyleCatalog({
  text,
  compact = false,
  onUseStyle,
}: {
  text: string;
  compact?: boolean;
  onUseStyle?: (style: StylePick, platform: StylePlatform) => void;
}) {
  const [extra, setExtra] = useState<StylePick[]>([]);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [open, setOpen] = useState<StyleResult | null>(null);
  const [showAll, setShowAll] = useState(false);

  const allStyles = useMemo(() => [...STYLE_CATALOG, ...extra], [extra]);
  const results = useMemo(() => recommendStyles(text, Number.POSITIVE_INFINITY, allStyles), [text, allStyles]);

  const compactLimit = 6;
  const visible = compact && !showAll ? results.slice(0, compactLimit) : results;
  const hiddenCount = results.length - compactLimit;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  async function addMoreStyles() {
    if (loading) return;
    setLoading(true);
    setNote(null);

    const taken = new Set(allStyles.map((style) => style.id));
    const names = allStyles.map((style) => style.name);
    const add = (picks: StylePick[]) => setExtra((prev) => [...prev, ...picks]);

    const fromIdeas = (ideas: ReturnType<typeof localStyleIdeas>) =>
      ideas.map((idea) => ideaToStyle(idea, taken));

    try {
      const res = await requestStyleIdeas(text, names);
      const next = fromIdeas(res.styles.length > 0 ? res.styles : localStyleIdeas(names, 4));
      if (next.length === 0) {
        setNote('AI is off, so no extra AI styles were made. Pick one of the styles below.');
      } else {
        add(next);
        setNote(
          res.source === 'ai'
            ? `Added ${next.length} new styles made by AI for this request.`
            : `Added ${next.length} new styles from the local style bank.`,
        );
      }
    } catch {
      const next = fromIdeas(localStyleIdeas(names, 4));
      if (next.length === 0) {
        setNote('Could not make new styles. Try again in a moment.');
      } else {
        add(next);
        setNote(`The AI server was not reachable, so ${next.length} new local styles were added.`);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <section aria-labelledby="style-heading" className="space-y-3">
      <div className="ui-header-divider flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="style-heading" className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {onUseStyle ? 'Choose a style' : 'Example site gallery'}
          </h2>
          <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
            {onUseStyle
              ? 'Open a preview to choose the visual style for your brief.'
              : 'Open an example to explore its layout and colours. You can choose your style after the review.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            {results.length} styles
          </span>
          <button
            type="button"
            onClick={addMoreStyles}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-600 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-indigo-400 dark:bg-zinc-900 dark:text-indigo-300 dark:hover:bg-indigo-950/60"
          >
            {loading ? 'Making new styles…' : 'Refresh'}
          </button>
        </div>
      </div>

      {note && (
        <p role="status" className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
          {note}
        </p>
      )}

      <ul className={`grid gap-3 sm:grid-cols-2 ${compact ? 'lg:grid-cols-4' : 'xl:grid-cols-4'}`}>
        {visible.map(({ style, score, matches }, index) => (
          <li key={style.id}>
            <button
              type="button"
              onClick={() => setOpen({ style, score, matches })}
              {...tileTiltHandlers}
              className="ui-tile interactive-tile group flex h-full w-full flex-col overflow-hidden rounded-lg bg-white p-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:bg-[#1C1C21] dark:focus-visible:outline-indigo-400"
            >
              <span className="relative block overflow-hidden rounded-lg bg-slate-100">
                <span className="block aspect-video w-full">
                  <StyleMock
                    style={style}
                    className="transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                </span>
                {index === 0 && score > 0 && (
                  <span className="absolute top-2 left-2 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                    Best match
                  </span>
                )}
                {style.source === 'ai' && (
                  <span className="absolute top-2 right-2 rounded-full bg-slate-900/85 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                    New · AI
                  </span>
                )}
              </span>
              <span className="mt-2 flex items-start justify-between gap-2">
                <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{style.name}</span>
                <span
                  aria-hidden="true"
                  className="mt-1 h-3 w-3 shrink-0 rounded-full ring-2 ring-white dark:ring-zinc-950"
                  style={{ backgroundColor: style.accent }}
                />
              </span>
              <span className="mt-0.5 flex-1 text-xs leading-5 text-zinc-600 dark:text-zinc-400">{style.blurb}</span>
              <span className="mt-2 flex flex-wrap items-center gap-1.5">
                <MatchBadge count={score} />
                {matches.slice(0, 2).map((word) => (
                  <span
                    key={word}
                    className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                  >
                    {word}
                  </span>
                ))}
              </span>
            </button>
          </li>
        ))}
        {loading &&
          [0, 1].map((sk) => (
            <li key={`sk-${sk}`} aria-hidden="true" className="ui-tile rounded-lg p-2">
              <div className="aspect-video w-full animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
              <div className="mt-2 h-4 w-28 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
              <div className="mt-1 h-3 w-full animate-pulse rounded bg-zinc-100 dark:bg-zinc-800/70" />
            </li>
          ))}
      </ul>

      {compact && hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
              aria-expanded={showAll}
          className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          {showAll ? 'Show fewer styles' : `Show ${hiddenCount} more style${hiddenCount === 1 ? '' : 's'}`}
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${open.style.name} style`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/60 p-3 sm:items-center sm:p-6"
          onClick={() => setOpen(null)}
        >
          <div
            className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">{open.style.name}</h3>
                <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">{open.style.bestFor}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(null)}
                aria-label="Close style preview"
                className="rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 aspect-video w-full overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
              <StyleMock style={open.style} />
            </div>

            <p className="mt-3 text-xs leading-5 text-zinc-600 dark:text-zinc-400">{open.style.blurb}</p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Colours</span>
                <span className="flex gap-1">
                  {open.style.palette.map((color) => (
                    <span
                      key={color}
                      title={color}
                      className="h-5 w-5 rounded-full ring-1 ring-zinc-300 dark:ring-zinc-700"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </span>
                {open.style.fonts && (
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">· {open.style.fonts}</span>
                )}
              </div>
            </div>

            {onUseStyle && <div className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50 p-3 dark:border-indigo-800 dark:bg-indigo-950/60">
              <p className="text-sm font-semibold text-indigo-950 dark:text-indigo-100">Use this style for what?</p>
              <p className="mt-0.5 text-xs text-indigo-900 dark:text-indigo-300">
                Choose a platform to add this style to your brief.
              </p>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => { onUseStyle(open.style, 'website'); setOpen(null); }}
                  className="flex-1 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  Website
                </button>
                <button
                  type="button"
                  onClick={() => { onUseStyle(open.style, 'apk'); setOpen(null); }}
                  className="flex-1 rounded-lg border border-indigo-600 bg-white px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-indigo-400 dark:bg-zinc-900 dark:text-indigo-300 dark:hover:bg-indigo-950/60"
                >
                  Android app (APK)
                </button>
              </div>
            </div>}
          </div>
        </div>
      )}
    </section>
  );
}
