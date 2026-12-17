import { detectScriptStats, type OutputLang } from './lang.js';

export type SentenceLang = OutputLang | 'banglish' | 'hinglish' | 'mixed';

export interface UnitScale {
  pattern: RegExp;
  multiplier: number;
}

/**
 * Shared multilingual invariant lexicon (no external dependencies).
 * Covers English, Bengali script, Devanagari script, Banglish, and Hinglish.
 */
export const LEXICON = {
  // Explicit negations / exclusions
  negationWord:
    /(?<![\p{L}\p{M}\p{N}])(?:not|no|never|none|nothing|neither|nor|without|exclude|excluded|excluding|avoid|skip|don'?t|doesn'?t|didn'?t|won'?t|wouldn'?t|can'?t|cannot|couldn'?t|shouldn'?t|needn'?t|isn'?t|aren'?t|nhi|nahi|bina|mat|na|nai|nei|lagbe\s+na|dorkar\s+nei|chai\s+na|proyojon\s+nei|korben\s+na|chhara|bad\s+din|nahi\s+chahiye|zaroorat\s+nahi|jarurat\s+nahi|mat\s+(?:banao|banaiye)|না|নয়|নয়|নেই|নাই|ছাড়া|ছাড়া|বিহীন|বাদ|নहीं|नही|ना|बिना|बगैर|बग़ैर|मत)(?![\p{L}\p{M}\p{N}])/iu,

  negationPhrase:
    /(?<![\p{L}\p{M}\p{N}])(?:no\s+need(?:\s+(?:for|to))?|no\s+longer|do\s+not\s+(?:need|want|require|build|add|include)|lagbe\s+na|dorkar\s+nei|chai\s+na|proyojon\s+nei|nahi\s+chahiye|zaroorat\s+nahi|jarurat\s+nahi|লাগবে\s+না|দরকার\s+নেই|প্রয়োজন\s+নেই|চাই\s+না|করবেন\s+না|থাকবে\s+না|ज़रूरत\s+नहीं|जरूरत\s+नहीं|नहीं\s+चाहिए)(?![\p{L}\p{M}\p{N}])/iu,

  // Tentative preferences / soft wishes (never Confirmed firm requirements)
  tentative:
    /(?<![\p{L}\p{M}\p{N}])(?:if\s+possible|preferably|ideally|nice\s+to\s+have|would\s+be\s+(?:nice|great|good)|try\s+to|optional(?:ly)?|if\s+budget\s+allows|if\s+time\s+permits|hopefully|jodi\s+sombhob\s+hoy|sombhob\s+hole|parle|hole\s+bhalo|agar\s+ho\s+sake|ho\s+sake\s+to|mumin\s+ho\s+to|যদি\s+সম্ভব\s+হয়|সম্ভব\s+হলে|পারলে|হলে\s+ভালো|আশা\s+করি|अगर\s+हो\s+सके|हो\s+सके\s+तो|अगर\s+मुमकिन\s+हो)(?![\p{L}\p{M}\p{N}])/iu,

  // Deferred / possible future items (never Confirmed for v1)
  deferral:
    /(?<![\p{L}\p{M}\p{N}])(?:maybe|perhaps|possibly|later|in\s+(?:the\s+)?future|phase\s*2|next\s+phase|next\s+version|v2|after\s+launch|down\s+the\s+line|eventually|someday|pore|porer\s+phase|porer\s+version|bhobishote|hoyto|hoyto\s+pore|baad\s+mein|baad\s+me|aage\s+chal\s+kar|aage\s+jake|shayed|shayad|পরে|পরের\s+ধাপে|ভবিষ্যতে|হয়তো|সম্ভবত|बाद\s+में|अगले\s+चरण\s+में|भविष्य\s+में|शायद|संभवतः)(?![\p{L}\p{M}\p{N}])/iu,

  // Estimates / approximations (approximate/estimate, not a hard fixed figure)
  estimate:
    /(?<![\p{L}\p{M}\p{N}])(?:should\s+be\s+fine|around|roughly|approx(?:imately)?|about|ballpark|give\s+or\s+take|estimate[sd]?|motamuti|anumanik|pray|kachakachi|chole\s+jabe|hobe\s+hoyto|thik\s+ache|lagbhag|takriban|karib|kareeb|andazan|chalega|theek\s+rahega|আনুমানিক|মোটামুটি|প্রায়|কাছাকাছি|लगभग|तकरीबन|तक़रीबन|करीब|अंदाज़न)(?![\p{L}\p{M}\p{N}])/iu,

  // Strong firm/mandatory modality cues (used to detect modality strengthening)
  firmModality:
    /(?<![\p{L}\p{M}\p{N}])(?:must|required|mandatory|strictly|non-?negotiable|definitely|exact(?:ly)?|fixed|finali[sz]ed|approved|essential|guaranteed|compulsory|lagbei|aboshoy|oboshshoi|pakka|chahiye\s+hi|zaroori|jaruri|অবশ্যই|লাগবেই|নির্দিষ্ট|পাকা|अनिवार्य|ज़रूरी|जरूरी|पक्का|निश्चित)(?![\p{L}\p{M}\p{N}])/iu,

  // Supersession / replacement cues (B1: later overrides earlier)
  supersession:
    /(?<![\p{L}\p{M}\p{N}])(?:actually|instead|rather\s+than|change\s+(?:that|it)\s+to|switch\s+(?:that|it)\s+to|replace\s+(?:it\s+)?with|not\s+that|no\s+longer|drop\s+(?:the\s+)?|asole|ashole|bodle|tar\s+bodle|na\s+kore|badle\s+mein|badle\s+me|ab\s+soch\s+raha|nahi\s+ab|chhod\s+kar|আসলে|বদলে|তার\s+বদলে|অবশেষে|आखिर|असली\s+में|असल\s+में|बदले\s+में|इसके\s+बजाय|अब)(?![\p{L}\p{M}\p{N}])/iu,

  // Additive / extension cues ("only X" -> "also Y")
  extension:
    /(?<![\p{L}\p{M}\p{N}])(?:also|plus|as\s+well|along\s+with|additionally|too|both|ar|ebong|o|sathe|sath\s+mein|sath\s+me|bhi|aur|dutotei|dono|দুটোতেই|আর|এবং|সাথে|ও|दोनों|भी|और|साथ\s+में)(?![\p{L}\p{M}\p{N}])/iu,

  // Romanized Banglish and Hinglish vocabulary cues for sentence language classification
  banglishCue:
    /(?<![\p{L}\p{M}\p{N}])(?:amader|amar|apni|dada|didi|lagbe|cholbe|korte|korbo|hobe|parbe|bodle|asole|ashole|dutotei|motamuti|anumanik|pore|sombhob|hoyto|bhalo|taka|chhara|nai|nei|bangla)(?![\p{L}\p{M}\p{N}])/iu,

  hinglishCue:
    /(?<![\p{L}\p{M}\p{N}])(?:mujhe|hamara|hamare|humko|chahiye|banwana|banana|bana|hona|honi|hoga|nahi|nhi|bina|jaldi|sasta|aasan|mein|baad|aage|abhi|dono|sir|ji|rupay|rupaye|hazar|lakh|kuch|karna|sakein|sakenge)(?![\p{L}\p{M}\p{N}])/iu,
} as const;

export const UNIT_SCALES: UnitScale[] = [
  { pattern: /^(?:k)$/i, multiplier: 1_000 },
  { pattern: /^(?:thousand|thousands|hazar|hajar|hajaar|হাজার|हज़ार|हजार)$/iu, multiplier: 1_000 },
  { pattern: /^(?:lakh|lakhs|lac|lacs|লাখ|লক্ষ|लाख)$/iu, multiplier: 100_000 },
  { pattern: /^(?:crore|crores|cr|কোটি|करोड़)$/iu, multiplier: 10_000_000 },
];

/** Convert Bengali (`০-৯`) and Devanagari (`०-९`) digits to ASCII `0-9` on NFC text. */
export function normalizeUnicodeAndDigits(input: string): string {
  return input
    .normalize('NFC')
    .replace(/[\u09E6-\u09EF]/g, (d) => String(d.charCodeAt(0) - 0x09e6))
    .replace(/[\u0966-\u096F]/g, (d) => String(d.charCodeAt(0) - 0x0966));
}

/** Detect sentence language across English, Bengali, Hindi, Banglish, Hinglish, and mixed. */
export function detectSentenceLanguage(sentence: string): SentenceLang {
  const stats = detectScriptStats(sentence.normalize('NFC'));
  const hasBanglish = LEXICON.banglishCue.test(sentence);
  const hasHinglish = LEXICON.hinglishCue.test(sentence);

  if (stats.counts.bn > 0 && stats.counts.hi === 0 && stats.counts.en < 4) return 'bn';
  if (stats.counts.hi > 0 && stats.counts.bn === 0 && stats.counts.en < 4) return 'hi';
  if (stats.lang === 'mixed') return 'mixed';
  if (stats.dominant === 'bn') return 'bn';
  if (stats.dominant === 'hi') return 'hi';
  if (hasBanglish && !hasHinglish) return 'banglish';
  if (hasHinglish && !hasBanglish) return 'hinglish';
  if (hasBanglish && hasHinglish) return 'mixed';
  return 'en';
}

const TOKEN_NUM_UNIT_RE =
  /(?<![\p{L}\p{M}\p{N}])(\d+(?:,\d{2,3})*(?:\.\d+)?)\s*(?:(k)(?![\p{L}\p{M}\p{N}])|(thousand|thousands|hazar|hajar|hajaar|lakh|lakhs|lac|lacs|crore|crores|cr|হাজার|লাখ|লক্ষ|কোটি|हज़ार|हजार|लाख|करोड़))?/giu;

/**
 * Extract normalized numeric values so cross-notation values compare equal:
 * e.g. "20k" === "20,000" === "₹20000" === "২০ হাজার" === "20 hazar" === 20000.
 */
export function extractNormalizedNumbers(text: string): number[] {
  const clean = normalizeUnicodeAndDigits(text);
  const values: number[] = [];
  for (const m of clean.matchAll(TOKEN_NUM_UNIT_RE)) {
    const rawNum = Number.parseFloat(m[1].replace(/,/g, ''));
    if (!Number.isFinite(rawNum)) continue;
    const unitRaw = (m[2] ?? m[3] ?? '').trim();
    const scale = unitRaw ? UNIT_SCALES.find((u) => u.pattern.test(unitRaw))?.multiplier ?? 1 : 1;
    values.push(Math.round(rawNum * scale * 100) / 100);
  }
  return [...new Set(values)];
}

/** Normalized currency families for cross-script/symbol matching. */
export type CurrencyFamily = 'INR' | 'USD' | 'EUR' | 'GBP';

export function extractCurrencies(text: string): Set<CurrencyFamily> {
  const nfc = normalizeUnicodeAndDigits(text);
  const out = new Set<CurrencyFamily>();
  if (/(?:₹|(?<![\p{L}\p{M}\p{N}])(?:rs\.?|inr|rupees?|taka)(?![\p{L}\p{M}\p{N}])|টাকা|রুপি|রুপী|रुपये|रुपए|रुपया)/iu.test(nfc)) {
    out.add('INR');
  }
  if (/(?:\$|(?<![\p{L}\p{M}\p{N}])(?:usd|dollars?)(?![\p{L}\p{M}\p{N}]))/iu.test(nfc)) {
    out.add('USD');
  }
  if (/(?:€|(?<![\p{L}\p{M}\p{N}])(?:eur|euros?)(?![\p{L}\p{M}\p{N}]))/iu.test(nfc)) {
    out.add('EUR');
  }
  if (/(?:£|(?<![\p{L}\p{M}\p{N}])(?:gbp|pounds?)(?![\p{L}\p{M}\p{N}]))/iu.test(nfc)) {
    out.add('GBP');
  }
  return out;
}

/** Canonical concept mapping for actors/roles so swaps ("people" -> "admin") are caught while honest paraphrases ("people" -> "users") pass. */
export type ActorRole = 'end_user' | 'admin' | 'client_owner' | 'developer';

export function extractActorRoles(text: string): Set<ActorRole> {
  const nfc = normalizeUnicodeAndDigits(text);
  const roles = new Set<ActorRole>();
  if (
    /(?<![\p{L}\p{M}\p{N}])(?:people|users?|customers?|visitors?|guests?|buyers?|shoppers?|clients?|patients?|students?|members?|গ্রাহক(?:রা)?|ব্যবহারকারী(?:রা)?|ক্রেতা(?:রা)?|লোকজন|ग्राहक|यूज़र्स|यूजर्स|लोग|कस्टमर)(?![\p{L}\p{M}\p{N}])/iu.test(
      nfc,
    )
  ) {
    roles.add('end_user');
  }
  if (
    /(?<![\p{L}\p{M}\p{N}])(?:admins?|administrators?|staff|moderators?|operators?|managers?|teachers?|instructors?|doctors?|tutors?|অ্যাডমিন|এডমিন|স্টাফ|एडमिन|ऐडमिन|स्टाफ)(?![\p{L}\p{M}\p{N}])/iu.test(
      nfc,
    )
  ) {
    roles.add('admin');
  }
  if (
    /(?<![\p{L}\p{M}\p{N}])(?:i\s+will|we\s+will|i'll|we'll|ami\s+debo|hum\s+denge|client\s+provides?|owner\s+provides?|আমি\s+দেব|আমরা\s+দেব|मैं\s+दूँगा|हम\s+देंगे)(?![\p{L}\p{M}\p{N}])/iu.test(
      nfc,
    )
  ) {
    roles.add('client_owner');
  }
  if (
    /(?<![\p{L}\p{M}\p{N}])(?:you\s+(?:write|build|provide|supply)|developer\s+(?:writes|builds|provides)|apni\s+(?:banaben|likhben)|aap\s+(?:likhenge|banayenge)|আপনি\s+(?:লিখবেন|বানাবেন)|आप\s+(?:लिखें|बनाएँ))(?![\p{L}\p{M}\p{N}])/iu.test(
      nfc,
    )
  ) {
    roles.add('developer');
  }
  return roles;
}
