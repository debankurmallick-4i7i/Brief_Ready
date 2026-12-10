import type { Category, Item } from './types.js';
import { segment } from './segment.js';
import { FUZZY_DEADLINE, findHedgeWord } from './rules.js';

const GREETING_PREFIX =
  /^(hi+|hello+|hey+|dear(\s+\w+)?|namaste|good\s+(morning|afternoon|evening))[\s,!:.-]+/i;

const NEGATION_RE =
  /\b(don'?t|do\s+not|doesn'?t|does\s+not|didn'?t|did\s+not|won'?t|will\s+not|cannot|can'?t|never|without|not\s+(needed|required|looking\s+for|wanting)|no\s+need\s+(for|to)|skip|nhi|nahi|mat)\b/i;

const REQUEST_START =
  /^(please\s+)?(can you\s+|could you\s+|would you\s+)?(i|we|my\s+\w+|mujhe|hame|humko)?\s*(also\s+|really\s+|just\s+)?(build|create|make|design|develop|need|want|would like|looking for|set up|add|write)\b/i;

const HINGLISH_REQUEST = /\b(chahiye|bana\s*do|banana\s*hai|banwana\s*hai)\b/i;

const CAPABILITY_STATEMENT =
  /\b(people|users|customers|clients|members|visitors|guests|students|patients|staff|admins)\s+(can|could|should|will|must|need to)\b|\b(it|the\s+(site|website|app|system|tool))\s+(should|must|will|needs\s+to)\s+(allow|let|support|have|work|include)\b/i;

const UNCERTAIN_SCOPE = /^(also\s+)?(maybe|perhaps|possibly)\b/i;

/**
 * Rule-based Confirmed items for when the AI is off or failed.
 * It never rewrites: the claim IS the client's sentence, so nothing can be invented.
 */
export function fallbackItems(original: string): Item[] {
  const items: Item[] = [];
  for (const s of segment(original)) {
    const body = s.text.replace(GREETING_PREFIX, '').trim();
    if (!body) continue;
    if (NEGATION_RE.test(body)) continue;
    if (UNCERTAIN_SCOPE.test(body)) continue;

    // A sentence that is purely a soft/fuzzy deadline (e.g. "Need it before Diwali.") is unclear, not confirmed.
    if (/^(i|we)?\s*need\s+it\b/i.test(body) && (FUZZY_DEADLINE.test(body) || findHedgeWord(body))) continue;

    const isRequest =
      REQUEST_START.test(body) ||
      HINGLISH_REQUEST.test(body) ||
      CAPABILITY_STATEMENT.test(body);
    if (!isRequest) continue;

    const quote = s.text.replace(/[.!?]+$/, '');
    const category: Category = /\bcontact|\breach|\bcall me|\bemail me|\bmessage me|\border\b/i.test(quote)
      ? 'feature'
      : 'deliverable';
    items.push({
      id: '',
      label: 'confirmed',
      category,
      claim: quote,
      quote,
      start: s.start,
      end: s.start + quote.length,
      source: 'fallback',
    });
  }
  return items;
}
