export interface Sentence { text: string; start: number; end: number }

/** Stage 1. Split into sentences (`.`, `!`, `?`, `।`, `॥`, newlines), keeping exact character offsets into the original. */
export function segment(text: string): Sentence[] {
  const out: Sentence[] = [];
  const re = /[^.!?\u0964\u0965\r\n]+[.!?\u0964\u0965]*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const raw = m[0];
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const lead = raw.search(/\S/u);
    const start = m.index + (lead >= 0 ? lead : 0);
    out.push({ text: trimmed, start, end: start + trimmed.length });
  }
  return out;
}
