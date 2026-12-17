import type { Category, Item, ProjectType } from './types.js';
import { findQuote } from './quote.js';
import { LEXICON } from './lexicon.js';

export interface VagueTerm {
  pattern: RegExp;
  decisionId: string | null;
  category: Category;
  question: string;
}

/** Hedge words (excluding bare "maybe", which is only a deadline hedge when near timing words). */
export const HEDGE_WORDS =
  /\b(ideally|preferably|around|roughly|hopefully)\b|(?<![\p{L}\p{M}\p{N}])(?:if\s+possible|nice\s+to\s+have|should\s+be\s+fine|jodi\s+sombhob\s+hoy|parle|motamuti|pore|baad\s+mein|chalega)(?![\p{L}\p{M}\p{N}])/iu;

// NEEDS NATIVE REVIEW: Bengali and Hindi hedge/softener phrases that keep claims Unclear.
export const INDIC_HEDGE_WORDS =
  /(?<![\p{L}\p{M}\p{N}])(আনুমানিক|সম্ভবত|মোটামুটি|প্রায়|হয়তো|যদি\s+সম্ভব\s+হয়|আশা\s+করি|शायद|लगभग|तकरीबन|तक़रीबन|करीब|अगर\s+हो\s+सके|हो\s+सके\s+तो|संभवतः)(?![\p{L}\p{M}\p{N}])/iu;

/** Timing-aware hedge pattern used when verifying or resolving deadlines. */
export const TIMING_MAYBE =
  /\bmaybe\s+(by|before|after|around|in|on|next|this|tomorrow|soon|later|monday|tuesday|wednesday|thursday|friday|saturday|sunday|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d+)\b|\b(by|before|deadline|ready|launch|finish|deliver)[^.!?]{0,25}\bmaybe\b/i;

// NEEDS NATIVE REVIEW: Event/relative deadlines (Latin + Bengali + Hindi) that still need an exact calendar date.
export const FUZZY_DEADLINE =
  /(?<![\p{L}\p{M}\p{N}])(?:(?:before|by|after|around)\s+(?:diwali|christmas|eid|holi|new year|puja|dussehra|thanksgiving|easter)|(?:পুজো|পূজা|দুর্গাপূজা|দীপাবলি|ঈদ|হোলি|নববর্ষ|ক্রিসমাস)(?:র)?\s+(?:আগে|মধ্যে|নাগাদ|পরে)|(?:दिवाली|दीपावली|होली|ईद|दुर्गा\s*पूजा|क्रिसमस|नए\s*साल)\s+(?:से\s+पहले|तक|के\s+आसपास|के\s+बाद))(?![\p{L}\p{M}\p{N}])/iu;

export function findHedgeWord(text: string): string | null {
  const normalized = text.normalize('NFC');
  const m = normalized.match(HEDGE_WORDS) ?? normalized.match(INDIC_HEDGE_WORDS);
  if (m) return m[0];
  if (TIMING_MAYBE.test(normalized)) return 'maybe';
  return null;
}

/** Stage 2. Words with no fixed meaning. Each one becomes an Unclear item plus a question. */
export const VAGUE_TERMS: VagueTerm[] = [
  {
    pattern:
      /\bas soon as possible\b|\basap\b|\burgent(ly)?\b|\bquick(ly)?\b|\bsoon\b|\bfast\b|\bjaldi\b|(?<![\p{L}\p{M}\p{N}])(তাড়াতাড়ি|জলদি|দ্রুত|যত\s+তাড়াতাড়ি\s+সম্ভব|शीघ्र|जल्दी|फौरन|तुरंत|जितनी\s+जल्दी\s+हो\s+सके)(?![\p{L}\p{M}\p{N}])/iu, // NEEDS NATIVE REVIEW
    decisionId: 'deadline',
    category: 'deadline',
    question: 'What exact date does this need to be ready by?',
  },
  {
    pattern: FUZZY_DEADLINE,
    decisionId: 'deadline',
    category: 'deadline',
    question: 'What exact date does this need to be ready by?',
  },
  // NEEDS NATIVE REVIEW: Bengali/Hindi approximate budget phrases before generic hedge fallback.
  {
    pattern:
      /(?<![\p{L}\p{M}\p{N}])(?:(?:বাজেট|খরচ|দাম)[^.!?\n\u0964\u0965]{0,20}(?:আনুমানিক|মোটামুটি|প্রায়)|(?:बजट|खर्च)[^.!?\n\u0964\u0965]{0,20}(?:लगभग|तकरीबन|तक़रीबन|करीब))(?![\p{L}\p{M}\p{N}])/iu,
    decisionId: 'budget',
    category: 'budget',
    question: 'Is that budget range firm or flexible?',
  },
  {
    pattern: HEDGE_WORDS,
    decisionId: 'deadline',
    category: 'deadline',
    question: 'Is this a hard deadline? What exact date?',
  },
  {
    pattern: TIMING_MAYBE,
    decisionId: 'deadline',
    category: 'deadline',
    question: 'Is this a hard deadline? What exact date?',
  },
  {
    pattern: INDIC_HEDGE_WORDS,
    decisionId: null,
    category: 'constraint',
    question: 'Is this firm, or still flexible?',
  },
  {
    pattern: /\bmaybe\b/i,
    decisionId: null,
    category: 'constraint',
    question: 'Is this needed now, or optional for a later phase?',
  },
  {
    pattern:
      /\bmodern\b|\bclean\b|\bminimal(ist)?\b|\bsleek\b|\bprofessional\b|\bnice([- ]looking)?\b|\bbeautiful\b|\bstylish\b|(?<![\p{L}\p{M}\p{N}])(আধুনিক|সুন্দর|আকর্ষণীয়|ভালো\s+দেখতে|নতুন\s+ধরনের|आधुनिक|सुंदर|आकर्षक|बढ़िया\s+दिखने)(?![\p{L}\p{M}\p{N}])/iu, // NEEDS NATIVE REVIEW
    decisionId: 'style',
    category: 'style',
    question: 'Can you share two or three examples (links or screenshots) of the look you mean?',
  },
  {
    pattern:
      /\buser[- ]friendly\b|\beasy( to use)?\b|\beasily\b|\bintuitive\b|\bsimple\b|\bsimply\b|(?<![\p{L}\p{M}\p{N}])(সহজ|সহজে|খুব\s+সহজ|আসান|आसान|सरल|आसानी\s+से)(?![\p{L}\p{M}\p{N}])/iu, // NEEDS NATIVE REVIEW
    decisionId: null,
    category: 'constraint',
    question: 'What should a first-time user be able to do, and in how many steps?',
  },
  {
    pattern:
      /\bhigh[- ]quality\b|\bbest\b|\bgood\b|\bgreat\b|\bawesome\b|(?<![\p{L}\p{M}\p{N}])(উন্নত\s+মানের|সেরা|ভালো|অসাধারণ|अच्छा|बेहतरीन|बढ़िया|उत्तम)(?![\p{L}\p{M}\p{N}])/iu, // NEEDS NATIVE REVIEW
    decisionId: null,
    category: 'constraint',
    question: 'How will we both know the quality is good enough? What would you check?',
  },
  {
    pattern:
      /\bcheap\b|\baffordable\b|\bcost[- ]effective\b|\blow[- ]cost\b|\b(budget\s+is\s+)?not\s+(too\s+)?(high|much|big|expensive)\b|\bshouldn'?t\s+cost\s+much\b|\b(tight|small|limited|low)\s+budget\b|\bon\s+a\s+budget\b|\bsast[aei]\b|(?<![\p{L}\p{M}\p{N}])(সস্তা|সস্তায়|সস্তায়|কম\s+খরচে|কম\s+বাজেটে|কম\s+দামে|বেশি\s+খরচ\s+না|कम\s+बजट|बजट\s+कम|सस्ता|सस्ते\s+में|कम\s+खर्च|किफायती|ज़्यादा\s+महंगा\s+नहीं|ज्यादा\s+महंगा\s+नहीं)(?![\p{L}\p{M}\p{N}])/iu, // NEEDS NATIVE REVIEW
    decisionId: 'budget',
    category: 'budget',
    question: 'What is your budget, as a number or a range?',
  },
  {
    pattern: /\bscalable\b|\bsecure\b|\brobust\b/i,
    decisionId: null,
    category: 'constraint',
    question: 'What does this need to handle (users, data, security rules) on day one?',
  },
];

/** Rule-based unclear items. Always run, even when the AI is on, so they work when it is off. */
export function findVagueItems(text: string): Item[] {
  const items: Item[] = [];
  const covered: { start: number; end: number }[] = [];
  const seen = new Set<string>();
  const nfc = text.normalize('NFC');
  const isNfcSame = nfc === text;

  for (const v of VAGUE_TERMS) {
    const re = new RegExp(v.pattern.source, 'giu');
    let m: RegExpExecArray | null;
    while ((m = re.exec(nfc))) {
      let start = m.index;
      let end = m.index + m[0].length;
      let quote = m[0];
      if (!isNfcSame) {
        const hit = findQuote(text, m[0]);
        if (!hit) continue;
        start = hit.start;
        end = hit.end;
        quote = text.slice(start, end);
      }
      const key = quote.toLowerCase();
      // Skip if an earlier, more specific rule (e.g. timing "maybe") already covered this span.
      if (seen.has(key) || covered.some((c) => start >= c.start && end <= c.end)) continue;
      seen.add(key);
      covered.push({ start, end });
      items.push({
        id: '',
        label: 'unclear',
        category: v.category,
        claim: `"${quote}" has no fixed meaning`,
        quote,
        start,
        end,
        question: v.question,
        decisionId: v.decisionId ?? undefined,
        certainty: LEXICON.deferral.test(quote)
          ? 'possible_future'
          : LEXICON.estimate.test(quote)
            ? 'estimate'
            : 'tentative_preference',
        source: 'rules',
      });
    }
  }
  return items;
}

// NEEDS NATIVE REVIEW: Bengali and Hindi project-type keywords alongside English hints.
const TYPE_HINTS: [ProjectType, RegExp][] = [
  [
    'website',
    /\bweb ?sites?\b|\blanding page\b|\bweb ?page\b|\bonline (store|shop)\b|\be-?commerce\b|(?<![\p{L}\p{M}\p{N}])(ওয়েবসাইট|ওয়েবসাইট|ল্যান্ডিং\s*পেজ|ই-?কমার্স|অনলাইন\s*(?:স্টোর|দোকান)|वेबसाइट|लैण्डिंग\s*पेज|लैंडिंग\s*पेज|ई-?कॉमर्स|ऑनलाइन\s*(?:स्टोर|दुकान))(?![\p{L}\p{M}\p{N}])/giu,
  ],
  [
    'mobile_app',
    /\bmobile app\b|\bandroid\b|\bios\b|\biphone\b|\bapp\b|(?<![\p{L}\p{M}\p{N}])(মোবাইল\s*অ্যাপ|মোবাইল\s*এপ|অ্যান্ড্রয়েড|আইওএস|অ্যাপ|मोबाइल\s*ऐप|मोबाइल\s*एप्प|एंड्रॉइड|एंड्रॉयड|आईओएस|ऐप|एप्प)(?![\p{L}\p{M}\p{N}])/giu,
  ],
  [
    'software_api',
    /\bapi\b|\bbackend\b|\bscript\b|\bbot\b|\bsoftware\b|\bdashboard\b|\bdatabase\b|\bautomation\b|(?<![\p{L}\p{M}\p{N}])(সফটওয়্যার|ড্যাশবোর্ড|ডাটাবেস|অটোমেশন|बॉट|सॉफ्टवेयर|डैशबोर्ड|डेटाबेस|ऑटोमेशन)(?![\p{L}\p{M}\p{N}])/giu,
  ],
  [
    'design',
    /\blogo\b|\bposter\b|\bbrand(ing)?\b|\bbanner\b|\bui\b|\bux\b|\bfigma\b|\bflyer\b|(?<![\p{L}\p{M}\p{N}])(লোগো|পোস্টার|ব্যানার|ব্র্যান্ডিং|ডিজাইন|लोगो|पोस्टर|बैनर|ब्रांडिंग|डिज़ाइन|डिजाइन)(?![\p{L}\p{M}\p{N}])/giu,
  ],
  [
    'marketing',
    /\bmarketing\b|\bads?\b|\bseo\b|\bsocial media\b|\bcampaign\b|\binstagram\b|\bcontent calendar\b|(?<![\p{L}\p{M}\p{N}])(মার্কেটিং|বিজ্ঞাপন|সোশ্যাল\s*মিডিয়া|প্রচার|मार्केटिंग|विज्ञापन|सोशल\s*मीडिया|प्रचार)(?![\p{L}\p{M}\p{N}])/giu,
  ],
];

/** Cheap project-type guess used by the fallback and as a sanity check on the AI's answer. */
export function guessProjectType(text: string): ProjectType {
  const nfc = text.normalize('NFC');
  let best: ProjectType = 'generic';
  let bestScore = 0;
  for (const [type, re] of TYPE_HINTS) {
    const score = (nfc.match(re) ?? []).length;
    if (score > bestScore) { best = type; bestScore = score; }
  }
  return best;
}
