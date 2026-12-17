import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { computeCasesSha256, runOfflineEval, type EvalDataset } from './eval/runner.js';

describe('P1.2 Hand-crafted Dev & Frozen Offline Evaluation', () => {
  it('verifies frozen.json integrity against frozen.sha256', () => {
    const expectedHash = fs.readFileSync('tests/eval/frozen.sha256', 'utf8').trim();
    const frozen = JSON.parse(fs.readFileSync('tests/eval/frozen.json', 'utf8')) as EvalDataset;
    expect(computeCasesSha256(frozen.cases)).toBe(expectedHash);
    expect(frozen.cases.length).toBeGreaterThanOrEqual(20);
  });

  it('maintains 0 unsupported claims confirmed and 0 duplicate questions on dev set', async () => {
    const dev = await runOfflineEval('tests/eval/dev.json');
    expect(dev.pairMetrics.unsupportedClaimsIncorrectlyConfirmed).toBe(0);
    expect(dev.threadMetrics.prohibitedConfirmedFP).toBe(0);
    expect(dev.threadMetrics.duplicateQuestionsCount).toBe(0);
    expect(dev.threadMetrics.forbiddenQuestionsCount).toBe(0);
  });

  it('runs frozen eval set cleanly with 0 unsafe/prohibited confirmations', async () => {
    const frozen = await runOfflineEval('tests/eval/frozen.json');
    expect(frozen.pairMetrics.unsupportedClaimsIncorrectlyConfirmed).toBe(0);
    expect(frozen.threadMetrics.prohibitedConfirmedFP).toBe(0);
    expect(frozen.threadMetrics.duplicateQuestionsCount).toBe(0);
  });
});
