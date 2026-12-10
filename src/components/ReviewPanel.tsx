import { useState } from 'react';
import { isNonAnswer } from '../../shared/pipeline';
import type { Item, MissingDecision, View } from '../../shared/types';
import { AlertIcon, CheckCircleIcon, MinusCircleIcon, QuestionCircleIcon, UndoIcon } from './Icons';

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

function CollapsibleAnswerBox({
  id,
  label,
  onSubmit,
}: {
  id: string;
  label: string;
  onSubmit: (t: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [hint, setHint] = useState<string | null>(null);

  if (!open) {
    return (
      <div className="mt-2">
        <button
          type="button"
          onClick={() => { setOpen(true); setHint(null); }}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Answer
        </button>
      </div>
    );
  }

  return (
    <form
      className="mt-2 border-t border-slate-100 pt-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (isNonAnswer(value)) {
          setHint('That leaves it open — keep it Unclear/Missing or enter a concrete answer.');
          return;
        }
        onSubmit(value);
        setValue('');
        setHint(null);
        setOpen(false);
      }}
    >
      <label htmlFor={id} className="sr-only">{label}</label>
      <div className="flex flex-wrap gap-2">
        <input
          id={id}
          name={id}
          autoFocus
          value={value}
          onChange={(e) => { setValue(e.target.value); setHint(null); }}
          placeholder="Type the client's answer…"
          className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-sm text-slate-900 focus:outline-2 focus:outline-indigo-500"
        />
        <button
          type="submit"
          className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Use answer
        </button>
        <button
          type="button"
          onClick={() => { setOpen(false); setValue(''); setHint(null); }}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Cancel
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

export interface ReviewProps {
  view: View;
  activeId: string | null;
  canUndo: boolean;
  onUndo: () => void;
  onSelect: (id: string | null) => void;
  onAnswerItem: (id: string, text: string) => void;
  onAnswerDecision: (id: string, text: string) => void;
}

export function ReviewPanel({
  view,
  activeId,
  canUndo,
  onUndo,
  onSelect,
  onAnswerItem,
  onAnswerDecision,
}: ReviewProps) {
  const row = (i: Item) => (
    <li
      key={i.id}
      className={`rounded-xl border p-3 shadow-xs ${
        i.id === activeId ? 'border-indigo-400 bg-indigo-50' : 'border-slate-200 bg-white'
      }`}
    >
      <button
        type="button"
        className="w-full rounded text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        onClick={() => onSelect(i.id === activeId ? null : i.id)}
      >
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge kind={i.label} />
          <span className="text-sm font-medium text-slate-900">{i.claim}</span>
        </div>
        <div className="mt-1.5 text-xs text-slate-600">
          {i.source === 'client_answer'
            ? 'Client answer (entered by you)'
            : i.quote
              ? `Quote: “${i.quote}”`
              : 'No direct quote'}
        </div>
        {i.demotedReason && (
          <div className="mt-1 text-xs font-medium text-amber-800">Moved to Unclear: {i.demotedReason}</div>
        )}
      </button>
      {i.label === 'unclear' && i.question && (
        <>
          <p className="mt-2 text-sm text-slate-700">Ask: {i.question}</p>
          <CollapsibleAnswerBox
            id={`answer-item-${i.id}`}
            label={`Answer for ${i.claim}`}
            onSubmit={(t) => onAnswerItem(i.id, t)}
          />
        </>
      )}
    </li>
  );

  const missingRow = (m: MissingDecision) => (
    <li key={m.decisionId} className="rounded-xl border border-dashed border-slate-300 bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge kind="missing" />
        <span className="text-sm font-medium text-slate-900">{m.label}</span>
      </div>
      <p className="mt-1.5 text-sm text-slate-700">Ask: {m.question}</p>
      <CollapsibleAnswerBox
        id={`answer-decision-${m.decisionId}`}
        label={`Answer for ${m.label}`}
        onSubmit={(t) => onAnswerDecision(m.decisionId, t)}
      />
    </li>
  );

  return (
    <div className="space-y-6">
      {canUndo && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onUndo}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <UndoIcon className="h-3.5 w-3.5" />
            <span>Undo last answer</span>
          </button>
        </div>
      )}

      <section aria-label="Confirmed items">
        <h2 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-800">
          <CheckCircleIcon className="h-4 w-4 text-emerald-700" />
          <span>Confirmed · {view.confirmed.length}</span>
        </h2>
        {view.confirmed.length === 0 ? (
          <p className="rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-500">
            No clear requirements confirmed yet.
          </p>
        ) : (
          <ul className="space-y-2">{view.confirmed.map(row)}</ul>
        )}
      </section>

      <section aria-label="Unclear items">
        <h2 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-900">
          <QuestionCircleIcon className="h-4 w-4 text-amber-700" />
          <span>Unclear · {view.unclear.length}</span>
        </h2>
        {view.unclear.length === 0 ? (
          <p className="rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-500">
            Nothing vague was found.
          </p>
        ) : (
          <ul className="space-y-2">{view.unclear.map(row)}</ul>
        )}
      </section>

      <section aria-label="Missing decisions">
        <h2 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-700">
          <MinusCircleIcon className="h-4 w-4 text-slate-600" />
          <span>Missing · {view.missing.length}</span>
        </h2>
        {view.missing.length === 0 ? (
          <p className="rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-500">
            Every checklist decision is covered.
          </p>
        ) : (
          <ul className="space-y-2">{view.missing.map(missingRow)}</ul>
        )}
      </section>
    </div>
  );
}
