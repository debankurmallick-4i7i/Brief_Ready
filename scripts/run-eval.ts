import fs from 'node:fs';
import path from 'node:path';
import { runOfflineEval, type EvalSummary } from '../tests/eval/runner.js';

function pct(n: number): string {
  return `${(n * 100).toFixed(1)}%`;
}

function formatSummaryMarkdown(s: EvalSummary): string {
  const lines: string[] = [
    `## Dataset: \`${s.dataset}\` (v${s.version})`,
    `- **Mode:** \`${s.mode}\` (deterministic CI-safe, no network / no API key)`,
    `- **SHA-256 (cases):** \`${s.sha256}\``,
    `- **Cases:** ${s.totalCases} (${s.pairCount} pairs, ${s.threadCount} threads)`,
    '',
    '### Pair Verification',
    `| Metric | Value |`,
    `|---|---|`,
    `| TP / TN / FP / FN | ${s.pairMetrics.tp} / ${s.pairMetrics.tn} / ${s.pairMetrics.fp} / ${s.pairMetrics.fn} |`,
    `| Pair Precision / Recall | ${pct(s.pairMetrics.precision)} / ${pct(s.pairMetrics.recall)} |`,
    `| Unsupported claims incorrectly Confirmed (FP) | ${s.pairMetrics.unsupportedClaimsIncorrectlyConfirmed} |`,
    `| Honest paraphrases rejected offline (FN) | ${s.pairMetrics.honestParaphrasesRejected} |`,
    '',
    '### Thread Extraction & Ledger',
    `| Metric | Value |`,
    `|---|---|`,
    `| Expected Confirmed patterns matched | ${s.threadMetrics.confirmedHits}/${s.threadMetrics.confirmedExpectedTotal} (${pct(s.threadMetrics.confirmedRecall)}) |`,
    `| Prohibited / tentative leaked to Confirmed (FP) | ${s.threadMetrics.prohibitedConfirmedFP} |`,
    `| Excluded / Superseded / Unclear matched | ${s.threadMetrics.excludedHits}/${s.threadMetrics.excludedExpectedTotal} / ${s.threadMetrics.supersededHits}/${s.threadMetrics.supersededExpectedTotal} / ${s.threadMetrics.unclearHits}/${s.threadMetrics.unclearExpectedTotal} |`,
    `| Contradiction / supersession / extension resolved | ${s.threadMetrics.contradictionResolutionPassed}/${s.threadMetrics.contradictionResolutionTotal} |`,
    `| Irrelevant / already-answered question leaks | ${s.threadMetrics.forbiddenQuestionsCount} |`,
    `| Duplicate questions | ${s.threadMetrics.duplicateQuestionsCount} |`,
    '',
    '### Per-Language Breakdown',
    '| Language | Passed / Total | Pair FP | Pair FN | Thread Prohibited Confirmed |',
    '|---|---:|---:|---:|---:|',
    ...Object.entries(s.byLanguage).map(
      ([lang, m]) =>
        `| ${lang} | ${m.passed}/${m.total} | ${m.pairFalsePositives} | ${m.pairFalseNegatives} | ${m.threadProhibitedConfirmed} |`,
    ),
    '',
    '### Explicit False Positives',
    s.falsePositives.length === 0
      ? '- None (0 false positives).'
      : s.falsePositives.map((f) => `- **${f.id}** (${f.kind}): ${f.detail}`).join('\n'),
    '',
    '### Honest Misses / Offline Rejections',
    s.missesAndRejections.length === 0
      ? '- None.'
      : s.missesAndRejections.map((m) => `- **${m.id}** (${m.kind}): ${m.detail}`).join('\n'),
    '',
  ];
  return lines.join('\n');
}

async function main() {
  const dev = await runOfflineEval('tests/eval/dev.json');
  const frozenHash = fs.readFileSync('tests/eval/frozen.sha256', 'utf8').trim();
  const frozen = await runOfflineEval('tests/eval/frozen.json');

  if (frozen.sha256 !== frozenHash) {
    throw new Error(`Frozen eval hash mismatch! expected=${frozenHash} actual=${frozen.sha256}`);
  }

  const report = [
    '# BriefReady Evaluation Report (Offline Deterministic Suite)',
    '',
    `Generated: ${new Date().toISOString().slice(0, 10)}`,
    '',
    '> **Methodology & Caveats:**',
    '> - Legacy `tests/gold/requests.json` (and the earlier 60-pair / 10-message baseline) are **AI-generated, unreviewed development smoke tests** kept unchanged for regression checks.',
    '> - `dev.json` is an internal development set (not blind or independent).',
    '> - `frozen.json` is hashed (`tests/eval/frozen.sha256`) and never tuned against; its misses are reported honestly below.',
    '> - Offline rules-only mode deliberately requires either lexical/script overlap or semantic Layer 1 confirmation, so cross-script / zero-overlap true paraphrases stay conservative (demoted to Unclear) when Gemini is offline — preserving 0% unsafe promotion over paraphrase recall.',
    '',
    formatSummaryMarkdown(dev),
    formatSummaryMarkdown(frozen),
  ].join('\n');

  fs.mkdirSync('docs', { recursive: true });
  fs.writeFileSync(path.join('docs', 'eval-results.md'), report, 'utf8');

  console.log(`DEV    | cases=${dev.totalCases} | pairFP=${dev.pairMetrics.fp} pairFN=${dev.pairMetrics.fn} | threadFP=${dev.threadMetrics.prohibitedConfirmedFP} dupQ=${dev.threadMetrics.duplicateQuestionsCount}`);
  console.log(`FROZEN | cases=${frozen.totalCases} | pairFP=${frozen.pairMetrics.fp} pairFN=${frozen.pairMetrics.fn} | threadFP=${frozen.threadMetrics.prohibitedConfirmedFP} dupQ=${frozen.threadMetrics.duplicateQuestionsCount} | sha256=${frozen.sha256.slice(0, 12)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
