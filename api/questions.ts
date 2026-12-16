import type { VercelRequest, VercelResponse } from '@vercel/node';
import { availableProviders, generateQuestionOptions, hasAiKey } from '../shared/ai.js';
import { localQuestionOptions, normaliseQuestionOptions } from '../shared/questionIdeas.js';
import { consumeDailyAiQuota, ensureLocalEnv, getClientIp, isRateLimited } from './_limit.js';

const MAX_TEXT = 4000;
const MAX_QUESTIONS = 10;

/**
 * Answer options for the client questions, made from the client's first message.
 * AI when a key is set, otherwise a local bank.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  ensureLocalEnv();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });

  const text = typeof req.body?.text === 'string' ? req.body.text.slice(0, MAX_TEXT) : '';
  const questions = Array.isArray(req.body?.questions)
    ? (req.body.questions as unknown[])
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .map((q) => q.slice(0, 300))
        .slice(0, MAX_QUESTIONS)
    : [];

  if (questions.length === 0) {
    return res.status(400).json({ error: 'Send at least one question.' });
  }

  if (isRateLimited(getClientIp(req))) {
    return res.status(429).json({ error: 'Too many requests. Wait a minute and try again.' });
  }

  const useAi = hasAiKey() && consumeDailyAiQuota();
  if (useAi) {
    try {
      const raw = await generateQuestionOptions(text, questions);
      const options = normaliseQuestionOptions(raw, questions, text);
      if (options.length > 0) {
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-AI-Providers', availableProviders().join(','));
        const complete = questions.map((question) =>
          options.find((entry) => entry.question === question) ?? localQuestionOptions([question], undefined, text)[0]);
        return res.status(200).json({ questions: complete, source: 'ai' });
      }
    } catch {
      /* fall through to the local bank */
    }
  }

  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-AI-Providers', availableProviders().join(',') || 'none');
  return res.status(200).json({ questions: localQuestionOptions(questions, undefined, text), source: useAi ? 'rules' : 'local' });
}
