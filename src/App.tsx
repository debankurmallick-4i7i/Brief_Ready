import { useEffect, useMemo, useState } from 'react';
import { applyAnswer, buildView } from '../shared/pipeline';
import { findChangedEditedSections, mergeBriefSections } from '../shared/render';
import type { AnalysisState } from '../shared/types';
import { analyzeRequest } from './lib/api';
import type { ImageAttachment } from './lib/images';
import { RequestInput } from './components/RequestInput';
import { OriginalPanel } from './components/OriginalPanel';
import { QuestionsPanel } from './components/QuestionsPanel';
import { ReviewPanel } from './components/ReviewPanel';
import { BriefEditor } from './components/BriefEditor';
import { AlertIcon, CheckCircleIcon } from './components/Icons';

type ResultTab = 'questions' | 'review' | 'brief';
const DRAFT_KEY = 'briefready:draft';

function loadDraft(): string {
  try {
    return sessionStorage.getItem(DRAFT_KEY) ?? '';
  } catch {
    return '';
  }
}

export default function App() {
  const [draftText, setDraftText] = useState<string>(loadDraft);
  const [images, setImages] = useState<ImageAttachment[]>([]);
  const [state, setState] = useState<AnalysisState | null>(null);
  const [history, setHistory] = useState<AnalysisState[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ResultTab>('questions');
  const [manualEdits, setManualEdits] = useState<Record<string, string[]>>({});
  const [staleEditedIds, setStaleEditedIds] = useState<Set<string>>(() => new Set());
  const [confirmingNew, setConfirmingNew] = useState(false);

  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, draftText);
    } catch {
      /* sessionStorage unavailable */
    }
  }, [draftText]);

  const designRefImages = useMemo(
    () => images.filter((img) => img.role === 'design_reference'),
    [images],
  );

  const view = useMemo(() => (state ? buildView(state) : null), [state]);
  const editedIds = useMemo(() => new Set(Object.keys(manualEdits)), [manualEdits]);
  const sections = useMemo(
    () => (view ? mergeBriefSections(view.brief.sections, manualEdits) : []),
    [view, manualEdits],
  );

  async function onAnalyse() {
    setBusy(true);
    setError(null);
    try {
      const next = await analyzeRequest(draftText);
      const refs = designRefImages.map((img) => img.name);
      setState(refs.length > 0 ? { ...next, designReferences: refs } : next);
      setHistory([]);
      setActiveId(null);
      setActiveTab('questions');
      setManualEdits({});
      setStaleEditedIds(new Set());
      setConfirmingNew(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  function applyClientAnswer(target: { itemId: string } | { decisionId: string }, answer: string) {
    if (!state || !view) return;
    const nextState = applyAnswer(state, target, answer);
    if (nextState === state) return;

    const nextView = buildView(nextState);
    const changed = findChangedEditedSections(view.brief.sections, nextView.brief.sections, editedIds);
    if (changed.length > 0) {
      setStaleEditedIds((prev) => new Set([...prev, ...changed]));
    }

    setHistory((prev) => [...prev, state]);
    setState(nextState);
  }

  function handleUndo() {
    if (!history.length) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setState(previous);
    setStaleEditedIds(new Set());
  }

  function onEditSection(id: string, text: string) {
    setManualEdits((prev) => ({ ...prev, [id]: text.split('\n') }));
    setStaleEditedIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  function onResetSection(id: string) {
    setManualEdits((prev) => {
      if (!Object.prototype.hasOwnProperty.call(prev, id)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setStaleEditedIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  function onKeepManualEdit(id: string) {
    setStaleEditedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  function confirmResetToNewRequest() {
    setState(null);
    setHistory([]);
    setActiveId(null);
    setManualEdits({});
    setStaleEditedIds(new Set());
    setConfirmingNew(false);
  }

  const reviewCount = view ? view.confirmed.length + view.unclear.length + view.missing.length : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2.5">
          <img src="/favicon.svg" alt="" className="h-6 w-6 rounded" aria-hidden="true" />
          <span className="text-lg font-bold tracking-tight text-slate-900">BriefReady</span>
        </div>

        {state && (
          <div className="flex flex-wrap items-center gap-2">
            {confirmingNew ? (
              <div role="alertdialog" aria-label="Confirm new request" className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs">
                <span className="font-medium text-amber-900">Clear current brief and start over?</span>
                <button
                  type="button"
                  onClick={confirmResetToNewRequest}
                  className="rounded-md bg-indigo-600 px-2.5 py-1 font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  Yes, start over
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingNew(false)}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingNew(true)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                New request
              </button>
            )}
          </div>
        )}
      </header>

      {!state || !view ? (
        <RequestInput
          text={draftText}
          onTextChange={setDraftText}
          images={images}
          onImagesChange={setImages}
          busy={busy}
          error={error}
          onAnalyse={onAnalyse}
        />
      ) : (
        <div className="space-y-4">
          {/* Status & warnings */}
          {state.mode === 'ai' ? (
            <p role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
              <CheckCircleIcon className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>AI-assisted review (every quote verified against the client&apos;s words).</span>
            </p>
          ) : (
            state.notice && (
              <p role="status" className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>{state.notice}</span>
              </p>
            )
          )}

          {state.warnings.map((w) => (
            <p key={w} role="status" className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-100 p-3 text-sm text-slate-800">
              <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
              <span>{w}</span>
            </p>
          ))}

          {/* Three result tabs: Questions (default), Review, Brief */}
          <div
            role="tablist"
            aria-label="Brief sections"
            className="flex flex-wrap gap-2 border-b border-slate-200 pb-2"
            onKeyDown={(e) => {
              const order: ResultTab[] = ['questions', 'review', 'brief'];
              const idx = order.indexOf(activeTab);
              if (e.key === 'ArrowRight') {
                e.preventDefault();
                setActiveTab(order[(idx + 1) % order.length]);
              } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                setActiveTab(order[(idx + order.length - 1) % order.length]);
              }
            }}
          >
            {(
              [
                { id: 'questions', label: 'Questions', count: view.questions.length },
                { id: 'review', label: 'Review', count: reviewCount },
                { id: 'brief', label: 'Brief', count: sections.length },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  aria-controls={`panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                    selected
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-xs ${
                      selected ? 'bg-indigo-700 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {activeTab === 'questions' && (
            <div id="panel-questions" role="tabpanel" aria-labelledby="tab-questions">
              <QuestionsPanel
                questions={view.questions}
                canUndo={history.length > 0}
                onUndo={handleUndo}
                onAnswerItem={(id, t) => applyClientAnswer({ itemId: id }, t)}
                onAnswerDecision={(id, t) => applyClientAnswer({ decisionId: id }, t)}
              />
            </div>
          )}

          {activeTab === 'review' && (
            <div id="panel-review" role="tabpanel" aria-labelledby="tab-review" className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <OriginalPanel original={state.original} items={state.items} activeId={activeId} />
              </div>
              <div className="lg:col-span-7">
                <ReviewPanel
                  view={view}
                  activeId={activeId}
                  canUndo={history.length > 0}
                  onUndo={handleUndo}
                  onSelect={setActiveId}
                  onAnswerItem={(id, t) => applyClientAnswer({ itemId: id }, t)}
                  onAnswerDecision={(id, t) => applyClientAnswer({ decisionId: id }, t)}
                />
              </div>
            </div>
          )}

          {activeTab === 'brief' && (
            <div id="panel-brief" role="tabpanel" aria-labelledby="tab-brief">
              <BriefEditor
                sections={sections}
                editedIds={editedIds}
                staleEditedIds={staleEditedIds}
                designReferenceImages={designRefImages}
                onEditSection={onEditSection}
                onResetSection={onResetSection}
                onKeepManualEdit={onKeepManualEdit}
              />
            </div>
          )}

          <p className="pt-2 text-xs text-slate-500">
            AI can miss items or misread context. Review the brief before relying on it.
          </p>
        </div>
      )}
    </div>
  );
}
