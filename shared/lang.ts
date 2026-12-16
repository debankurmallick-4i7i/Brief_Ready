export type DetectedLang = 'bn' | 'hi' | 'en' | 'mixed';
export type OutputLang = 'en' | 'bn' | 'hi';

export interface ScriptStats {
  lang: DetectedLang;
  dominant: OutputLang;
  counts: {
    bn: number;
    hi: number;
    en: number;
    total: number;
  };
}

// Bengali letters/marks (excluding digits U+09E6..U+09EF and currency symbols U+09F2..U+09FB).
const BENGALI_CHAR_RE = /[\u0980-\u09E5\u09F0-\u09F1]/g;
// Devanagari letters/marks (excluding danda U+0964, double danda U+0965, and digits U+0966..U+096F).
const HINDI_CHAR_RE = /[\u0900-\u0963\u0970-\u097F]/g;
// Latin letters (Basic + Latin-1/Extended A-B letters).
const LATIN_CHAR_RE = /[A-Za-z\u00C0-\u024F]/g;

/**
 * Deterministic, Unicode-block-based script/language detection (no AI).
 * Danda characters (`।` / `॥`) are excluded from script counts because Bengali
 * and Hindi both use them.
 */
export function detectScriptStats(text: string): ScriptStats {
  const bn = text.match(BENGALI_CHAR_RE)?.length ?? 0;
  const hi = text.match(HINDI_CHAR_RE)?.length ?? 0;
  const en = text.match(LATIN_CHAR_RE)?.length ?? 0;
  const total = bn + hi + en;

  if (total === 0) {
    return { lang: 'en', dominant: 'en', counts: { bn: 0, hi: 0, en: 0, total: 0 } };
  }

  const entries: { code: OutputLang; count: number; ratio: number }[] = [
    { code: 'bn', count: bn, ratio: bn / total },
    { code: 'hi', count: hi, ratio: hi / total },
    { code: 'en', count: en, ratio: en / total },
  ];

  // Pick dominant script; on exact ties, prefer Indic script over Latin so mixed requests default naturally.
  const sorted = [...entries].sort((a, b) => b.count - a.count);
  const dominant = sorted[0].code;

  const active = entries.filter((e) => e.count >= 3 && e.ratio >= 0.12);
  const lang: DetectedLang = active.length >= 2 ? 'mixed' : dominant;

  return { lang, dominant, counts: { bn, hi, en, total } };
}

export function detectLanguage(text: string): DetectedLang {
  return detectScriptStats(text).lang;
}

export function dominantLanguage(text: string): OutputLang {
  return detectScriptStats(text).dominant;
}
