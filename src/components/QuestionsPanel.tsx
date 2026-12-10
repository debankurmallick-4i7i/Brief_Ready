import { useState } from 'react';
import { isNonAnswer } from '../../shared/pipeline';
import type { Question } from '../../shared/types';
import { CopyButton } from './CopyButton';
import { AlertIcon, CheckCircleIcon, QuestionCircleIcon, UndoIcon } from './Icons';

export interface QuestionsPanelProps {
  questions: Question[];
  canUndo: boolean;
  onUndo: () => void;
  onAnswerItem: (id: string, text: string) => void;
  onAnswerDecision: (id: string, text: string) => void;
}

export function QuestionsPanel({
  questions,
  canUndo,
  onUndo,
  onAnswerItem,
  onAnswerDecision,
}: QuestionsPanelProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [hint, setHint] = useState<string | null>(null);

  const copyText = () =>
    questions.length ? questions.map((q, n) => `${n + 1}. ${q.text}`).join('\n') : 'No open questions.';

  function submitAnswer(q: Question) {
    if (isNonAnswer(draft)) {
      setHint('That leaves the decision open — keep it on the client question list or enter a specific answer.');
      return;
    }
    if (q.targetItemId) onAnswerItem(q.targetItemId, draft);
    else if (q.targetDecisionId) onAnswerDecision(q.targetDecisionId, draft);
    setDraft('');
    setHint(null);
    setOpenId(null);
  }

  return (
    <section aria-label="Questions for the client" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Questions to ask the client <span className="text-sm font-medium text-slate-500">({questions.length})</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Ranked by impact on scope and cost. Answer inline as the client replies, or copy and send.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canUndo && (
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              <UndoIcon className="h-4 w-4" />
              <span>Undo</span>
            </button>
          )}
          <CopyButton label="Copy questions" variant="primary" getText={copyText} />
        </div>
      </div>

      {questions.length === 0 ? (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <CheckCircleIcon className="h-5 w-5 shrink-0 text-emerald-700" />
          <span>No open questions remain. Review your brief in the Brief tab.</span>
        </div>
      ) : (
        <ol className="mt-4 space-y-3">
          {questions.map((q, index) => {
            const isOpen = openId === q.id;
            const inputId = `q-answer-${q.id}`;
            return (
              <li key={q.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 sm:p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-slate-500">Q{index + 1}</span>
                      {q.tier === 'ask_first' ? (
                        <span className="inline-flex items-center gap-1 rounded bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-800">
                          <QuestionCircleIcon className="h-3.5 w-3.5" />
                          <span>Ask first</span>
                        </span>
                      ) : (
                        <span className="rounded bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">
                          Follow-up
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-slate-900">{q.text}</p>
                  </div>
                  {(q.targetItemId || q.targetDecisionId) && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpenId(isOpen ? null : q.id);
                        setDraft('');
                        setHint(null);
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    >
                      {isOpen ? 'Close' : 'Answer'}
                    </button>
                  )}
                </div>

                {isOpen && (
                  <form
                    className="mt-3 border-t border-slate-200 pt-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitAnswer(q);
                    }}
                  >
                    <label htmlFor={inputId} className="block text-xs font-medium text-slate-700">
                      Client&apos;s answer
                    </label>
                    <div className="mt-1 flex flex-wrap gap-2">
                      <input
                        id={inputId}
                        name={inputId}
                        autoFocus
                        value={draft}
                        onChange={(e) => { setDraft(e.target.value); setHint(null); }}
                        placeholder="Enter the client's specific answer…"
                        className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:outline-2 focus:outline-indigo-500"
                      />
                      <button
                        type="submit"
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                      >
                        Use answer
                      </button>
                    </div>
                    {hint && (
                      <p role="status" className="mt-2 flex items-start gap-1.5 text-xs text-amber-800">
                        <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                        <span>{hint}</span>
                      </p>
                    )}
                  </form>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
