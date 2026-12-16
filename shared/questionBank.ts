import { LOCAL_QUESTION_BANKS, type OutputLang } from './i18n.js';
import { dominantLanguage } from './lang.js';

export interface QuestionOptions {
  question: string;
  options: string[];
}

export const MAX_QUESTION_OPTION_COUNT = 10;

/** A stable key for a question, so AI options survive small wording changes. */
export function questionKey(question: string): string {
  return question.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
}

/** Local answer options for each question in en/bn/hi. Always returns one entry per question. */
export function localQuestionOptions(questions: string[], langOverride?: OutputLang): QuestionOptions[] {
  return questions.slice(0, MAX_QUESTION_OPTION_COUNT).map((question) => {
    const lang: OutputLang = langOverride ?? dominantLanguage(question);
    const bank = LOCAL_QUESTION_BANKS.find((b) => b.test.test(question));
    return { question, options: bank?.options[lang] ?? bank?.options.en ?? [] };
  });
}
