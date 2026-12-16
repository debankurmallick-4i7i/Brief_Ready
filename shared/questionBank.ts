import { BUDGET_PRESERVED_OPTIONS, LOCAL_QUESTION_BANKS, type OutputLang } from './i18n.js';
import { dominantLanguage } from './lang.js';

export interface QuestionOptions {
  question: string;
  options: string[];
}

export type ClientCurrency = 'INR' | 'USD' | 'EUR' | 'GBP' | 'OTHER';

export const MAX_QUESTION_OPTION_COUNT = 10;

const USD_RE = /(?:US\$|\$\s*[\p{Nd}]|[\p{Nd}]\s*\$|\b(?:usd|dollars?)\b)/iu;
const EUR_RE = /(?:€|\b(?:eur|euros?)\b)/iu;
const GBP_RE = /(?:£|\b(?:gbp|pounds?)\b)/iu;
const OTHER_CURR_RE = /(?:A\$|C\$|S\$|HK\$|¥|\b(?:aud|cad|sgd|aed|jpy|sar|dirhams?|yen)\b)/iu;
const INR_RE = /(?:₹|(?<![\p{L}\p{M}\p{N}])(?:rs\.?|inr|rupees?)(?![\p{L}\p{M}\p{N}])|টাকা|রুপি|রুপী|रुपये|रुपए|रुपया)/iu;

const FOREIGN_CURR_RE = new RegExp(
  `(?:${USD_RE.source}|${EUR_RE.source}|${GBP_RE.source}|${OTHER_CURR_RE.source})`,
  'iu',
);

const BUDGET_AMOUNT_BANK_RE = /budget|cost|price|money|বাজেট|খরচ|দাম|টাকা|बजट|खर्च|कीमत|पैसा/iu;
const BUDGET_FIRM_BANK_RE = /firm|flexible|range fixed|বাজেট.*(?:নির্দিষ্ট|কমবেশি)|बजट.*(?:तय|फिक्स)/iu;

function extractOptionCurrencies(text: string): Set<ClientCurrency> {
  const found = new Set<ClientCurrency>();
  if (INR_RE.test(text)) found.add('INR');
  if (USD_RE.test(text)) found.add('USD');
  if (EUR_RE.test(text)) found.add('EUR');
  if (GBP_RE.test(text)) found.add('GBP');
  if (OTHER_CURR_RE.test(text)) found.add('OTHER');
  return found;
}

/** Detect the currency explicitly used by the client, or null if none is mentioned. */
export function detectClientCurrency(text: string): ClientCurrency | null {
  const found = extractOptionCurrencies(text);
  for (const code of ['USD', 'EUR', 'GBP', 'OTHER', 'INR'] as const) {
    if (found.has(code) && !(code !== 'INR' && found.has('INR'))) {
      return code;
    }
  }
  return found.has('INR') ? 'INR' : null;
}

/** Apply Indian comma grouping (3,2,2,...) to ASCII, Bengali, or Devanagari digit strings. */
export function groupIndianDigits(rawDigits: string): string {
  const clean = rawDigits.replace(/,/g, '');
  if (clean.length <= 3) return clean;
  const lastThree = clean.slice(-3);
  const rest = clean.slice(0, -3).replace(/(?<=[\p{Nd}])(?=([\p{Nd}]{2})+$)/gu, ',');
  return `${rest},${lastThree}`;
}

/** Format an integer amount in Indian Rupees with Indian grouping (e.g. 150000 -> "₹1,50,000"). */
export function formatIndianRupees(amount: number): string {
  const rounded = Math.round(amount);
  const grouped = groupIndianDigits(String(Math.abs(rounded)));
  return `${rounded < 0 ? '-' : ''}₹${grouped}`;
}

const RUPEE_AMOUNT_RE =
  /(?:₹|(?<![\p{L}\p{M}\p{N}])(?:rs\.?|inr)(?![\p{L}\p{M}\p{N}]))\s*([\d০-৯०-९][\d০-৯०-९,]*)(?!\s*(?:[.\d]|k(?![\p{L}\p{M}\p{N}])|lakh|lac|crore|হাজার|লাখ|লক্ষ|কোটি|हज़ार|हजार|लाख|करोड़))/giu;

/** Normalise Rupee strings (`Rs 25000`, `₹150,000`, `INR 75000`) to `₹` + Indian comma grouping. */
export function formatRupeeStrings(text: string): string {
  return text.replace(RUPEE_AMOUNT_RE, (_full, digits: string) => `₹${groupIndianDigits(digits)}`);
}

/**
 * Enforce currency rules on suggested/AI options:
 * - Default to Rupees (`₹` with Indian grouping) unless the client wrote another currency.
 * - When the client wrote another currency (e.g. `$`, `EUR`), never inject `₹` or convert currencies.
 */
export function enforceOptionCurrency(options: string[], requestText = ''): string[] {
  const clientCurr = detectClientCurrency(requestText);
  const foreignClient = clientCurr !== null && clientCurr !== 'INR';

  const result: string[] = [];
  for (const option of options) {
    const optCurrs = extractOptionCurrencies(option);
    if (!foreignClient) {
      if (FOREIGN_CURR_RE.test(option)) continue;
      result.push(formatRupeeStrings(option));
    } else {
      const introducesForeignMismatch = [...optCurrs].some((c) => c !== clientCurr);
      if (introducesForeignMismatch) continue;
      result.push(option);
    }
  }
  return result;
}

/** A stable key for a question, so AI options survive small wording changes. */
export function questionKey(question: string): string {
  return question.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
}

/** Local answer options for each question in en/bn/hi. Always returns one entry per question. */
export function localQuestionOptions(
  questions: string[],
  langOverride?: OutputLang,
  requestText = '',
): QuestionOptions[] {
  const clientCurr = requestText ? detectClientCurrency(requestText) : null;
  const foreignClient = clientCurr !== null && clientCurr !== 'INR';

  return questions.slice(0, MAX_QUESTION_OPTION_COUNT).map((question) => {
    const lang: OutputLang = langOverride ?? dominantLanguage(question);
    if (foreignClient && BUDGET_AMOUNT_BANK_RE.test(question) && !BUDGET_FIRM_BANK_RE.test(question)) {
      return { question, options: BUDGET_PRESERVED_OPTIONS[lang] ?? BUDGET_PRESERVED_OPTIONS.en };
    }
    const bank = LOCAL_QUESTION_BANKS.find((b) => b.test.test(question));
    return { question, options: bank?.options[lang] ?? bank?.options.en ?? [] };
  });
}
