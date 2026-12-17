import {
  extractActorRoles,
  extractCurrencies,
  extractNormalizedNumbers,
  LEXICON,
  normalizeUnicodeAndDigits,
} from './lexicon.js';
import type { SemanticSlots, SupportRecord, SupportStatus } from './types.js';

export type SemanticVerdict = 'entailed' | 'partially_entailed' | 'not_entailed' | 'contradicted';

export interface SemanticPairInput {
  id: string;
  quote: string;
  claim: string;
}

export interface SemanticJudgeResult {
  id: string;
  verdict: SemanticVerdict;
  quoteSlots?: SemanticSlots;
  claimSlots?: SemanticSlots;
  reason?: string;
}

export type SemanticJudge = (
  pairs: SemanticPairInput[],
  signal?: AbortSignal,
) => Promise<unknown>;

export const SEMANTIC_PROMPT_VERSION = 'v1';

const CACHE_MAX_ENTRIES = 500;
const semanticCache = new Map<string, SemanticJudgeResult>();

function hashPairKey(claim: string, quote: string, model: string, promptVersion: string): string {
  const input = `${model}|${promptVersion}|${quote.normalize('NFC')}=>${claim.normalize('NFC')}`;
  // FNV-1a 32-bit hash + length fingerprint (fast, zero-dependency, browser + node safe)
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${(h >>> 0).toString(16)}_${input.length}`;
}

export function clearSemanticSupportCache(): void {
  semanticCache.clear();
}

const VALID_VERDICTS = new Set<SemanticVerdict>([
  'entailed',
  'partially_entailed',
  'not_entailed',
  'contradicted',
]);

function normalizeSlots(raw: unknown): SemanticSlots | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const out: SemanticSlots = {};
  if (typeof obj.actor === 'string' && obj.actor.trim()) out.actor = obj.actor.trim();
  if (obj.polarity === 'positive' || obj.polarity === 'negative') out.polarity = obj.polarity;
  if (
    obj.modality === 'firm' ||
    obj.modality === 'tentative' ||
    obj.modality === 'estimate' ||
    obj.modality === 'future'
  ) {
    out.modality = obj.modality;
  }
  if (typeof obj.quantity === 'string' && obj.quantity.trim()) out.quantity = obj.quantity.trim();
  if (typeof obj.date === 'string' && obj.date.trim()) out.date = obj.date.trim();
  if (typeof obj.scope === 'string' && obj.scope.trim()) out.scope = obj.scope.trim();
  if (typeof obj.responsibleParty === 'string' && obj.responsibleParty.trim()) {
    out.responsibleParty = obj.responsibleParty.trim();
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Layer 1 Semantic Verifier (batched + cached + timeout-guarded).
 * Returns validated results keyed by pair `id`; malformed JSON or errors fail safely (empty map).
 */
export async function verifyBatchSemantically(
  pairs: SemanticPairInput[],
  judge?: SemanticJudge,
  options: { model?: string; promptVersion?: string; timeoutMs?: number } = {},
): Promise<Map<string, SemanticJudgeResult>> {
  const results = new Map<string, SemanticJudgeResult>();
  if (!judge || pairs.length === 0) return results;

  const model = options.model ?? 'default';
  const promptVersion = options.promptVersion ?? SEMANTIC_PROMPT_VERSION;
  const timeoutMs = options.timeoutMs ?? 8_000;

  const pending: { pair: SemanticPairInput; cacheKey: string }[] = [];
  for (const pair of pairs) {
    const cacheKey = hashPairKey(pair.claim, pair.quote, model, promptVersion);
    const cached = semanticCache.get(cacheKey);
    if (cached) {
      results.set(pair.id, { ...cached, id: pair.id });
    } else {
      pending.push({ pair, cacheKey });
    }
  }

  if (pending.length === 0) return results;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const raw = await Promise.race([
      judge(
        pending.map((p) => p.pair),
        controller.signal,
      ),
      new Promise<never>((_, reject) =>
        controller.signal.addEventListener('abort', () => reject(new Error('Semantic verifier timed out')), {
          once: true,
        }),
      ),
    ]);

    const parsed =
      typeof raw === 'string'
        ? (JSON.parse(raw) as unknown)
        : raw;

    const list = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { results?: unknown[] }).results)
        ? (parsed as { results: unknown[] }).results
        : null;

    if (!list) return results;

    const byId = new Map(pending.map((p) => [p.pair.id, p]));
    for (const entry of list) {
      if (!entry || typeof entry !== 'object') continue;
      const rec = entry as Record<string, unknown>;
      const id = typeof rec.id === 'string' ? rec.id : '';
      const verdict = rec.verdict as SemanticVerdict;
      if (!id || !VALID_VERDICTS.has(verdict) || !byId.has(id)) continue;

      const normalized: SemanticJudgeResult = {
        id,
        verdict,
        quoteSlots: normalizeSlots(rec.quoteSlots),
        claimSlots: normalizeSlots(rec.claimSlots),
        reason: typeof rec.reason === 'string' ? rec.reason.trim().slice(0, 220) : undefined,
      };
      results.set(id, normalized);

      const { cacheKey } = byId.get(id)!;
      if (semanticCache.size >= CACHE_MAX_ENTRIES) {
        const oldest = semanticCache.keys().next().value;
        if (oldest) semanticCache.delete(oldest);
      }
      semanticCache.set(cacheKey, normalized);
    }
  } catch {
    // Malformed JSON, timeout, or API error -> degrade gracefully to deterministic rules.
  } finally {
    clearTimeout(timer);
  }

  return results;
}

const EXCLUSIVE_SCOPE_RE =
  /(?<![\p{L}\p{M}\p{N}])(only|all|every|exclusively|solely|purely|single|entire|just|শুধু|সব|কেবল|सिर्फ|केवल|सभी|बस|bas)(?![\p{L}\p{M}\p{N}])/giu;

const GENERAL_MOBILE_RE =
  /(?<![\p{L}\p{M}\p{N}])(?:mobile(?:\s+(?:devices?|phones?))?|smart ?phones?|phones?|মোবাইল|ফোন|मोबाइल|फोन|फ़ोन)(?![\p{L}\p{M}\p{N}])/iu;

const SPECIFIC_MOBILE_OS_RE =
  /(?<![\p{L}\p{M}\p{N}])(?:ios|iphone|ipad|android|অ্যান্ড্রয়েড|আইফোন|আইওএস|एंड्रॉइड|आईफोन|आईओएस)(?![\p{L}\p{M}\p{N}])/iu;

const TIME_UNIT_MONTH_PATTERNS: [string, RegExp][] = [
  ['day', /(?<![\p{L}\p{M}\p{N}])(?:days?|দিন|दिन|दिनों)(?![\p{L}\p{M}\p{N}])/iu],
  ['week', /(?<![\p{L}\p{M}\p{N}])(?:weeks?|wks?|সপ্তাহ|हफ्त[ाेों]|सप्ताह)(?![\p{L}\p{M}\p{N}])/iu],
  ['month', /(?<![\p{L}\p{M}\p{N}])(?:months?|মাস|महीन[ाेों]|माह)(?![\p{L}\p{M}\p{N}])/iu],
  ['year', /(?<![\p{L}\p{M}\p{N}])(?:years?|yrs?|বছর|साल|वर्ष)(?![\p{L}\p{M}\p{N}])/iu],
  ['diwali', /diwali|দীপাবলি|दिवाली|दीपावली/iu],
  ['puja', /puja|পুজো|পূজা|दुर्गा\s*पूजा/iu],
  ['eid', /\beid\b|ঈদ|ईद/iu],
  ['christmas', /christmas|xmas|ক্রিসমাস|क्रिसमस/iu],
  ['december', /\bdec(?:ember)?\b|ডিসেম্বর|दिसंबर/iu],
  ['january', /\bjan(?:uary)?\b|জানুয়ারি|जनवरी/iu],
];

const ENTITY_CONCEPT_GROUPS: [string, RegExp][] = [
  ['mobile_phone', GENERAL_MOBILE_RE],
  ['ios', /(?<![\p{L}\p{M}\p{N}])(?:ios|iphone|ipad|আইওএস|আইফোন|आईओएस|आईफोन)(?![\p{L}\p{M}\p{N}])/iu],
  ['android', /(?<![\p{L}\p{M}\p{N}])(?:android|অ্যান্ড্রয়েড|एंड्रॉइड)(?![\p{L}\p{M}\p{N}])/iu],
  ['website', /(?<![\p{L}\p{M}\p{N}])(?:web ?sites?|web ?pages?|sites?|ওয়েবসাইট|ওয়েবসাইট|वेबसाइट)(?![\p{L}\p{M}\p{N}])/iu],
  ['app', /(?<![\p{L}\p{M}\p{N}])(?:apps?|applications?|অ্যাপ|ऐप|एप्प)(?![\p{L}\p{M}\p{N}])/iu],
  ['email', /(?<![\p{L}\p{M}\p{N}])(?:e-?mails?|ই-?মেইল|ইমেইল|ई-?मेल|ईमेल)(?![\p{L}\p{M}\p{N}])/iu],
  ['whatsapp', /(?<![\p{L}\p{M}\p{N}])(?:whats ?app|হোয়?াটসঅ্যাপ|व्हाट्सऐ?प|व्हाट्सएप)(?![\p{L}\p{M}\p{N}])/iu],
  ['cod', /(?<![\p{L}\p{M}\p{N}])(?:cod|cash on delivery|ক্যাশ অন ডেলিভারি|कैश ऑन डिलीवरी)(?![\p{L}\p{M}\p{N}])/iu],
  ['payment', /(?<![\p{L}\p{M}\p{N}])(?:online\s+payments?|payments?|checkout|পেমেন্ট|চেকআউট|पेमेंट|चेकआउट)(?![\p{L}\p{M}\p{N}])/iu],
  ['login', /(?<![\p{L}\p{M}\p{N}])(?:log ?ins?|accounts?|sign[- ]?in|auth(?:entication)?|লগইন|লগ\s*ইন|অ্যাকাউন্ট|लॉगिन|लॉग\s*इन|अकाउंट)(?![\p{L}\p{M}\p{N}])/iu],
  ['blog', /(?<![\p{L}\p{M}\p{N}])(?:blogs?|ব্লগ|ब्लॉग)(?![\p{L}\p{M}\p{N}])/iu],
  ['form', /(?<![\p{L}\p{M}\p{N}])(?:forms?|ফর্ম|फॉर्म)(?![\p{L}\p{M}\p{N}])/iu],
  ['admin', /(?<![\p{L}\p{M}\p{N}])(?:admins?|dashboards?|cms|অ্যাডমিন|ড্যাশবোর্ড|एडमिन|ऐडमिन|डैशबोर्ड)(?![\p{L}\p{M}\p{N}])/iu],
  ['dark_mode', /(?<![\p{L}\p{M}\p{N}])(?:dark\s*(?:mode|theme)|ডার্ক\s*মোড|डार्क\s*मोड)(?![\p{L}\p{M}\p{N}])/iu],
  ['tickets', /(?<![\p{L}\p{M}\p{N}])(?:tickets?|passes|টিকিট|टिकट)(?![\p{L}\p{M}\p{N}])/iu],
  ['chat', /(?<![\p{L}\p{M}\p{N}])(?:chat ?bots?|chat|চ্যাটবট|চ্যাট|चैटबॉट|चैट)(?![\p{L}\p{M}\p{N}])/iu],
  ['api', /(?<![\p{L}\p{M}\p{N}])(?:api|webhooks?|rest|graphql)(?![\p{L}\p{M}\p{N}])/iu],
  ['shopify', /(?<![\p{L}\p{M}\p{N}])(?:shopify|শপিফাই|शॉपिफाई)(?![\p{L}\p{M}\p{N}])/iu],
  ['wordpress', /(?<![\p{L}\p{M}\p{N}])(?:wordpress|woocommerce|ওয়ার্ডপ্রেস|वर्डप्रेस)(?![\p{L}\p{M}\p{N}])/iu],
  ['razorpay', /(?<![\p{L}\p{M}\p{N}])(?:razorpay|stripe|paypal|upi|ইউপিআই|রেজরপে|স্ট্রাইপ|यूपीआई|रेज़रपे|स्ट्राइप)(?![\p{L}\p{M}\p{N}])/iu],
  ['sms', /(?<![\p{L}\p{M}\p{N}])(?:sms|এসএমএস|एसएमएस)(?![\p{L}\p{M}\p{N}])/iu],
  ['slack', /(?<![\p{L}\p{M}\p{N}])(?:slack|aws|vercel|docker|firebase|supabase|figma|seo|analytics|database|ডাটাবেস|ডাটাবেজ|डेटाबेस)(?![\p{L}\p{M}\p{N}])/iu],
  ['order', /(?<![\p{L}\p{M}\p{N}])(?:orders?|ordering|cart|অর্ডার(?:িং)?|কার্ট|ऑर्डर(?:िंग)?|कार्ट)(?![\p{L}\p{M}\p{N}])/iu],
];

function extractConceptSet(text: string): Set<string> {
  const nfc = normalizeUnicodeAndDigits(text);
  const out = new Set<string>();
  for (const [id, re] of ENTITY_CONCEPT_GROUPS) {
    if (re.test(nfc)) out.add(id);
  }
  return out;
}

const FALLBACK_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'your', 'our', 'are', 'was', 'were',
  'have', 'has', 'had', 'will', 'would', 'should', 'could', 'can', 'must', 'need', 'needs', 'needed',
  'want', 'wants', 'wanted', 'like', 'able', 'make', 'build', 'create', 'use', 'using', 'via',
  'project', 'client', 'user', 'users', 'people', 'customers',
]);

function stemTokens(text: string): Set<string> {
  const words = normalizeUnicodeAndDigits(text)
    .toLowerCase()
    .match(/[\p{L}\p{M}\p{N}]{3,}/gu) ?? [];
  const out = new Set<string>();
  for (const w of words) {
    if (FALLBACK_STOPWORDS.has(w)) continue;
    const stem = w.length > 4 && w.endsWith('ing')
      ? w.slice(0, -3)
      : w.length > 3 && w.endsWith('s') && !w.endsWith('ss')
        ? w.slice(0, -1)
        : w;
    out.add(stem);
  }
  return out;
}

export interface EvaluateSupportOptions {
  semantic?: SemanticJudgeResult;
  sourceLocation?: string;
  polarityMismatchReason?: string | null;
  detailReason?: string | null;
}

/**
 * Meaning-delta claim evaluator combining optional Layer 1 semantic output
 * with mandatory Layer 2 deterministic guards (which can only demote, never promote).
 */
export function evaluateClaimSupport(
  claim: string,
  quote: string,
  options: EvaluateSupportOptions = {},
): SupportRecord {
  const nQuote = normalizeUnicodeAndDigits(quote);
  const nClaim = normalizeUnicodeAndDigits(claim);
  const semantic = options.semantic;
  const verifierUsed: 'gemini' | 'rules' | 'both' = semantic ? 'both' : 'rules';

  const failedInvariants: string[] = [];
  const reasons: string[] = [];
  let status: SupportStatus = 'supported';
  let modification: string | undefined;

  // Semantic Layer 1 initial verdict (can only restrict, never override Layer 2 vetoes)
  if (semantic) {
    if (semantic.verdict === 'contradicted') {
      failedInvariants.push('polarity');
      status = 'contradicted';
      reasons.push(semantic.reason || 'Semantic verifier detected a contradiction.');
    } else if (semantic.verdict === 'not_entailed') {
      failedInvariants.push('semantic_not_entailed');
      status = 'unverified';
      reasons.push(semantic.reason || 'Semantic verifier found unsupported meaning.');
    } else if (semantic.verdict === 'partially_entailed') {
      status = 'supported_with_caveat';
      if (semantic.reason) reasons.push(semantic.reason);
    }
  }

  // Layer 2.1: Polarity / Negation guard
  const quoteNeg = LEXICON.negationPhrase.test(nQuote) || LEXICON.negationWord.test(nQuote);
  const claimNeg = LEXICON.negationPhrase.test(nClaim) || LEXICON.negationWord.test(nClaim);
  const semanticPolFlip =
    semantic?.quoteSlots?.polarity &&
    semantic?.claimSlots?.polarity &&
    semantic.quoteSlots.polarity !== semantic.claimSlots.polarity;

  if (options.polarityMismatchReason || semanticPolFlip || (quoteNeg !== claimNeg && !options.polarityMismatchReason && !semantic)) {
    // Note: multi-clause quotes ("no blog, need login" -> "need login") pass when options.polarityMismatchReason === null
    const multiClauseSafe = options.polarityMismatchReason === null && quoteNeg !== claimNeg;
    if (options.polarityMismatchReason || semanticPolFlip || !multiClauseSafe) {
      if (!failedInvariants.includes('polarity')) failedInvariants.push('polarity');
      status = 'contradicted';
      reasons.push(
        options.polarityMismatchReason ?? 'The claim reverses or drops a negation from the client’s words.',
      );
    }
  }

  // Layer 2.2: Certainty & Modality guard (tentative/future/estimate -> firm, or permissive -> mandatory "must")
  const quoteSoft =
    LEXICON.tentative.test(nQuote) ||
    LEXICON.deferral.test(nQuote) ||
    LEXICON.estimate.test(nQuote) ||
    /\b(?:might|may\s+be|should\s+be\s+able)\b/i.test(nQuote);
  const claimFirm = LEXICON.firmModality.test(nClaim);
  const claimKeepsSoft =
    LEXICON.tentative.test(nClaim) || LEXICON.deferral.test(nClaim) || LEXICON.estimate.test(nClaim);
  const semanticStrengthened =
    semantic?.quoteSlots?.modality &&
    semantic.quoteSlots.modality !== 'firm' &&
    semantic?.claimSlots?.modality === 'firm';

  if (semanticStrengthened || (quoteSoft && (claimFirm || !claimKeepsSoft))) {
    // Preserve permissive equivalence only when both are permissive ("should be able" -> "should be able")
    const bothPermissive = /\bshould\s+be\s+able\b/i.test(nQuote) && /\bshould\s+be\s+able\b/i.test(nClaim);
    if (!bothPermissive) {
      failedInvariants.push('certainty_modality');
      if (status !== 'contradicted') status = 'unverified';
      reasons.push('The claim strengthens tentative, approximate, or permissive wording into a firm requirement.');
    }
  }

  // Layer 2.3: Actor & Responsibility swap guard
  const quoteActors = extractActorRoles(nQuote);
  const claimActors = extractActorRoles(nClaim);
  for (const role of claimActors) {
    if (!quoteActors.has(role) && quoteActors.size > 0) {
      failedInvariants.push('actor_responsibility');
      if (status !== 'contradicted') status = 'unverified';
      reasons.push(`The claim shifts the actor/responsibility to "${role}", which differs from the quote.`);
      break;
    }
  }
  if (
    semantic?.quoteSlots?.actor &&
    semantic?.claimSlots?.actor &&
    !failedInvariants.includes('actor_responsibility')
  ) {
    const qa = semantic.quoteSlots.actor.toLowerCase();
    const ca = semantic.claimSlots.actor.toLowerCase();
    if ((qa.includes('user') || qa.includes('people') || qa.includes('customer')) && ca.includes('admin')) {
      failedInvariants.push('actor_responsibility');
      if (status !== 'contradicted') status = 'unverified';
      reasons.push('The claim swaps the user role to admin.');
    }
  }

  // Layer 2.4: Numbers, Currency, and Dates guard (cross-script & unit-normalised: 20k === 20,000 === 20 hazar)
  const quoteNums = new Set(extractNormalizedNumbers(nQuote));
  const claimNums = extractNormalizedNumbers(nClaim);
  for (const num of claimNums) {
    if (!quoteNums.has(num)) {
      failedInvariants.push('numbers_currency_dates');
      if (status !== 'contradicted') status = 'unverified';
      reasons.push(options.detailReason ?? `The claim mentions the number ${num}, which the client's words do not.`);
      break;
    }
  }
  const quoteCurrs = extractCurrencies(nQuote);
  const claimCurrs = extractCurrencies(nClaim);
  for (const c of claimCurrs) {
    if (quoteCurrs.size > 0 && !quoteCurrs.has(c)) {
      failedInvariants.push('numbers_currency_dates');
      if (status !== 'contradicted') status = 'unverified';
      reasons.push(`The claim uses currency ${c}, which differs from the quote.`);
      break;
    }
  }
  for (const [unitName, re] of TIME_UNIT_MONTH_PATTERNS) {
    if (re.test(nClaim) && !re.test(nQuote)) {
      failedInvariants.push('numbers_currency_dates');
      if (status !== 'contradicted') status = 'unverified';
      reasons.push(`The claim introduces timing/event "${unitName}", which the client's words do not state.`);
      break;
    }
  }

  // Layer 2.5: Scope & Quantifier guard ("only/all/every" or narrowing mobile -> iOS)
  const claimScopes = new Set(
    Array.from(nClaim.matchAll(EXCLUSIVE_SCOPE_RE), (m) => m[1].toLowerCase()),
  );
  const quoteScopes = new Set(
    Array.from(nQuote.matchAll(EXCLUSIVE_SCOPE_RE), (m) => m[1].toLowerCase()),
  );
  for (const s of claimScopes) {
    if (!quoteScopes.has(s)) {
      failedInvariants.push('scope_quantifiers');
      if (status !== 'contradicted') status = 'unverified';
      reasons.push(`The claim introduces scope quantifier "${s}" that is absent from the quote.`);
      break;
    }
  }
  if (GENERAL_MOBILE_RE.test(nQuote) && !SPECIFIC_MOBILE_OS_RE.test(nQuote) && SPECIFIC_MOBILE_OS_RE.test(nClaim)) {
    failedInvariants.push('scope_quantifiers');
    if (status !== 'contradicted') status = 'unverified';
    reasons.push('The claim narrows general mobile wording to a specific OS platform.');
  }

  // Layer 2.6: Unsupported Entities / Tools / Features guard
  if (options.detailReason && /mentions "/.test(options.detailReason)) {
    failedInvariants.push('unsupported_entities');
    if (status !== 'contradicted') status = 'unverified';
    reasons.push(options.detailReason);
  }
  const quoteConcepts = extractConceptSet(nQuote);
  const claimConcepts = extractConceptSet(nClaim);
  for (const concept of claimConcepts) {
    if (!quoteConcepts.has(concept)) {
      // Allow "mobile_phone" <-> "website" equivalence? No, only identical canonical concept!
      failedInvariants.push('unsupported_entities');
      if (status !== 'contradicted') status = 'unverified';
      reasons.push(`The claim introduces entity "${concept}", which the quote does not contain.`);
      break;
    }
  }

  // Layer 2.7: Weak lexical signal in rules-only fallback ONLY (never overrides semantic 'entailed')
  if (!semantic && failedInvariants.length === 0) {
    const qStems = stemTokens(nQuote);
    const cStems = stemTokens(nClaim);
    let sharedSignal = false;
    for (const s of cStems) {
      if (qStems.has(s)) {
        sharedSignal = true;
        break;
      }
    }
    if (!sharedSignal) {
      for (const concept of claimConcepts) {
        if (quoteConcepts.has(concept)) {
          sharedSignal = true;
          break;
        }
      }
    }
    if (!sharedSignal && claimNums.some((n) => quoteNums.has(n))) {
      sharedSignal = true;
    }
    if (!sharedSignal) {
      // No shared concepts or words without semantic verification -> cannot auto-confirm unsupported rewrite
      failedInvariants.push('weak_lexical_support');
      status = 'unverified';
      reasons.push('Offline verifier could not establish shared wording or concepts with the quote.');
    }
  }

  if (status === 'unverified' || status === 'contradicted') {
    modification = 'demoted_to_unclear';
  }

  return {
    quote,
    sourceLocation: options.sourceLocation,
    aiInterpretation: claim,
    finalText: claim,
    status,
    verifierUsed,
    failedInvariants: [...new Set(failedInvariants)],
    modification,
    reason: reasons[0] ?? 'Claim verified against the client’s words.',
    ...(semantic?.quoteSlots ? { quoteSlots: semantic.quoteSlots } : {}),
    ...(semantic?.claimSlots ? { claimSlots: semantic.claimSlots } : {}),
  };
}
