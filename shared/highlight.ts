import type { Item } from './types.js';

export interface HighlightSegment {
  text: string;
  confirmed: boolean;
  unclear: boolean;
  active: boolean;
}

/**
 * Split the original message at every evidence boundary so overlapping items
 * (such as an unclear phrase inside a confirmed sentence) stay visible
 * without ever changing the original text.
 */
export function buildHighlightSegments(
  original: string,
  items: Item[],
  activeId: string | null,
): HighlightSegment[] {
  if (!original) return [];

  const spans = items
    .filter((i): i is Item & { start: number; end: number } => i.start !== null && i.end !== null)
    .map((i) => ({
      id: i.id,
      label: i.label,
      start: Math.max(0, i.start),
      end: Math.min(original.length, i.end),
    }))
    .filter((s) => s.start < s.end);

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
    segments.push({
      text: original.slice(start, end),
      confirmed: covering.some((s) => s.label === 'confirmed'),
      unclear: covering.some((s) => s.label === 'unclear'),
      active: activeId !== null && covering.some((s) => s.id === activeId),
    });
  }
  return segments;
}
