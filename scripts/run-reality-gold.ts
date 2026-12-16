import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { analyze, buildView } from '../shared/pipeline.js';
import { evaluateRealityCheck } from '../shared/realityCheck.js';

interface GoldRequest {
  id: string;
  type: string;
  tags?: string[];
  text: string;
}

async function main() {
  const goldPath = resolve(process.cwd(), 'tests/gold/requests.json');
  const outPath = resolve(process.cwd(), 'docs/reality-results.md');
  const requests = JSON.parse(readFileSync(goldPath, 'utf8')) as GoldRequest[];

  // Fixed benchmark date & capacity parameters for deterministic script evidence only (app UI keeps no defaults).
  const fixedToday = new Date(2026, 11, 1); // 2026-12-01
  const benchmarkRates: Record<'INR' | 'USD' | 'EUR', number> = { INR: 1000, USD: 40, EUR: 35 };
  const benchmarkHoursPerWeek = 30;
  const date = new Date().toISOString().slice(0, 10);

  let bothBudgetAndDeadlineCount = 0;
  let bothResolvedCount = 0;
  let inventedBudgetCount = 0;
  let inventedDateCount = 0;

  const rows: string[] = [];

  for (const req of requests) {
    const state = await analyze(req.text);
    const view = buildView(state);

    // Run once without currency assumptions to get currency, then supply matching benchmark rate.
    const probe = evaluateRealityCheck({ state, view, today: fixedToday });
    const curr = probe.budget.currency;
    const rate = curr ? benchmarkRates[curr] : null;
    const report = evaluateRealityCheck({
      state,
      view,
      hourlyRate: rate,
      hoursPerWeek: benchmarkHoursPerWeek,
      today: fixedToday,
    });

    const hasExplicitBudget = report.budget.status === 'explicit';
    const hasResolvedDeadline =
      report.deadline.status === 'explicit' ||
      report.deadline.status === 'relative' ||
      report.deadline.status === 'soft';

    if (hasExplicitBudget && hasResolvedDeadline) {
      bothBudgetAndDeadlineCount++;
      if (report.overall !== 'cannot_tell') {
        bothResolvedCount++;
      }
    }

    if (!hasExplicitBudget && report.budget.min !== undefined) {
      inventedBudgetCount++;
    }
    if (!hasResolvedDeadline && report.deadline.dateIso !== undefined) {
      inventedDateCount++;
    }

    const budgetText = hasExplicitBudget
      ? `${report.budget.currency ?? ''} ${report.budget.min}${report.budget.max && report.budget.max !== report.budget.min ? `–${report.budget.max}` : ''}`.trim()
      : `${report.budget.status}${report.budget.quote ? ` ("${report.budget.quote}")` : ''}`;

    const deadlineText = hasResolvedDeadline
      ? `${report.deadline.dateIso}${report.deadline.soft ? ' (soft)' : ''}`
      : `${report.deadline.status}${report.deadline.quote ? ` ("${report.deadline.quote}")` : ''}`;

    rows.push(
      `| ${req.id} | ${req.type} | ${report.effort.totalMinHours}–${report.effort.totalMaxHours}h | ${budgetText} | ${deadlineText} | ${report.budgetCheck.verdict} | ${report.deadlineCheck.verdict} | **${report.overall}** |`,
    );
  }

  const reportMd = [
    '# Reality Check Gold Set Results',
    '',
    `- **Date:** ${date}`,
    '- **Reference Today:** 2026-12-01',
    `- **Requests Evaluated:** ${requests.length}`,
    `- **Script Benchmark Assumptions (evaluation only; UI has no defaults):** INR ${benchmarkRates.INR}/hr, USD ${benchmarkRates.USD}/hr, ${benchmarkHoursPerWeek} hrs/week`,
    '',
    '## Summary Checks',
    '',
    '| Check | Measured Result |',
    '|---|---|',
    `| Requests with both budget & deadline evaluated (flag or "fits") | ${bothResolvedCount}/${bothBudgetAndDeadlineCount} |`,
    `| Requests with an invented budget figure | ${inventedBudgetCount} |`,
    `| Requests with an invented calendar date | ${inventedDateCount} |`,
    '',
    '## Per-Request Breakdown',
    '',
    '| ID | Type | Effort (est.) | Parsed Budget | Parsed Deadline | Budget Verdict | Deadline Verdict | Overall |',
    '|---|---|---|---|---|---|---|---|',
    ...rows,
    '',
    '> All effort hours are labelled **"Estimate, not a requirement"** and never enter Confirmed requirements or the written brief.',
    '> See `docs/PHASE1_NOTES.md` for the manual team usefulness rating checklist.',
    '',
  ].join('\n');

  writeFileSync(outPath, reportMd, 'utf8');
  console.log(reportMd);

  if (inventedBudgetCount > 0 || inventedDateCount > 0 || bothResolvedCount !== bothBudgetAndDeadlineCount) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
