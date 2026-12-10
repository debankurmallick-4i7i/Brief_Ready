import type { Category, Item, ProjectType } from './types.js';

export interface VagueTerm {
  pattern: RegExp;
  decisionId: string | null;
  category: Category;
  question: string;
}

/** Hedge words show a date or scope is soft, not a firm commitment. */
export const HEDGE_WORDS = /\b(ideally|preferably|around|roughly|maybe|hopefully)\b/i;

/** Stage 2. Words with no fixed meaning. Each one becomes an Unclear item plus a question. */
export const VAGUE_TERMS: VagueTerm[] = [
  { pattern: /\bas soon as possible\b|\basap\b|\burgent(ly)?\b|\bquick(ly)?\b|\bsoon\b|\bfast\b/i,
    decisionId: 'deadline', category: 'deadline',
    question: 'What exact date does this need to be ready by?' },
  { pattern: HEDGE_WORDS,
    decisionId: 'deadline', category: 'deadline',
    question: 'Is this a hard deadline? What exact date?' },
  { pattern: /\bmodern\b|\bclean\b|\bminimal(ist)?\b|\bsleek\b|\bprofessional\b|\bnice([- ]looking)?\b|\bbeautiful\b|\bstylish\b/i,
    decisionId: 'style', category: 'style',
    question: 'Can you share two or three examples (links or screenshots) of the look you mean?' },
  { pattern: /\buser[- ]friendly\b|\beasy( to use)?\b|\beasily\b|\bintuitive\b|\bsimple\b|\bsimply\b/i,
    decisionId: null, category: 'constraint',
    question: 'What should a first-time user be able to do, and in how many steps?' },
  { pattern: /\bhigh[- ]quality\b|\bbest\b|\bgood\b|\bgreat\b|\bawesome\b/i,
    decisionId: null, category: 'constraint',
    question: 'How will we both know the quality is good enough? What would you check?' },
  { pattern: /\bcheap\b|\baffordable\b|\bcost[- ]effective\b|\blow[- ]cost\b/i,
    decisionId: 'budget', category: 'budget',
    question: 'What is your budget, as a number or a range?' },
  { pattern: /\bscalable\b|\bsecure\b|\brobust\b/i,
    decisionId: null, category: 'constraint',
    question: 'What does this need to handle (users, data, security rules) on day one?' },
];

/** Rule-based unclear items. Always run, even when the AI is on, so they work when it is off. */
export function findVagueItems(text: string): Item[] {
  const items: Item[] = [];
  const seen = new Set<string>();
  for (const v of VAGUE_TERMS) {
    const re = new RegExp(v.pattern.source, 'gi');
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      const key = m[0].toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        id: '', label: 'unclear', category: v.category,
        claim: `"${m[0]}" has no fixed meaning`,
        quote: m[0], start: m.index, end: m.index + m[0].length,
        question: v.question, decisionId: v.decisionId ?? undefined, source: 'rules',
      });
    }
  }
  return items;
}

const TYPE_HINTS: [ProjectType, RegExp][] = [
  ['website', /\bweb ?sites?\b|\blanding page\b|\bweb ?page\b|\bonline (store|shop)\b|\be-?commerce\b/gi],
  ['mobile_app', /\bmobile app\b|\bandroid\b|\bios\b|\biphone\b|\bapp\b/gi],
  ['software_api', /\bapi\b|\bbackend\b|\bscript\b|\bbot\b|\bsoftware\b|\bdashboard\b|\bdatabase\b|\bautomation\b/gi],
  ['design', /\blogo\b|\bposter\b|\bbrand(ing)?\b|\bbanner\b|\bui\b|\bux\b|\bfigma\b|\bflyer\b/gi],
  ['marketing', /\bmarketing\b|\bads?\b|\bseo\b|\bsocial media\b|\bcampaign\b|\binstagram\b|\bcontent calendar\b/gi],
];

/** Cheap project-type guess used by the fallback and as a sanity check on the AI's answer. */
export function guessProjectType(text: string): ProjectType {
  let best: ProjectType = 'generic';
  let bestScore = 0;
  for (const [type, re] of TYPE_HINTS) {
    const score = (text.match(re) ?? []).length;
    if (score > bestScore) { best = type; bestScore = score; }
  }
  return best;
}
