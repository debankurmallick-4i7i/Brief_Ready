import type { Item, RawItem } from './types.js';
import { findQuote } from './quote.js';
import { LEXICON } from './lexicon.js';
import { FUZZY_DEADLINE, findHedgeWord } from './rules.js';
import {
  evaluateClaimSupport,
  verifyBatchSemantically,
  type SemanticJudge,
  type SemanticJudgeResult,
} from './support.js';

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
  [/(?<![\p{L}\p{M}\p{N}])(অ্যাডমিন|एडमिन|ऐडमिन)(?![\p{L}\p{M}\p{N}])/u, 'admin'],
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

// NEEDS NATIVE REVIEW: English, Bengali, and Hindi negation words with Unicode boundaries.
const NEGATION_WORD_RE =
  /(?<![\p{L}\p{M}\p{N}])(?:not|no|never|none|nothing|neither|nor|without|don't|doesn't|didn't|won't|wouldn't|can't|cannot|couldn't|shouldn't|needn't|isn't|aren't|skip|exclude|excluded|excluding|avoid|nhi|nahi|bina|mat|না|নয়|নয়|নেই|নাই|ছাড়া|ছাড়া|বিহীন|বাদ|নहीं|नही|ना|बिना|बगैर|बग़ैर|मत)(?![\p{L}\p{M}\p{N}])/iu;

const NEGATION_PHRASE_RE =
  /(?<![\p{L}\p{M}\p{N}])(?:লাগবে\s+না|দরকার\s+নেই|প্রয়োজন\s+নেই|চাই\s+না|করবেন\s+না|থাকবে\s+না|ज़रूरत\s+नहीं|जरूरत\s+नहीं|नहीं\s+चाहिए|no\s+need)(?![\p{L}\p{M}\p{N}])/iu;

export function hasNegation(text: string): boolean {
  const nfc = text.normalize('NFC');
  return (
    NEGATION_PHRASE_RE.test(nfc) ||
    NEGATION_WORD_RE.test(nfc) ||
    LEXICON.negationPhrase.test(nfc) ||
    LEXICON.negationWord.test(nfc)
  );
}

/**
 * Split a text into clause fragments preserving prepositional ("without X", "बिना X")
 * and postpositional ("X ছাড়া", "X के बिना") negation scope on the right subject.
 */
export function splitNegationClauses(text: string): string[] {
  const prepared = text
    .normalize('NFC')
    .replace(
      /(?<![\p{L}\p{M}\p{N}])(?:without|excluding|except|बिना)(?![\p{L}\p{M}\p{N}])/giu,
      (m, offset: number, src: string) => (/के\s+$/.test(src.slice(0, offset)) ? m : `| ${m}`),
    )
    .replace(/\s+\band\s+(?=(?:with|including|require|need|want)\b)/giu, ' | ')
    .replace(/(?<=(?:ছাড়া|ছাড়া|বিহীন|के\s+बिना))(?=\s+)/giu, ' | ');

  return prepared
    .split(
      /[,.;!?\u0964\u0965\n|]|\b(?:but|however|though|although|yet)\b|(?<![\p{L}\p{M}\p{N}])(?:কিন্তু|তবে|लेकिन|पर|मगर)(?![\p{L}\p{M}\p{N}])/iu,
    )
    .map((c) => c.trim())
    .filter(Boolean);
}

const POLARITY_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'your', 'our', 'are', 'was', 'were',
  'have', 'has', 'had', 'will', 'would', 'should', 'could', 'can', 'must', 'need', 'needs', 'needed',
  'want', 'wants', 'wanted', 'like', 'make', 'build', 'create', 'required', 'require', 'requires',
  'use', 'using', 'able', 'site', 'website', 'client', 'users', 'user', 'people', 'not', 'dont',
  'doesnt', 'without', 'never', 'none', 'skip', 'only',
]);

function stemToken(token: string): string {
  const clean = token.toLowerCase().replace(/^['"“”]+|['"“”]+$/g, '');
  if (clean.length > 4 && clean.endsWith('ing')) return clean.slice(0, -3);
  if (clean.length > 3 && clean.endsWith('s') && !clean.endsWith('ss')) return clean.slice(0, -1);
  return clean;
}

function contentTokens(text: string): Set<string> {
  const out = new Set<string>(termsIn(text));
  const raw = text.normalize('NFC').toLowerCase().match(/[\p{L}\p{M}\p{N}]{3,}/gu) ?? [];
  for (const w of raw) {
    const stem = stemToken(w);
    if (!POLARITY_STOPWORDS.has(w) && !POLARITY_STOPWORDS.has(stem)) {
      out.add(stem);
    }
  }
  return out;
}

/**
 * Demote if the quote's polarity for the claimed subject conflicts with the claim
 * (e.g. "do not need a login" -> "login required"), while allowing unrelated negations
 * on other clauses (e.g. "no blog, but we need a login" -> "login required").
 */
export function negationMismatch(claim: string, quote: string): string | null {
  const claimNeg = hasNegation(claim);
  const clauses = splitNegationClauses(quote);
  if (clauses.length === 0) return null;

  const claimTokens = contentTokens(claim);
  const matchingClauses = clauses.filter((clause) => {
    const ct = contentTokens(clause);
    for (const tok of claimTokens) {
      if (ct.has(tok)) return true;
    }
    return false;
  });

  if (matchingClauses.length > 0) {
    for (const clause of matchingClauses) {
      if (hasNegation(clause) !== claimNeg) {
        return 'The polarity conflicts with a negation in the client’s words.';
      }
    }
    return null;
  }

  // Fallback for translated single-clause quotes with no shared tokens (e.g. "কেক ডেলিভারি চাই না" -> "Cake delivery").
  if (clauses.length === 1 && hasNegation(clauses[0]) !== claimNeg) {
    return 'The polarity conflicts with a negation in the client’s words.';
  }
  return null;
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

/** Detect explicit contradictions in the client's original text (e.g. "single page" vs "5 pages", or "login" vs "no login"). */
export function findContradictions(original: string): Item[] {
  const nfc = original.normalize('NFC');
  const out: Item[] = [];

  // 1. Page count contradictions ("single page" vs "5 pages", or conflicting page numbers)
  const pageHits: { count: number; quote: string; start: number; end: number }[] = [];
  const singlePageRe =
    /(?<![\p{L}\p{M}\p{N}])(?:single[- ]page|one[- ]page|1[- ]page|landing page|এক\s*পাতা|এক\s*পেজ|एक\s*पेज)(?![\p{L}\p{M}\p{N}])/giu;
  const multiPageRe =
    /(?<![\p{L}\p{M}\p{N}])([\d০-৯०-९]+)(?:[- ]+pages?|\s*(?:টি\s+)?(?:পাতা|পাতার|পেজ|पेज|पन्ने))(?![\p{L}\p{M}\p{N}])/giu;

  let m: RegExpExecArray | null;
  while ((m = singlePageRe.exec(nfc))) {
    const hit = findQuote(original, m[0]);
    if (hit) pageHits.push({ count: 1, quote: original.slice(hit.start, hit.end), start: hit.start, end: hit.end });
  }
  while ((m = multiPageRe.exec(nfc))) {
    const num = Number.parseInt(digitsToAscii(m[1]), 10);
    if (!Number.isFinite(num) || num <= 1) continue;
    const hit = findQuote(original, m[0]);
    if (hit) pageHits.push({ count: num, quote: original.slice(hit.start, hit.end), start: hit.start, end: hit.end });
  }

  pageHits.sort((a, b) => a.start - b.start);
  if (pageHits.length >= 2) {
    const first = pageHits[0];
    const conflict = pageHits.find((p) => p.count !== first.count);
    if (conflict) {
      out.push({
        id: '',
        label: 'unclear',
        category: 'deliverable',
        decisionId: 'pages',
        claim: `Contradiction: "${first.quote}" vs "${conflict.quote}"`,
        quote: conflict.quote,
        start: conflict.start,
        end: conflict.end,
        question: `You mentioned both "${first.quote}" and "${conflict.quote}" — which page setup do you want?`,
        source: 'rules',
      });
    }
  }

  // 2. Affirmative vs negated contradiction for a named feature/tool
  const clauses = splitNegationClauses(original);
  const byConcept = new Map<string, { pos?: string; neg?: string }>();
  for (const clause of clauses) {
    const neg = hasNegation(clause);
    for (const term of termsIn(clause)) {
      const entry = byConcept.get(term) ?? {};
      if (neg && !entry.neg) entry.neg = clause;
      if (!neg && !entry.pos) entry.pos = clause;
      byConcept.set(term, entry);
    }
  }
  for (const [concept, pair] of byConcept) {
    if (!pair.pos || !pair.neg) continue;
    const anchor = findQuote(original, pair.neg) ?? findQuote(original, pair.pos);
    out.push({
      id: '',
      label: 'unclear',
      category: 'feature',
      claim: `Contradiction on ${concept}: "${pair.pos}" vs "${pair.neg}"`,
      quote: anchor ? original.slice(anchor.start, anchor.end) : pair.neg,
      start: anchor?.start ?? null,
      end: anchor?.end ?? null,
      question: `You wrote both "${pair.pos}" and "${pair.neg}" — should ${concept} be included or left out?`,
      source: 'rules',
    });
  }

  return out;
}

/**
 * Stage 4. The rule that makes the product trustworthy.
 * Only an item with a real quote and a claim that adds nothing can stay Confirmed.
 * Everything else is demoted to Unclear and becomes a question. Nothing is silently kept.
 */
export function verifyItems(
  original: string,
  raw: RawItem[],
  semanticMap?: Map<string, SemanticJudgeResult>,
): Item[] {
  return raw.map((r, idx) => {
    const hit = findQuote(original, r.quote);
    const base = {
      id: '',
      category: r.category,
      source: 'ai' as const,
      aiClaim: r.claim,
      question: r.question ?? `What exactly do you mean by "${r.quote}"?`,
    };
    if (!hit) {
      const support = evaluateClaimSupport(r.claim, r.quote, {
        detailReason: 'The quote was not found in the original request.',
      });
      support.status = 'unverified';
      support.reason = 'The quote was not found in the original request.';
      support.failedInvariants = ['missing_quote'];
      return {
        ...base,
        label: 'unclear' as const,
        claim: r.claim,
        quote: null,
        start: null,
        end: null,
        certainty: 'tentative_preference' as const,
        support,
        demotedReason: 'The quote was not found in the original request.',
      };
    }
    const exact = original.slice(hit.start, hit.end);
    const semantic = semanticMap?.get(`p${idx}`);

    if (r.kind === 'confirmed') {
      const detailProblem = claimAddsDetail(r.claim, exact);
      const polarityProblem = negationMismatch(r.claim, exact);
      const support = evaluateClaimSupport(r.claim, exact, {
        semantic,
        detailReason: detailProblem,
        polarityMismatchReason: polarityProblem,
      });

      const hedge = findHedgeWord(exact) ?? findHedgeWord(r.claim);
      if (hedge) {
        const hedgeReason = `Contains hedge word "${hedge}", so it is not settled.`;
        const certainty = LEXICON.deferral.test(exact)
          ? ('possible_future' as const)
          : LEXICON.estimate.test(exact)
            ? ('estimate' as const)
            : ('tentative_preference' as const);
        support.status = 'unverified';
        if (!support.failedInvariants.includes('certainty_modality')) {
          support.failedInvariants.push('certainty_modality');
        }
        support.modification = 'demoted_to_unclear';
        support.reason = hedgeReason;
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
          certainty,
          support,
          demotedReason: hedgeReason,
        };
      }

      if (r.category === 'deadline' && FUZZY_DEADLINE.test(exact) && !/\d/.test(digitsToAscii(exact))) {
        const deadlineReason = 'Needs an exact calendar date.';
        support.status = 'unverified';
        if (!support.failedInvariants.includes('certainty_modality')) {
          support.failedInvariants.push('certainty_modality');
        }
        support.modification = 'demoted_to_unclear';
        support.reason = deadlineReason;
        return {
          ...base,
          label: 'unclear' as const,
          claim: r.claim,
          quote: exact,
          start: hit.start,
          end: hit.end,
          question: r.question ?? 'What exact date does this need to be ready by?',
          certainty: 'tentative_preference' as const,
          support,
          demotedReason: deadlineReason,
        };
      }

      if (support.status === 'unverified' || support.status === 'contradicted') {
        return {
          ...base,
          label: 'unclear' as const,
          claim: r.claim,
          quote: exact,
          start: hit.start,
          end: hit.end,
          certainty: LEXICON.negationPhrase.test(exact) || LEXICON.negationWord.test(exact)
            ? ('excluded' as const)
            : ('tentative_preference' as const),
          support,
          demotedReason: support.reason,
        };
      }

      return {
        ...base,
        label: 'confirmed' as const,
        claim: support.finalText, // Keep AI's verified paraphrase rather than silently overwriting with raw quote
        quote: exact,
        start: hit.start,
        end: hit.end,
        certainty: 'confirmed' as const,
        support,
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
      certainty: LEXICON.deferral.test(exact)
        ? ('possible_future' as const)
        : LEXICON.estimate.test(exact)
          ? ('estimate' as const)
          : ('tentative_preference' as const),
    };
  });
}

/**
 * Verify AI items asynchronously using batched Layer 1 semantic checks (when available)
 * followed by strict Layer 2 deterministic guards.
 */
export async function verifyItemsAsync(
  original: string,
  raw: RawItem[],
  semanticJudge?: SemanticJudge,
  options: { model?: string; timeoutMs?: number } = {},
): Promise<Item[]> {
  if (!semanticJudge) {
    return verifyItems(original, raw);
  }
  const pairs = raw
    .map((r, idx) => {
      if (r.kind !== 'confirmed') return null;
      const hit = findQuote(original, r.quote);
      if (!hit) return null;
      return { id: `p${idx}`, quote: original.slice(hit.start, hit.end), claim: r.claim };
    })
    .filter((p): p is { id: string; quote: string; claim: string } => p !== null);

  const semanticMap = await verifyBatchSemantically(pairs, semanticJudge, options);
  return verifyItems(original, raw, semanticMap);
}
