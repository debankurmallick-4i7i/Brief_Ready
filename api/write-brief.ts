import type { VercelRequest, VercelResponse } from '@vercel/node';
import { availableProviders, generateWrittenBrief, hasAiKey } from '../shared/ai.js';
import { writeBriefRequestSchema, writtenBriefDraftSchema } from '../shared/briefSchema.js';
import { verifyWrittenBriefDraft } from '../shared/briefVerify.js';
import { buildView } from '../shared/pipeline.js';
import { assembleWrittenBrief, writeFallbackBrief } from '../shared/writtenBrief.js';
import { consumeDailyAiQuota, ensureLocalEnv, getClientIp, isRateLimited } from './_limit.js';

const NO_AI_BRIEF_NOTICE =
  'AI writing is off on this server (no active API key is set), so a simpler template-based brief was used.';
const QUOTA_BRIEF_NOTICE =
  'Daily AI call cap reached on this server, so a simpler template-based brief was used.';
const FALLBACK_BRIEF_NOTICE =
  'AI writing failed or timed out, so a simpler template-based brief was used from your verified details.';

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

  const { state, about, chosen } = parsedReq.data;
  const view = buildView(state, state.outputLang);
  const lang = state.outputLang;

  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-AI-Providers', availableProviders().join(',') || 'none');

  if (!hasAiKey()) {
    return res.status(200).json({
      brief: writeFallbackBrief({ state, view, about, chosen: chosen ?? null, outputLang: lang, notice: NO_AI_BRIEF_NOTICE }),
    });
  }

  if (!consumeDailyAiQuota()) {
    return res.status(200).json({
      brief: writeFallbackBrief({ state, view, about, chosen: chosen ?? null, outputLang: lang, notice: QUOTA_BRIEF_NOTICE }),
    });
  }

  try {
    // Never log the request body or API keys.
    const raw = await generateWrittenBrief({
      original: state.original,
      projectType: state.projectType,
      view,
      about,
      chosen: chosen ?? null,
      designReferences: state.designReferences,
      outputLang: lang,
    });
    const parsedDraft = writtenBriefDraftSchema.safeParse(raw);
    if (!parsedDraft.success) {
      return res.status(200).json({
        brief: writeFallbackBrief({ state, view, about, chosen: chosen ?? null, outputLang: lang, notice: FALLBACK_BRIEF_NOTICE }),
      });
    }
    const verified = verifyWrittenBriefDraft(parsedDraft.data, {
      original: state.original,
      view,
      about,
      chosen: chosen ?? null,
      designReferences: state.designReferences,
    });
    if (!verified.ok) {
      return res.status(200).json({
        brief: writeFallbackBrief({ state, view, about, chosen: chosen ?? null, outputLang: lang, notice: FALLBACK_BRIEF_NOTICE }),
      });
    }
    return res.status(200).json({ brief: assembleWrittenBrief(parsedDraft.data, about, 'ai', undefined, lang) });
  } catch {
    return res.status(200).json({
      brief: writeFallbackBrief({ state, view, about, chosen: chosen ?? null, outputLang: lang, notice: FALLBACK_BRIEF_NOTICE }),
    });
  }
}
