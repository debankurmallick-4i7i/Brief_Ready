import { useEffect, useRef, useState } from 'react';
import { encodeAskLink, type EncodedClarifyLink } from '../../shared/clarifyLink';
import { isNonAnswer } from '../../shared/pipeline';
import { detectClientCurrency } from '../../shared/questionBank';
import { questionNumberInRound } from '../../shared/prioritise';
import type { OutputLang, ProjectType, Question } from '../../shared/types';
import { buildWhatsAppShare } from '../../shared/writtenBrief';
import { tileTiltHandlers } from '../lib/tileTilt';
import { CopyButton } from './CopyButton';
import { AlertIcon, CheckCircleIcon, QuestionCircleIcon, UndoIcon } from './Icons';
import { MicButton } from './MicButton';

export interface MergeFeedback {
  kind: 'success' | 'info' | 'error' | 'expired';
  message: string;
  changedClaims?: string[];
  rawInput?: string;
}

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
  askId?: string;
  projectType?: ProjectType;
  outputLang?: OutputLang;
  originalText?: string;
  mergeBusy?: boolean;
  mergeFeedback?: MergeFeedback | null;
  onMergeReplyLink?: (rawInput: string, allowExpired?: boolean) => Promise<void> | void;
  initialStep?: number;
  onStepChange?: (step: number) => void;
  loadingOptions?: boolean;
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
  askId = '',
  projectType = 'generic',
  outputLang = 'en',
  originalText = '',
  mergeBusy = false,
  mergeFeedback = null,
  onMergeReplyLink,
  initialStep = 0,
  onStepChange,
  loadingOptions = false,
}: QuestionsPanelProps) {
  const [step, setStep] = useState(initialStep);
  const [draft, setDraft] = useState('');
  const [dictated, setDictated] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [finished, setFinished] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [includeOriginalInLink, setIncludeOriginalInLink] = useState(false);
  const [creatingLink, setCreatingLink] = useState(false);
  const [clientLink, setClientLink] = useState<EncodedClarifyLink | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [replyInput, setReplyInput] = useState('');
  const answerRef = useRef<HTMLTextAreaElement>(null);
  const mergeFocusRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const savedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => {
    window.clearTimeout(timer.current);
    window.clearTimeout(savedTimer.current);
  }, []);

  useEffect(() => {
    if (mergeFeedback?.kind === 'success') {
      setReplyInput('');
      mergeFocusRef.current?.focus();
    }
  }, [mergeFeedback]);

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
    setStep((s) => {
      const clamped = Math.min(s, Math.max(0, questions.length - 1));
      if (clamped !== s) onStepChange?.(clamped);
      return clamped;
    });
  }, [questions.length, onStepChange]);

  useEffect(() => {
    if (!focusQuestionId) return;
    const idx = questions.findIndex((q) => q.id === focusQuestionId);
    if (idx >= 0) {
      setFinished(false);
      setStep(idx);
      onStepChange?.(idx);
    }
  }, [focusQuestionId, questions, onStepChange]);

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
    onStepChange?.(next);
  }

  function submitAnswer(q: Question) {
    if (isNonAnswer(draft)) {
      setHint('That leaves the decision open. Write a specific answer, pick an option, or skip.');
      return;
    }
    setSavedNotice(true);
    window.clearTimeout(savedTimer.current);
    savedTimer.current = window.setTimeout(() => setSavedNotice(false), 2000);
    transition(() => {
      if (q.targetItemId) onAnswerItem(q.targetItemId, draft);
      else if (q.targetDecisionId) onAnswerDecision(q.targetDecisionId, draft);
      setDraft('');
      setDictated(false);
      setHint(null);
    });
  }

  const options = current ? optionsFor(current) : [];
  const number = questionNumberInRound(current, questionRound, index);
  const questionCount = questionRound.length > 0 ? questionRound.length : total;
  const progress = total > 0 && questionCount > 0 ? Math.min(100, Math.round((number / questionCount) * 100)) : 100;

  function createClientLinkNow() {
    if (creatingLink || !askId || questions.length === 0) return;
    setCreatingLink(true);
    const optsMap = Object.fromEntries(questions.map((q) => [q.text, optionsFor(q)]));
    const titlePrefix = projectType.replace(/_/g, ' ');
    void encodeAskLink({
      askId,
      projectType,
      projectTitle: `${titlePrefix.charAt(0).toUpperCase()}${titlePrefix.slice(1)} questions`,
      lang: outputLang,
      questions,
      optionsByQuestion: optsMap,
      original: originalText,
      includeOriginal: includeOriginalInLink,
    })
      .then((res) => setClientLink(res))
      .finally(() => setCreatingLink(false));
  }

  return (
    <section aria-label="Questions for the client" className="ui-card rounded-lg p-4 sm:p-6">
      <div className="ui-header-divider flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 sm:text-lg">
            Questions to ask the client <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400">({questionCount})</span>
          </h2>
          <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
            One question at a time, with example answers made from the client&apos;s own message. Pick one or write your own.
          </p>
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
              disabled={leaving}
              onClick={() => { setDraft(''); setHint(null); setFinished(false); onUndo(); }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <UndoIcon className="h-4 w-4" />
              <span>Undo</span>
            </button>
          )}
        </div>
      </div>

      {total === 0 ? (
        <div className="mt-4 space-y-3">
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-200">
            <CheckCircleIcon className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <span>{questionRound.length ? 'This round of questions is complete.' : 'No follow-up questions were identified for this request.'} Your review is ready.</span>
          </div>
          <button
            type="button"
            onClick={onFinish}
            className="flow-primary"
          >
            Next
          </button>
        </div>
      ) : finished ? (
        <div className="mt-4 space-y-3 rounded-lg border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-800 dark:bg-indigo-950/60">
          <p className="text-sm font-semibold text-indigo-950 dark:text-indigo-100">You reached the end of the questions.</p>
          <p className="text-sm text-indigo-900 dark:text-indigo-300">
            The questions you skipped stay open in the brief. The review is the next step.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onFinish}
              className="flow-primary"
            >
              Next
            </button>
            <button
              type="button"
              onClick={() => moveTo(0)}
              className="flow-secondary"
            >
              Back to the first question
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-600 dark:text-zinc-400">
              <span>
                Question {number} of {questionCount}
              </span>
              <span>{progress}%</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
              <div className="h-full rounded-full bg-indigo-600 transition-all dark:bg-indigo-500" style={{ width: `${progress}%` }} />
            </div>
          </div>

          {current && (
            <div key={current.id || current.text} inert={leaving} className={`question-card ui-tile mt-4 rounded-lg p-4 sm:p-6 ${leaving ? 'is-leaving' : ''}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">Q{number}</span>
                {current.tier === 'ask_first' ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300">
                    <QuestionCircleIcon className="h-3.5 w-3.5" />
                    <span>Ask first</span>
                  </span>
                ) : (
                  <span className="rounded-md border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">Follow-up</span>
                )}
              </div>
              <p className="mt-3 text-lg font-semibold text-zinc-900 dark:text-zinc-100 sm:text-xl">{current.text}</p>

              {current.targetItemId || current.targetDecisionId ? (
                <form
                  className="mt-4 border-t border-zinc-200 pt-4 dark:border-zinc-800"
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitAnswer(current);
                  }}
                >
                  {loadingOptions && options.length === 0 ? (
                    <div role="status" aria-label="Loading suggested answers" className="mb-3 space-y-2">
                      <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Preparing suggested answers…</p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {[0, 1, 2, 3].map((k) => (
                          <div key={k} className="h-10 animate-pulse rounded-lg border border-[#D4D4D8] bg-zinc-100 dark:border-[#3A3A44] dark:bg-zinc-800/60" />
                        ))}
                      </div>
                    </div>
                  ) : options.length > 0 && (
                    <div className="mb-3">
                      <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Suggested answers</p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {options.map((option) => (
                          <button
                            key={option}
                            type="button"
                            onClick={() => {
                              setDraft(option);
                              setHint(null);
                            }}
                            {...tileTiltHandlers}
                            aria-pressed={draft === option}
                            className={`interactive-tile rounded-lg border px-3.5 py-2.5 text-left text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:focus-visible:outline-indigo-400 ${
                              draft === option
                                ? 'border-indigo-600 bg-indigo-600 text-white'
                                : 'ui-tile bg-white text-zinc-700 dark:bg-[#1C1C21] dark:text-zinc-200'
                            }`}
                          >
                            {option}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <label htmlFor={`q-answer-${current.id}`} className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    The client&apos;s answer
                  </label>
                  <div className="ui-tile mt-1.5 overflow-hidden rounded-lg bg-white focus-within:ring-1 focus-within:ring-indigo-600 dark:bg-[#151518] dark:focus-within:ring-indigo-400">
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
                      placeholder={
                        (current.targetDecisionId === 'budget' || /budget|বাজেট|बजट/iu.test(current.text)) &&
                        (detectClientCurrency(originalText ?? '') === null || detectClientCurrency(originalText ?? '') === 'INR')
                          ? 'Pick an answer above, or enter an amount in ₹ (e.g. ₹25,000 – ₹75,000)…'
                          : "Pick an answer above, or write the client's exact words here…"
                      }
                      className="block w-full resize-y bg-transparent px-3 pt-2.5 pb-1.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
                    />
                    <div className="border-t border-zinc-100 bg-zinc-50 px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/80">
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
                  </div>

                  {hint && (
                    <p role="status" className="mt-2 flex items-start gap-1.5 text-xs text-amber-800 dark:text-amber-300">
                      <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
                      <span>{hint}</span>
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={!draft.trim()}
                      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-45 dark:hover:bg-indigo-500"
                    >
                      Next
                    </button>
                    <button
                      type="button"
                      onClick={() => transition(() => moveTo(index + 1))}
                      className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      Skip
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => transition(() => moveTo(index + 1))}
                  className="mt-3 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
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
              className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              ← Previous
            </button>
            <button
              type="button"
              onClick={onFinish}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-indigo-400 dark:hover:text-indigo-300"
            >
              Skip remaining questions
            </button>
          </div>
        </>
      )}

      {onMergeReplyLink && (
        <div className="mt-5 space-y-3 border-t border-[#D4D4D8] pt-4 dark:border-[#3A3A44]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Stateless client clarification link</h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Send open questions to your client in one URL (#c=…) with zero server storage.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={creatingLink || mergeBusy || questions.length === 0}
                onClick={createClientLinkNow}
                className="rounded-lg border border-indigo-600 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-45 dark:border-indigo-400 dark:bg-zinc-900 dark:text-indigo-300 dark:hover:bg-indigo-950/60"
              >
                {creatingLink ? 'Creating…' : 'Create client link'}
              </button>
              <button
                type="button"
                disabled={mergeBusy}
                onClick={() => setPasteOpen((v) => !v)}
                className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-45 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Paste reply link
              </button>
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={includeOriginalInLink}
              onChange={(e) => {
                setIncludeOriginalInLink(e.target.checked);
                setClientLink(null);
              }}
              className="h-3.5 w-3.5 rounded border-zinc-300 text-indigo-600 focus:ring-indigo-600 dark:border-zinc-700 dark:bg-zinc-950"
            />
            <span>Include the original message in the client link</span>
          </label>

          {clientLink && (
            <div className="space-y-2 rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-xs dark:border-indigo-800 dark:bg-indigo-950/60">
              <div className="flex flex-wrap items-center gap-2">
                <CopyButton label="Copy link" variant="primary" getText={() => clientLink.url} />
                <button
                  type="button"
                  onClick={() => {
                    const { url } = buildWhatsAppShare(`Could you answer these quick questions for your brief?\n${clientLink.url}`);
                    window.open(url, '_blank', 'noopener,noreferrer');
                  }}
                  className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Share on WhatsApp
                </button>
                <span className="text-zinc-600 dark:text-zinc-300">
                  {clientLink.includedCount} question{clientLink.includedCount === 1 ? '' : 's'} included
                  {clientLink.omittedCount > 0 ? ` (${clientLink.omittedCount} omitted to fit link limit)` : ''}
                </span>
              </div>
              <input
                type="text"
                readOnly
                aria-label="Generated client clarification URL"
                value={clientLink.url}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full rounded-md border border-zinc-200 bg-white px-2.5 py-1 font-mono text-[11px] text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
              />
            </div>
          )}

          {pasteOpen && (
            <form
              className="ui-tile space-y-2 rounded-lg p-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!mergeBusy && replyInput.trim()) void onMergeReplyLink(replyInput);
              }}
            >
              <label htmlFor="paste-reply-link" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Paste the reply link or #c= token from your client
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="paste-reply-link"
                  type="text"
                  value={replyInput}
                  disabled={mergeBusy}
                  onChange={(e) => setReplyInput(e.target.value)}
                  placeholder="https://…/#c=…"
                  className="flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 focus:border-indigo-600 focus:outline-2 focus:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-indigo-400"
                />
                <button
                  type="submit"
                  disabled={mergeBusy || !replyInput.trim()}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45 dark:hover:bg-indigo-500"
                >
                  {mergeBusy ? 'Merging…' : 'Merge answers'}
                </button>
              </div>
            </form>
          )}

          {mergeFeedback && (
            <div
              ref={mergeFocusRef}
              tabIndex={-1}
              role="status"
              className={`rounded-lg border p-3 text-xs outline-none focus:ring-2 focus:ring-indigo-600 ${
                mergeFeedback.kind === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-200'
                  : mergeFeedback.kind === 'error' || mergeFeedback.kind === 'expired'
                    ? 'border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-200'
                    : 'border-zinc-200 bg-zinc-50 text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-200'
              }`}
            >
              <p className="font-semibold">{mergeFeedback.message}</p>
              {mergeFeedback.changedClaims && mergeFeedback.changedClaims.length > 0 && (
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {mergeFeedback.changedClaims.map((claim) => (
                    <li key={claim}>{claim}</li>
                  ))}
                </ul>
              )}
              {mergeFeedback.kind === 'expired' && mergeFeedback.rawInput && (
                <button
                  type="button"
                  disabled={mergeBusy}
                  onClick={() => void onMergeReplyLink(mergeFeedback.rawInput!, true)}
                  className="mt-2 rounded-md border border-indigo-600 bg-white px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-50 dark:border-indigo-400 dark:bg-zinc-900 dark:text-indigo-300 dark:hover:bg-indigo-950/60"
                >
                  Merge expired reply anyway
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
