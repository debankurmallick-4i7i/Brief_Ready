import { describe, expect, it } from 'vitest';
import { buildHighlightSegments, graphemeRanges } from '../shared/highlight.js';
import type { Item } from '../shared/types.js';

function makeItem(id: string, label: 'confirmed' | 'unclear', start: number, end: number): Item {
  return {
    id,
    label,
    category: 'feature',
    claim: 'claim',
    quote: 'quote',
    start,
    end,
    source: 'ai',
  };
}

describe('grapheme-safe highlight segments (A3)', () => {
  it('never splits inside Bengali/Hindi grapheme clusters or combining marks (Intl.Segmenter & fallback)', () => {
    // "বড় ওয়েবসাইট" -> "ড়" decomposed (ড + \u09BC) or "কোথায়" (ক + \u09C7 + \u09BE)
    const text = 'আমাদের \u0995\u09C7\u09BE\u09A5\u09BE\u09AF\u09BC ওয়েবসাইট চাই।';
    // Try an intentionally misaligned slice that cuts right inside \u0995\u09C7\u09BE (indices 7..10):
    // cut at 7..8 (only consonant ক without its decomposed vowel signs ে + া)
    const brokenItem = makeItem('i1', 'confirmed', 7, 8);

    for (const useSegmenter of [true, false]) {
      const segs = buildHighlightSegments(text, [brokenItem], null, { useSegmenter });
      expect(segs.map((s) => s.text).join('')).toBe(text);
      const highlighted = segs.find((s) => s.confirmed);
      expect(highlighted?.text).toBe('\u0995\u09C7\u09BE');
    }
  });

  it('never splits Devanagari conjuncts or ZWJ emoji sequences in fallback mode', () => {
    const hindi = 'मुझे कक्षा 🚀👩‍💻 वेबसाइट चाहिए।';
    const ranges = graphemeRanges(hindi, false);
    const joined = ranges.map((r) => hindi.slice(r.start, r.end)).join('');
    expect(joined).toBe(hindi);

    // Cut inside the 👩‍💻 ZWJ emoji sequence
    const emojiIdx = hindi.indexOf('👩');
    const badSpan = makeItem('i2', 'unclear', emojiIdx, emojiIdx + 2);
    const segs = buildHighlightSegments(hindi, [badSpan], 'i2', { useSegmenter: false });
    const hl = segs.find((s) => s.unclear);
    expect(hl?.text).toBe('👩‍💻');
    expect(hl?.active).toBe(true);
  });

  it('preserves overlapping confirmed and unclear highlights in Indic text', () => {
    const text = 'একটি আধুনিক ওয়েবসাইট চাই দ্রুত।';
    const sentenceStart = 0;
    const sentenceEnd = text.length;
    const vagueStart = text.indexOf('আধুনিক');
    const vagueEnd = vagueStart + 'আধুনিক'.length;

    const items = [
      makeItem('c1', 'confirmed', sentenceStart, sentenceEnd),
      makeItem('u1', 'unclear', vagueStart, vagueEnd),
    ];

    const segs = buildHighlightSegments(text, items, 'u1');
    expect(segs.map((s) => s.text).join('')).toBe(text);

    const unclearSeg = segs.find((s) => s.text === 'আধুনিক');
    expect(unclearSeg).toEqual({
      text: 'আধুনিক',
      confirmed: true,
      unclear: true,
      active: true,
    });
  });
});
