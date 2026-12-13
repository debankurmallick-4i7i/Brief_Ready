import type { VercelRequest, VercelResponse } from '@vercel/node';
import { analyze, buildView } from '../shared/pipeline.js';
import { availableProviders, callModel, hasAiKey } from '../shared/ai.js';
import { MAX_CHARS } from '../shared/guard.js';
import { consumeDailyAiQuota, ensureLocalEnv, getClientIp, isRateLimited } from './_limit.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  ensureLocalEnv();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });

  const text = typeof req.body?.text === 'string' ? req.body.text : '';
  if (!text.trim()) return res.status(400).json({ error: 'Paste a client request first.' });
  if (text.length > MAX_CHARS * 2) return res.status(413).json({ error: 'That request is too long.' });

  if (isRateLimited(getClientIp(req))) {
    return res.status(429).json({ error: 'Too many requests. Wait a minute and try again.' });
  }

  const hasKey = hasAiKey();
  const withinQuota = hasKey && consumeDailyAiQuota();

  try {
    // Never log the request body. Logging is limited to the outcome.
    const state = await analyze(text, withinQuota ? callModel : undefined);
    if (!hasKey) {
      state.notice =
        'AI analysis is off on this server (no OPENAI_API_KEY or GEMINI_API_KEY is set), so this review uses rules only.';
    } else if (!withinQuota) {
      state.notice = 'AI analysis is paused on this server (daily AI call cap reached), so this review uses rules only.';
    }
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-AI-Providers', availableProviders().join(',') || 'none');
    return res.status(200).json({ state, view: buildView(state) });
  } catch {
    return res.status(500).json({ error: 'The server failed to analyse the request. Please try again.' });
  }
}
