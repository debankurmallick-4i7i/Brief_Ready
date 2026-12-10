import { useEffect, useMemo, useState } from 'react';
import { applyAnswer, buildView } from '../shared/pipeline';
import type { AnalysisState, BriefSection } from '../shared/types';
import { analyzeRequest } from './lib/api';
import { RequestInput } from './components/RequestInput';
import { OriginalPanel } from './components/OriginalPanel';
import { ReviewPanel } from './components/ReviewPanel';
import { BriefEditor } from './components/BriefEditor';

export default function App() {
  const [state, setState] = useState<AnalysisState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [sections, setSections] = useState<BriefSection[]>([]);

  const view = useMemo(() => (state ? buildView(state) : null), [state]);
  // The brief is regenerated when answers change. TODO(round 3): keep manual edits across regenerations.
  useEffect(() => { if (view) setSections(view.brief.sections); }, [view]);

  async function onAnalyse(text: string) {
    setBusy(true); setError(null);
    try { setState(await analyzeRequest(text)); setActiveId(null); }
    catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong. Try again.'); }
    finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <header className="mb-8 flex items-center justify-between">
        <span className="text-lg font-bold">BriefReady</span>
        {state && (
          <button
            type="button"
            className="rounded text-sm text-indigo-700 underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            onClick={() => setState(null)}
          >
            New request
          </button>
        )}
      </header>

      {!state || !view ? (
        <RequestInput busy={busy} error={error} onAnalyse={onAnalyse} />
      ) : (
        <>
          {state.notice && <p role="status" className="mb-3 rounded-md bg-amber-50 p-3 text-sm text-amber-900">{state.notice}</p>}
          {state.warnings.map((w) => <p key={w} role="status" className="mb-3 rounded-md bg-slate-100 p-3 text-sm">{w}</p>)}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-4">
              <OriginalPanel original={state.original} items={state.items} activeId={activeId} />
              <ReviewPanel
                view={view} activeId={activeId} onSelect={setActiveId}
                onAnswerItem={(id, t) => setState(applyAnswer(state, { itemId: id }, t))}
                onAnswerDecision={(id, t) => setState(applyAnswer(state, { decisionId: id }, t))}
              />
            </div>
            <BriefEditor sections={sections} onChange={setSections} />
          </div>
          <p className="mt-6 text-xs text-slate-500">AI can miss items or misread context. Review the brief before relying on it.</p>
        </>
      )}
    </div>
  );
}
