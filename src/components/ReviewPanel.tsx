import { useEffect, useRef, useState } from 'react';
import { isNonAnswer } from '../../shared/pipeline';
import type { Item, MissingDecision, View } from '../../shared/types';
import { AlertIcon, CheckCircleIcon, MinusCircleIcon, QuestionCircleIcon, UndoIcon } from './Icons';
import { MicButton } from './MicButton';

function StatusBadge({ kind }: { kind: 'confirmed' | 'unclear' | 'missing' | 'excluded' | 'superseded' }) {
  if (kind === 'confirmed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
        <CheckCircleIcon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
        <span>Confirmed</span>
      </span>
    );
  }
  if (kind === 'excluded') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/60 dark:text-rose-300">
        <MinusCircleIcon className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
        <span>Excluded</span>
      </span>
    );
  }
  if (kind === 'superseded') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
        <MinusCircleIcon className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
        <span>Superseded</span>
      </span>
    );
  }
  if (kind === 'unclear') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300">
        <QuestionCircleIcon className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
        <span>Unclear</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
      <MinusCircleIcon className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
      <span>Missing</span>
    </span>
  );
}

function AnswerBox({
  id,
  label,
  onSubmit,
}: {
  id: string;
  label: string;
  onSubmit: (t: string) => void;
}) {
  const [value, setValue] = useState('');
  const [dictated, setDictated] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);

  return (
    <form
      className="mt-3 border-t border-zinc-200 pt-3 dark:border-zinc-800"
      onSubmit={(e) => {
        e.preventDefault();
        if (isNonAnswer(value)) {
          setHint('That leaves it open — keep it Unclear/Missing or enter a concrete answer.');
          return;
        }
        onSubmit(value);
        setValue('');
        setDictated(false);
        setHint(null);
      }}
    >
      <label htmlFor={id} className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">{label}</label>
      <div className="mt-2 space-y-2">
        <div className="ui-tile overflow-hidden rounded-lg bg-white focus-within:ring-1 focus-within:ring-indigo-600 dark:bg-[#151518] dark:focus-within:ring-indigo-400">
          <textarea
            ref={boxRef}
            id={id}
            name={id}
            rows={3}
            value={value}
            onChange={(e) => { setValue(e.target.value); setDictated(false); setHint(null); }}
            placeholder="Type the client's answer…"
            className="block w-full resize-y bg-transparent px-3 pt-2.5 pb-1.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
          <div className="border-t border-zinc-100 bg-zinc-50 px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/80">
            <MicButton
              targetRef={boxRef}
              value={value}
              onChange={(next) => { setValue(next); setHint(null); }}
              dictated={dictated}
              onDictatedChange={setDictated}
              fieldLabel="review answer"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={!value.trim()}
          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-45 dark:hover:bg-indigo-500 dark:focus-visible:outline-indigo-400"
        >
          Use answer
        </button>
      </div>
      {hint && (
        <p role="status" className="mt-2 flex items-start gap-1.5 text-xs text-amber-800 dark:text-amber-300">
          <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
          <span>{hint}</span>
        </p>
      )}
    </form>
  );
}

type Entry =
  | { kind: 'item'; key: string; item: Item }
  | { kind: 'missing'; key: string; missing: MissingDecision };

export interface ReviewProps {
  view: View;
  activeId: string | null;
  canUndo: boolean;
  onUndo: () => void;
  onSelect: (id: string | null) => void;
  onAnswerItem: (id: string, text: string) => void;
  onAnswerDecision: (id: string, text: string) => void;
  onFinish: () => void;
}

/** The review, one item at a time. Each quote is highlighted in the client's exact words. */
export function ReviewPanel({
  view,
  activeId,
  canUndo,
  onUndo,
  onSelect,
  onAnswerItem,
  onAnswerDecision,
  onFinish,
}: ReviewProps) {
  const excludedItems = view.excluded ?? [];
  const entries: Entry[] = [
    ...view.confirmed.map((item) => ({ kind: 'item' as const, key: `c-${item.id}`, item })),
    ...excludedItems.map((item) => ({ kind: 'item' as const, key: `x-${item.id}`, item })),
    ...view.unclear.map((item) => ({ kind: 'item' as const, key: `u-${item.id}`, item })),
    ...view.missing.map((missing) => ({ kind: 'missing' as const, key: `m-${missing.decisionId}`, missing })),
  ];

  const [index, setIndex] = useState(0);
  const [savedNotice, setSavedNotice] = useState(false);
  const savedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(savedTimer.current), []);

  function markSaved() {
    setSavedNotice(true);
    window.clearTimeout(savedTimer.current);
    savedTimer.current = window.setTimeout(() => setSavedNotice(false), 2000);
  }
  const total = entries.length;
  const safeIndex = Math.min(index, Math.max(0, total - 1));
  const entry = entries[safeIndex];

  useEffect(() => {
    setIndex((i) => Math.min(i, Math.max(0, entries.length - 1)));
  }, [entries.length]);

  useEffect(() => {
    onSelect(entry && entry.kind === 'item' ? entry.item.id : null);
    // Only the step matters here; the callback identity must not restart the loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safeIndex]);

  const progress = total > 0 ? Math.round(((safeIndex + 1) / total) * 100) : 0;

  return (
    <section aria-labelledby="review-heading" className="ui-card space-y-4 rounded-lg p-4 sm:p-6">
      <div className="ui-header-divider flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="review-heading" className="text-base font-semibold text-zinc-900 dark:text-zinc-100 sm:text-lg">Review requirements</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
              <CheckCircleIcon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Confirmed {view.confirmed.length}</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-medium text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300">
              <QuestionCircleIcon className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              <span>Unclear {view.unclear.length}</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              <MinusCircleIcon className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
              <span>Missing {view.missing.length}</span>
            </span>
            {excludedItems.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 font-medium text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/60 dark:text-rose-300">
                <span>Excluded {excludedItems.length}</span>
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {savedNotice && (
            <span role="status" className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
              <CheckCircleIcon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Saved</span>
            </span>
          )}
          {canUndo && (
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:focus-visible:outline-indigo-400"
            >
              <UndoIcon className="h-3.5 w-3.5" />
              <span>Undo last answer</span>
            </button>
          )}
        </div>
      </div>

      {total === 0 ? (
        <div className="ui-tile space-y-3 rounded-lg p-4">
          <p className="text-sm text-zinc-700 dark:text-zinc-300">
            Nothing to review yet. Go back to Request to add details, or click Next to open the written brief.
          </p>
          <button
            type="button"
            onClick={onFinish}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:hover:bg-indigo-500"
          >
            Next
          </button>
        </div>
      ) : (
        <>
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-zinc-600 dark:text-zinc-400">
              <span>
                Item {safeIndex + 1} of {total}
              </span>
              <span>{progress}%</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
              <div className="h-full rounded-full bg-indigo-600 transition-all dark:bg-indigo-500" style={{ width: `${progress}%` }} />
            </div>
          </div>

          <section
            key={entry.key}
            aria-label="Review item"
            className={`ui-tile rounded-lg p-4 [overflow-wrap:anywhere] ${
              entry.kind === 'missing'
                ? 'edge-missing'
                : entry.item.label === 'confirmed'
                  ? 'edge-confirmed'
                  : 'edge-unclear'
            } ${entry.kind === 'item' && entry.item.id === activeId ? 'ring-1 ring-indigo-500/40' : ''}`}
          >
            {entry.kind === 'item' ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    kind={
                      entry.item.certainty === 'excluded'
                        ? 'excluded'
                        : entry.item.certainty === 'superseded'
                          ? 'superseded'
                          : entry.item.label
                    }
                  />
                  {entry.item.support?.status && entry.item.label === 'confirmed' && (
                    <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                      Status: {entry.item.support.status} · Source: {entry.item.source}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-base font-medium text-zinc-900 dark:text-zinc-100">{entry.item.claim}</p>
                <div className="mt-1.5 space-y-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                  <div>
                    {entry.item.source === 'client_answer'
                      ? 'Client answer (entered by you)'
                      : entry.item.quote
                        ? `Quote: “${entry.item.quote}”`
                        : 'No direct quote'}
                  </div>
                  {entry.item.aiClaim && entry.item.aiClaim !== entry.item.quote && (
                    <div>AI wording: {entry.item.aiClaim}</div>
                  )}
                  {entry.item.support?.reason && entry.item.label === 'confirmed' && (
                    <div>Note: {entry.item.support.reason}</div>
                  )}
                </div>
                {entry.item.demotedReason && (
                  <div className="mt-1 text-xs font-medium text-amber-800 dark:text-amber-300">Moved to Unclear: {entry.item.demotedReason}</div>
                )}
                {entry.item.label === 'unclear' && entry.item.certainty !== 'excluded' && entry.item.question && (
                  <>
                    <p className="mt-2 text-sm text-zinc-700 dark:text-zinc-300">Ask: {entry.item.question}</p>
                    <AnswerBox
                      id={`answer-item-${entry.item.id}`}
                      label="The client's answer"
                      onSubmit={(t) => {
                        onAnswerItem(entry.item.id, t);
                        markSaved();
                      }}
                    />
                  </>
                )}
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge kind="missing" />
                </div>
                <p className="mt-2 text-base font-medium text-zinc-900 dark:text-zinc-100">{entry.missing.label}</p>
                <p className="mt-1.5 text-sm text-zinc-700 dark:text-zinc-300">Ask: {entry.missing.question}</p>
                <AnswerBox
                  id={`answer-decision-${entry.missing.decisionId}`}
                  label="The client's answer"
                  onSubmit={(t) => {
                    onAnswerDecision(entry.missing.decisionId, t);
                    markSaved();
                  }}
                />
              </>
            )}
          </section>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={safeIndex === 0}
              onClick={() => setIndex(safeIndex - 1)}
              className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:focus-visible:outline-indigo-400"
            >
              ← Previous
            </button>
            {safeIndex < total - 1 ? (
              <button
                type="button"
                onClick={() => setIndex(safeIndex + 1)}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:hover:bg-indigo-500"
              >
                Next
              </button>
            ) : (
              <button
                type="button"
                onClick={onFinish}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:hover:bg-indigo-500"
              >
                Next
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
