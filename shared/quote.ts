const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Find a quote inside the original text, ignoring case, whitespace differences and
 * curly-vs-straight quotes. Returns offsets into the ORIGINAL text, or null.
 */
export function findQuote(text: string, quote: string): { start: number; end: number } | null {
  const q = quote.trim().replace(/^["“”']+|["“”']+$/g, '').trim();
  if (q.length < 3) return null;
  const pattern = esc(q)
    .split(/\s+/)
    .join('\\s+')
    .replace(/['’]/g, "['’]")
    .replace(/["“”]/g, '["“”]');
  const m = new RegExp(pattern, 'i').exec(text);
  return m ? { start: m.index, end: m.index + m[0].length } : null;
}
