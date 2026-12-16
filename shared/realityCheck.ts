import { VAGUE_TERMS } from './rules.js';
import { digitsToAscii } from './verify.js';

export type CurrencyCode = 'INR' | 'USD' | 'EUR';

export interface ParsedBudget {
  status: 'explicit' | 'ambiguous' | 'vague' | 'none';
  min?: number;
  max?: number;
  currency?: CurrencyCode | null;
  quote: string | null;
  start: number | null;
  end: number | null;
  reason?: string;
}

const MULT_FACTORS: Record<string, number> = {
  k: 1_000,
  lakh: 100_000,
  lakhs: 100_000,
  lac: 100_000,
  lacs: 100_000,
  crore: 10_000_000,
  crores: 10_000_000,
  হাজার: 1_000,
  লাখ: 100_000,
  লক্ষ: 100_000,
  কোটি: 10_000_000,
  हज़ार: 1_000,
  हजार: 1_000,
  लाख: 100_000,
  करोड़: 10_000_000,
};

function currencyFromToken(raw?: string, multToken?: string): CurrencyCode | null {
  const tok = (raw ?? '').toLowerCase().replace(/\./g, '').trim();
  if (tok === '₹' || tok === 'rs' || tok === 'inr' || tok.startsWith('rupee') || tok === 'টাকা' || tok === 'রুপি' || tok === 'রুপী' || tok === 'रुपये' || tok === 'रुपए' || tok === 'रुपया') {
    return 'INR';
  }
  if (tok === '$' || tok === 'usd' || tok.startsWith('dollar')) {
    return 'USD';
  }
  if (tok === '€' || tok === 'eur' || tok.startsWith('euro')) {
    return 'EUR';
  }
  const m = (multToken ?? '').toLowerCase();
  if (m && m !== 'k') {
    // Lakh / crore / হज़ार / হাজার / लाख / करोड़ are Indian/South Asian currency-scale units -> INR.
    return 'INR';
  }
  return null;
}

function parseNumericToken(rawNum: string): number {
  return Number(rawNum.replace(/,/g, ''));
}

const CURR_PRE = '(₹|\\$|€|(?<![\\p{L}\\p{M}\\p{N}])(?:rs\\.?|inr|usd|eur)(?![\\p{L}\\p{M}\\p{N}]))';
const CURR_SUF =
  '((?<![\\p{L}\\p{M}\\p{N}])(?:rs\\.?|inr|usd|eur|rupees?|dollars?|euros?|টাকা|রুপি|রুপী|रुपये|रुपए|रुपया)(?![\\p{L}\\p{M}\\p{N}]))';
const MULT_SUF =
  '(k|(?<![\\p{L}\\p{M}\\p{N}])(?:lakhs?|lacs?|crores?|হাজার|লাখ|লক্ষ|কোটি|हज़ार|हजार|लाख|करोड़)(?![\\p{L}\\p{M}\\p{N}]))';
const NUM = '(\\d[\\d,]*(?:\\.\\d+)?)';
const RANGE_SEP = '(?:\\s*(?:-|–|—|to|থেকে|से)\\s*)';

// Matches explicit money amounts with a currency prefix or suffix or multiplier unit.
const EXPLICIT_BUDGET_RE = new RegExp(
  [
    // Case 1: optional currency prefix + range or single amount + optional multiplier + optional trailing currency
    `(?:${CURR_PRE}\\s*)${NUM}(?:\\s*${MULT_SUF})?(?:${RANGE_SEP}(?:${CURR_PRE}\\s*)?${NUM}(?:\\s*${MULT_SUF})?)?(?:\\s*${CURR_SUF})?`,
    // Case 2: no currency prefix, must have either multiplier or currency suffix
    `${NUM}(?:\\s*${MULT_SUF})?(?:${RANGE_SEP}${NUM}(?:\\s*${MULT_SUF})?)?\\s*(?:${CURR_SUF})`,
    // Case 3: multiplier with no currency prefix/suffix (e.g. "10-15k", "15k", "1.5 lakh")
    `${NUM}(?:\\s*${MULT_SUF})?${RANGE_SEP}${NUM}\\s*${MULT_SUF}`,
    `${NUM}\\s*${MULT_SUF}`,
  ].join('|'),
  'giu',
);

// Simpler structured regexes tried in priority order with named groups so range capture is unambiguous.
const EXPLICIT_WITH_CURRENCY_OR_MULT = new RegExp(
  `${CURR_PRE}?\\s*${NUM}(?:\\s*${MULT_SUF})?(?:${RANGE_SEP}(?:${CURR_PRE}\\s*)?${NUM}(?:\\s*${MULT_SUF})?)?(?:\\s*${CURR_SUF})?`,
  'giu',
);

const NON_MONEY_NOUN_AFTER = /^\s*(?:followers|subscribers|users|views|leads|impressions|downloads|installs|pages|screens|px|kb|mb|gb|items|products|পাতা|স্ক্রিন|पेज|स्क्रीन|यूज़र्स)\b/iu;

const AMBIGUOUS_BUDGET_RE =
  /(?<![\p{L}\p{M}\p{N}])(?:budget|বাজেট|बजट)\s*(?:is|of|:|=|হলো|হল|হবে|है)?\s*(?:around|roughly|approximately|আনুমানিক|প্রায়|लगभग|करीब)?\s*(\d[\d,]*(?:\.\d+)?)(?:\s*(?:-|–|—|to|থেকে|से)\s*(\d[\d,]*(?:\.\d+)?))?(?![\p{L}\p{M}\p{N}])/iu;

// Suppress TS unused warning while keeping pattern helper concise.
void EXPLICIT_BUDGET_RE;

/**
 * Extract client's stated budget from the original text with exact UTF-16 offsets.
 * Handles INR/USD/EUR, `k`/`lakh`/`lac`/`crore`, Bengali/Devanagari digits & number words.
 * Never guesses ambiguous bare numbers or converts currencies.
 */
export function parseBudget(text: string): ParsedBudget {
  const nfc = text.normalize('NFC');
  const ascii = digitsToAscii(nfc);
  const canSliceOriginalDirect = nfc === text;

  const sliceOrig = (start: number, end: number): { quote: string; start: number; end: number } => {
    if (canSliceOriginalDirect) {
      return { quote: text.slice(start, end), start, end };
    }
    const rawSeg = nfc.slice(start, end);
    const foundIdx = text.normalize('NFC').indexOf(rawSeg);
    return foundIdx >= 0
      ? { quote: rawSeg, start: foundIdx, end: foundIdx + rawSeg.length }
      : { quote: rawSeg, start, end };
  };

  EXPLICIT_WITH_CURRENCY_OR_MULT.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = EXPLICIT_WITH_CURRENCY_OR_MULT.exec(ascii))) {
    const [full, c1Pre, n1Raw, m1Raw, c2Pre, n2Raw, m2Raw, cSuf] = m;
    const hasCurr = Boolean(c1Pre || c2Pre || cSuf);
    const hasMult = Boolean(m1Raw || m2Raw);
    if (!hasCurr && !hasMult) continue;

    // Ignore non-money multiplier tokens like "10k followers" or "50k views".
    const trailing = ascii.slice(m.index + full.length, m.index + full.length + 24);
    if (!hasCurr && NON_MONEY_NOUN_AFTER.test(trailing)) continue;

    // Trim leading/trailing whitespace captured by CURR_PRE? \s*
    const leadWs = full.length - full.trimStart().length;
    const trailWs = full.length - full.trimEnd().length;
    const matchStart = m.index + leadWs;
    const matchEnd = m.index + full.length - trailWs;

    const v1 = parseNumericToken(n1Raw);
    const f1 = m1Raw ? MULT_FACTORS[m1Raw.toLowerCase()] ?? 1 : undefined;
    const f2 = m2Raw ? MULT_FACTORS[m2Raw.toLowerCase()] ?? 1 : undefined;

    let min: number;
    let max: number;
    if (n2Raw !== undefined) {
      const v2 = parseNumericToken(n2Raw);
      const eff1 = f1 ?? (f2 && v1 < 100 && v1 < v2 ? f2 : 1);
      const eff2 = f2 ?? 1;
      const a = Math.round(v1 * eff1);
      const b = Math.round(v2 * eff2);
      min = Math.min(a, b);
      max = Math.max(a, b);
    } else {
      const a = Math.round(v1 * (f1 ?? 1));
      min = a;
      max = a;
    }

    if (!Number.isFinite(min) || !Number.isFinite(max) || max <= 0) continue;

    const currency = currencyFromToken(c1Pre ?? c2Pre ?? cSuf, m2Raw ?? m1Raw);
    const hit = sliceOrig(matchStart, matchEnd);
    return {
      status: 'explicit',
      min,
      max,
      currency,
      quote: hit.quote,
      start: hit.start,
      end: hit.end,
      ...(currency === null
        ? { reason: `Currency is not stated in "${hit.quote}".` }
        : {}),
    };
  }

  // Flag ambiguous bare budget values like "budget is 15" with no currency or multiplier unit.
  const amb = AMBIGUOUS_BUDGET_RE.exec(ascii);
  if (amb) {
    const hit = sliceOrig(amb.index, amb.index + amb[0].length);
    return {
      status: 'ambiguous',
      currency: null,
      quote: hit.quote,
      start: hit.start,
      end: hit.end,
      reason: `"${hit.quote}" has no currency or unit (e.g. ₹15,000 or $150), so we did not guess.`,
    };
  }

  // Check for soft/vague budget phrases ("cheap", "کم বাজেট", "সস্তা").
  const budgetVague = VAGUE_TERMS.filter((v) => v.decisionId === 'budget' || v.category === 'budget');
  for (const rule of budgetVague) {
    const re = new RegExp(rule.pattern.source, 'iu');
    const vm = re.exec(nfc);
    if (vm) {
      const hit = sliceOrig(vm.index, vm.index + vm[0].length);
      return {
        status: 'vague',
        quote: hit.quote,
        start: hit.start,
        end: hit.end,
        reason: `"${hit.quote}" does not give a specific budget amount.`,
      };
    }
  }

  return { status: 'none', quote: null, start: null, end: null };
}
