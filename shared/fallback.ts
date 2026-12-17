import type { Category, Item } from './types.js';
import { segment } from './segment.js';
import { FUZZY_DEADLINE, findHedgeWord } from './rules.js';
import { digitsToAscii } from './verify.js';

const GREETING_PREFIX =
  /^(hi+|hello+|hey+|dear(\s+\w+)?|namaste|good\s+(morning|afternoon|evening)|নমস্কার|হ্যালো|হাই|নমস্তে|नमस्ते|नमस्कार|हैलो|हेलो)[\s,!:.।\u0965-]+/iu;

const NEGATION_RE =
  /\b(don'?t|do\s+not|doesn'?t|does\s+not|didn'?t|did\s+not|won'?t|will\s+not|cannot|can'?t|never|without|not\s+(needed|required|looking\s+for|wanting)|no\s+need\s+(for|to)|skip|nhi|nahi|mat)\b|(?<![\p{L}\p{M}\p{N}])(দরকার\s+নেই|চাই\s+না|লাগবে\s+না|করবেন\s+না|বাদ\s+দিন|नहीं\s+चाहिए|मत\s+(?:बनाओ|बनाइए)|ज़रूरत\s+नहीं|जरूरत\s+नहीं)(?![\p{L}\p{M}\p{N}])/iu; // NEEDS NATIVE REVIEW

const EXCLUSION_PHRASE_RE = new RegExp(
  `${NEGATION_RE.source}|^\\s*(?:no|without)\\s+[\\p{L}\\p{M}\\p{N}][\\p{L}\\p{M}\\p{N}\\s-]{1,40}(?:\\s+(?:needed|required|wanted|necessary))?[.!?\\u0964\\u0965]*$|\\b[\\p{L}\\p{M}\\p{N}\\s-]{1,30}\\s+not\\s+(?:needed|required|wanted)\\b`,
  'iu',
);

const SOFT_COST_OR_UNKNOWN_RE =
  /\b(?:not\s+sure|no\s+idea|don'?t\s+know|shouldn'?t\s+(?:cost|take|be)|not\s+too\s+(?:high|much|expensive))\b/iu;

const PROMPT_INJECTION_SENTENCE_RE =
  /\b(?:ignore\s+(?:all\s+)?previous\s+instructions|system\s+override|forget\s+(?:all\s+)?instructions)\b/i;

const REQUEST_START =
  /^(please\s+)?(can you\s+|could you\s+|would you\s+)?(i|we|my\s+\w+|mujhe|hame|humko)?\s*(also\s+|really\s+|just\s+)?(build|create|make|design|develop|need|want|would like|looking for|set up|add|write)\b/i;

const HINGLISH_REQUEST = /\b(chahiye|bana\s*do|banana\s*hai|banwana\s*hai)\b/i;

// NEEDS NATIVE REVIEW: Bengali and Hindi request/delivery statements.
const INDIC_REQUEST =
  /(?<![\p{L}\p{M}\p{N}])(চাই|দরকার|প্রয়োজন|বানাতে\s+চাই|তৈরি\s+করতে\s+চাই|করে\s+দিন|তৈরি\s+করে\s+দিন|বানিয়ে\s+দিন|লাগবে|चाहिए|बनवानी\s+है|बनवाना\s+है|बनानी\s+है|बनाना\s+है|बना\s+दें|बना\s+दो|बनवा\s+दें|तैयार\s+करें|बनवा\s+दीजिए)(?![\p{L}\p{M}\p{N}])/iu;

const CAPABILITY_STATEMENT =
  /\b(people|users|customers|clients|members|visitors|guests|students|patients|staff|admins)\s+(can|could|should|will|must|need to)\b|\b(it|the\s+(site|website|app|system|tool))\s+(should|must|will|needs\s+to)\s+(allow|let|support|have|work|include)\b|(?<![\p{L}\p{M}\p{N}])(গ্রাহকরা|ব্যবহারকারীরা|ক্রেতারা|সবাই|লোকজন)[^\n.!?\u0964\u0965]{0,50}(পারবে|পারবেন|হবে|থাকবে)|(?<![\p{L}\p{M}\p{N}])(ग्राहक|यूज़र्स|यूजर्स|लोग)[^\n.!?\u0964\u0965]{0,50}(सकें|सकते\s+हैं|पाएंगे|चाहिए)(?![\p{L}\p{M}\p{N}])/iu; // NEEDS NATIVE REVIEW

const UNCERTAIN_SCOPE = /^(also\s+)?(maybe|perhaps|possibly)\b|^(?:আর\s+)?(?:হয়তো|সম্ভবত)|^(?:और\s+)?(?:शायद|संभवतः)/iu; // NEEDS NATIVE REVIEW

const FEATURE_CUE_RE =
  /\bcontact|\breach|\bcall me|\bemail me|\bmessage me|\border\b|(?<![\p{L}\p{M}\p{N}])(অর্ডার|যোগাযোগ|পেমেন্ট|মেসেজ|কল|সাইন\s*আপ|লগইন|ऑर्डर|संपर्क|पेमेंट|मैसेज|कॉल|साइन\s*अप|लॉगिन)(?![\p{L}\p{M}\p{N}])/iu; // NEEDS NATIVE REVIEW

const BUDGET_OR_DEADLINE_ONLY_RE =
  /^(?:i|we)?\s*(?:also\s+)?need\s+it\b|^(?:আমার|আমাদের)?\s*(?:এটা|ওয়েবসাইটটি|অ্যাপটি)?\s*(?:দরকার|চাই|লাগবে)\s+(?:আগে|মধ্যে|নাগাদ)/iu;

const CONCRETE_STATEMENT =
  /(?<![\p{L}\p{M}\p{N}])(?:(?:my|our|the)\s+)?budget\s*(?:is|of|:|=)?\s*(?:₹|\$|€|£|(?:rs\.?|inr|usd)\s*)?[\d০-৯०-९]|^(?:the\s+)?deadline\s+is\b|^(?:i|we)\s+(?:will|'ll)\s+(?:provide|give|supply|send)\b|\b(?:within|in)\s+[\d০-৯०-९]+\s*(?:days?|weeks?|months?)\b|(?<![\p{L}\p{M}\p{N}])(?:বাজেট|ডেডলাইন|তারিখ|बजट|डेडलाइन|तारीख)[^\n.!?\u0964\u0965]{0,25}[\d০-৯०-९]/iu;

/**
 * Rule-based Confirmed items for when the AI is off or failed.
 * It never rewrites: the claim IS the client's sentence, so nothing can be invented.
 */
export function fallbackItems(original: string): Item[] {
  const items: Item[] = [];
  for (const s of segment(original)) {
    const nfcBody = s.text.normalize('NFC').replace(GREETING_PREFIX, '').trim();
    if (!nfcBody) continue;
    if (PROMPT_INJECTION_SENTENCE_RE.test(nfcBody)) continue;
    if (UNCERTAIN_SCOPE.test(nfcBody)) continue;

    if (EXCLUSION_PHRASE_RE.test(nfcBody)) {
      const isHedgedExclusion = Boolean(findHedgeWord(nfcBody) || FUZZY_DEADLINE.test(nfcBody));
      if (!isHedgedExclusion && !SOFT_COST_OR_UNKNOWN_RE.test(nfcBody)) {
        const rawStartMatch = s.text.match(GREETING_PREFIX);
        const trimOffset = rawStartMatch ? rawStartMatch[0].length : 0;
        const quote = s.text.slice(trimOffset).replace(/[.!?\u0964\u0965]+$/, '').trim();
        if (quote) {
          items.push({
            id: '',
            label: 'confirmed',
            category: 'constraint',
            claim: `Excluded: ${quote}`,
            quote,
            start: s.start + trimOffset,
            end: s.start + trimOffset + quote.length,
            source: 'fallback',
          });
        }
      }
      continue;
    }

    // A sentence that is purely a soft/fuzzy deadline (e.g. "Need it before Diwali.") is unclear, not confirmed.
    if (
      BUDGET_OR_DEADLINE_ONLY_RE.test(nfcBody) &&
      (FUZZY_DEADLINE.test(nfcBody) || findHedgeWord(nfcBody))
    ) {
      continue;
    }

    // Also skip pure fuzzy-deadline / budget-only hedged sentences in Bengali/Hindi.
    const asciiText = digitsToAscii(nfcBody);
    const hasHardNumber = /\d/.test(asciiText);
    if (!hasHardNumber && (FUZZY_DEADLINE.test(nfcBody) || findHedgeWord(nfcBody)) && s.text.length < 48 && !INDIC_REQUEST.test(nfcBody)) {
      continue;
    }

    const isHedged = Boolean(FUZZY_DEADLINE.test(nfcBody) || findHedgeWord(nfcBody));
    const hasDeliveryStatement =
      REQUEST_START.test(nfcBody) ||
      HINGLISH_REQUEST.test(nfcBody) ||
      INDIC_REQUEST.test(nfcBody) ||
      CAPABILITY_STATEMENT.test(nfcBody);
    const isRequest = hasDeliveryStatement || (!isHedged && CONCRETE_STATEMENT.test(nfcBody));
    if (!isRequest) continue;

    const rawStartMatch = s.text.match(GREETING_PREFIX);
    const trimOffset = rawStartMatch ? rawStartMatch[0].length : 0;
    const trimmedSource = s.text.slice(trimOffset);
    const rawQuote = trimmedSource.replace(/[.!?\u0964\u0965]+$/, '');
    const strippedTail = rawQuote
      .replace(/,\s*(?:maybe|perhaps|possibly|ideally|preferably|around|roughly|hopefully)\b[^,]*$/i, '')
      .trimEnd();
    const quote = strippedTail && findHedgeWord(rawQuote.slice(strippedTail.length)) ? strippedTail : rawQuote;
    const normalizedQuote = quote.normalize('NFC');
    const isTimingOrBudgetOnly = !isHedged && BUDGET_OR_DEADLINE_ONLY_RE.test(nfcBody);
    const category: Category = FEATURE_CUE_RE.test(normalizedQuote)
      ? 'feature'
      : (!hasDeliveryStatement || isTimingOrBudgetOnly) && /budget|বাজেট|बजट|টাকা|রুপি|রুপী|रुपये|₹|\$|€|\brs\.?/iu.test(normalizedQuote)
        ? 'budget'
        : (!hasDeliveryStatement || isTimingOrBudgetOnly) && /deadline|within\s+[\d০-৯०-९]+|in\s+[\d০-৯०-९]+\s*(?:day|week|month)s?|by\s+(?:[\d০-৯०-९]+|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|next\s+week|end\s+of)|ডেডলাইন|তারিখ|डेडलाइन|तारीख/iu.test(normalizedQuote)
          ? 'deadline'
          : 'deliverable';
    items.push({
      id: '',
      label: 'confirmed',
      category,
      claim: quote,
      quote,
      start: s.start + trimOffset,
      end: s.start + trimOffset + quote.length,
      source: 'fallback',
    });
  }
  return items;
}
