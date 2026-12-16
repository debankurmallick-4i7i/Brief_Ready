import { useEffect, useRef, useState } from 'react';
import { isNonAnswer } from '../../shared/pipeline';
import type { Question } from '../../shared/types';
import { AlertIcon, CheckCircleIcon, QuestionCircleIcon, UndoIcon } from './Icons';
import { MicButton } from './MicButton';

export interface QuestionsPanelProps {
  questionRound: Question[];
  questions: Question[];
  canUndo: boolean;
  onUndo: () => void;
  onAnswerItem: (id: string, text: string) => void;
  onAnswerDecision: (id: string, text: string) => void;
  /** AI-made answer options for one question, based on the client's first message. */
  optionsFor: (question: Question) => string[];
  onFinish: () => void;
  focusQuestionId?: string | null;
}

/** The client questions, one at a time: read, pick an option or write, then go to the next. */
export function QuestionsPanel({
  questionRound,
  questions,
  canUndo,
  onUndo,
  onAnswerItem,
  onAnswerDecision,
  optionsFor,
  onFinish,
  focusQuestionId,
}: QuestionsPanelProps) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState('');
  const [dictated, setDictated] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const answerRef = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function transition(change: () => void) {
    if (timer.current !== undefined) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { change(); return; }
    setLeaving(true);
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      change();
      setLeaving(false);
    }, 140);
  }

  const total = questions.length;
  const index = Math.min(step, Math.max(0, total - 1));
  // Progress is based on the step, not on the shrinking list.
  const current: Question | undefined = questions[index];

  useEffect(() => {
    setStep((s) => Math.min(s, Math.max(0, questions.length - 1)));
  }, [questions.length]);

  useEffect(() => {
    if (!focusQuestionId) return;
    const idx = questions.findIndex((q) => q.id === focusQuestionId);
    if (idx >= 0) {
      setFinished(false);
      setStep(idx);
    }
  }, [focusQuestionId, questions]);

  function moveTo(next: number) {
    setDraft('');
    setDictated(false);
    setHint(null);
    if (next >= questions.length) {
      setFinished(true);
      return;
    }
    setFinished(false);
    setStep(next);
  }

  function submitAnswer(q: Question) {
    if (isNonAnswer(draft)) {
      setHint('That leaves the decision open. Write a specific answer, pick an option, or skip.');
      return;
    }
    transition(() => {
      if (q.targetItemId) onAnswerItem(q.targetItemId, draft);
      else if (q.targetDecisionId) onAnswerDecision(q.targetDecisionId, draft);
      setDraft('');
      setDictated(false);
      setHint(null);
    });
  }

  const options = current ? optionsFor(current) : [];
  const number = current ? questionRound.indexOf(current) + 1 : 0;
  const questionCount = questionRound.length;
  const progress = total > 0 ? Math.round(number / questionCount * 100) : 100;

  return (
    <section aria-label="Questions for the client" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Questions to ask the client <span className="text-sm font-medium text-slate-500">({questionCount})</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            One question at a time, with example answers made from the client&apos;s own message. Pick one or write your own.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canUndo && (
            <button
              type="button"
              disabled={leaving}
              onClick={() => { setDraft(''); setHint(null); setFinished(false); onUndo(); }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              <UndoIcon className="h-4 w-4" />
              <span>Undo</span>
            </button>
          )}
        </div>
      </div>

      {total === 0 ? (
        <div className="mt-4 space-y-3">
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <CheckCircleIcon className="h-5 w-5 shrink-0 text-emerald-700" />
            <span>{questionRound.length ? 'This round of questions is complete.' : 'No follow-up questions were identified for this request.'} Your review is ready.</span>
          </div>
          <button
            type="button"
            onClick={onFinish}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            Next
          </button>
        </div>
      ) : finished ? (
        <div className="mt-4 space-y-3 rounded-lg border border-indigo-200 bg-indigo-50 p-4">
          <p className="text-sm font-semibold text-indigo-950">You reached the end of the questions.</p>
          <p className="text-sm text-indigo-900/80">
            The questions you skipped stay open in the brief. The review is the next step.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onFinish}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Next
            </button>
            <button
              type="button"
              onClick={() => moveTo(0)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Back to the first question
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600">
              <span>
                Question {number} of {questionCount}
              </span>
              <span>{progress}%</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>

          {current && (
            <div key={current.text} inert={leaving} className={`question-card mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-6 ${leaving ? 'is-leaving' : ''}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">Q{number}</span>
                {current.tier === 'ask_first' ? (
                  <span className="inline-flex items-center gap-1 rounded bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-800">
                    <QuestionCircleIcon className="h-3.5 w-3.5" />
                    <span>Ask first</span>
                  </span>
                ) : (
                  <span className="rounded bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">Follow-up</span>
                )}
              </div>
              <p className="mt-3 text-xl font-semibold text-slate-900 sm:text-2xl">{current.text}</p>

              {current.targetItemId || current.targetDecisionId ? (
                <form
                  className="mt-3 border-t border-slate-200 pt-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitAnswer(current);
                  }}
                >
                  {options.length > 0 && (
                    <div className="mb-3">
                      <p className="text-xs font-medium text-slate-600">Suggested answers</p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {options.map((option) => (
                          <button
                            key={option}
                            type="button"
                            onClick={() => {
                              setDraft(option);
                              setHint(null);
                            }}
                            aria-pressed={draft === option}
                            className={`rounded-xl border px-4 py-3 text-left text-base font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                              draft === option
                                ? 'border-indigo-600 bg-indigo-600 text-white'
                                : 'border-slate-300 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50'
                            }`}
                          >
                            {option}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <label htmlFor={`q-answer-${current.id}`} className="block text-xs font-medium text-slate-700">
                    The client&apos;s answer
                  </label>
                  <textarea
                    ref={answerRef}
                    id={`q-answer-${current.id}`}
                    name={`q-answer-${current.id}`}
                    rows={3}
                    value={draft}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      setDictated(false);
                      setHint(null);
                    }}
                    placeholder="Pick an answer above, or write the client's exact words here…"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-2 focus:outline-indigo-500"
                  />
                  <div className="mt-1.5">
                    <MicButton
                      targetRef={answerRef}
                      value={draft}
                      onChange={(next) => {
                        setDraft(next);
                        setHint(null);
                      }}
                      dictated={dictated}
                      onDictatedChange={setDictated}
                      fieldLabel="question answer"
                    />
                  </div>

                  {hint && (
                    <p role="status" className="mt-2 flex items-start gap-1.5 text-xs text-amber-800">
                      <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                      <span>{hint}</span>
                    </p>
                  )}

                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={!draft.trim()}
                      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Next
                    </button>
                    <button
                      type="button"
                      onClick={() => transition(() => moveTo(index + 1))}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    >
                      Skip
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => transition(() => moveTo(index + 1))}
                  className="mt-3 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  Next
                </button>
              )}
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => transition(() => moveTo(index - 1))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              ← Previous
            </button>
            <button
              type="button"
              onClick={onFinish}
              className="text-xs font-medium text-indigo-700 hover:text-indigo-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Skip remaining questions
            </button>
          </div>
        </>
      )}
    </section>
  );
}
