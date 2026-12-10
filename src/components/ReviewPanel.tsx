import { useState } from 'react';
import type { Item, MissingDecision, View } from '../../shared/types';

const BADGE = {
  confirmed: 'bg-green-100 text-green-800',
  unclear: 'bg-amber-100 text-amber-800',
  missing: 'bg-slate-200 text-slate-700',
};

function Badge({ kind }: { kind: 'confirmed' | 'unclear' | 'missing' }) {
  const text = { confirmed: '✓ Confirmed', unclear: '? Unclear', missing: '– Missing' }[kind];
  return <span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${BADGE[kind]}`}>{text}</span>;
}

function AnswerBox({ id, label, onSubmit }: { id: string; label: string; onSubmit: (t: string) => void }) {
  const [v, setV] = useState('');
  return (
    <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onSubmit(v); setV(''); } }}>
      <label htmlFor={id} className="sr-only">{label}</label>
      <input
        id={id} name={id} value={v} onChange={(e) => setV(e.target.value)}
        placeholder="Type the client's answer…"
        className="min-w-0 flex-1 rounded border border-slate-300 px-2 py-1 text-sm focus:outline-2 focus:outline-indigo-500"
      />
      <button
        type="submit"
        className="rounded bg-slate-800 px-2 py-1 text-xs font-medium text-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      >
        Use answer
      </button>
    </form>
  );
}

export interface ReviewProps {
  view: View;
  activeId: string | null;
  onSelect: (id: string | null) => void;
  onAnswerItem: (id: string, text: string) => void;
  onAnswerDecision: (id: string, text: string) => void;
}

export function ReviewPanel({ view, activeId, onSelect, onAnswerItem, onAnswerDecision }: ReviewProps) {
  const row = (i: Item) => (
    <li key={i.id} className={`rounded-md border p-3 ${i.id === activeId ? 'border-indigo-400 bg-indigo-50' : 'border-slate-200 bg-white'}`}>
      <button
        type="button"
        className="w-full rounded text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        onClick={() => onSelect(i.id === activeId ? null : i.id)}
      >
        <Badge kind={i.label} /> <span className="ml-1 font-medium">{i.claim}</span>
        <div className="mt-1 text-xs text-slate-500">
          {i.source === 'client_answer' ? 'Client answer (entered by you)' : i.quote ? `“${i.quote}”` : 'no direct quote'}
        </div>
        {i.demotedReason && <div className="mt-1 text-xs text-amber-700">Moved to Unclear: {i.demotedReason}</div>}
      </button>
      {i.label === 'unclear' && i.question && (
        <>
          <p className="mt-2 text-sm text-slate-700">Ask: {i.question}</p>
          <AnswerBox id={`answer-item-${i.id}`} label={`Answer for ${i.claim}`} onSubmit={(t) => onAnswerItem(i.id, t)} />
        </>
      )}
    </li>
  );
  const missingRow = (m: MissingDecision) => (
    <li key={m.decisionId} className="rounded-md border border-dashed border-slate-300 bg-white p-3">
      <Badge kind="missing" /> <span className="ml-1 font-medium">{m.label}</span>
      <p className="mt-1 text-sm text-slate-700">Ask: {m.question}</p>
      <AnswerBox id={`answer-decision-${m.decisionId}`} label={`Answer for ${m.label}`} onSubmit={(t) => onAnswerDecision(m.decisionId, t)} />
    </li>
  );
  const group = (title: string, count: number, children: React.ReactNode) => (
    <section className="mt-4 first:mt-0">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{title} · {count}</h2>
      <ul className="space-y-2">{children}</ul>
    </section>
  );
  return (
    <div>
      {group('Confirmed', view.confirmed.length, view.confirmed.map(row))}
      {group('Unclear', view.unclear.length, view.unclear.map(row))}
      {group('Missing', view.missing.length, view.missing.map(missingRow))}
    </div>
  );
}
