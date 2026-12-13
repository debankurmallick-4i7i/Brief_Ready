import type { VercelRequest, VercelResponse } from '@vercel/node';
import { availableProviders, generateWrittenBrief, hasAiKey } from '../shared/ai.js';
import { writeBriefRequestSchema, writtenBriefDraftSchema } from '../shared/briefSchema.js';
import { buildView } from '../shared/pipeline.js';
import { assembleWrittenBrief } from '../shared/writtenBrief.js';
import { consumeDailyAiQuota, ensureLocalEnv, getClientIp, isRateLimited } from './_limit.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  ensureLocalEnv();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });

  if (isRateLimited(getClientIp(req))) {
    return res.status(429).json({ error: 'Too many requests. Wait a minute and try again.' });
  }

  const parsedReq = writeBriefRequestSchema.safeParse(req.body);
  if (!parsedReq.success) {
    return res.status(400).json({ error: 'Invalid brief request payload.' });
  }

  if (!hasAiKey()) {
    return res.status(503).json({ error: 'No AI key is configured on this server.' });
  }

  if (!consumeDailyAiQuota()) {
    return res.status(429).json({ error: 'Daily AI call cap reached.' });
  }

  const { state, about, chosen } = parsedReq.data;
  const view = buildView(state);

  try {
    // Never log the request body or API keys.
    const raw = await generateWrittenBrief({
      original: state.original,
      projectType: state.projectType,
      view,
      about,
      chosen: chosen ?? null,
      designReferences: state.designReferences,
    });
    const parsedDraft = writtenBriefDraftSchema.safeParse(raw);
    if (!parsedDraft.success) {
      return res.status(502).json({ error: 'AI returned an unexpected brief format.' });
    }
    const brief = assembleWrittenBrief(parsedDraft.data, about, 'ai');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-AI-Providers', availableProviders().join(',') || 'none');
    return res.status(200).json({ brief });
  } catch {
    return res.status(502).json({ error: 'Could not generate written brief right now.' });
  }
}
