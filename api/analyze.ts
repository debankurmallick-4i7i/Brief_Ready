import type { VercelRequest, VercelResponse } from '@vercel/node';
import { analyze, buildView } from '../shared/pipeline.js';
import { callGemini } from '../shared/gemini.js';
import { MAX_CHARS } from '../shared/guard.js';

// Best-effort limits. In-memory, so they reset on cold starts; they still protect the free quota.
const hits = new Map<string, number[]>();
const PER_MINUTE = 8;
let day = new Date().toDateString();
let aiCallsToday = 0;

function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > PER_MINUTE;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });

  const text = typeof req.body?.text === 'string' ? req.body.text : '';
  if (!text.trim()) return res.status(400).json({ error: 'Paste a client request first.' });
  if (text.length > MAX_CHARS * 2) return res.status(413).json({ error: 'That request is too long.' });

  const ip = String(req.headers['x-forwarded-for'] ?? 'unknown').split(',')[0].trim();
  if (limited(ip)) return res.status(429).json({ error: 'Too many requests. Wait a minute and try again.' });

  if (new Date().toDateString() !== day) { day = new Date().toDateString(); aiCallsToday = 0; }
  const cap = Number(process.env.DAILY_AI_CALL_CAP ?? 300);
  const useAi = Boolean(process.env.GEMINI_API_KEY) && aiCallsToday < cap;
  if (useAi) aiCallsToday++;

  // Never log the request body. Logging is limited to the outcome.
  const state = await analyze(text, useAi ? callGemini : undefined);
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({ state, view: buildView(state) });
}
