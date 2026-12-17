import type { Decision, DecisionState, Item, MissingDecision, ProjectType } from './types.js';
import { FUZZY_DEADLINE, findHedgeWord } from './rules.js';
import { extractNormalizedNumbers, LEXICON } from './lexicon.js';
import { digitsToAscii } from './verify.js';

export type DecisionStatus = 'covered' | 'unclear' | 'missing';

const text = (i: Item) => `${i.quote ?? ''} ${i.claim}`.normalize('NFC');

const COMMERCE_CUE_RE =
  /\b(?:sell|selling|shop|store|cart|checkout|order|ordering|pay|payment|ecommerce|e-?commerce|bakery|cake|food|restaurant|cafe|menu|book|booking|ticket|tickets|pricing|salon|clinic)\b|অর্ডার|পেমেন্ট|দোকান|ऑर्डर|पेमेंट|दुकान/iu;

const NON_COMMERCE_SITE_RE =
  /\b(?:portfolio|brochure|informational|showcase|resume|cv|static\s+site|company\s+profile|blog\s+only|informative)\b/iu;

const PAYMENT_EXCLUSION_RE =
  /\b(?:no\s+(?:online\s+)?payments?|without\s+(?:online\s+)?payment|no\s+ecommerce|no\s+ordering)\b|(?:online\s+payment|পেমেন্ট|पेमेंट)\s*(?:লাগবে\s+না|দরকার\s+নেই|lagbe\s+na|dorkar\s+nei|नहीं\s+चाहिए|nahi\s+chahiye)/iu;

const APPROVAL_ESTIMATE_RE =
  /\b(?:should\s+be\s+fine|chalega|thik\s+ache|chole\s+jabe|theek\s+rahega|might\s+work)\b/iu;

/**
 * Rich topic-level decision state resolution (P0.2):
 * distinguishes answered, partially_answered (e.g. approximate numeric budget),
 * ambiguous, missing, excluded, deferred, and irrelevant topics.
 */
export function resolveTopicStates(
  items: Item[],
  checklist: Decision[],
  original = '',
  projectType: ProjectType = 'generic',
): Record<string, DecisionState> {
  const states: Record<string, DecisionState> = {};

  for (const d of checklist) {
    const activeItems = items.filter((i) => i.certainty !== 'superseded');

    const hasContradiction = activeItems.some(
      (i) => i.label === 'unclear' && i.decisionId === d.id && /contradiction/i.test(i.claim),
    );
    if (hasContradiction) {
      states[d.id] = 'ambiguous';
      continue;
    }

    const excludedItem = activeItems.some(
      (i) => i.certainty === 'excluded' && (i.decisionId === d.id || d.pattern.test(text(i))),
    );
    if (excludedItem) {
      states[d.id] = 'excluded';
      continue;
    }

    if (d.id === 'ordering_method' && projectType === 'website') {
      if (PAYMENT_EXCLUSION_RE.test(original)) {
        states[d.id] = 'excluded';
        continue;
      }
    }

    const confirmed = activeItems.some(
      (i) =>
        i.label === 'confirmed' &&
        (!i.certainty || i.certainty === 'confirmed') &&
        !(
          d.id === 'deadline' &&
          (findHedgeWord(text(i)) !== null ||
            (FUZZY_DEADLINE.test(text(i)) && !/\d/.test(digitsToAscii(text(i)))))
        ) &&
        (i.decisionId === d.id || d.pattern.test(text(i))),
    );
    if (confirmed) {
      // Approximate numeric budget ("around 20,000") is partially_answered (suppressed from missing budget question).
      if (d.id === 'budget') {
        const budgetItem = activeItems.find(
          (i) => i.label === 'confirmed' && (i.decisionId === 'budget' || d.pattern.test(text(i))),
        );
        if (budgetItem && LEXICON.estimate.test(text(budgetItem))) {
          states[d.id] = 'partially_answered';
          continue;
        }
      }
      states[d.id] = 'answered';
      continue;
    }

    // Approximate budget with an explicit figure ("Our budget is around 20,000" / "lagbhag 20,000")
    // without open approval ("20k should be fine") captures approximate budget and suppresses "What is your budget?".
    if (d.id === 'budget') {
      const approxBudgetItem = activeItems.find(
        (i) =>
          (i.decisionId === 'budget' || d.pattern.test(text(i))) &&
          i.certainty !== 'possible_future' &&
          extractNormalizedNumbers(text(i)).length > 0 &&
          !APPROVAL_ESTIMATE_RE.test(text(i)),
      );
      if (approxBudgetItem && (LEXICON.estimate.test(text(approxBudgetItem)) || /\baround\b|\broughly\b|\bapprox/i.test(text(approxBudgetItem)))) {
        states[d.id] = 'partially_answered';
        continue;
      }
    }

    const deferredItem = activeItems.some(
      (i) => i.certainty === 'possible_future' && (i.decisionId === d.id || d.pattern.test(text(i))),
    );
    if (deferredItem) {
      states[d.id] = 'deferred';
      continue;
    }

    const unclear = activeItems.some((i) => i.label === 'unclear' && i.decisionId === d.id);
    if (unclear) {
      states[d.id] = 'ambiguous';
      continue;
    }

    if (
      d.id === 'ordering_method' &&
      projectType === 'website' &&
      original &&
      NON_COMMERCE_SITE_RE.test(original) &&
      !COMMERCE_CUE_RE.test(original)
    ) {
      states[d.id] = 'irrelevant';
      continue;
    }

    states[d.id] = 'missing';
  }

  return states;
}

/** Stage 5. Is each checklist decision settled, vague, or never mentioned? */
export function resolveDecisions(items: Item[], checklist: Decision[]): Map<string, DecisionStatus> {
  const states = resolveTopicStates(items, checklist);
  const out = new Map<string, DecisionStatus>();
  for (const d of checklist) {
    const s = states[d.id] ?? 'missing';
    if (s === 'answered' || s === 'partially_answered' || s === 'excluded') {
      out.set(d.id, 'covered');
    } else if (s === 'ambiguous' || s === 'deferred') {
      out.set(d.id, 'unclear');
    } else {
      out.set(d.id, 'missing');
    }
  }
  return out;
}

export function missingFrom(checklist: Decision[], status: Map<string, DecisionStatus>): MissingDecision[] {
  return checklist
    .filter((d) => status.get(d.id) === 'missing')
    .map((d) => ({ decisionId: d.id, label: d.label, question: d.question, weight: d.weight }));
}
