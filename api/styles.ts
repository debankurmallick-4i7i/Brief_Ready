import type { VercelRequest, VercelResponse } from '@vercel/node';
import { availableProviders, generateStyleIdeas, hasAiKey } from '../shared/ai.js';
import { localStyleIdeas, normaliseStyleIdeas } from '../shared/styleIdeas.js';
import { consumeDailyAiQuota, ensureLocalEnv, getClientIp, isRateLimited } from './_limit.js';

const MAX_TEXT = 4000;
const MAX_EXCLUDE = 60;

/**
 * New UI style ideas for the text the client wrote. AI when a key is set,
 * otherwise a local bank, so the catalog can always show fresh styles.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  ensureLocalEnv();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });

  const text = typeof req.body?.text === 'string' ? req.body.text.slice(0, MAX_TEXT) : '';
  const exclude = Array.isArray(req.body?.exclude)
    ? (req.body.exclude as unknown[]).filter((v): v is string => typeof v === 'string').slice(0, MAX_EXCLUDE)
    : [];

  if (isRateLimited(getClientIp(req))) {
    return res.status(429).json({ error: 'Too many requests. Wait a minute and try again.' });
  }

  // Never log the request body. Logging is limited to the outcome.
  const useAi = hasAiKey() && consumeDailyAiQuota();
  if (useAi) {
    try {
      const raw = await generateStyleIdeas(text, exclude);
      const styles = normaliseStyleIdeas(raw, 4, exclude);
      if (styles.length > 0) {
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-AI-Providers', availableProviders().join(','));
        return res.status(200).json({ styles, source: 'ai' });
      }
    } catch {
      /* fall through to the local bank */
    }
  }

  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-AI-Providers', availableProviders().join(',') || 'none');
  return res.status(200).json({ styles: localStyleIdeas(exclude, 4), source: useAi ? 'rules' : 'local' });
}
