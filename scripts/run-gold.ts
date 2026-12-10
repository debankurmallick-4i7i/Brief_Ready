import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { analyze, buildView } from '../shared/pipeline.js';
import { findQuote } from '../shared/quote.js';
import { findHedgeWord } from '../shared/rules.js';
import { claimAddsDetail } from '../shared/verify.js';

interface GoldRequest {
  id: string;
  type: string;
  tags?: string[];
  text: string;
  expectConfirmedQuotes: string[];
  expectVagueTerms: string[];
  expectMissing: string[];
}

function pct(num: number, den: number): string {
  if (den === 0) return 'N/A (0/0)';
  return `${((num / den) * 100).toFixed(1)}% (${num}/${den})`;
}

async function main() {
  const goldPath = resolve(process.cwd(), 'tests/gold/requests.json');
  const outPath = resolve(process.cwd(), 'docs/gold-results.md');
  const requests = JSON.parse(readFileSync(goldPath, 'utf8')) as GoldRequest[];

  const mode = 'fallback';
  const date = new Date().toISOString().slice(0, 10);

  let totalConfirmed = 0;
  let confirmedQuotesFound = 0;
  let confirmedClaimFailures = 0;
  let expectedVague = 0;
  let matchedVague = 0;
  let expectedMissing = 0;
  let matchedMissing = 0;
  let completedCount = 0;

  const perRequestRows: string[] = [];

  for (const req of requests) {
    let completed = false;
    let confCount = 0;
    let unclearCount = 0;
    let missingCount = 0;
    let reqVagueMatched = 0;
    let reqMissingMatched = 0;

    try {
      const state = await analyze(req.text);
      const view = buildView(state);
      completed = state.mode === 'fallback' && view.brief.sections.length === 8;
      if (completed) completedCount++;

      confCount = view.confirmed.length;
      unclearCount = view.unclear.length;
      missingCount = view.missing.length;

      for (const item of view.confirmed) {
        totalConfirmed++;
        if (item.quote !== null && findQuote(state.original, item.quote) !== null) {
          confirmedQuotesFound++;
        }
        const failsClaim =
          item.quote === null ||
          claimAddsDetail(item.claim, item.quote) !== null ||
          findHedgeWord(item.quote) !== null ||
          findHedgeWord(item.claim) !== null;
        if (failsClaim) {
          confirmedClaimFailures++;
        }
      }

      const actualVague = new Set(
        view.unclear.map((i) => i.quote?.toLowerCase()).filter((q): q is string => Boolean(q)),
      );
      for (const v of req.expectVagueTerms) {
        expectedVague++;
        if (actualVague.has(v.toLowerCase())) {
          matchedVague++;
          reqVagueMatched++;
        }
      }

      const actualMissing = new Set(view.missing.map((m) => m.decisionId));
      for (const m of req.expectMissing) {
        expectedMissing++;
        if (actualMissing.has(m)) {
          matchedMissing++;
          reqMissingMatched++;
        }
      }
    } catch {
      completed = false;
    }

    const tagText = req.tags?.join(', ') ?? '-';
    perRequestRows.push(
      `| ${req.id} | ${req.type} | ${tagText} | ${completed ? 'yes' : 'no'} | ${confCount} | ${unclearCount} | ${missingCount} | ${reqVagueMatched}/${req.expectVagueTerms.length} | ${reqMissingMatched}/${req.expectMissing.length} |`,
    );
  }

  const summaryTable = [
    '| Metric | Measured Result |',
    '|---|---|',
    `| Confirmed quotes found in original | ${pct(confirmedQuotesFound, totalConfirmed)} |`,
    `| Confirmed items failing claim check | ${confirmedClaimFailures} (of ${totalConfirmed}) |`,
    `| Vague-term recall | ${pct(matchedVague, expectedVague)} |`,
    `| Missing-decision recall | ${pct(matchedMissing, expectedMissing)} |`,
    `| Fallback completes | ${pct(completedCount, requests.length)} |`,
  ].join('\n');

  const report = [
    '# Gold Set Evaluation Results',
    '',
    `- **Date:** ${date}`,
    `- **Mode:** ${mode}`,
    `- **Requests:** ${requests.length}`,
    '',
    '## Summary Metrics',
    '',
    summaryTable,
    '',
    '## Per-Request Breakdown',
    '',
    '| ID | Type | Tags | Completed | Confirmed | Unclear | Missing | Vague Recall | Missing Recall |',
    '|---|---|---|---|---|---|---|---|---|',
    ...perRequestRows,
    '',
  ].join('\n');

  writeFileSync(outPath, report, 'utf8');
  console.log(report);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
