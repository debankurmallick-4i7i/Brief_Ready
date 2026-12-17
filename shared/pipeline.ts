import type { AnalysisState, Category, Item, OutputLang, ProjectType, View } from './types.js';
import type { ClarifyReplyPayload } from './clarifyLink.js';
import { guard } from './guard.js';
import { dominantLanguage } from './lang.js';
import { localizeDecision } from './i18n.js';
import { findVagueItems, guessProjectType } from './rules.js';
import { findContradictions, verifyItemsAsync } from './verify.js';
import type { SemanticJudge } from './support.js';
import { checklistFor } from './checklists.js';
import { missingFrom, resolveDecisions, resolveTopicStates } from './resolve.js';
import { applyStatementLedger } from './ledger.js';
import { prioritise } from './prioritise.js';
import { renderBrief } from './render.js';
import { fallbackItems } from './fallback.js';

/** Calls the model and returns raw JSON. Only the server provides one. */
export type ModelCaller = (text: string, hints: string) => Promise<unknown>;

const FALLBACK_NOTICE = 'AI analysis failed or timed out, so this review uses rules only. It finds fewer items but invents nothing.';
const NO_AI_NOTICE = 'AI is off. Using rule-based review.';

function overlaps(a: Item, b: Item): boolean {
  return a.start !== null && a.end !== null && b.start !== null && b.end !== null && a.start < b.end && b.start < a.end;
}

const CATEGORY_TO_DECISION: Partial<Record<Category, string>> = {
  budget: 'budget',
  deadline: 'deadline',
  style: 'style',
};

/** Combine verified AI items with rule items and detected contradictions. */
function merge(ai: Item[], rules: Item[], contradictions: Item[] = []): Item[] {
  const merged = [...ai];
  for (const r of rules) {
    const host = merged.find((m) => m.label === 'unclear' && overlaps(m, r));
    if (host) { host.decisionId ??= r.decisionId; continue; }
    merged.push(r);
  }
  for (const c of contradictions) {
    const duplicate = merged.some(
      (m) => m.label === 'unclear' && c.decisionId && m.decisionId === c.decisionId,
    );
    if (!duplicate) merged.push(c);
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
export async function analyze(
  input: string,
  callModel?: ModelCaller,
  options: { semanticJudge?: SemanticJudge; model?: string } = {},
): Promise<AnalysisState> {
  const { text, warnings } = guard(input);
  const ruleItems = findVagueItems(text);
  const contradictions = findContradictions(text);
  const hints = ruleItems.map((i) => `vague: "${i.quote}"`).join('\n');

  let projectType: ProjectType = guessProjectType(text);
  let items: Item[] | null = null;
  let notice: string | undefined;

  if (callModel) {
    const { proposalSchema } = await import('./schema.js');
    for (let attempt = 0; attempt < 2 && !items; attempt++) {
      try {
        const parsed = proposalSchema.safeParse(await callModel(text, hints));
        if (parsed.success) {
          items = await verifyItemsAsync(text, parsed.data.items, options.semanticJudge, {
            model: options.model,
          });
          if (parsed.data.confidence >= 0.5) projectType = parsed.data.projectType;
        }
      } catch {
        /* stop retrying when the provider call itself fails or rate-limits */
        break;
      }
    }
    if (!items) notice = FALLBACK_NOTICE;
  } else {
    notice = NO_AI_NOTICE;
  }

  const mode = items ? 'ai' : 'fallback';
  const base = items ?? fallbackItems(text);
  const merged = merge(base, ruleItems, contradictions);
  const { items: reconciled, ledger } = applyStatementLedger(text, merged);
  const checklist = checklistFor(projectType);
  const topicStates = resolveTopicStates(reconciled, checklist, text, projectType);

  return {
    original: text,
    projectType,
    outputLang: dominantLanguage(text),
    mode,
    notice,
    warnings,
    items: reconciled,
    topicStates,
    statementLedger: ledger,
  };
}

/** Everything derived from the state: missing decisions, ranked questions, excluded/superseded, and the brief. */
export function buildView(state: AnalysisState, langOverride?: OutputLang): View {
  const lang = langOverride ?? state.outputLang ?? dominantLanguage(state.original);
  const checklist = checklistFor(state.projectType).map((d) => localizeDecision(d, lang));
  const status = resolveDecisions(state.items, checklist);
  const topicStates = resolveTopicStates(state.items, checklist, state.original, state.projectType);
  const excluded = state.items.filter((i) => i.certainty === 'excluded');
  const superseded = state.items.filter((i) => i.certainty === 'superseded');
  const confirmed = state.items.filter(
    (i) => i.label === 'confirmed' && (!i.certainty || i.certainty === 'confirmed'),
  );
  const unclear = state.items.filter(
    (i) => i.label === 'unclear' && i.certainty !== 'excluded' && i.certainty !== 'superseded',
  );
  const missing = missingFrom(checklist, status);
  const followUps = unclear.filter(
    (item) =>
      item.quote &&
      (state.mode !== 'ai' || (item.source === 'ai' && !item.demotedReason)),
  );
  const missingForQuestions = state.mode !== 'ai' && followUps.length === 0 ? missing : [];
  const questions = prioritise(followUps, checklist, lang, missingForQuestions, topicStates);
  return {
    confirmed,
    unclear,
    excluded,
    superseded,
    topicStates,
    missing,
    questions,
    brief: renderBrief(state, confirmed, unclear, missing, questions, checklist, lang),
  };
}

const NON_ANSWER_RE =
  /^(idk|(i\s*)?don'?t\s*know|dunno|not\s*sure(\s+yet)?|unsure|no\s*idea|later|maybe\s*later|tbd|to\s*be\s*decided|to\s*be\s*confirmed|tbc|will\s*(tell|decide|let\s*you\s*know)\s*later|not\s*decided(\s*yet)?|haven'?t\s*decided|n\/?a|none|skip)$|^(?:জানি\s*না|এখনও\s*ঠিক\s*করিনি|ঠিক\s*নেই|পরে\s*বলব|পতা\s*নেই|पता\s*नहीं|अभी\s*तय\s*नहीं(\s*है)?|बाद\s*में(\s*बताऊँगा)?)$/iu;

/** Reject vague non-answers like "idk", "not sure", or "later" so they never become Confirmed. */
export function isNonAnswer(answer: string): boolean {
  const cleaned = answer.trim().replace(/[.!?\u0964\u0965]+$/g, '').trim();
  return !cleaned || NON_ANSWER_RE.test(cleaned);
}

export interface ClarifyMergeResult {
  nextState: AnalysisState;
  mergedCount: number;
  skippedNonAnswers: number;
  changedItemIds: string[];
}

/**
 * Idempotently merge validated client reply answers into an existing AnalysisState
 * using applyAnswer() and isNonAnswer(). Makes zero network or AI calls.
 */
export function mergeClarifyReply(
  state: AnalysisState,
  reply: ClarifyReplyPayload,
): ClarifyMergeResult {
  let current = state;
  let mergedCount = 0;
  let skippedNonAnswers = 0;
  const changedItemIds: string[] = [];
  const checklist = checklistFor(state.projectType);

  for (const entry of reply.answers) {
    const clean = entry.answer.trim();
    if (!clean || isNonAnswer(clean)) {
      if (clean) skippedNonAnswers++;
      continue;
    }

    if (entry.targetItemId) {
      const existing = current.items.find((i) => i.id === entry.targetItemId);
      if (existing) {
        if (existing.source === 'client_answer' && existing.label === 'confirmed' && existing.claim === clean) {
          continue;
        }
        const updated = applyAnswer(current, { itemId: entry.targetItemId }, clean);
        if (updated !== current) {
          current = updated;
          mergedCount++;
          changedItemIds.push(existing.id);
        }
        continue;
      }
    }

    if (entry.targetDecisionId) {
      const label = checklist.find((d) => d.id === entry.targetDecisionId)?.label ?? 'Answer';
      const expectedClaim = `${label}: ${clean}`;
      const alreadyPresent = current.items.some(
        (i) =>
          i.source === 'client_answer' &&
          i.label === 'confirmed' &&
          i.decisionId === entry.targetDecisionId &&
          (i.claim === expectedClaim || i.claim === clean),
      );
      if (alreadyPresent) continue;

      const beforeLen = current.items.length;
      const updated = applyAnswer(current, { decisionId: entry.targetDecisionId }, clean);
      if (updated !== current) {
        current = updated;
        mergedCount++;
        const added = current.items[beforeLen];
        if (added) changedItemIds.push(added.id);
      }
    }
  }

  return {
    nextState: mergedCount > 0 ? current : state,
    mergedCount,
    skippedNonAnswers,
    changedItemIds,
  };
}

/** The user typed the client's answer. No second AI call: the item simply becomes Confirmed. */
export function applyAnswer(
  state: AnalysisState,
  target: { itemId: string } | { decisionId: string },
  answer: string,
): AnalysisState {
  const text = answer.trim();
  if (isNonAnswer(text)) return state;
  if ('itemId' in target) {
    return { ...state, items: state.items.map((i) => i.id === target.itemId
      ? {
          ...i,
          label: 'confirmed' as const,
          certainty: 'confirmed' as const,
          claim: text,
          question: undefined,
          source: 'client_answer' as const,
        }
      : i) };
  }
  const label = checklistFor(state.projectType).find((d) => d.id === target.decisionId)?.label ?? 'Answer';
  const item: Item = {
    id: `a${state.items.length + 1}`,
    label: 'confirmed',
    category: 'other',
    claim: `${label}: ${text}`,
    quote: null,
    start: null,
    end: null,
    decisionId: target.decisionId,
    certainty: 'confirmed',
    source: 'client_answer',
  };
  return { ...state, items: [...state.items, item] };
}
