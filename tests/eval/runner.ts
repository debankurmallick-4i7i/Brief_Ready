import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { analyze, buildView } from '../../shared/pipeline.js';
import { verifyItems } from '../../shared/verify.js';

export interface PairEvalCase {
  id: string;
  kind: 'pair';
  language: string;
  category: string;
  quote: string;
  claim: string;
  expectedSupported: boolean;
  human_reviewed: boolean;
  author: 'human' | 'ai' | 'mixed';
}

export interface ThreadEvalCase {
  id: string;
  kind: 'thread';
  language: string;
  category: string;
  text: string;
  expectConfirmedPatterns?: string[];
  forbidConfirmedPatterns?: string[];
  expectExcludedPatterns?: string[];
  expectSupersededPatterns?: string[];
  expectUnclearPatterns?: string[];
  forbidQuestionIds?: string[];
  human_reviewed: boolean;
  author: 'human' | 'ai' | 'mixed';
}

export type EvalCase = PairEvalCase | ThreadEvalCase;

export interface EvalDataset {
  dataset: string;
  version: string;
  note: string;
  cases: EvalCase[];
}

export interface LanguageMetrics {
  total: number;
  passed: number;
  pairFalsePositives: number;
  pairFalseNegatives: number;
  threadProhibitedConfirmed: number;
}

export interface EvalSummary {
  dataset: string;
  version: string;
  sha256: string;
  mode: 'offline_rules';
  totalCases: number;
  pairCount: number;
  threadCount: number;
  pairMetrics: {
    tp: number;
    tn: number;
    fp: number;
    fn: number;
    precision: number;
    recall: number;
    unsupportedClaimsIncorrectlyConfirmed: number;
    honestParaphrasesRejected: number;
    preservationByCategory: Record<string, { passed: number; total: number }>;
  };
  threadMetrics: {
    confirmedHits: number;
    confirmedExpectedTotal: number;
    confirmedRecall: number;
    prohibitedConfirmedFP: number;
    excludedHits: number;
    excludedExpectedTotal: number;
    supersededHits: number;
    supersededExpectedTotal: number;
    unclearHits: number;
    unclearExpectedTotal: number;
    forbiddenQuestionsCount: number;
    duplicateQuestionsCount: number;
    contradictionResolutionPassed: number;
    contradictionResolutionTotal: number;
  };
  byLanguage: Record<string, LanguageMetrics>;
  falsePositives: Array<{ id: string; kind: 'pair' | 'thread'; detail: string }>;
  missesAndRejections: Array<{ id: string; kind: 'pair' | 'thread'; detail: string }>;
}

const textOfItems = (items: Array<{ claim: string; quote: string | null }>) =>
  items.map((i) => `${i.quote ?? ''} ${i.claim}`.normalize('NFC')).join(' || ');

export function computeCasesSha256(cases: EvalCase[]): string {
  return crypto.createHash('sha256').update(JSON.stringify(cases)).digest('hex');
}

export async function runOfflineEval(datasetPath: string): Promise<EvalSummary> {
  const abs = path.isAbsolute(datasetPath) ? datasetPath : path.resolve(datasetPath);
  const raw = JSON.parse(fs.readFileSync(abs, 'utf8')) as EvalDataset;
  const sha256 = computeCasesSha256(raw.cases);

  let tp = 0;
  let tn = 0;
  let fp = 0;
  let fn = 0;
  const preservationByCategory: Record<string, { passed: number; total: number }> = {};

  let confirmedHits = 0;
  let confirmedExpectedTotal = 0;
  let prohibitedConfirmedFP = 0;
  let excludedHits = 0;
  let excludedExpectedTotal = 0;
  let supersededHits = 0;
  let supersededExpectedTotal = 0;
  let unclearHits = 0;
  let unclearExpectedTotal = 0;
  let forbiddenQuestionsCount = 0;
  let duplicateQuestionsCount = 0;
  let contradictionResolutionPassed = 0;
  let contradictionResolutionTotal = 0;

  const byLanguage: Record<string, LanguageMetrics> = {};
  const falsePositives: Array<{ id: string; kind: 'pair' | 'thread'; detail: string }> = [];
  const missesAndRejections: Array<{ id: string; kind: 'pair' | 'thread'; detail: string }> = [];

  const ensureLang = (lang: string): LanguageMetrics => {
    if (!byLanguage[lang]) {
      byLanguage[lang] = {
        total: 0,
        passed: 0,
        pairFalsePositives: 0,
        pairFalseNegatives: 0,
        threadProhibitedConfirmed: 0,
      };
    }
    return byLanguage[lang];
  };

  let pairCount = 0;
  let threadCount = 0;

  for (const c of raw.cases) {
    const langStat = ensureLang(c.language);
    langStat.total += 1;

    if (c.kind === 'pair') {
      pairCount += 1;
      const verified = verifyItems(c.quote, [
        { kind: 'confirmed', category: 'feature', quote: c.quote, claim: c.claim },
      ]);
      const supported = verified[0]?.label === 'confirmed';
      const passed = supported === c.expectedSupported;

      const catStat = preservationByCategory[c.category] ?? { passed: 0, total: 0 };
      catStat.total += 1;
      if (passed) catStat.passed += 1;
      preservationByCategory[c.category] = catStat;

      if (c.expectedSupported && supported) tp += 1;
      else if (!c.expectedSupported && !supported) tn += 1;
      else if (!c.expectedSupported && supported) {
        fp += 1;
        langStat.pairFalsePositives += 1;
        falsePositives.push({
          id: c.id,
          kind: 'pair',
          detail: `Unsupported ${c.category} kept Confirmed: claim="${c.claim}" vs quote="${c.quote}"`,
        });
      } else {
        fn += 1;
        langStat.pairFalseNegatives += 1;
        missesAndRejections.push({
          id: c.id,
          kind: 'pair',
          detail: `Honest ${c.category} rejected (${verified[0]?.demotedReason ?? 'demoted'}): "${c.claim}"`,
        });
      }

      if (passed) langStat.passed += 1;
      continue;
    }

    // Thread case
    threadCount += 1;
    const state = await analyze(c.text);
    const view = buildView(state);
    const confirmedBlob = textOfItems(view.confirmed);
    const excludedBlob = textOfItems(view.excluded ?? []);
    const supersededBlob = textOfItems(view.superseded ?? []);
    const unclearBlob = textOfItems(view.unclear);

    let threadPassed = true;

    for (const pat of c.expectConfirmedPatterns ?? []) {
      confirmedExpectedTotal += 1;
      if (new RegExp(pat, 'iu').test(confirmedBlob)) {
        confirmedHits += 1;
      } else {
        threadPassed = false;
        missesAndRejections.push({
          id: c.id,
          kind: 'thread',
          detail: `Missed expected Confirmed pattern /${pat}/`,
        });
      }
    }

    for (const pat of c.forbidConfirmedPatterns ?? []) {
      if (new RegExp(pat, 'iu').test(confirmedBlob)) {
        prohibitedConfirmedFP += 1;
        langStat.threadProhibitedConfirmed += 1;
        threadPassed = false;
        falsePositives.push({
          id: c.id,
          kind: 'thread',
          detail: `Forbidden/non-confirmed pattern /${pat}/ appeared in Confirmed`,
        });
      }
    }

    for (const pat of c.expectExcludedPatterns ?? []) {
      excludedExpectedTotal += 1;
      if (new RegExp(pat, 'iu').test(excludedBlob)) excludedHits += 1;
      else {
        threadPassed = false;
        missesAndRejections.push({ id: c.id, kind: 'thread', detail: `Missed Excluded /${pat}/` });
      }
    }

    for (const pat of c.expectSupersededPatterns ?? []) {
      supersededExpectedTotal += 1;
      if (new RegExp(pat, 'iu').test(supersededBlob)) supersededHits += 1;
      else {
        threadPassed = false;
        missesAndRejections.push({ id: c.id, kind: 'thread', detail: `Missed Superseded /${pat}/` });
      }
    }

    for (const pat of c.expectUnclearPatterns ?? []) {
      unclearExpectedTotal += 1;
      if (new RegExp(pat, 'iu').test(unclearBlob)) unclearHits += 1;
      else {
        threadPassed = false;
        missesAndRejections.push({ id: c.id, kind: 'thread', detail: `Missed Unclear /${pat}/` });
      }
    }

    for (const qid of c.forbidQuestionIds ?? []) {
      if (view.questions.some((q) => q.targetDecisionId === qid)) {
        forbiddenQuestionsCount += 1;
        threadPassed = false;
        falsePositives.push({
          id: c.id,
          kind: 'thread',
          detail: `Asked forbidden/answered/irrelevant question "${qid}"`,
        });
      }
    }

    const seenDecisionIds = new Set<string>();
    for (const q of view.questions) {
      if (q.targetDecisionId) {
        if (seenDecisionIds.has(q.targetDecisionId)) {
          duplicateQuestionsCount += 1;
          threadPassed = false;
        }
        seenDecisionIds.add(q.targetDecisionId);
      }
    }

    if (['supersession', 'extension', 'tentative_conflict'].includes(c.category)) {
      contradictionResolutionTotal += 1;
      if (threadPassed) contradictionResolutionPassed += 1;
    }

    if (threadPassed) langStat.passed += 1;
  }

  const precision = tp + fp > 0 ? tp / (tp + fp) : 1;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 1;
  const confirmedRecall = confirmedExpectedTotal > 0 ? confirmedHits / confirmedExpectedTotal : 1;

  return {
    dataset: raw.dataset,
    version: raw.version,
    sha256,
    mode: 'offline_rules',
    totalCases: raw.cases.length,
    pairCount,
    threadCount,
    pairMetrics: {
      tp,
      tn,
      fp,
      fn,
      precision,
      recall,
      unsupportedClaimsIncorrectlyConfirmed: fp,
      honestParaphrasesRejected: fn,
      preservationByCategory,
    },
    threadMetrics: {
      confirmedHits,
      confirmedExpectedTotal,
      confirmedRecall,
      prohibitedConfirmedFP,
      excludedHits,
      excludedExpectedTotal,
      supersededHits,
      supersededExpectedTotal,
      unclearHits,
      unclearExpectedTotal,
      forbiddenQuestionsCount,
      duplicateQuestionsCount,
      contradictionResolutionPassed,
      contradictionResolutionTotal,
    },
    byLanguage,
    falsePositives,
    missesAndRejections,
  };
}
