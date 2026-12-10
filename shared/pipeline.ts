import type { AnalysisState, Category, Item, ProjectType, View } from './types.js';
import { guard } from './guard.js';
import { findVagueItems, guessProjectType } from './rules.js';
import { proposalSchema } from './schema.js';
import { verifyItems } from './verify.js';
import { checklistFor } from './checklists.js';
import { missingFrom, resolveDecisions } from './resolve.js';
import { prioritise } from './prioritise.js';
import { renderBrief } from './render.js';
import { fallbackItems } from './fallback.js';

/** Calls the model and returns raw JSON. Only the server provides one. */
export type ModelCaller = (text: string, hints: string) => Promise<unknown>;

const FALLBACK_NOTICE = 'AI analysis was unavailable, so this review uses rules only. It finds fewer items but invents nothing.';

function overlaps(a: Item, b: Item): boolean {
  return a.start !== null && a.end !== null && b.start !== null && b.end !== null && a.start < b.end && b.start < a.end;
}

const CATEGORY_TO_DECISION: Partial<Record<Category, string>> = {
  budget: 'budget',
  deadline: 'deadline',
  style: 'style',
};

/** Combine verified AI items with rule items. An AI item that already covers a vague word absorbs it. */
function merge(ai: Item[], rules: Item[]): Item[] {
  const merged = [...ai];
  for (const r of rules) {
    const host = merged.find((m) => m.label === 'unclear' && overlaps(m, r));
    if (host) { host.decisionId ??= r.decisionId; continue; }
    merged.push(r);
  }
  return merged
    .sort((a, b) => (a.start ?? 1e9) - (b.start ?? 1e9))
    .map((it, n) => ({
      ...it,
      id: `i${n + 1}`,
      decisionId: it.decisionId ?? (it.label === 'unclear' ? CATEGORY_TO_DECISION[it.category] : undefined),
    }));
}

/** Run the whole pipeline. The model is optional; without it (or on any failure) the fallback runs. */
export async function analyze(input: string, callModel?: ModelCaller): Promise<AnalysisState> {
  const { text, warnings } = guard(input);
  const ruleItems = findVagueItems(text);
  const hints = ruleItems.map((i) => `vague: "${i.quote}"`).join('\n');

  let projectType: ProjectType = guessProjectType(text);
  let items: Item[] | null = null;
  let notice: string | undefined;

  if (callModel) {
    for (let attempt = 0; attempt < 2 && !items; attempt++) {
      try {
        const parsed = proposalSchema.safeParse(await callModel(text, hints));
        if (parsed.success) {
          items = verifyItems(text, parsed.data.items);
          if (parsed.data.confidence >= 0.5) projectType = parsed.data.projectType;
        }
      } catch { /* try once more, then fall back */ }
    }
    if (!items) notice = FALLBACK_NOTICE;
  } else {
    notice = FALLBACK_NOTICE;
  }

  const mode = items ? 'ai' : 'fallback';
  const base = items ?? fallbackItems(text);
  return { original: text, projectType, mode, notice, warnings, items: merge(base, ruleItems) };
}

/** Everything derived from the state: missing decisions, ranked questions, and the brief. */
export function buildView(state: AnalysisState): View {
  const checklist = checklistFor(state.projectType);
  const status = resolveDecisions(state.items, checklist);
  const confirmed = state.items.filter((i) => i.label === 'confirmed');
  const unclear = state.items.filter((i) => i.label === 'unclear');
  const missing = missingFrom(checklist, status);
  const questions = prioritise(unclear, missing, checklist);
  return { confirmed, unclear, missing, questions, brief: renderBrief(state, confirmed, unclear, missing, questions, checklist) };
}

/** The user typed the client's answer. No second AI call: the item simply becomes Confirmed. */
export function applyAnswer(
  state: AnalysisState,
  target: { itemId: string } | { decisionId: string },
  answer: string,
): AnalysisState {
  const text = answer.trim();
  if (!text) return state;
  if ('itemId' in target) {
    return { ...state, items: state.items.map((i) => i.id === target.itemId
      ? { ...i, label: 'confirmed' as const, claim: text, question: undefined, source: 'client_answer' as const } : i) };
  }
  const label = checklistFor(state.projectType).find((d) => d.id === target.decisionId)?.label ?? 'Answer';
  const item: Item = {
    id: `a${state.items.length + 1}`, label: 'confirmed', category: 'other', claim: `${label}: ${text}`,
    quote: null, start: null, end: null, decisionId: target.decisionId, source: 'client_answer',
  };
  return { ...state, items: [...state.items, item] };
}
