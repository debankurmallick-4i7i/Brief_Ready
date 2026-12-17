import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { callGemini, geminiModel } from '../shared/gemini.js';
import { analyze, buildView, type ModelCaller } from '../shared/pipeline.js';
import { findQuote } from '../shared/quote.js';
import { findHedgeWord } from '../shared/rules.js';
import { claimAddsDetail, negationMismatch } from '../shared/verify.js';

export interface GoldRequest {
  id: string;
  type: string;
  tags?: string[];
  text: string;
  expectConfirmedQuotes: string[];
  expectVagueTerms: string[];
  expectMissing: string[];
}

export interface AiEvalRow {
  id: string;
  type: string;
  mode: 'ai' | 'fallback';
  completed: boolean;
  confirmed: number;
  unclear: number;
  missing: number;
  vagueMatched: number;
  vagueExpected: number;
  missingMatched: number;
  missingExpected: number;
  error?: string;
}

export interface AiEvalSummary {
  date: string;
  model: string;
  status: 'complete' | 'partial';
  statusReason?: string;
  totalRequests: number;
  evaluatedRequests: number;
  aiSuccessCount: number;
  fallbackCount: number;
  totalConfirmed: number;
  confirmedQuotesFound: number;
  confirmedClaimFailures: number;
  expectedVague: number;
  matchedVague: number;
  expectedMissing: number;
  matchedMissing: number;
  errors: string[];
  rows: AiEvalRow[];
}

/** Never leak API keys or raw credentials in logs or markdown output. */
export function sanitizeEvalError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  return raw
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/sk-[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/key=[0-9A-Za-z_-]+/gi, 'key=[REDACTED]')
    .slice(0, 180);
}

function loadEnvLocal(cwd = process.cwd()): void {
  const envPath = resolve(cwd, '.env.local');
  if (!existsSync(envPath)) return;
  const content = readFileSync(envPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function pct(num: number, den: number): string {
  if (den === 0) return 'N/A (0/0)';
  return `${((num / den) * 100).toFixed(1)}% (${num}/${den})`;
}

function isQuotaStopError(msg: string): boolean {
  return /\b429\b|quota|resource_exhausted|rate limit|exhausted/i.test(msg);
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export async function runAiGoldEvaluation(
  requests: GoldRequest[],
  options: {
    model: string;
    caller: ModelCaller;
    delayMs?: number;
    sleep?: (ms: number) => Promise<void>;
    maxConsecutiveQuotaErrors?: number;
  },
): Promise<AiEvalSummary> {
  const delayMs = options.delayMs ?? 4500;
  const sleepFn = options.sleep ?? defaultSleep;
  const maxQuotaErrors = options.maxConsecutiveQuotaErrors ?? 2;
  const date = new Date().toISOString().slice(0, 10);

  let aiSuccessCount = 0;
  let fallbackCount = 0;
  let totalConfirmed = 0;
  let confirmedQuotesFound = 0;
  let confirmedClaimFailures = 0;
  let expectedVague = 0;
  let matchedVague = 0;
  let expectedMissing = 0;
  let matchedMissing = 0;
  let consecutiveQuotaErrors = 0;
  let status: 'complete' | 'partial' = 'complete';
  let statusReason: string | undefined;

  const errors: string[] = [];
  const rows: AiEvalRow[] = [];

  for (let idx = 0; idx < requests.length; idx++) {
    const req = requests[idx];
    if (idx > 0 && delayMs > 0) {
      await sleepFn(delayMs);
    }

    let lastCallErr: string | undefined;
    const trackedCaller: ModelCaller = async (text, hints) => {
      try {
        const res = await options.caller(text, hints);
        consecutiveQuotaErrors = 0;
        return res;
      } catch (e) {
        lastCallErr = sanitizeEvalError(e);
        if (isQuotaStopError(lastCallErr)) {
          consecutiveQuotaErrors++;
        }
        throw e;
      }
    };

    const state = await analyze(req.text, trackedCaller);
    const view = buildView(state);
    const completed = view.brief.sections.length >= 8;

    if (state.mode === 'ai') {
      aiSuccessCount++;
      consecutiveQuotaErrors = 0;
    } else {
      fallbackCount++;
      if (lastCallErr) errors.push(`${req.id}: ${lastCallErr}`);
    }

    for (const item of view.confirmed) {
      totalConfirmed++;
      if (item.quote !== null && findQuote(state.original, item.quote) !== null) {
        confirmedQuotesFound++;
      }
      const failsClaim =
        item.quote === null ||
        claimAddsDetail(item.claim, item.quote) !== null ||
        negationMismatch(item.claim, item.quote) !== null ||
        findHedgeWord(item.quote) !== null ||
        findHedgeWord(item.claim) !== null;
      if (failsClaim) confirmedClaimFailures++;
    }

    const unclearQuotes = view.unclear
      .map((i) => i.quote)
      .filter((q): q is string => Boolean(q));
    let reqVagueMatched = 0;
    for (const v of req.expectVagueTerms) {
      expectedVague++;
      const matched = unclearQuotes.some(
        (q) => q.toLowerCase() === v.toLowerCase() || findQuote(q, v) !== null,
      );
      if (matched) {
        matchedVague++;
        reqVagueMatched++;
      }
    }

    const actualMissing = new Set(view.missing.map((m) => m.decisionId));
    let reqMissingMatched = 0;
    for (const m of req.expectMissing) {
      expectedMissing++;
      if (actualMissing.has(m)) {
        matchedMissing++;
        reqMissingMatched++;
      }
    }

    rows.push({
      id: req.id,
      type: req.type,
      mode: state.mode,
      completed,
      confirmed: view.confirmed.length,
      unclear: view.unclear.length,
      missing: view.missing.length,
      vagueMatched: reqVagueMatched,
      vagueExpected: req.expectVagueTerms.length,
      missingMatched: reqMissingMatched,
      missingExpected: req.expectMissing.length,
      ...(lastCallErr ? { error: lastCallErr } : {}),
    });

    if (consecutiveQuotaErrors >= maxQuotaErrors) {
      status = 'partial';
      statusReason = `Stopped early after ${consecutiveQuotaErrors} consecutive Gemini rate-limit/quota errors (evaluated ${rows.length}/${requests.length}).`;
      break;
    }
  }

  return {
    date,
    model: options.model,
    status,
    statusReason,
    totalRequests: requests.length,
    evaluatedRequests: rows.length,
    aiSuccessCount,
    fallbackCount,
    totalConfirmed,
    confirmedQuotesFound,
    confirmedClaimFailures,
    expectedVague,
    matchedVague,
    expectedMissing,
    matchedMissing,
    errors,
    rows,
  };
}

export function formatAiResultsMarkdown(summary: AiEvalSummary): string {
  const statusLabel =
    summary.status === 'complete'
      ? `complete (${summary.evaluatedRequests}/${summary.totalRequests})`
      : `partial (${summary.evaluatedRequests}/${summary.totalRequests})`;

  const lines: string[] = [
    '# Gemini AI Gold Set Evaluation Results',
    '',
    `- **Date:** ${summary.date}`,
    `- **Model:** \`${summary.model}\``,
    `- **Status:** ${statusLabel}${summary.statusReason ? ` — ${summary.statusReason}` : ''}`,
    '',
    '## Summary Metrics',
    '',
    '| Metric | Measured Result |',
    '|---|---|',
    `| Requests evaluated | ${summary.evaluatedRequests}/${summary.totalRequests} |`,
    `| AI succeeded | ${summary.aiSuccessCount}/${summary.evaluatedRequests} |`,
    `| Fallbacks triggered | ${summary.fallbackCount}/${summary.evaluatedRequests} |`,
    `| Confirmed quotes found in original | ${pct(summary.confirmedQuotesFound, summary.totalConfirmed)} |`,
    `| Confirmed items failing claim check | ${summary.confirmedClaimFailures} (of ${summary.totalConfirmed}) |`,
    `| Vague-term recall | ${pct(summary.matchedVague, summary.expectedVague)} |`,
    `| Missing-decision recall | ${pct(summary.matchedMissing, summary.expectedMissing)} |`,
    `| Errors recorded | ${summary.errors.length} |`,
    '',
    '## Errors',
    '',
  ];

  if (summary.errors.length === 0) {
    lines.push('- None');
  } else {
    for (const err of summary.errors) {
      lines.push(`- ${err}`);
    }
  }

  lines.push(
    '',
    '## Per-Request Breakdown',
    '',
    '| ID | Type | Mode | Completed | Confirmed | Unclear | Missing | Vague Recall | Missing Recall | Note |',
    '|---|---|---|---|---|---|---|---|---|---|',
  );

  for (const r of summary.rows) {
    lines.push(
      `| ${r.id} | ${r.type} | ${r.mode} | ${r.completed ? 'yes' : 'no'} | ${r.confirmed} | ${r.unclear} | ${r.missing} | ${r.vagueMatched}/${r.vagueExpected} | ${r.missingMatched}/${r.missingExpected} | ${r.error ?? '-'} |`,
    );
  }

  lines.push('');
  return lines.join('\n');
}

async function main() {
  loadEnvLocal();
  const goldPath = resolve(process.cwd(), 'tests/gold/requests.json');
  const outPath = resolve(process.cwd(), 'docs/ai-results.md');
  const requests = JSON.parse(readFileSync(goldPath, 'utf8')) as GoldRequest[];
  const delayMs = Number(process.env.AI_GOLD_DELAY_MS ?? '4500');
  const model = geminiModel();

  if (!process.env.GEMINI_API_KEY?.trim()) {
    const emptySummary: AiEvalSummary = {
      date: new Date().toISOString().slice(0, 10),
      model,
      status: 'partial',
      statusReason: 'GEMINI_API_KEY is not set in .env.local or environment variables.',
      totalRequests: requests.length,
      evaluatedRequests: 0,
      aiSuccessCount: 0,
      fallbackCount: 0,
      totalConfirmed: 0,
      confirmedQuotesFound: 0,
      confirmedClaimFailures: 0,
      expectedVague: 0,
      matchedVague: 0,
      expectedMissing: 0,
      matchedMissing: 0,
      errors: ['GEMINI_API_KEY missing'],
      rows: [],
    };
    const md = formatAiResultsMarkdown(emptySummary);
    writeFileSync(outPath, md, 'utf8');
    console.log(md);
    return;
  }

  const summary = await runAiGoldEvaluation(requests, {
    model,
    delayMs: Number.isFinite(delayMs) && delayMs >= 0 ? delayMs : 4500,
    caller: callGemini,
  });

  const md = formatAiResultsMarkdown(summary);
  writeFileSync(outPath, md, 'utf8');
  console.log(md);
}

const isEntry = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntry) {
  main().catch((err) => {
    console.error(sanitizeEvalError(err));
    process.exit(1);
  });
}
