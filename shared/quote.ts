const ZERO_WIDTH_RE = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g;
const DANDA_RE = /^[\u0964\u0965]+$/;
const CLUSTER_RE = /\P{M}\p{M}*|\p{M}+/gu;

/** Unicode-aware word character (letters, combining marks, digits). Never use ASCII `\b` for Indic scripts. */
export const WORD_CHAR_RE = /[\p{L}\p{M}\p{N}]/u;

export interface NormalizedMap {
  /** Normalized, lowercased text used for matching. */
  norm: string;
  /** Original start offset for each UTF-16 code unit in `norm`. */
  startMap: number[];
  /** Original exclusive end offset for each UTF-16 code unit in `norm`. */
  endMap: number[];
}

function normalizePunct(ch: string): string {
  switch (ch) {
    case '\u2018':
    case '\u2019':
    case '\u201A':
    case '\u201B':
      return "'";
    case '\u201C':
    case '\u201D':
    case '\u201E':
    case '\u201F':
      return '"';
    default:
      return ch;
  }
}

/**
 * Normalize text (Unicode NFC, curly->straight quotes, collapsed whitespace,
 * zero-width chars stripped, danda `।`/`॥` normalized to `.`, lowercased)
 * while maintaining an exact index map back into `raw`.
 */
export function normalizeWithMap(raw: string): NormalizedMap {
  let norm = '';
  const startMap: number[] = [];
  const endMap: number[] = [];
  let prevWasSpace = false;
  let prevWasDanda = false;

  for (const m of raw.matchAll(CLUSTER_RE)) {
    const cluster = m[0];
    const start = m.index ?? 0;
    const end = start + cluster.length;

    const stripped = cluster.replace(ZERO_WIDTH_RE, '');
    if (!stripped) continue;

    if (/^\s+$/u.test(stripped)) {
      prevWasDanda = false;
      if (prevWasSpace && startMap.length > 0) {
        endMap[endMap.length - 1] = end;
      } else {
        norm += ' ';
        startMap.push(start);
        endMap.push(end);
        prevWasSpace = true;
      }
      continue;
    }

    prevWasSpace = false;

    if (DANDA_RE.test(stripped)) {
      if (prevWasDanda && endMap.length > 0) {
        endMap[endMap.length - 1] = end;
      } else {
        norm += '.';
        startMap.push(start);
        endMap.push(end);
        prevWasDanda = true;
      }
      continue;
    }

    prevWasDanda = false;
    const folded = normalizePunct(stripped.normalize('NFC')).toLowerCase();
    for (let i = 0; i < folded.length; i++) {
      norm += folded[i];
      startMap.push(start);
      endMap.push(end);
    }
  }

  return { norm, startMap, endMap };
}

function nextCodePoint(s: string, index: number): string {
  const cp = s.codePointAt(index);
  return cp === undefined ? '' : String.fromCodePoint(cp);
}

function prevCodePoint(s: string, index: number): string {
  if (index <= 0) return '';
  const lo = s.charCodeAt(index - 1);
  if (lo >= 0xdc00 && lo <= 0xdfff && index >= 2) {
    const hi = s.charCodeAt(index - 2);
    if (hi >= 0xd800 && hi <= 0xdbff) {
      return s.slice(index - 2, index);
    }
  }
  return s.slice(index - 1, index);
}

function stripOuterQuotes(raw: string): string {
  let s = raw.trim();
  while (
    (s.length >= 2 && (s[0] === '"' || s[0] === '“') && (s[s.length - 1] === '"' || s[s.length - 1] === '”')) ||
    (s.length >= 2 && (s[0] === "'" || s[0] === '‘') && (s[s.length - 1] === "'" || s[s.length - 1] === '’'))
  ) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

/**
 * Find a quote inside the original text, ignoring case, whitespace differences,
 * curly-vs-straight quotes, NFC/NFD differences, ZWJ/ZWNJ, and danda punctuation.
 * Enforces Unicode-aware word boundaries (`\p{L}\p{M}\p{N}`) and returns offsets
 * into the ORIGINAL text, or null.
 */
export function findQuote(text: string, quote: string): { start: number; end: number } | null {
  const stripped = stripOuterQuotes(quote);
  const normQuote = normalizeWithMap(stripped).norm.trim();
  if (normQuote.length < 3) return null;

  const { norm: normText, startMap, endMap } = normalizeWithMap(text);
  if (normText.length < normQuote.length) return null;

  const startsWithWord = WORD_CHAR_RE.test(nextCodePoint(normQuote, 0));
  const endsWithWord = WORD_CHAR_RE.test(prevCodePoint(normQuote, normQuote.length));

  let pos = 0;
  while (pos <= normText.length - normQuote.length) {
    const idx = normText.indexOf(normQuote, pos);
    if (idx === -1) return null;
    const endIdx = idx + normQuote.length;
    const leftOk = !startsWithWord || idx === 0 || !WORD_CHAR_RE.test(prevCodePoint(normText, idx));
    const rightOk =
      !endsWithWord || endIdx === normText.length || !WORD_CHAR_RE.test(nextCodePoint(normText, endIdx));
    if (leftOk && rightOk) {
      return { start: startMap[idx], end: endMap[endIdx - 1] };
    }
    pos = idx + 1;
  }

  return null;
}
