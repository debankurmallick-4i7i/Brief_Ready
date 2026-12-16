import { ESTIMATE_ASSUMPTIONS, ESTIMATE_LABEL, estimateEffort, type EffortEstimate } from './effortTable.js';
import { FUZZY_DEADLINE, VAGUE_TERMS, findHedgeWord } from './rules.js';
import type { AnalysisState, View } from './types.js';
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

const NON_MONEY_NOUN_AFTER =
  /^\s*(?:(?:monthly|daily|weekly|annual|yearly|active|new|total|unique)\s+)?(?:followers|subscribers|users|visitors|visits|customers|clients|views|leads|impressions|downloads|installs|orders|bookings|members|pages|screens|items|products|px|kb|mb|gb|পাতা|স্ক্রিন|ভিজিটর|গ্রাহক|পেজ|पेज|स्क्रीन|यूज़र्स|यूज़र|यूजर|विज़िटर|ग्राहक|ऑर्डर)(?![\p{L}\p{M}\p{N}])/iu;

const UNIT_PRICE_POST_RE =
  /^\s*(?:each|apiece|onwards|and\s+up|per\s+(?:item|piece|unit|cake|cupcake|product|plate|meal|order|person|user|guest|student|patient|member|seat|ticket|booking|visit|session|day|week|month|year|hr|hour|km|kg)|\/\s*(?:item|piece|unit|cake|plate|order|person|user|mo|month|yr|year|wk|week|day|hr|hour|kg)|a\s+(?:month|week|day|year|piece|cake|plate|unit)|পিস|প্রতি(?:\s+[\p{L}\p{M}\p{N}]+)?|পার\s+(?:পিস|কেক|প্লেট|মাস)|हर|प्रति|प्रत्येक|एक\s+का)(?![\p{L}\p{M}\p{N}])/iu;

const BUDGET_CUE_RE =
  /(?<![\p{L}\p{M}\p{N}])(?:budgets?|budgeted|budgeting|allocated|allocation|target\s+spend|max(?:imum)?\s+spend|can\s+spend|willing\s+to\s+spend|to\s+spend|spend(?:ing)?(?:\s+(?:up\s+to|around|about|roughly|approx(?:imately)?))?|our\s+limit|limit\s+is|capped?\s+at|pay\s+up\s+to|can\s+pay|willing\s+to\s+pay|project\s+cost|total\s+cost|estimated\s+budget|funding|fund|বাজেট|বরাদ্দ|মোট\s+খরচ|প্রজেক্ট\s+খরচ|খরচ\s+করতে|সর্বোচ্চ\s+খরচ|बजट|आवंटित|कुल\s+खर्च|प्रोजेक्ट\s+खर्च|प्रोजेक्ट\s+बजट|खर्च\s+कर|अधिकतम\s+खर्च)(?![\p{L}\p{M}\p{N}])/iu;

const NON_BUDGET_CONTEXT_RE =
  /(?<![\p{L}\p{M}\p{N}])(?:prices?|priced|pricing|mrp|sell(?:ing)?|sold|sales|revenue|turnover|income|profit|earnings?|worth|aov|avg\s+order|average\s+order|ticket\s+size|subscription|rent|salary|salaries|visitors?|traffic|monthly\s+(?:visitors?|users?|sales|revenue|orders?)|daily\s+(?:visitors?|orders?|sales)|cakes?\s+at|items?\s+at|products?\s+at|starting\s+at|menu\s+(?:items?|prices?)|দাম|দামে|মূল্য|বিক্রি|আয়|লাভ|বেতন|ভাড়া|ভিজিটর|कीमत|दाम|मूल्य|बिक्री|कमाई|मुनाफा|आय|तनख्वाह|किराया|विज़िटर)(?![\p{L}\p{M}\p{N}])/iu;

const AMBIGUOUS_BUDGET_RE =
  /(?<![\p{L}\p{M}\p{N}])(?:budget|বাজেট|बजट)\s*(?:is|of|:|=|হলো|হল|হবে|है)?\s*(?:around|roughly|approximately|আনুমানিক|প্রায়|लगभग|करीब)?\s*(\d[\d,]*(?:\.\d+)?)(?:\s*(?:-|–|—|to|থেকে|से)\s*(\d[\d,]*(?:\.\d+)?))?(?![\p{L}\p{M}\p{N}])/iu;

// Suppress TS unused warning while keeping pattern helper concise.
void EXPLICIT_BUDGET_RE;

function extractClauseWindow(text: string, start: number, end: number): { preClause: string; postClause: string } {
  const sep = /[,.;!?\n\u0964\u0965()]/;
  let preStart = Math.max(0, start - 64);
  for (let i = start - 1; i >= preStart; i--) {
    if (sep.test(text[i])) {
      preStart = i + 1;
      break;
    }
  }
  let postEnd = Math.min(text.length, end + 48);
  for (let i = end; i < postEnd; i++) {
    if (sep.test(text[i])) {
      postEnd = i;
      break;
    }
  }
  return {
    preClause: text.slice(preStart, start),
    postClause: text.slice(end, postEnd),
  };
}

function lastMatchEnd(re: RegExp, str: string): number {
  const g = new RegExp(re.source, 'giu');
  let best = -1;
  let m: RegExpExecArray | null;
  while ((m = g.exec(str))) {
    best = m.index + m[0].length;
  }
  return best;
}

export interface ParseBudgetOptions {
  /** True for client answers that are already scoped to a budget question. */
  allowUnlabelled?: boolean;
}

/**
 * Extract client's stated budget from the original text with exact UTF-16 offsets.
 * Handles INR/USD/EUR, `k`/`lakh`/`lac`/`crore`, Bengali/Devanagari digits & number words.
 * Prefers amounts near budget words (EN/BN/HI), ignores sales/prices/visitor counts,
 * and returns `ambiguous` when multiple or unlabelled amounts leave uncertainty.
 */
export function parseBudget(text: string, options?: ParseBudgetOptions): ParsedBudget {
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

  interface BudgetCandidate {
    min: number;
    max: number;
    currency: CurrencyCode | null;
    quote: string;
    start: number;
    end: number;
    hasBudgetCue: boolean;
    score: number;
  }

  const candidates: BudgetCandidate[] = [];
  EXPLICIT_WITH_CURRENCY_OR_MULT.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = EXPLICIT_WITH_CURRENCY_OR_MULT.exec(ascii))) {
    const [full, c1Pre, n1Raw, m1Raw, c2Pre, n2Raw, m2Raw, cSuf] = m;
    const hasCurr = Boolean(c1Pre || c2Pre || cSuf);
    const hasMult = Boolean(m1Raw || m2Raw);
    if (!hasCurr && !hasMult) continue;

    // Trim leading/trailing whitespace captured by CURR_PRE? \s*
    const leadWs = full.length - full.trimStart().length;
    const trailWs = full.length - full.trimEnd().length;
    const matchStart = m.index + leadWs;
    const matchEnd = m.index + full.length - trailWs;

    const trailing = ascii.slice(matchEnd, matchEnd + 36);
    // Ignore non-money multiplier tokens like "10k followers" or "50k monthly visitors".
    if (!hasCurr && NON_MONEY_NOUN_AFTER.test(trailing)) continue;
    // Ignore per-unit / recurring prices like "Rs 500 each", "$20/month", "500 টাকা পিস".
    if (UNIT_PRICE_POST_RE.test(trailing)) continue;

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

    const { preClause, postClause } = extractClauseWindow(ascii, matchStart, matchEnd);
    const preBudgetPos = lastMatchEnd(BUDGET_CUE_RE, preClause);
    const preNonBudgetPos = lastMatchEnd(NON_BUDGET_CONTEXT_RE, preClause);
    const postHasBudget = BUDGET_CUE_RE.test(postClause);
    const postHasNonBudget = NON_BUDGET_CONTEXT_RE.test(postClause);

    const hasBudgetCue = preBudgetPos >= 0 || postHasBudget;
    const hasNonBudget = preNonBudgetPos >= 0 || postHasNonBudget;

    // If sales/price/traffic wording appears without any budget cue, or is strictly closer before the amount than any budget word, skip it.
    if (hasNonBudget && !hasBudgetCue) continue;
    if (preNonBudgetPos >= 0 && preBudgetPos >= 0 && preNonBudgetPos > preBudgetPos) continue;
    if (postHasNonBudget && !postHasBudget && preBudgetPos < 0) continue;

    const currency = currencyFromToken(c1Pre ?? c2Pre ?? cSuf, m2Raw ?? m1Raw);
    const hit = sliceOrig(matchStart, matchEnd);

    let score = 0;
    if (hasBudgetCue) score += 10;
    if (currency !== null) score += 2;
    if (preBudgetPos >= 0 && preClause.length - preBudgetPos <= 16) score += 3;

    candidates.push({
      min,
      max,
      currency,
      quote: hit.quote,
      start: hit.start,
      end: hit.end,
      hasBudgetCue,
      score,
    });
  }

  if (candidates.length > 0) {
    const budgetMatched = candidates.filter((c) => c.hasBudgetCue);
    if (budgetMatched.length > 0) {
      budgetMatched.sort((a, b) => b.score - a.score || a.start - b.start);
      const best = budgetMatched[0];
      const conflictingTop = budgetMatched.find(
        (c) =>
          c !== best &&
          c.score === best.score &&
          (c.min !== best.min || c.max !== best.max || c.currency !== best.currency),
      );
      if (conflictingTop) {
        return {
          status: 'ambiguous',
          currency: null,
          quote: best.quote,
          start: best.start,
          end: best.end,
          reason: `Multiple budget amounts ("${best.quote}" and "${conflictingTop.quote}") were mentioned, so it is unclear which is final.`,
        };
      }
      return {
        status: 'explicit',
        min: best.min,
        max: best.max,
        currency: best.currency,
        quote: best.quote,
        start: best.start,
        end: best.end,
        ...(best.currency === null
          ? { reason: `Currency is not stated in "${best.quote}".` }
          : {}),
      };
    }

    // No budget word nearby: allow only when explicitly scoped (direct budget answer) and unambiguous.
    const first = candidates[0];
    if (options?.allowUnlabelled && candidates.length === 1) {
      return {
        status: 'explicit',
        min: first.min,
        max: first.max,
        currency: first.currency,
        quote: first.quote,
        start: first.start,
        end: first.end,
        ...(first.currency === null
          ? { reason: `Currency is not stated in "${first.quote}".` }
          : {}),
      };
    }

    return {
      status: 'ambiguous',
      currency: null,
      quote: first.quote,
      start: first.start,
      end: first.end,
      reason:
        candidates.length > 1
          ? `Multiple amounts were mentioned without clear budget wording, so we did not pick one.`
          : `"${first.quote}" is not clearly labelled as the project budget, so we did not guess.`,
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
      reason: `"${hit.quote}" has no currency or unit (e.g. ₹25,000 or ₹1,50,000), so we did not guess.`,
    };
  }

  // Check for soft/vague budget phrases ("cheap", "কম বাজেট", "সস্তা").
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

export interface ParsedDeadline {
  status: 'explicit' | 'relative' | 'soft' | 'vague' | 'none';
  dateIso?: string;
  daysAvailable?: number;
  soft: boolean;
  quote: string | null;
  start: number | null;
  end: number | null;
  reason?: string;
}

const MONTHS: Record<string, number> = {
  jan: 0, january: 0, 'জানুয়ারি': 0, 'जनवरी': 0,
  feb: 1, february: 1, 'ফেব্রুয়ারি': 1, 'फरवरी': 1, 'फ़रवरी': 1,
  mar: 2, march: 2, 'মার্চ': 2, 'मार्च': 2,
  apr: 3, april: 3, 'এপ্রিল': 3, 'अप्रैल': 3,
  may: 4, 'মে': 4, 'मई': 4,
  jun: 5, june: 5, 'জুন': 5, 'जून': 5,
  jul: 6, july: 6, 'জুলাই': 6, 'जुलाई': 6,
  aug: 7, august: 7, 'আগস্ট': 7, 'अगस्त': 7,
  sep: 8, sept: 8, september: 8, 'সেপ্টেম্বর': 8, 'सितंबर': 8,
  oct: 9, october: 9, 'অক্টোবর': 9, 'अक्टूबर': 9,
  nov: 10, november: 10, 'নভেম্বর': 10, 'नवंबर': 10,
  dec: 11, december: 11, 'ডিসেম্বর': 11, 'दिसंबर': 11,
};

const WEEKDAYS: Record<string, number> = {
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6,
};

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function diffDays(from: Date, to: Date): number {
  const msPerDay = 86_400_000;
  return Math.round((startOfLocalDay(to).getTime() - startOfLocalDay(from).getTime()) / msPerDay);
}

function addMonthsSafe(from: Date, months: number): Date {
  const y = from.getFullYear();
  const m = from.getMonth() + months;
  const d = from.getDate();
  const lastDayOfTargetMonth = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(d, lastDayOfTargetMonth));
}

function resolveCalendarDate(year: number | undefined, monthIdx: number, day: number, today: Date): Date | null {
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return null;
  const todayDay = startOfLocalDay(today);
  const baseYear = year ?? todayDay.getFullYear();
  let candidate = new Date(baseYear, monthIdx, day);
  if (candidate.getMonth() !== monthIdx || candidate.getDate() !== day) return null;
  if (year === undefined) {
    if (candidate < todayDay) {
      candidate = new Date(baseYear + 1, monthIdx, day);
      if (candidate.getMonth() !== monthIdx || candidate.getDate() !== day) return null;
    }
    return candidate;
  }
  // An explicit historical date before today (e.g. "opened on 5 March 2019") is not a deadline.
  if (candidate < todayDay) return null;
  return candidate;
}

const MONTH_NAME_LIST = Object.keys(MONTHS)
  .sort((a, b) => b.length - a.length)
  .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  .join('|');

const LB = '(?<![\\p{L}\\p{M}\\p{N}])';
const RB = '(?![\\p{L}\\p{M}\\p{N}])';
const HEDGE_PRE_RE =
  /(?:(?:ideally|preferably|around|roughly|hopefully|maybe|perhaps|possibly|সম্ভবত|হয়তো|আনুমানিক|প্রায়|शायद|लगभग|तकरीबन|करीब)\s+(?:(?:ready|needed|finished|launched|done|live)\s+)?(?:by|before|within|in|on|until|around)?\s*)$/iu;
const HEDGE_POST_RE =
  /^(?:\s*,?\s*(?:ideally|preferably|hopefully|if possible|maybe|perhaps|হয়তো|যদি সম্ভব হয়|शायद|अगर हो सके))(?![\p{L}\p{M}\p{N}])/iu;
const SENTENCE_SOFT_RE =
  /\b(?:maybe|perhaps|possibly)\b|(?<![\p{L}\p{M}\p{N}])(?:হয়তো|সম্ভবত|शायद|संभवतः)(?![\p{L}\p{M}\p{N}])/iu;

const NON_DATE_RATIO_RE = /^(?:by\s+|before\s+|on\s+)?(?:24\s*[\/-]\s*7|365\s*[\/-]\s*7|9\s*[\/-]\s*5)$/iu;

const HISTORICAL_DATE_PRE_RE =
  /(?<![\p{L}\p{M}\p{N}])(?:opened|founded|established|started|created|launched\s+(?:the\s+(?:shop|store|bakery|business|company|clinic|cafe|restaurant)\s+)?(?:in|on)|since|copyright|born|updated|published|running\s+since|live\s+since|operating\s+since|খোলা\s+হয়েছে|শুরু\s+হয়েছিল|खोला\s+गया|स्थापित|शुरू\s+हुआ)\s*(?:in|on|from)?\s*$/iu;

const DEADLINE_CUE_RE =
  /(?<![\p{L}\p{M}\p{N}])(?:deadlines?|due(?:\s+date)?|by|before|until|till|within|target(?:\s+(?:date|launch))?|launch(?:ing|ed)?|go(?:ing)?\s+live|live\s+(?:by|before|on|in)|ready|finish(?:ed)?|complete(?:d)?|deliver(?:y|ed|ing)?|ship(?:ped|ping)?|deploy(?:ed)?|timeline|timeframe|schedule(?:d)?|eta|latest|at\s+the\s+latest|ডেডলাইন|সময়সীমা|টার্গেট|লাগবে|চাই|শেষ|তৈরি|লঞ্চ|আগে|মধ্যে|ভিতর|ভিতরে|নাগাদ|তারিখে(?:র\s+মধ্যে)?|হলে\s+ভালো|পেলে\s+ভালো|डेडलाइन|समयसीमा|आखिरी\s+तारीख|अंतिम\s+तिथि|टारगेट|चाहिए|लॉन्च|तैयार|पूरा|डिलीवरी|पहले|तक|में|के\s+अंदर|के\s+भीतर)(?![\p{L}\p{M}\p{N}])/iu;

const NON_DEADLINE_DURATION_RE =
  /(?<![\p{L}\p{M}\p{N}])(?:warranty|guarantee|trial|refund|return|policy|a\s+week|per\s+week|a\s+month|per\s+month|experience|ago|back|old|old\s+business|open\s+\d+\s+days)(?![\p{L}\p{M}\p{N}])/iu;

export interface ParseDeadlineOptions {
  /** Require explicit deadline wording around the date (true for raw requests, false for scoped deadline answers). */
  requireContext?: boolean;
}

/**
 * Extract the client's stated deadline (absolute, relative, hedged/soft, or vague)
 * relative to an injectable `today` date (defaults to current date).
 */
export function parseDeadline(
  text: string,
  today: Date = new Date(),
  options?: ParseDeadlineOptions,
): ParsedDeadline {
  const requireContext = options?.requireContext ?? true;
  const baseToday = startOfLocalDay(today);
  const nfc = text.normalize('NFC');
  const ascii = digitsToAscii(nfc);
  const canSliceOrig = nfc === text;

  const hasDeadlineContext = (rawStart: number, rawEnd: number, matchedText: string): boolean => {
    const preImmediate = ascii.slice(Math.max(0, rawStart - 40), rawStart);
    if (HISTORICAL_DATE_PRE_RE.test(preImmediate)) return false;

    if (!requireContext) return true;
    // Note: leading "on " inside regex must NOT satisfy deadline wording alone (e.g. "opened on 5 March 2019").
    const withoutBareOn = matchedText.replace(/^on\s+/i, '');
    const { preClause, postClause } = extractClauseWindow(ascii, rawStart, rawEnd);
    const clause = `${preClause} ${withoutBareOn} ${postClause}`;
    return DEADLINE_CUE_RE.test(clause);
  };

  const makeHit = (rawStart: number, rawEnd: number) => {
    let start = rawStart;
    let end = rawEnd;
    const preWindow = ascii.slice(Math.max(0, start - 32), start);
    const preHedge = preWindow.match(HEDGE_PRE_RE);
    let soft = false;
    if (preHedge) {
      start -= preHedge[0].length;
      soft = true;
    }
    const postWindow = ascii.slice(end, Math.min(ascii.length, end + 24));
    const postHedge = postWindow.match(HEDGE_POST_RE);
    if (postHedge) {
      end += postHedge[0].length;
      soft = true;
    }
    // Check wider sentence hedge word if not already caught immediately around date.
    if (!soft) {
      const sentenceStart = Math.max(0, ascii.lastIndexOf('.', rawStart) + 1, ascii.lastIndexOf('\n', rawStart) + 1);
      const nextDot = ascii.indexOf('.', rawEnd);
      const nextNl = ascii.indexOf('\n', rawEnd);
      const ends = [nextDot, nextNl].filter((v) => v >= 0);
      const sentenceEnd = ends.length ? Math.min(...ends) : ascii.length;
      const sentence = nfc.slice(sentenceStart, sentenceEnd);
      if (findHedgeWord(sentence) || SENTENCE_SOFT_RE.test(sentence)) soft = true;
    }
    const rawSeg = canSliceOrig ? text.slice(start, end) : nfc.slice(start, end);
    const quote = rawSeg;
    const actualStart = canSliceOrig ? start : Math.max(0, text.normalize('NFC').indexOf(rawSeg));
    return { quote, start: actualStart, end: actualStart + quote.length, soft };
  };

  // 1a. ISO date YYYY-MM-DD
  const isoRe = new RegExp(`${LB}(?:by\\s+|before\\s+|on\\s+)?(20\\d{2})-(0?[1-9]|1[0-2])-(0?[1-9]|[12]\\d|3[01])${RB}`, 'giu');
  let isoM: RegExpExecArray | null;
  while ((isoM = isoRe.exec(ascii))) {
    const endIdx = isoM.index + isoM[0].length;
    if (!hasDeadlineContext(isoM.index, endIdx, isoM[0])) continue;
    const target = resolveCalendarDate(Number(isoM[1]), Number(isoM[2]) - 1, Number(isoM[3]), baseToday);
    if (target) {
      const hit = makeHit(isoM.index, endIdx);
      return {
        status: hit.soft ? 'soft' : 'explicit',
        dateIso: toIsoDate(target),
        daysAvailable: diffDays(baseToday, target),
        ...hit,
      };
    }
  }

  // 1b. Numeric DD/MM(/YYYY) or DD-MM(-YYYY)
  const dmyRe = new RegExp(
    `${LB}(?:by\\s+|before\\s+|on\\s+)?(0?[1-9]|[12]\\d|3[01])[\\/-](0?[1-9]|1[0-2])(?:[\\/-](\\d{2,4}))?${RB}`,
    'giu',
  );
  let dmyM: RegExpExecArray | null;
  while ((dmyM = dmyRe.exec(ascii))) {
    if (NON_DATE_RATIO_RE.test(dmyM[0].trim())) continue;
    const endIdx = dmyM.index + dmyM[0].length;
    if (!hasDeadlineContext(dmyM.index, endIdx, dmyM[0])) continue;
    const rawYear = dmyM[3];
    const year = rawYear ? (rawYear.length === 2 ? 2000 + Number(rawYear) : Number(rawYear)) : undefined;
    const target = resolveCalendarDate(year, Number(dmyM[2]) - 1, Number(dmyM[1]), baseToday);
    if (target) {
      const hit = makeHit(dmyM.index, endIdx);
      return {
        status: hit.soft ? 'soft' : 'explicit',
        dateIso: toIsoDate(target),
        daysAvailable: diffDays(baseToday, target),
        ...hit,
      };
    }
  }

  // 1c. Day Month (Year) or Month Day (, Year) — Latin + Bengali + Hindi month names
  const dayMonthRe = new RegExp(
    `${LB}(?:(?:by|before|on|until)\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_NAME_LIST})(?:[\\s,]+((?:19|20)\\d{2}))?${RB}`,
    'giu',
  );
  let dmM: RegExpExecArray | null;
  while ((dmM = dayMonthRe.exec(ascii))) {
    const endIdx = dmM.index + dmM[0].length;
    if (!hasDeadlineContext(dmM.index, endIdx, dmM[0])) continue;
    const monthIdx = MONTHS[dmM[2].toLowerCase()];
    const year = dmM[3] ? Number(dmM[3]) : undefined;
    const target = resolveCalendarDate(year, monthIdx, Number(dmM[1]), baseToday);
    if (target) {
      const hit = makeHit(dmM.index, endIdx);
      return {
        status: hit.soft ? 'soft' : 'explicit',
        dateIso: toIsoDate(target),
        daysAvailable: diffDays(baseToday, target),
        ...hit,
      };
    }
  }

  const monthDayRe = new RegExp(
    `${LB}(?:(?:by|before|on|until)\\s+)?(${MONTH_NAME_LIST})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:[\\s,]+((?:19|20)\\d{2}))?${RB}`,
    'giu',
  );
  let mdM: RegExpExecArray | null;
  while ((mdM = monthDayRe.exec(ascii))) {
    const endIdx = mdM.index + mdM[0].length;
    if (!hasDeadlineContext(mdM.index, endIdx, mdM[0])) continue;
    const monthIdx = MONTHS[mdM[1].toLowerCase()];
    const year = mdM[3] ? Number(mdM[3]) : undefined;
    const target = resolveCalendarDate(year, monthIdx, Number(mdM[2]), baseToday);
    if (target) {
      const hit = makeHit(mdM.index, endIdx);
      return {
        status: hit.soft ? 'soft' : 'explicit',
        dateIso: toIsoDate(target),
        daysAvailable: diffDays(baseToday, target),
        ...hit,
      };
    }
  }

  // 2a. Numeric relative durations ("in 2 weeks", "within 10 days", "१० दिनों में", "২ সপ্তাহের মধ্যে")
  const relNumRe = new RegExp(
    `${LB}(?:(?:in|within)\\s+)?(\\d+)\\s*(days?|weeks?|months?|দিনে?(?:র\\s+মধ্যে|\\s+মধ্যে)?|সপ্তাহে?(?:র\\s+মধ্যে|\\s+মধ্যে)?|মাসে?(?:র\\s+মধ্যে|\\s+মধ্যে)?|दिनों?|दिन|सप्ताह|हफ्ते|हफ़्ते|हफ्तों|महीने|महीनों)(?:\\s+(?:में|के\\s+अंदर))?${RB}`,
    'giu',
  );
  let relNumM: RegExpExecArray | null;
  while ((relNumM = relNumRe.exec(ascii))) {
    const endIdx = relNumM.index + relNumM[0].length;
    const { preClause, postClause } = extractClauseWindow(ascii, relNumM.index, endIdx);
    const clause = `${preClause} ${relNumM[0]} ${postClause}`;
    if (NON_DEADLINE_DURATION_RE.test(clause)) continue;
    const hasInOrWithin = /^(?:in|within)\s+/i.test(relNumM[0]) || /(?:में|के\s+अंदर|মধ্যে|ভিতর)$/u.test(relNumM[0]);
    if (requireContext && !hasInOrWithin && !DEADLINE_CUE_RE.test(clause)) continue;
    if (HISTORICAL_DATE_PRE_RE.test(preClause)) continue;

    const count = Number(relNumM[1]);
    const unit = relNumM[2].toLowerCase();
    let target = new Date(baseToday);
    if (unit.startsWith('day') || unit.startsWith('দিন') || unit.startsWith('दिन')) {
      target.setDate(target.getDate() + count);
    } else if (unit.startsWith('week') || unit.startsWith('সপ্তাহ') || unit.startsWith('सप्ताह') || unit.startsWith('हफ')) {
      target.setDate(target.getDate() + count * 7);
    } else {
      target = addMonthsSafe(baseToday, count);
    }
    const hit = makeHit(relNumM.index, endIdx);
    return {
      status: hit.soft ? 'soft' : 'relative',
      dateIso: toIsoDate(target),
      daysAvailable: diffDays(baseToday, target),
      ...hit,
    };
  }

  // 2b. Relative named periods ("tomorrow", "next week", "next month", "end of month", weekday)
  const relNamedRe = new RegExp(
    `${LB}(?:(?:by|before|within|in|until)\\s+)?(tomorrow|next week|end of next month|next month|end of (?:this )?month|this (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|আগামীকাল|আগামী\\s+সপ্তাহে?|পরের\\s+মাসে?|আগামী\\s+মাসে?|कल|अगले\\s+हफ्ते|अगले\\s+महीने)${RB}`,
    'giu',
  );
  let relNamedM: RegExpExecArray | null;
  while ((relNamedM = relNamedRe.exec(ascii))) {
    const endIdx = relNamedM.index + relNamedM[0].length;
    if (!hasDeadlineContext(relNamedM.index, endIdx, relNamedM[0])) continue;
    const phrase = relNamedM[1].toLowerCase();
    let target = new Date(baseToday);
    if (phrase === 'tomorrow' || phrase === 'আগামীকাল' || phrase === 'कल') {
      target.setDate(target.getDate() + 1);
    } else if (phrase.includes('next week') || phrase.includes('সপ্তাহ') || phrase.includes('हफ्ते')) {
      target.setDate(target.getDate() + 7);
    } else if (phrase === 'end of next month') {
      target = new Date(baseToday.getFullYear(), baseToday.getMonth() + 2, 0);
    } else if (phrase.includes('next month') || phrase.includes('পরের মাস') || phrase.includes('আগামী মাস') || phrase.includes('महीने')) {
      target = addMonthsSafe(baseToday, 1);
    } else if (phrase.includes('end of')) {
      target = new Date(baseToday.getFullYear(), baseToday.getMonth() + 1, 0);
    } else {
      const cleanDay = phrase.replace(/^this\s+/, '');
      const targetDow = WEEKDAYS[cleanDay] ?? baseToday.getDay();
      const delta = (targetDow - baseToday.getDay() + 7) % 7 || 7;
      target.setDate(target.getDate() + delta);
    }
    const hit = makeHit(relNamedM.index, endIdx);
    return {
      status: hit.soft ? 'soft' : 'relative',
      dateIso: toIsoDate(target),
      daysAvailable: diffDays(baseToday, target),
      ...hit,
    };
  }

  // 3. Fuzzy event deadlines ("before Diwali", "পুজোর আগে") or vague urgency ("ASAP", "jaldi")
  const fuzzyRe = new RegExp(FUZZY_DEADLINE.source, 'iu');
  const fuzzyM = fuzzyRe.exec(nfc);
  if (fuzzyM) {
    const hit = makeHit(fuzzyM.index, fuzzyM.index + fuzzyM[0].length);
    return {
      status: 'vague',
      soft: true,
      quote: hit.quote,
      start: hit.start,
      end: hit.end,
      reason: `"${hit.quote}" has no fixed calendar date.`,
    };
  }

  const deadlineVague = VAGUE_TERMS.filter((v) => v.decisionId === 'deadline' || v.category === 'deadline');
  for (const rule of deadlineVague) {
    const re = new RegExp(rule.pattern.source, 'iu');
    const vm = re.exec(nfc);
    if (vm) {
      const rawSeg = canSliceOrig ? text.slice(vm.index, vm.index + vm[0].length) : vm[0];
      return {
        status: 'vague',
        soft: true,
        quote: rawSeg,
        start: vm.index,
        end: vm.index + rawSeg.length,
        reason: `"${rawSeg}" does not give a calendar date.`,
      };
    }
  }

  return { status: 'none', soft: false, quote: null, start: null, end: null };
}

export type RealityVerdict = 'fits' | 'tight' | 'conflict' | 'cannot_tell';

export interface CheckAssessment {
  verdict: RealityVerdict;
  reason: string;
  quote: string | null;
  relatedDecisionId: 'budget' | 'deadline';
}

export interface RealityCheckReport {
  overall: RealityVerdict;
  effort: EffortEstimate;
  budget: ParsedBudget;
  deadline: ParsedDeadline;
  budgetCheck: CheckAssessment;
  deadlineCheck: CheckAssessment;
  suggestions: string[];
  estimateLabel: typeof ESTIMATE_LABEL;
  assumptions: string;
}

export interface RealityCheckInput {
  state: AnalysisState;
  view: View;
  hourlyRate?: number | null;
  hoursPerWeek?: number | null;
  today?: Date;
}

/** Combine original request with any confirmed client answers for budget/deadline parsing. */
function effectiveBudgetParse(state: AnalysisState, view: View): ParsedBudget {
  const fromOriginal = parseBudget(state.original);
  if (fromOriginal.status === 'explicit') return fromOriginal;

  const answeredBudget = view.confirmed.find(
    (i) => i.source === 'client_answer' && (i.decisionId === 'budget' || i.category === 'budget'),
  );
  if (answeredBudget) {
    const parsedAnswer = parseBudget(answeredBudget.claim, { allowUnlabelled: true });
    if (parsedAnswer.status !== 'none') return parsedAnswer;
  }
  return fromOriginal;
}

function effectiveDeadlineParse(state: AnalysisState, view: View, today: Date): ParsedDeadline {
  const fromOriginal = parseDeadline(state.original, today);
  if (fromOriginal.status === 'explicit' || fromOriginal.status === 'relative') return fromOriginal;

  const answeredDeadline = view.confirmed.find(
    (i) => i.source === 'client_answer' && (i.decisionId === 'deadline' || i.category === 'deadline'),
  );
  if (answeredDeadline) {
    const parsedAnswer = parseDeadline(answeredDeadline.claim, today, { requireContext: false });
    if (parsedAnswer.status !== 'none') return parsedAnswer;
  }
  return fromOriginal;
}

function assessBudget(
  budget: ParsedBudget,
  effort: EffortEstimate,
  hourlyRate?: number | null,
): CheckAssessment {
  if (budget.status === 'none') {
    return {
      verdict: 'cannot_tell',
      reason: 'No budget was stated in the request.',
      quote: null,
      relatedDecisionId: 'budget',
    };
  }
  if (budget.status === 'vague' || budget.status === 'ambiguous') {
    return {
      verdict: 'cannot_tell',
      reason: budget.reason ?? 'The client gave no concrete budget figure.',
      quote: budget.quote,
      relatedDecisionId: 'budget',
    };
  }
  if (effort.totalMaxHours === 0) {
    return {
      verdict: 'cannot_tell',
      reason: 'No confirmed scope items exist yet to compare against the budget.',
      quote: budget.quote,
      relatedDecisionId: 'budget',
    };
  }
  if (!hourlyRate || !Number.isFinite(hourlyRate) || hourlyRate <= 0) {
    return {
      verdict: 'cannot_tell',
      reason: 'Budget cannot be compared without your hourly rate.',
      quote: budget.quote,
      relatedDecisionId: 'budget',
    };
  }
  if (budget.currency === null) {
    return {
      verdict: 'cannot_tell',
      reason: 'Budget has no currency unit, so it cannot be compared against your hourly rate without guessing.',
      quote: budget.quote,
      relatedDecisionId: 'budget',
    };
  }

  const costMin = effort.totalMinHours * hourlyRate;
  const costMax = effort.totalMaxHours * hourlyRate;
  const bMin = budget.min ?? 0;
  const bMax = budget.max ?? bMin;

  if (bMax < costMin) {
    return {
      verdict: 'conflict',
      reason: `Stated budget is below the low-end effort estimate (${effort.totalMinHours}–${effort.totalMaxHours} hrs at your rate).`,
      quote: budget.quote,
      relatedDecisionId: 'budget',
    };
  }
  if (bMax < costMax || bMin < costMin) {
    return {
      verdict: 'tight',
      reason: `Stated budget fits the lower end of the estimate (${effort.totalMinHours}–${effort.totalMaxHours} hrs) with little buffer.`,
      quote: budget.quote,
      relatedDecisionId: 'budget',
    };
  }
  return {
    verdict: 'fits',
    reason: `Stated budget covers the full ${effort.totalMinHours}–${effort.totalMaxHours} hr estimate at your hourly rate.`,
    quote: budget.quote,
    relatedDecisionId: 'budget',
  };
}

function assessDeadline(
  deadline: ParsedDeadline,
  effort: EffortEstimate,
  hoursPerWeek?: number | null,
): CheckAssessment {
  if (deadline.status === 'none') {
    return {
      verdict: 'cannot_tell',
      reason: 'No deadline was stated in the request.',
      quote: null,
      relatedDecisionId: 'deadline',
    };
  }
  if (deadline.status === 'vague' || deadline.daysAvailable === undefined) {
    return {
      verdict: 'cannot_tell',
      reason: deadline.reason ?? 'No fixed calendar date was stated.',
      quote: deadline.quote,
      relatedDecisionId: 'deadline',
    };
  }
  if (deadline.daysAvailable <= 0) {
    return {
      verdict: 'conflict',
      reason: 'The requested date has already passed or leaves no working days.',
      quote: deadline.quote,
      relatedDecisionId: 'deadline',
    };
  }
  if (effort.totalMaxHours === 0) {
    return {
      verdict: 'cannot_tell',
      reason: 'No confirmed scope items exist yet to compare against the deadline.',
      quote: deadline.quote,
      relatedDecisionId: 'deadline',
    };
  }
  if (!hoursPerWeek || !Number.isFinite(hoursPerWeek) || hoursPerWeek <= 0) {
    return {
      verdict: 'cannot_tell',
      reason: `Deadline is ${deadline.daysAvailable} days away${deadline.soft ? ' (soft/hedged)' : ''} — cannot be compared without your weekly hours.`,
      quote: deadline.quote,
      relatedDecisionId: 'deadline',
    };
  }

  const daysNeededMin = Math.ceil((effort.totalMinHours / hoursPerWeek) * 7);
  const daysNeededMax = Math.ceil((effort.totalMaxHours / hoursPerWeek) * 7);
  const softNote = deadline.soft ? ' (soft/hedged target)' : '';

  if (deadline.daysAvailable < daysNeededMin) {
    return {
      verdict: 'conflict',
      reason: `Only ${deadline.daysAvailable} days available${softNote}, whereas ${effort.totalMinHours}–${effort.totalMaxHours} hrs needs about ${daysNeededMin}–${daysNeededMax} days at ${hoursPerWeek} hrs/week.`,
      quote: deadline.quote,
      relatedDecisionId: 'deadline',
    };
  }
  if (deadline.daysAvailable < daysNeededMax || deadline.soft) {
    return {
      verdict: 'tight',
      reason: `${deadline.daysAvailable} days available${softNote} sits close to the ${daysNeededMin}–${daysNeededMax} day estimate at ${hoursPerWeek} hrs/week.`,
      quote: deadline.quote,
      relatedDecisionId: 'deadline',
    };
  }
  return {
    verdict: 'fits',
    reason: `${deadline.daysAvailable} days available covers the ${daysNeededMin}–${daysNeededMax} day estimate at ${hoursPerWeek} hrs/week.`,
    quote: deadline.quote,
    relatedDecisionId: 'deadline',
  };
}

function buildSuggestions(
  overall: RealityVerdict,
  effort: EffortEstimate,
  budgetCheck: CheckAssessment,
  deadlineCheck: CheckAssessment,
  deadline: ParsedDeadline,
): string[] {
  if (overall !== 'conflict' && overall !== 'tight') return [];
  const out: string[] = [];
  const sorted = [...effort.items].sort((a, b) => b.maxHours - a.maxHours || b.minHours - a.minHours);
  if (sorted.length >= 2) {
    const largest = sorted[0];
    out.push(
      `Suggestion (for developer): Consider moving "${largest.label}" (${largest.minHours}–${largest.maxHours} hrs estimate) to phase 2 if budget or schedule cannot expand.`,
    );
  }
  if (budgetCheck.verdict === 'conflict' || budgetCheck.verdict === 'tight') {
    out.push(
      'Suggestion (for developer): Propose a narrower phase-1 scope or ask whether the budget has flexibility.',
    );
  }
  if (deadlineCheck.verdict === 'conflict' || deadlineCheck.verdict === 'tight') {
    out.push(
      `Suggestion (for developer): Confirm what must launch by ${deadline.dateIso ?? 'the first milestone'} vs what can follow in week 2.`,
    );
  }
  return out;
}

/**
 * Pure rule-based reality check comparing confirmed scope against stated budget and deadline.
 * Never invents missing figures or rate defaults.
 */
export function evaluateRealityCheck(input: RealityCheckInput): RealityCheckReport {
  const today = input.today ?? new Date();
  const effort = estimateEffort(input.state.projectType, input.view.confirmed);
  const budget = effectiveBudgetParse(input.state, input.view);
  const deadline = effectiveDeadlineParse(input.state, input.view, today);

  const budgetCheck = assessBudget(budget, effort, input.hourlyRate);
  const deadlineCheck = assessDeadline(deadline, effort, input.hoursPerWeek);

  const verdicts = [budgetCheck.verdict, deadlineCheck.verdict];
  let overall: RealityVerdict = 'cannot_tell';
  if (verdicts.includes('conflict')) overall = 'conflict';
  else if (verdicts.includes('tight')) overall = 'tight';
  else if (verdicts.includes('fits')) overall = 'fits';

  const suggestions = buildSuggestions(overall, effort, budgetCheck, deadlineCheck, deadline);

  return {
    overall,
    effort,
    budget,
    deadline,
    budgetCheck,
    deadlineCheck,
    suggestions,
    estimateLabel: ESTIMATE_LABEL,
    assumptions: ESTIMATE_ASSUMPTIONS,
  };
}

/** Format an optional planning appendix for brief export, always labelled as an estimate. */
export function formatRealityCheckForBrief(report: RealityCheckReport): string {
  const lines: string[] = [
    `Planning reality check (${report.estimateLabel})`,
    `Estimated effort: ${report.effort.totalMinHours}–${report.effort.totalMaxHours} hrs (${report.estimateLabel})`,
    `Budget check [${report.budgetCheck.verdict}]: ${report.budgetCheck.reason}${report.budgetCheck.quote ? ` ("${report.budgetCheck.quote}")` : ''}`,
    `Deadline check [${report.deadlineCheck.verdict}]: ${report.deadlineCheck.reason}${report.deadlineCheck.quote ? ` ("${report.deadlineCheck.quote}")` : ''}`,
  ];
  if (report.suggestions.length > 0) {
    lines.push(...report.suggestions);
  }
  lines.push(`Assumptions: ${report.assumptions}`);
  return lines.join('\n');
}
