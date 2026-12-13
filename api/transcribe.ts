import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { hasAiKey, transcribeImages } from '../shared/ai.js';
import { consumeDailyAiQuota, ensureLocalEnv, getClientIp, isRateLimited } from './_limit.js';

export const MAX_IMAGES = 3;
export const MAX_IMAGE_BYTES = 1_500_000;
export const MAX_TOTAL_BYTES = 3_200_000; // leaves room for base64 + JSON overhead under Vercel's 4.5 MB limit

const imageSchema = z.object({
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  data: z.string().min(1),
});

const transcribeBodySchema = z.object({
  images: z.array(imageSchema).min(1).max(MAX_IMAGES),
});

function decodedSize(base64: string): number {
  const clean = base64.replace(/\s+/g, '');
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  return Math.floor((clean.length * 3) / 4) - padding;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  ensureLocalEnv();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });

  if (isRateLimited(getClientIp(req))) {
    return res.status(429).json({ error: 'Too many requests. Wait a minute and try again.' });
  }

  const parsed = transcribeBodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Attach 1 to 3 JPG, PNG, or WEBP images to transcribe.' });
  }

  let totalBytes = 0;
  const normalizedImages = parsed.data.images.map((img) => ({
    mimeType: img.mimeType,
    data: img.data.replace(/^data:[^;]+;base64,/i, '').trim(),
  }));

  for (const img of normalizedImages) {
    if (!/^[A-Za-z0-9+/=]+$/.test(img.data)) {
      return res.status(400).json({ error: 'Invalid image encoding. Please re-attach the image.' });
    }
    const bytes = decodedSize(img.data);
    if (bytes <= 0 || bytes > MAX_IMAGE_BYTES) {
      return res.status(413).json({ error: 'One of the images is too large. Keep each under 1.5 MB.' });
    }
    totalBytes += bytes;
  }

  if (totalBytes > MAX_TOTAL_BYTES) {
    return res.status(413).json({ error: 'Total image size exceeds the 4.5 MB request limit.' });
  }

  if (!hasAiKey()) {
    return res
      .status(500)
      .json({ error: 'Image transcription is unavailable because no AI key (OPENAI_API_KEY or GEMINI_API_KEY) is set.' });
  }

  if (!consumeDailyAiQuota()) {
    return res.status(429).json({ error: 'Daily AI call limit reached. Please type or paste the text directly.' });
  }

  try {
    // Never log or store image data.
    const text = await transcribeImages(normalizedImages);
    if (!text) {
      return res.status(500).json({ error: 'No readable text was found in the attached image(s).' });
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ text });
  } catch {
    return res.status(500).json({ error: 'Could not transcribe the image(s). Try a clearer image or type the text directly.' });
  }
}
