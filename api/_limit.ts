import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { VercelRequest } from '@vercel/node';

// Best-effort limits. In-memory, so they reset on cold starts; they still protect the free quota.
const hits = new Map<string, number[]>();
const PER_MINUTE = 8;
let day = new Date().toDateString();
let aiCallsToday = 0;

/**
 * In local `vercel dev` when only Production env vars exist on Vercel, functions may not
 * receive `.env.local`. Load it safely, then `.env` (no-op on Vercel cloud).
 */
export function ensureLocalEnv(): void {
  if (process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY) return;
  for (const file of ['.env.local', '.env']) {
    try {
      const envPath = resolve(process.cwd(), file);
      if (existsSync(envPath) && typeof process.loadEnvFile === 'function') {
        process.loadEnvFile(envPath);
      }
    } catch {
      /* ignore missing or unreadable env file */
    }
  }
}

export function getClientIp(req: VercelRequest): string {
  return String(req.headers['x-forwarded-for'] ?? 'unknown').split(',')[0].trim();
}

export function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > PER_MINUTE;
}

export function consumeDailyAiQuota(): boolean {
  const today = new Date().toDateString();
  if (today !== day) {
    day = today;
    aiCallsToday = 0;
  }
  const cap = Number(process.env.DAILY_AI_CALL_CAP ?? 300);
  if (Number.isFinite(cap) && aiCallsToday >= cap) return false;
  aiCallsToday++;
  return true;
}
