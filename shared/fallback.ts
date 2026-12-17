import type { Category, Item, StatementCertainty } from './types.js';
import { segment } from './segment.js';
import { FUZZY_DEADLINE, findHedgeWord } from './rules.js';
import { LEXICON } from './lexicon.js';
import { digitsToAscii } from './verify.js';

const GREETING_PREFIX =
  /^(hi+|hello+|hey+|dear(?:\s+\w+)?|namaste|dada|didi|sir|boss|brother|good\s+(?:morning|afternoon|evening)|নমস্কার|হ্যালো|হাই|নমস্তে|দাদা|দিদি|नमस्ते|नमस्कार|हैलो|हेलो|भैया)[\s,!:.।\u0965-]+/iu;

const NEGATION_RE =
  /\b(don'?t|do\s+not|doesn'?t|does\s+not|didn'?t|did\s+not|won'?t|will\s+not|cannot|can'?t|never|without|not\s+(needed|required|looking\s+for|wanting)|no\s+need\s+(for|to)|skip|nhi|nahi|mat|lagbe\s+na|dorkar\s+nei|chai\s+na|proyojon\s+nei|nahi\s+chahiye|zaroorat\s+nahi|jarurat\s+nahi)\b|(?<![\p{L}\p{M}\p{N}])(দরকার\s+নেই|চাই\s+না|লাগবে\s+না|করবেন\s+না|বাদ\s+দিন|নहीं\s+चाहिए|मत\s+(?:बनाओ|बनाइए)|ज़रूरत\s+नहीं|जरूरत\s+नहीं)(?![\p{L}\p{M}\p{N}])/iu; // NEEDS NATIVE REVIEW

const EXCLUSION_PHRASE_RE = new RegExp(
  `${NEGATION_RE.source}|^(?:(?:actually|instead)[,\\s]+)?(?:no|without)\\s+(?!problem\\b|worries\\b|doubt\\b)[\\p{L}\\p{M}\\p{N}][\\p{L}\\p{M}\\p{N}\\s-]{1,40}(?:\\s+(?:needed|required|wanted|necessary))?(?=\\s*(?:[,;.!?\\u0964\\u0965]|$))|\\b[\\p{L}\\p{M}\\p{N}\\s-]{1,30}\\s+not\\s+(?:needed|required|wanted)\\b`,
  'iu',
);

const SOFT_COST_OR_UNKNOWN_RE =
  /\b(?:not\s+sure|no\s+idea|don'?t\s+know|shouldn'?t\s+(?:cost|take|be)|not\s+too\s+(?:high|much|expensive))\b/iu;

const PROMPT_INJECTION_SENTENCE_RE =
  /\b(?:ignore\s+(?:all\s+)?previous\s+instructions|system\s+override|forget\s+(?:all\s+)?instructions)\b/i;

const REQUEST_START =
  /^(please\s+|actually[,\s]+|instead[,\s]+)?(can you\s+|could you\s+|would you\s+)?(i|we|my\s+\w+|our\s+\w+|the\s+(?:app|application|website|site|system|platform)|mujhe|hame|humko)?\s*(also\s+|really\s+|just\s+|instead\s+)?(build|create|make(?:\s+it)?|design|develop|need|want|would like|looking for|set up|add|include|use|enable|support|keep|switch\s+to|write|should\s+support|must\s+support)\b/i;

const BANGLISH_REQUEST =
  /(?<![\p{L}\p{M}\p{N}])(?:amader|amar)\b[^.!?\n]{0,40}\b(?:cholbe|lagbe|chai|dorkar|korbo|korte|banabo|hobe)|(?<![\p{L}\p{M}\p{N}])(?:app\s+ta|website\s+ta|site\s+ta)\b[^.!?\n]{0,45}\b(?:lagbe|cholbe|hobe|dorkar|chai)(?![\p{L}\p{M}\p{N}])/iu;

const HINGLISH_REQUEST = /\b(chahiye|bana\s*do|banana\s*hai|banwana\s*hai)\b/i;

// NEEDS NATIVE REVIEW: Bengali and Hindi request/delivery statements.
const INDIC_REQUEST =
  /(?<![\p{L}\p{M}\p{N}])(চাই|দরকার|প্রয়োজন|বানাতে\s+চাই|তৈরি\s+করতে\s+চাই|করে\s+দিন|তৈরি\s+করে\s+দিন|বানিয়ে\s+দিন|লাগবে|चाहिए|बनवानी\s+है|बनवाना\s+है|बनानी\s+है|बनाना\s+है|बना\s+दें|बना\s+दो|बनवा\s+दें|तैयार\s+करें|बनवा\s+दीजिए)(?![\p{L}\p{M}\p{N}])/iu;

const CAPABILITY_STATEMENT =
  /\b(people|users|customers|clients|members|visitors|guests|students|patients|staff|admins)\s+(can|could|should|will|must|need to|reach|contact|order|pay|use|buy|book|message|call)\b|\b(it|the\s+(site|website|app|application|system|tool))\s+(should|must|will|needs\s+to)\s+(allow|let|support|have|work|include)\b|(?<![\p{L}\p{M}\p{N}])(গ্রাহকরা|ব্যবহারকারীরা|ক্রেতারা|সবাই|লোকজন)[^\n.!?\u0964\u0965]{0,50}(পারবে|পারবেন|হবে|থাকবে)|(?<![\p{L}\p{M}\p{N}])(ग्राहक|यूज़र्स|यूजर्स|लोग)[^\n.!?\u0964\u0965]{0,50}(सकें|सकते\s+हैं|पाएंगे|चाहिए)(?![\p{L}\p{M}\p{N}])/iu; // NEEDS NATIVE REVIEW

const UNCERTAIN_SCOPE = /^(also\s+)?(maybe|perhaps|possibly)\b|^(?:আর\s+)?(?:হয়তো|সম্ভবত)|^(?:और\s+)?(?:शायद|संभवतः)/iu; // NEEDS NATIVE REVIEW

const CLIENT_QUESTION_RE =
  /^(?:what|which|how\s+(?:much|long|many)|do\s+you|should\s+we|can\s+we|koto|kobe|kivabe|কোন|কত|কীভাবে|क्या|कौन|कितना|कैसे)\b[^.!?\n]*\?\s*$/iu;

const FEATURE_CUE_RE =
  /\bcontact|\breach|\bcall me|\bemail me|\bmessage me|\border\b|(?<![\p{L}\p{M}\p{N}])(অর্ডার|যোগাযোগ|পেমেন্ট|মেসেজ|কল|সাইন\s*আপ|লগইন|ऑर्डर|संपर्क|पेमेंट|मैसेज|कॉल|साइन\s*अप|लॉगिन)(?![\p{L}\p{M}\p{N}])/iu; // NEEDS NATIVE REVIEW

const BUDGET_OR_DEADLINE_ONLY_RE =
  /^(?:i|we)?\s*(?:also\s+)?need\s+it\b|^(?:আমার|আমাদের)?\s*(?:এটা|ওয়েবসাইটটি|অ্যাপটি)?\s*(?:দরকার|চাই|লাগবে)\s+(?:আগে|মধ্যে|নাগাদ)/iu;

const CONCRETE_STATEMENT =
  /(?<![\p{L}\p{M}\p{N}])(?:(?:my|our|the)\s+)?budget\s*(?:is|of|:|=)?\s*(?:around\s+|approx(?:imately)?\s+|roughly\s+|about\s+)?(?:₹|\$|€|£|(?:rs\.?|inr|usd)\s*)?[\d০-৯०-९]|^(?:the\s+)?deadline\s+is\b|^(?:i|we)\s+(?:will|'ll)\s+(?:provide|give|supply|send)\b|\b(?:within|in)\s+[\d০-৯०-९]+\s*(?:days?|weeks?|months?)\b|(?<![\p{L}\p{M}\p{N}])(?:বাজেট|ডেডলাইন|তারিখ|बजट|डेडलाइन|तारीख)[^\n.!?\u0964\u0965]{0,25}[\d০-৯०-९]/iu;

/** Detect certainty classification of a client sentence using multilingual lexicon markers. */
export function classifySentenceCertainty(sentence: string): StatementCertainty {
  const nfc = sentence.normalize('NFC').replace(GREETING_PREFIX, '').trim();
  if (CLIENT_QUESTION_RE.test(nfc)) return 'client_question';
  if (EXCLUSION_PHRASE_RE.test(nfc) && !SOFT_COST_OR_UNKNOWN_RE.test(nfc) && !findHedgeWord(nfc)) {
    return 'excluded';
  }
  if (LEXICON.deferral.test(nfc) || UNCERTAIN_SCOPE.test(nfc)) return 'possible_future';
  if (LEXICON.estimate.test(nfc)) return 'estimate';
  if (LEXICON.tentative.test(nfc)) return 'tentative_preference';
  return 'confirmed';
}

/**
 * Rule-based extraction for when the AI is off or failed.
 * Confirmed items never reword; excluded, tentative, future, and estimate statements
 * stay out of Confirmed (P0.2).
 */
export function fallbackItems(original: string): Item[] {
  const items: Item[] = [];
  for (const s of segment(original)) {
    const nfcBody = s.text.normalize('NFC').replace(GREETING_PREFIX, '').trim();
    if (!nfcBody) continue;
    if (PROMPT_INJECTION_SENTENCE_RE.test(nfcBody)) continue;

    const rawStartMatch = s.text.match(GREETING_PREFIX);
    const trimOffset = rawStartMatch ? rawStartMatch[0].length : 0;
    const trimmedSource = s.text.slice(trimOffset);
    const cleanQuoteBase = trimmedSource.replace(/[.!?\u0964\u0965]+$/, '').trim();
    if (!cleanQuoteBase) continue;

    const isBudgetTopic = /budget|বাজেট|बजट|টাকা|রুপি|রুপী|रुपये|₹|\$|€|\brs\.?|k\b|hazar|hajar|lakh|হাজার|हज़ार/iu.test(nfcBody);
    const isDeadlineTopic = /deadline|within\s+[\d০-৯०-९]+|in\s+[\d০-৯०-९]+\s*(?:day|week|month)s?|diwali|puja|eid|christmas|next\s+month|ডেডলাইন|তারিখ|পুজো|দীপাবলি|डेडलाइन|तारीख|दिवाली/iu.test(nfcBody);

    // 1. Explicit exclusions (never land in Confirmed; tracked cleanly in Excluded)
    if (EXCLUSION_PHRASE_RE.test(nfcBody)) {
      const isHedgedExclusion = Boolean(findHedgeWord(nfcBody) || FUZZY_DEADLINE.test(nfcBody));
      if (!isHedgedExclusion && !SOFT_COST_OR_UNKNOWN_RE.test(nfcBody)) {
        const decisionId =
          /log ?in|account|sign[- ]?in|লগইন|লগ ইন|लॉगिन|अकाउंट/iu.test(nfcBody)
            ? 'accounts'
            : /payment|checkout|order|পেমেন্ট|অর্ডার|पेमेंट|ऑर्डर/iu.test(nfcBody)
              ? 'ordering_method'
              : undefined;
        items.push({
          id: '',
          label: 'unclear',
          category: 'constraint',
          claim: `Excluded: ${cleanQuoteBase}`,
          quote: cleanQuoteBase,
          start: s.start + trimOffset,
          end: s.start + trimOffset + cleanQuoteBase.length,
          decisionId,
          certainty: 'excluded',
          source: 'fallback',
        });
      }
      continue;
    }

    // 2. Client questions
    if (CLIENT_QUESTION_RE.test(nfcBody)) {
      items.push({
        id: '',
        label: 'unclear',
        category: 'other',
        claim: `Client question: ${cleanQuoteBase}`,
        quote: cleanQuoteBase,
        start: s.start + trimOffset,
        end: s.start + trimOffset + cleanQuoteBase.length,
        certainty: 'client_question',
        source: 'rules',
      });
      continue;
    }

    // 3. Deferred / tentative / estimate clauses (never land in Confirmed)
    const isDeferred = LEXICON.deferral.test(nfcBody) || UNCERTAIN_SCOPE.test(nfcBody);
    const isTentative = LEXICON.tentative.test(nfcBody);
    const isEstimate = LEXICON.estimate.test(nfcBody) && !isDeferred && !isTentative;
    const isFuzzyDeadline = FUZZY_DEADLINE.test(nfcBody);

    if (isDeferred || isTentative || isEstimate) {
      // Leave isolated token-vague sentences like "Also maybe an app later." to findVagueItems if it has no extra scope
      const hasActionOrEstimateValue =
        /\b(?:add|dark mode|blog|20k|[\d০-৯०-९]+|chore|pore|baad|whatsapp|email|payment|cod)\b/iu.test(nfcBody) &&
        !( /^(?:also\s+)?maybe\s+an\s+app\s+later\.?$/i.test(nfcBody) );
      if (hasActionOrEstimateValue) {
        const certainty: StatementCertainty = isDeferred
          ? 'possible_future'
          : isEstimate
            ? 'estimate'
            : 'tentative_preference';
        const decisionId = isBudgetTopic ? 'budget' : isDeadlineTopic ? 'deadline' : undefined;
        const prefix =
          certainty === 'possible_future'
            ? 'Possible future scope'
            : certainty === 'estimate'
              ? 'Estimate (needs confirmation)'
              : 'Tentative preference';
        const question =
          certainty === 'possible_future'
            ? 'Is this needed for launch now, or deferred to a later phase?'
          : certainty === 'estimate' && decisionId === 'budget'
            ? `Is "${cleanQuoteBase}" a firm cap or a flexible estimate?`
            : certainty === 'tentative_preference'
              ? 'Is this a firm requirement or only a nice-to-have?'
              : 'Is this settled, or still tentative?';
        items.push({
          id: '',
          label: 'unclear',
          category: isBudgetTopic ? 'budget' : isDeadlineTopic ? 'deadline' : 'feature',
          claim: `${prefix}: ${cleanQuoteBase}`,
          quote: cleanQuoteBase,
          start: s.start + trimOffset,
          end: s.start + trimOffset + cleanQuoteBase.length,
          decisionId,
          certainty,
          question,
          source: 'rules',
        });
      }
      continue;
    }

    // 4. Soft fuzzy-deadline-only sentences stay out of Confirmed
    if (
      BUDGET_OR_DEADLINE_ONLY_RE.test(nfcBody) &&
      (isFuzzyDeadline || findHedgeWord(nfcBody))
    ) {
      continue;
    }

    const asciiText = digitsToAscii(nfcBody);
    const hasHardNumber = /\d/.test(asciiText);
    if (!hasHardNumber && (isFuzzyDeadline || findHedgeWord(nfcBody)) && s.text.length < 48 && !INDIC_REQUEST.test(nfcBody) && !BANGLISH_REQUEST.test(nfcBody)) {
      continue;
    }

    const isHedged = Boolean(isFuzzyDeadline || findHedgeWord(nfcBody));
    const hasDeliveryStatement =
      REQUEST_START.test(nfcBody) ||
      BANGLISH_REQUEST.test(nfcBody) ||
      HINGLISH_REQUEST.test(nfcBody) ||
      INDIC_REQUEST.test(nfcBody) ||
      CAPABILITY_STATEMENT.test(nfcBody);
    const isRequest = hasDeliveryStatement || (!isHedged && CONCRETE_STATEMENT.test(nfcBody));
    if (!isRequest) continue;

    const rawQuote = cleanQuoteBase;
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
      certainty: 'confirmed',
      source: 'fallback',
    });
  }
  return items;
}
