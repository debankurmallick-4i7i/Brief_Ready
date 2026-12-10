import type { Item, RawItem } from './types.js';
import { findQuote } from './quote.js';
import { FUZZY_DEADLINE, findHedgeWord } from './rules.js';

/** Words that signal a technical decision. A Confirmed claim may not introduce one the client never said. */
const TECH_TERMS = /\b(form|e-?mail|database|log ?in|payment|checkout|chat ?bot|chat|api|cms|admin|dashboard|newsletter|seo|analytics|blog|shop|cart|react|wordpress|shopify|app|sms|whats ?app|login|notification|search)\b/gi;

function termsIn(s: string): Set<string> {
  return new Set((s.match(TECH_TERMS) ?? []).map((t) => t.toLowerCase().replace(/[\s-]+/g, '')));
}
function numbersIn(s: string): Set<string> {
  const normalized = s.replace(/(?<=\d),(?=\d{3}\b)/g, '');
  return new Set(normalized.match(/\d+/g) ?? []);
}

/** Does the claim add a number or technical term that the quote does not contain? */
export function claimAddsDetail(claim: string, quote: string): string | null {
  const q = termsIn(quote);
  for (const t of termsIn(claim)) {
    if (!q.has(t)) return `The claim mentions "${t}", which the client's words do not.`;
  }
  const qn = numbersIn(quote);
  for (const n of numbersIn(claim)) {
    if (!qn.has(n)) return `The claim mentions the number ${n}, which the client's words do not.`;
  }
  return null;
}

/**
 * Stage 4. The rule that makes the product trustworthy.
 * Only an item with a real quote and a claim that adds nothing can stay Confirmed.
 * Everything else is demoted to Unclear and becomes a question. Nothing is silently kept.
 */
export function verifyItems(original: string, raw: RawItem[]): Item[] {
  return raw.map((r) => {
    const hit = findQuote(original, r.quote);
    const base = {
      id: '', category: r.category, source: 'ai' as const,
      question: r.question ?? `What exactly do you mean by "${r.quote}"?`,
    };
    if (!hit) {
      return { ...base, label: 'unclear' as const, claim: r.claim, quote: null, start: null, end: null,
        demotedReason: 'The quote was not found in the original request.' };
    }
    const exact = original.slice(hit.start, hit.end);
    if (r.kind === 'confirmed') {
      const problem = claimAddsDetail(r.claim, exact);
      if (problem) {
        return { ...base, label: 'unclear' as const, claim: r.claim, quote: exact, start: hit.start, end: hit.end,
          demotedReason: problem };
      }
      const hedge = findHedgeWord(exact) ?? findHedgeWord(r.claim);
      if (hedge) {
        const question = r.question
          ?? (r.category === 'deadline' ? 'Is this a hard deadline? What exact date?' : `Is "${exact}" firm, or still flexible?`);
        return { ...base, label: 'unclear' as const, claim: r.claim, quote: exact, start: hit.start, end: hit.end,
          question, demotedReason: `Contains hedge word "${hedge}", so it is not settled.` };
      }
      if (r.category === 'deadline' && FUZZY_DEADLINE.test(exact) && !/\d/.test(exact)) {
        return { ...base, label: 'unclear' as const, claim: r.claim, quote: exact, start: hit.start, end: hit.end,
          question: r.question ?? 'What exact date does this need to be ready by?',
          demotedReason: 'Needs an exact calendar date.' };
      }
      return { ...base, label: 'confirmed' as const, claim: r.claim, quote: exact, start: hit.start, end: hit.end,
        question: undefined };
    }
    return { ...base, label: 'unclear' as const, claim: r.claim, quote: exact, start: hit.start, end: hit.end };
  });
}
