import { getI18n, type OutputLang } from './i18n.js';
import type { Decision, DecisionState, Item, MissingDecision, Question } from './types.js';

export const MAX_DISPLAYED_QUESTIONS = 7;
const MAX_QUESTIONS = MAX_DISPLAYED_QUESTIONS;
const ASK_FIRST = 3;

const LOCALIZED_RULE_QUESTIONS: Record<string, Record<Exclude<OutputLang, 'en'>, string>> = {
  'What exact date does this need to be ready by?': {
    bn: 'কাজটি ঠিক কোন তারিখের মধ্যে তৈরি হতে হবে?',
    hi: 'यह काम किस तारीख तक तैयार होना चाहिए?',
  },
  'Is this a hard deadline? What exact date?': {
    bn: 'এটি কি নির্দিষ্ট ডেডলাইন? ঠিক কোন তারিখ?',
    hi: 'क्या यह पक्की डेडलाइन है? ठीक तारीख क्या है?',
  },
  'Is that budget range firm or flexible?': {
    bn: 'বাজেটের এই সীমা কি পাকা, নাকি পরিবর্তনযোগ্য?',
    hi: 'क्या यह बजट रेंज पक्की है या इसमें बदलाव हो सकता है?',
  },
  'Is this firm, or still flexible?': {
    bn: 'এটি কি চূড়ান্ত, নাকি এখনও পরিবর্তনযোগ্য?',
    hi: 'क्या यह पक्का है या अभी इसमें बदलाव संभव है?',
  },
  'Is this needed now, or optional for a later phase?': {
    bn: 'এটি কি এখনই দরকার, নাকি পরের ধাপে করলেও চলবে?',
    hi: 'क्या यह अभी ज़रूरी है या बाद के चरण में जोड़ा जा सकता है?',
  },
  'Can you share two or three examples (links or screenshots) of the look you mean?': {
    bn: 'আপনি যেমন লুক চাইছেন তার দুই-তিনটি উদাহরণ বা স্ক্রিনশট শেয়ার করতে পারবেন?',
    hi: 'आप किस तरह का लुक चाहते हैं, इसके दो-तीन उदाहरण या स्क्रीनशॉट साझा कर सकते हैं?',
  },
  'What should a first-time user be able to do, and in how many steps?': {
    bn: 'নতুন ব্যবহারকারী এখানে এসে কী করতে পারবেন এবং কত সহজে করতে চান?',
    hi: 'नया यूज़र पहली बार आकर क्या कर पाएगा और कितने स्टेप्स में?',
  },
  'How will we both know the quality is good enough? What would you check?': {
    bn: 'কাজের মান যথেষ্ট ভালো হয়েছে তা কীভাবে বোঝা যাবে? কী কী দেখে যাচাই করবেন?',
    hi: 'हम कैसे मानेंगे कि काम की गुणवत्ता सही है? आप क्या-क्या जांचेंगे?',
  },
  'What is your budget, as a number or a range?': {
    bn: 'আপনার বাজেট কত (সংখ্যা বা আনুমানিক পরিসর)?',
    hi: 'आपका बजट कितना है (कोई संख्या या रेंज)?',
  },
  'What does this need to handle (users, data, security rules) on day one?': {
    bn: 'শুরুর দিনে কত ব্যবহারকারী বা কী ধরনের নিরাপত্তার প্রয়োজন হবে?',
    hi: 'पहले दिन से इसमें कितने यूज़र, डेटा या सुरक्षा नियम संभालने होंगे?',
  },
};

function localizeRuleQuestion(item: Item, checklist: Decision[], lang: OutputLang): string {
  const base = item.question?.trim();
  if (lang === 'en') {
    return base || getI18n('en').defaultUnclearQuestion(item.quote ?? item.claim);
  }
  if (base && LOCALIZED_RULE_QUESTIONS[base]?.[lang]) {
    return LOCALIZED_RULE_QUESTIONS[base][lang];
  }
  if (item.decisionId) {
    const decisionQuestion = checklist.find((d) => d.id === item.decisionId)?.question;
    if (decisionQuestion) return decisionQuestion;
  }
  return base || getI18n(lang).defaultUnclearQuestion(item.quote ?? item.claim);
}

/** Rank follow-ups grounded in the request, plus Missing checklist questions when rule mode ran. */
export function prioritise(
  unclear: Item[],
  checklist: Decision[],
  lang: OutputLang = 'en',
  missing: MissingDecision[] = [],
  topicStates: Record<string, DecisionState> = {},
): Question[] {
  const t = getI18n(lang);
  const weightOf = (id?: string) => checklist.find((d) => d.id === id)?.weight ?? 2;
  const raw: Omit<Question, 'tier' | 'id'>[] = [];
  const seen = new Set<string>();
  const seenDecisions = new Set<string>();

  for (const i of unclear) {
    if (i.certainty === 'excluded' || i.certainty === 'superseded' || i.certainty === 'client_question') {
      continue;
    }
    const topicState = i.decisionId ? topicStates[i.decisionId] : undefined;
    if (
      topicState === 'answered' ||
      topicState === 'partially_answered' ||
      topicState === 'excluded' ||
      topicState === 'irrelevant'
    ) {
      continue;
    }

    const question =
      i.source === 'rules'
        ? localizeRuleQuestion(i, checklist, lang)
        : i.question?.trim() || t.defaultUnclearQuestion(i.quote ?? i.claim);
    const text = i.source === 'rules' && i.quote ? t.youMentioned(i.quote, question) : question;
    const normKey = text.trim().toLowerCase();
    if (seen.has(normKey)) continue;
    if (i.decisionId && seenDecisions.has(i.decisionId)) continue;
    seen.add(normKey);
    if (i.decisionId) seenDecisions.add(i.decisionId);
    const whyAsked = i.demotedReason
      ? `Verifier caveat: ${i.demotedReason}`
      : i.certainty === 'estimate'
        ? `Confirms approximate estimate "${i.quote ?? i.claim}"`
        : i.certainty === 'possible_future'
          ? `Clarifies whether deferred item "${i.quote ?? i.claim}" is needed now`
          : `Clarifies ambiguous wording "${i.quote ?? i.claim}"`;
    raw.push({
      text,
      weight: weightOf(i.decisionId),
      targetItemId: i.id,
      whyAsked,
      decisionState: topicState ?? 'ambiguous',
    });
  }

  for (const m of missing) {
    const topicState = topicStates[m.decisionId] ?? 'missing';
    if (
      topicState === 'answered' ||
      topicState === 'partially_answered' ||
      topicState === 'excluded' ||
      topicState === 'irrelevant' ||
      topicState === 'deferred' ||
      topicState === 'optional'
    ) {
      continue;
    }
    const normKey = m.question.trim().toLowerCase();
    if (seen.has(normKey) || seenDecisions.has(m.decisionId)) continue;
    seen.add(normKey);
    seenDecisions.add(m.decisionId);
    raw.push({
      text: m.question,
      weight: m.weight,
      targetDecisionId: m.decisionId,
      whyAsked: `Settles missing checklist topic: ${m.label}`,
      decisionState: topicState,
    });
  }

  return raw
    .map((q, order) => ({ q, order }))
    .sort((a, b) => b.q.weight - a.q.weight || a.order - b.order)
    .slice(0, MAX_QUESTIONS)
    .map(({ q }, n) => ({
      ...q,
      id: `q${n + 1}`,
      tier: n < ASK_FIRST ? ('ask_first' as const) : ('ask_next' as const),
    }));
}

/**
 * Match the active question's 1-based position in `questionRound` by ID (never by object reference),
 * with target fallback if a follow-up view re-ordered IDs after an earlier question was answered.
 */
export function questionNumberInRound(
  current: Question | undefined,
  questionRound: Question[],
  fallbackIndex = 0,
): number {
  if (!current) return 0;
  const byId = questionRound.findIndex((q) => q.id === current.id);
  if (byId >= 0) return byId + 1;
  if (current.targetItemId !== undefined) {
    const byItem = questionRound.findIndex((q) => q.targetItemId === current.targetItemId);
    if (byItem >= 0) return byItem + 1;
  }
  if (current.targetDecisionId !== undefined) {
    const byDecision = questionRound.findIndex((q) => q.targetDecisionId === current.targetDecisionId);
    if (byDecision >= 0) return byDecision + 1;
  }
  return fallbackIndex + 1;
}
