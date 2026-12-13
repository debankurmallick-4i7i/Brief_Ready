import type { Decision, Item, Question } from './types.js';

const MAX_QUESTIONS = 7;
const ASK_FIRST = 3;

/** Rank follow-ups grounded in the request. The general checklist remains in Review. */
export function prioritise(unclear: Item[], checklist: Decision[]): Question[] {
  const weightOf = (id?: string) => checklist.find((d) => d.id === id)?.weight ?? 2;
  const raw: Omit<Question, 'tier' | 'id'>[] = [];
  const seen = new Set<string>();
  const seenDecisions = new Set<string>();

  for (const i of unclear) {
    const question = i.question?.trim() || `What exactly do you mean by "${i.quote ?? i.claim}"?`;
    const text = i.source === 'rules' && i.quote ? `You mentioned “${i.quote}”. ${question}` : question;
    if (seen.has(text)) continue;
    if (i.decisionId && seenDecisions.has(i.decisionId)) continue;
    seen.add(text);
    if (i.decisionId) seenDecisions.add(i.decisionId);
    raw.push({ text, weight: weightOf(i.decisionId), targetItemId: i.id });
  }

  return raw
    .map((q, order) => ({ q, order }))
    .sort((a, b) => b.q.weight - a.q.weight || a.order - b.order)
    .slice(0, MAX_QUESTIONS)
    .map(({ q }, n) => ({ ...q, id: `q${n + 1}`, tier: n < ASK_FIRST ? 'ask_first' as const : 'ask_next' as const }));
}
