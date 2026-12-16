import type { Decision, Item, MissingDecision } from './types.js';
import { FUZZY_DEADLINE, findHedgeWord } from './rules.js';
import { digitsToAscii } from './verify.js';

export type DecisionStatus = 'covered' | 'unclear' | 'missing';

const text = (i: Item) => `${i.quote ?? ''} ${i.claim}`.normalize('NFC');

/** Stage 5. Is each checklist decision settled, vague, or never mentioned? */
export function resolveDecisions(items: Item[], checklist: Decision[]): Map<string, DecisionStatus> {
  const out = new Map<string, DecisionStatus>();
  for (const d of checklist) {
    const confirmed = items.some(
      (i) => i.label === 'confirmed'
        && !(d.id === 'deadline' && (findHedgeWord(text(i)) !== null || (FUZZY_DEADLINE.test(text(i)) && !/\d/.test(digitsToAscii(text(i))))))
        && (i.decisionId === d.id || d.pattern.test(text(i))),
    );
    if (confirmed) { out.set(d.id, 'covered'); continue; }
    const unclear = items.some((i) => i.label === 'unclear' && i.decisionId === d.id);
    out.set(d.id, unclear ? 'unclear' : 'missing');
  }
  return out;
}

export function missingFrom(checklist: Decision[], status: Map<string, DecisionStatus>): MissingDecision[] {
  return checklist
    .filter((d) => status.get(d.id) === 'missing')
    .map((d) => ({ decisionId: d.id, label: d.label, question: d.question, weight: d.weight }));
}
