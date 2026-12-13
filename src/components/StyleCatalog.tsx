import { useEffect, useMemo, useState } from 'react';
import { localStyleIdeas } from '../../shared/styleIdeas';
import { requestStyleIdeas } from '../lib/api';
import {
  ideaToStyle,
  recommendStyles,
  STYLE_CATALOG,
  type StylePick,
  type StyleResult,
} from '../lib/styleCatalog';
import { CloseIcon } from './Icons';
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
        setNote('No new style was made. Add OPENAI_API_KEY or GEMINI_API_KEY on the server to get fresh AI styles.');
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
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="style-heading" className="text-sm font-semibold text-slate-900">
            {onUseStyle ? 'Choose a style' : 'Example site gallery'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            {onUseStyle
              ? 'Open a preview to choose the visual style for your brief.'
              : 'Open an example to explore its layout and colours. You can choose your style after the review.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-slate-200 bg-white/80 px-2.5 py-1 text-[11px] font-medium text-slate-600">
            {results.length} styles
          </span>
          <button
            type="button"
            onClick={addMoreStyles}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-600 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Making new styles…' : 'Refresh'}
          </button>
        </div>
      </div>

      {note && (
        <p role="status" className="text-xs font-medium text-slate-600">
          {note}
        </p>
      )}

      <ul className={`grid gap-3 sm:grid-cols-2 ${compact ? 'lg:grid-cols-4' : 'xl:grid-cols-4'}`}>
        {visible.map(({ style, score, matches }, index) => (
          <li key={style.id}>
            <button
              type="button"
              onClick={() => setOpen({ style, score, matches })}
              className="group flex h-full w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white/90 p-2 text-left shadow-xs hover:border-indigo-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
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
                <span className="text-sm font-semibold text-slate-900">{style.name}</span>
                <span
                  aria-hidden="true"
                  className="mt-1 h-3 w-3 shrink-0 rounded-full ring-2 ring-white"
                  style={{ backgroundColor: style.accent }}
                />
              </span>
              <span className="mt-0.5 flex-1 text-xs leading-5 text-slate-600">{style.blurb}</span>
              <span className="mt-2 flex flex-wrap items-center gap-1.5">
                <MatchBadge count={score} />
                {matches.slice(0, 2).map((word) => (
                  <span
                    key={word}
                    className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
                  >
                    {word}
                  </span>
                ))}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {compact && hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
              aria-expanded={showAll}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          {showAll ? 'Show fewer styles' : `Show ${hiddenCount} more style${hiddenCount === 1 ? '' : 's'}`}
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${open.style.name} style`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-3 backdrop-blur-sm sm:items-center sm:p-6"
          onClick={() => setOpen(null)}
        >
          <div
            className="fx-pop max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-white/20 bg-white p-3 shadow-2xl sm:p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">{open.style.name}</h3>
                <p className="mt-0.5 text-xs text-slate-600">{open.style.bestFor}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(null)}
                aria-label="Close style preview"
                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 aspect-video w-full overflow-hidden rounded-xl border border-slate-200">
              <StyleMock style={open.style} />
            </div>

            <p className="mt-3 text-xs leading-5 text-slate-600">{open.style.blurb}</p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-600">Colours</span>
                <span className="flex gap-1">
                  {open.style.palette.map((color) => (
                    <span
                      key={color}
                      title={color}
                      className="h-5 w-5 rounded-full ring-1 ring-slate-300"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </span>
                {open.style.fonts && (
                  <span className="text-xs text-slate-500">· {open.style.fonts}</span>
                )}
              </div>
            </div>

            {onUseStyle && <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3">
              <p className="text-sm font-semibold text-indigo-950">Use this style for what?</p>
              <p className="mt-0.5 text-xs text-indigo-900/80">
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
                  className="flex-1 rounded-lg border border-indigo-600 bg-white px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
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
