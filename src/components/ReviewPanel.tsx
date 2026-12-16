import { useEffect, useRef, useState } from 'react';
import { isNonAnswer } from '../../shared/pipeline';
import type { Item, MissingDecision, View } from '../../shared/types';
import { AlertIcon, CheckCircleIcon, MinusCircleIcon, QuestionCircleIcon, UndoIcon } from './Icons';
import { MicButton } from './MicButton';

function StatusBadge({ kind }: { kind: 'confirmed' | 'unclear' | 'missing' }) {
  if (kind === 'confirmed') {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
        <CheckCircleIcon className="h-3.5 w-3.5" />
        <span>Confirmed</span>
      </span>
    );
  }
  if (kind === 'unclear') {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
        <QuestionCircleIcon className="h-3.5 w-3.5" />
        <span>Unclear</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700">
      <MinusCircleIcon className="h-3.5 w-3.5" />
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
      className="mt-3 border-t border-slate-200 pt-3"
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
      <label htmlFor={id} className="block text-xs font-medium text-slate-700">{label}</label>
      <div className="mt-1.5 space-y-2">
        <textarea
          ref={boxRef}
          id={id}
          name={id}
          rows={3}
          value={value}
          onChange={(e) => { setValue(e.target.value); setDictated(false); setHint(null); }}
          placeholder="Type the client's answer…"
          className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-2 focus:outline-indigo-500"
        />
        <MicButton
          targetRef={boxRef}
          value={value}
          onChange={(next) => { setValue(next); setHint(null); }}
          dictated={dictated}
          onDictatedChange={setDictated}
          fieldLabel="review answer"
        />
        <button
          type="submit"
          disabled={!value.trim()}
          className="self-start rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Use answer
        </button>
      </div>
      {hint && (
        <p role="status" className="mt-1.5 flex items-start gap-1.5 text-xs text-amber-800">
          <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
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
  const entries: Entry[] = [
    ...view.confirmed.map((item) => ({ kind: 'item' as const, key: `c-${item.id}`, item })),
    ...view.unclear.map((item) => ({ kind: 'item' as const, key: `u-${item.id}`, item })),
    ...view.missing.map((missing) => ({ kind: 'missing' as const, key: `m-${missing.decisionId}`, missing })),
  ];

  const [index, setIndex] = useState(0);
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
    <section aria-labelledby="review-heading" className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 id="review-heading" className="text-lg font-semibold text-slate-900">Review requirements</h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Confirmed {view.confirmed.length} · Unclear {view.unclear.length} · Missing {view.missing.length}
          </p>
        </div>
        {canUndo && (
          <button
            type="button"
            onClick={onUndo}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <UndoIcon className="h-3.5 w-3.5" />
            <span>Undo last answer</span>
          </button>
        )}
      </div>

      {total === 0 ? (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-600">Nothing to review for this request.</p>
          <button
            type="button"
            onClick={onFinish}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            Next
          </button>
        </div>
      ) : (
        <>
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-600">
              <span>
                Item {safeIndex + 1} of {total}
              </span>
              <span>{progress}%</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>

          <section
            key={entry.key}
            aria-label="Review item"
            className={`fx-page rounded-lg border bg-slate-50 p-3 [overflow-wrap:anywhere] sm:p-4 ${
              entry.kind === 'missing'
                ? 'border-dashed border-slate-300'
                : entry.item.id === activeId
                  ? 'border-indigo-300'
                  : 'border-slate-200'
            }`}
          >
            {entry.kind === 'item' ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge kind={entry.item.label} />
                </div>
                <p className="mt-1.5 text-base font-medium text-slate-900">{entry.item.claim}</p>
                <div className="mt-1.5 text-xs text-slate-600">
                  {entry.item.source === 'client_answer'
                    ? 'Client answer (entered by you)'
                    : entry.item.quote
                      ? `Quote: “${entry.item.quote}”`
                      : 'No direct quote'}
                </div>
                {entry.item.demotedReason && (
                  <div className="mt-1 text-xs font-medium text-amber-800">Moved to Unclear: {entry.item.demotedReason}</div>
                )}
                {entry.item.label === 'unclear' && entry.item.question && (
                  <>
                    <p className="mt-2 text-sm text-slate-700">Ask: {entry.item.question}</p>
                    <AnswerBox
                      id={`answer-item-${entry.item.id}`}
                      label="The client's answer"
                      onSubmit={(t) => onAnswerItem(entry.item.id, t)}
                    />
                  </>
                )}
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge kind="missing" />
                </div>
                <p className="mt-1.5 text-base font-medium text-slate-900">{entry.missing.label}</p>
                <p className="mt-1.5 text-sm text-slate-700">Ask: {entry.missing.question}</p>
                <AnswerBox
                  id={`answer-decision-${entry.missing.decisionId}`}
                  label="The client's answer"
                  onSubmit={(t) => onAnswerDecision(entry.missing.decisionId, t)}
                />
              </>
            )}
          </section>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={safeIndex === 0}
              onClick={() => setIndex(safeIndex - 1)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              ← Previous
            </button>
            {safeIndex < total - 1 ? (
              <button
                type="button"
                onClick={() => setIndex(safeIndex + 1)}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                Next
              </button>
            ) : (
              <button
                type="button"
                onClick={onFinish}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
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
