import type { Item } from './types.js';

export interface HighlightSegment {
  text: string;
  confirmed: boolean;
  unclear: boolean;
  active: boolean;
}

export interface CharRange {
  start: number;
  end: number;
}

const FALLBACK_GRAPHEME_RE = /(?:\P{M}\p{M}*(?:[\u200D\u09CD\u094D]\P{M}\p{M}*)*|\p{M}+)/gu;

/**
 * Split `text` into grapheme-cluster UTF-16 ranges using `Intl.Segmenter` when
 * available, falling back to a Unicode combining-mark + conjunct/ZWJ splitter.
 */
export function graphemeRanges(text: string, useSegmenter = true): CharRange[] {
  if (!text) return [];
  if (useSegmenter && typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    const out: CharRange[] = [];
    for (const part of segmenter.segment(text)) {
      out.push({ start: part.index, end: part.index + part.segment.length });
    }
    return out;
  }

  const out: CharRange[] = [];
  for (const m of text.matchAll(FALLBACK_GRAPHEME_RE)) {
    const start = m.index ?? 0;
    out.push({ start, end: start + m[0].length });
  }
  return out;
}

function snapSpanToGraphemes(ranges: CharRange[], rawStart: number, rawEnd: number): CharRange | null {
  if (ranges.length === 0 || rawStart >= rawEnd) return null;

  // Binary search for the first cluster ending after rawStart.
  let lo = 0;
  let hi = ranges.length - 1;
  let first = ranges.length;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (ranges[mid].end > rawStart) {
      first = mid;
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }
  if (first >= ranges.length || ranges[first].start >= rawEnd) return null;

  // Binary search for the last cluster starting before rawEnd.
  lo = first;
  hi = ranges.length - 1;
  let last = first;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (ranges[mid].start < rawEnd) {
      last = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  return { start: ranges[first].start, end: ranges[last].end };
}

/**
 * Split the original message at every evidence boundary (snapped outward to
 * grapheme clusters) so overlapping items stay visible without splitting any
 * combining mark, conjunct, or surrogate pair, and without altering the original text.
 */
export function buildHighlightSegments(
  original: string,
  items: Item[],
  activeId: string | null,
  options?: { useSegmenter?: boolean },
): HighlightSegment[] {
  if (!original) return [];

  const graphemes = graphemeRanges(original, options?.useSegmenter ?? true);

  const spans = items
    .filter((i): i is Item & { start: number; end: number } => i.start !== null && i.end !== null)
    .map((i) => {
      const clampedStart = Math.max(0, i.start);
      const clampedEnd = Math.min(original.length, i.end);
      const snapped = snapSpanToGraphemes(graphemes, clampedStart, clampedEnd);
      if (!snapped) return null;
      return {
        id: i.id,
        label: i.label,
        start: snapped.start,
        end: snapped.end,
      };
    })
    .filter((s): s is { id: string; label: Item['label']; start: number; end: number } => s !== null && s.start < s.end);

  const points = new Set<number>([0, original.length]);
  for (const s of spans) {
    points.add(s.start);
    points.add(s.end);
  }
  const sorted = [...points].sort((a, b) => a - b);

  const segments: HighlightSegment[] = [];
  for (let idx = 0; idx < sorted.length - 1; idx++) {
    const start = sorted[idx];
    const end = sorted[idx + 1];
    const covering = spans.filter((s) => s.start <= start && s.end >= end);
    const confirmed = covering.some((s) => s.label === 'confirmed');
    const unclear = covering.some((s) => s.label === 'unclear');
    const active = activeId !== null && covering.some((s) => s.id === activeId);
    const text = original.slice(start, end);

    const prev = segments[segments.length - 1];
    if (prev && prev.confirmed === confirmed && prev.unclear === unclear && prev.active === active) {
      prev.text += text;
    } else {
      segments.push({ text, confirmed, unclear, active });
    }
  }
  return segments;
}
