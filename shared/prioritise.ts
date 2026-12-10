import type { Decision, Item, MissingDecision, Question } from './types.js';

const MAX_QUESTIONS = 7;
const ASK_FIRST = 3;

/** Stage 6. Rank by how much each answer would change scope or cost. Keep the top 5 to 7. */
export function prioritise(unclear: Item[], missing: MissingDecision[], checklist: Decision[]): Question[] {
  const weightOf = (id?: string) => checklist.find((d) => d.id === id)?.weight ?? 2;
  const raw: Omit<Question, 'tier' | 'id'>[] = [];
  const seen = new Set<string>();
  const seenDecisions = new Set<string>();

  for (const i of unclear) {
    const text = i.question ?? `What exactly do you mean by "${i.quote ?? i.claim}"?`;
    if (seen.has(text)) continue;
    if (i.decisionId && seenDecisions.has(i.decisionId)) continue;
    seen.add(text);
    if (i.decisionId) seenDecisions.add(i.decisionId);
    raw.push({ text, weight: weightOf(i.decisionId), targetItemId: i.id });
  }
  for (const m of missing) {
    if (seen.has(m.question) || seenDecisions.has(m.decisionId)) continue;
    seen.add(m.question);
    seenDecisions.add(m.decisionId);
    raw.push({ text: m.question, weight: m.weight, targetDecisionId: m.decisionId });
  }

  return raw
    .map((q, order) => ({ q, order }))
    .sort((a, b) => b.q.weight - a.q.weight || a.order - b.order)
    .slice(0, MAX_QUESTIONS)
    .map(({ q }, n) => ({ ...q, id: `q${n + 1}`, tier: n < ASK_FIRST ? 'ask_first' as const : 'ask_next' as const }));
}
