export interface QuestionOptions {
  question: string;
  options: string[];
}

export const MAX_QUESTION_OPTION_COUNT = 10;

/** A stable key for a question, so AI options survive small wording changes. */
export function questionKey(question: string): string {
  return question.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
}

/** Ready-made answers by question topic. Used without an AI key, or when AI fails. */
const BANKS: { test: RegExp; options: string[] }[] = [
  {
    test: /deadline|exact date|ready by|timeline|time for/i,
    options: ['Within 2 weeks', 'Within 1 month', 'In 2–3 months', 'By a fixed date I will share', 'Not sure yet'],
  },
  {
    test: /budget|cost|price|money/i,
    options: ['Under ₹20,000', '₹20,000 – ₹50,000', '₹50,000 – ₹1,00,000', 'Above ₹1,00,000', 'Not sure yet'],
  },
  {
    test: /page/i,
    options: ['One page', '3–5 pages', '6–10 pages', 'More than 10 pages', 'Not sure yet'],
  },
  {
    test: /order|checkout|payment|cart|buy/i,
    options: ['WhatsApp order', 'Phone call', 'Contact form', 'Online payment', 'Not sure yet'],
  },
  {
    test: /contact|reach|phone|e-?mail|chat/i,
    options: ['WhatsApp', 'Phone call', 'Email', 'Contact form', 'Not sure yet'],
  },
  {
    test: /platform|android|iphone|ios/i,
    options: ['Android only', 'iPhone only', 'Both Android and iPhone', 'Not sure yet'],
  },
  {
    test: /screen|flow/i,
    options: ['3–5 screens', '6–10 screens', 'More than 10 screens', 'Not sure yet'],
  },
  {
    test: /log\s?in|account|sign[- ]?in/i,
    options: ['No login needed', 'Email and password', 'Google sign-in', 'Phone OTP', 'Not sure yet'],
  },
  {
    test: /style|colou?r|look|design|reference/i,
    options: ['I will send examples', 'You suggest a style', 'Use my logo colours', 'Not sure yet'],
  },
  {
    test: /domain|hosting|host/i,
    options: ['I have a domain', 'Set up domain and hosting', 'Not sure yet'],
  },
  {
    test: /content|text|images?|photos?/i,
    options: ['I will send everything', 'You write the content', 'I have some content already', 'Not sure yet'],
  },
  {
    test: /done|finish|accept|approve|sign[- ]?off/i,
    options: ['When all pages work', 'When I approve the design', 'When customers can order', 'Not sure yet'],
  },
  {
    test: /audience|who|customer|user/i,
    options: ['Local customers', 'Customers across India', 'Business clients', 'Not sure yet'],
  },
  {
    test: /channel|instagram|facebook|seo|ads/i,
    options: ['Instagram', 'Facebook', 'Google search', 'Email newsletter', 'Not sure yet'],
  },
];

/** Local answer options for each question. Always returns one entry per question. */
export function localQuestionOptions(questions: string[]): QuestionOptions[] {
  return questions.slice(0, MAX_QUESTION_OPTION_COUNT).map((question) => {
    const bank = BANKS.find((b) => b.test.test(question));
    return { question, options: bank?.options ?? [] };
  });
}
