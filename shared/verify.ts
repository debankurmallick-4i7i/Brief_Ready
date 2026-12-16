import type { Item, RawItem } from './types.js';
import { findQuote } from './quote.js';
import { FUZZY_DEADLINE, findHedgeWord } from './rules.js';

/** Convert Bengali (`০-৯`) and Devanagari (`०-९`) digits into ASCII `0-9`. */
export function digitsToAscii(s: string): string {
  return s
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/[०-९]/g, (d) => String('०१२३४५६७৮৯'.indexOf(d)));
}

/**
 * Words that signal a technical decision or named tool.
 * A Confirmed claim may not introduce one the client never said (in Latin or Indic transliteration).
 */
const TECH_TERMS =
  /(?<![\p{L}\p{M}\p{N}])(form|e-?mail|database|log ?in|payment|checkout|chat ?bot|chat|api|cms|admin|dashboard|newsletter|seo|analytics|blog|shop|cart|react|wordpress|shopify|woocommerce|figma|slack|aws|vercel|docker|firebase|supabase|razorpay|stripe|paypal|upi|app|sms|whats ?app|login|notification|search)(?![\p{L}\p{M}\p{N}])/giu;

// NEEDS NATIVE REVIEW: Bengali/Hindi transliterations of key tech terms & named tools mapped to canonical ASCII keys.
const INDIC_TECH_ALIASES: [RegExp, string][] = [
  [/(?<![\p{L}\p{M}\p{N}])(ই-?মেইল|ई-?मेल)(?![\p{L}\p{M}\p{N}])/u, 'email'],
  [/(?<![\p{L}\p{M}\p{N}])(হোয়?াটসঅ্যাপ|व्हाट्सऐ?प|व्हाट्सएप)(?![\p{L}\p{M}\p{N}])/u, 'whatsapp'],
  [/(?<![\p{L}\p{M}\p{N}])(পেমেন্ট|पेमेंट)(?![\p{L}\p{M}\p{N}])/u, 'payment'],
  [/(?<![\p{L}\p{M}\p{N}])(চেকআউট|चेकआउट)(?![\p{L}\p{M}\p{N}])/u, 'checkout'],
  [/(?<![\p{L}\p{M}\p{N}])(ফর্ম|फॉर्म)(?![\p{L}\p{M}\p{N}])/u, 'form'],
  [/(?<![\p{L}\p{M}\p{N}])(ডাটাবেস|ডাটাবেজ|डेटाबेस)(?![\p{L}\p{M}\p{N}])/u, 'database'],
  [/(?<![\p{L}\p{M}\p{N}])(লগইন|লগ\s*ইন|लॉगिन|लॉग\s*इन)(?![\p{L}\p{M}\p{N}])/u, 'login'],
  [/(?<![\p{L}\p{M}\p{N}])(অ্যাপ|ऐप|एप्प)(?![\p{L}\p{M}\p{N}])/u, 'app'],
  [/(?<![\p{L}\p{M}\p{N}])(শপিফাই|शॉपिफाई)(?![\p{L}\p{M}\p{N}])/u, 'shopify'],
  [/(?<![\p{L}\p{M}\p{N}])(ওয়ার্ডপ্রেস|वर्डप्रेस)(?![\p{L}\p{M}\p{N}])/u, 'wordpress'],
  [/(?<![\p{L}\p{M}\p{N}])(ড্যাশবোর্ড|डैशबोर्ड)(?![\p{L}\p{M}\p{N}])/u, 'dashboard'],
  [/(?<![\p{L}\p{M}\p{N}])(চ্যাটবট|चैटबॉट)(?![\p{L}\p{M}\p{N}])/u, 'chatbot'],
  [/(?<![\p{L}\p{M}\p{N}])(চ্যাট|चैट)(?![\p{L}\p{M}\p{N}])/u, 'chat'],
  [/(?<![\p{L}\p{M}\p{N}])(ইউপিআই|यूपीआई)(?![\p{L}\p{M}\p{N}])/u, 'upi'],
  [/(?<![\p{L}\p{M}\p{N}])(রেজরপে|रेज़रपे)(?![\p{L}\p{M}\p{N}])/u, 'razorpay'],
  [/(?<![\p{L}\p{M}\p{N}])(স্ট্রাইপ|स्ट्राइप)(?![\p{L}\p{M}\p{N}])/u, 'stripe'],
  [/(?<![\p{L}\p{M}\p{N}])(এসএমএস|एसएमएस)(?![\p{L}\p{M}\p{N}])/u, 'sms'],
  [/(?<![\p{L}\p{M}\p{N}])(ব্লগ|ब्लॉग)(?![\p{L}\p{M}\p{N}])/u, 'blog'],
];

function termsIn(s: string): Set<string> {
  const nfc = s.normalize('NFC');
  const out = new Set<string>();
  for (const m of nfc.match(TECH_TERMS) ?? []) {
    out.add(m.toLowerCase().replace(/[\s-]+/g, ''));
  }
  for (const [re, canonical] of INDIC_TECH_ALIASES) {
    if (re.test(nfc)) out.add(canonical);
  }
  return out;
}

function numbersIn(s: string): Set<string> {
  const ascii = digitsToAscii(s).replace(/(?<=\d),(?=\d)/g, '');
  return new Set(ascii.match(/\d+/g) ?? []);
}

/** Does the claim add a number or technical term that the quote does not contain? */
export function claimAddsDetail(claim: string, quote: string): string | null {
  const q = termsIn(quote);
  for (const t of termsIn(claim)) {
    if (!q.has(t)) return `The claim mentions "${t}", which the client's words do not.`;
  }
  const qn = numbersIn(quote);
  for (const n of numbersIn(claim)) {
    if (!qn.has(n)) return `The claim mentions the number ${n}, which the client's words do not.`;
  }
  return null;
}

/**
 * Stage 4. The rule that makes the product trustworthy.
 * Only an item with a real quote and a claim that adds nothing can stay Confirmed.
 * Everything else is demoted to Unclear and becomes a question. Nothing is silently kept.
 */
export function verifyItems(original: string, raw: RawItem[]): Item[] {
  return raw.map((r) => {
    const hit = findQuote(original, r.quote);
    const base = {
      id: '',
      category: r.category,
      source: 'ai' as const,
      question: r.question ?? `What exactly do you mean by "${r.quote}"?`,
    };
    if (!hit) {
      return {
        ...base,
        label: 'unclear' as const,
        claim: r.claim,
        quote: null,
        start: null,
        end: null,
        demotedReason: 'The quote was not found in the original request.',
      };
    }
    const exact = original.slice(hit.start, hit.end);
    if (r.kind === 'confirmed') {
      const problem = claimAddsDetail(r.claim, exact);
      if (problem) {
        return {
          ...base,
          label: 'unclear' as const,
          claim: r.claim,
          quote: exact,
          start: hit.start,
          end: hit.end,
          demotedReason: problem,
        };
      }
      const hedge = findHedgeWord(exact) ?? findHedgeWord(r.claim);
      if (hedge) {
        const question =
          r.question ??
          (r.category === 'deadline'
            ? 'Is this a hard deadline? What exact date?'
            : `Is "${exact}" firm, or still flexible?`);
        return {
          ...base,
          label: 'unclear' as const,
          claim: r.claim,
          quote: exact,
          start: hit.start,
          end: hit.end,
          question,
          demotedReason: `Contains hedge word "${hedge}", so it is not settled.`,
        };
      }
      if (r.category === 'deadline' && FUZZY_DEADLINE.test(exact) && !/\d/.test(digitsToAscii(exact))) {
        return {
          ...base,
          label: 'unclear' as const,
          claim: r.claim,
          quote: exact,
          start: hit.start,
          end: hit.end,
          question: r.question ?? 'What exact date does this need to be ready by?',
          demotedReason: 'Needs an exact calendar date.',
        };
      }
      return {
        ...base,
        label: 'confirmed' as const,
        claim: r.claim,
        quote: exact,
        start: hit.start,
        end: hit.end,
        question: undefined,
      };
    }
    return {
      ...base,
      label: 'unclear' as const,
      claim: r.claim,
      quote: exact,
      start: hit.start,
      end: hit.end,
    };
  });
}
