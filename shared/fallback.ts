import type { Category, Item } from './types.js';
import { segment } from './segment.js';

const REQUEST_START = /^(please\s+)?(can you\s+|could you\s+)?(i|we)?\s*(build|create|make|design|develop|need|want|would like|looking for|set up|add|write)\b/i;

/**
 * Rule-based Confirmed items for when the AI is off or failed.
 * It never rewrites: the claim IS the client's sentence, so nothing can be invented.
 */
export function fallbackItems(original: string): Item[] {
  const items: Item[] = [];
  for (const s of segment(original)) {
    if (!REQUEST_START.test(s.text)) continue;
    const quote = s.text.replace(/[.!?]+$/, '');
    const category: Category = /\bcontact|\breach|\bcall me|\bemail me|\bmessage me\b/i.test(quote)
      ? 'feature' : 'deliverable';
    items.push({
      id: '', label: 'confirmed', category, claim: quote, quote,
      start: s.start, end: s.start + quote.length, source: 'fallback',
    });
  }
  return items;
}
