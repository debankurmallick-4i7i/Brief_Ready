import { describe, expect, it } from 'vitest';
import {
  formatAiResultsMarkdown,
  runAiGoldEvaluation,
  sanitizeEvalError,
  type GoldRequest,
} from '../scripts/run-ai-gold.js';

const SAMPLE: GoldRequest[] = [
  {
    id: 't1',
    type: 'website',
    text: 'Build a modern bakery website.',
    expectConfirmedQuotes: ['Build a modern bakery website'],
    expectVagueTerms: ['modern'],
    expectMissing: ['budget'],
  },
  {
    id: 't2',
    type: 'website',
    text: 'Make a simple clinic site ASAP.',
    expectConfirmedQuotes: ['Make a simple clinic site ASAP'],
    expectVagueTerms: ['simple', 'asap'],
    expectMissing: ['budget'],
  },
  {
    id: 't3',
    type: 'website',
    text: 'Design a portfolio site.',
    expectConfirmedQuotes: ['Design a portfolio site'],
    expectVagueTerms: [],
    expectMissing: ['pages'],
  },
];

describe('AI gold evaluation runner', () => {
  it('redacts any accidental key strings in error output', () => {
    const clean = sanitizeEvalError(new Error('Request failed with AIzaSyAbCdEf1234567890 and key=AIzaSecretValue'));
    expect(clean).not.toContain('AIza');
    expect(clean).toContain('[REDACTED_KEY]');
  });

  it('records real AI metrics, delays between requests, and marks partial on quota exhaustion', async () => {
    const sleeps: number[] = [];
    let calls = 0;

    const summary = await runAiGoldEvaluation(SAMPLE, {
      model: 'gemini-3.5-flash-lite',
      delayMs: 1200,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      maxConsecutiveQuotaErrors: 2,
      caller: async (text) => {
        calls++;
        if (calls === 1) {
          return {
            projectType: 'website',
            confidence: 0.9,
            items: [
              { kind: 'confirmed', category: 'deliverable', quote: 'Build a modern bakery website', claim: 'Bakery website' },
              { kind: 'unclear', category: 'style', quote: 'modern', claim: 'Modern look is vague', question: 'What examples?' },
            ],
          };
        }
        throw new Error(`HTTP 429 rate limit exceeded on ${text.slice(0, 10)}`);
      },
    });

    expect(sleeps).toEqual([1200, 1200]);
    expect(summary.status).toBe('partial');
    expect(summary.evaluatedRequests).toBe(3);
    expect(summary.aiSuccessCount).toBe(1);
    expect(summary.fallbackCount).toBe(2);
    expect(summary.errors).toHaveLength(2);

    const md = formatAiResultsMarkdown(summary);
    expect(md).toContain('partial (3/3)');
    expect(md).toContain('gemini-3.5-flash-lite');
    expect(md).toContain('Fallbacks triggered | 2/3');
  });

  it('counts vague terms covered inside longer AI phrase-level unclear quotes', async () => {
    const summary = await runAiGoldEvaluation(
      [
        {
          id: 'phrase-1',
          type: 'website',
          text: 'Build a modern bakery website. Something super simple and intuitive.',
          expectConfirmedQuotes: [],
          expectVagueTerms: ['modern', 'simple', 'intuitive'],
          expectMissing: ['budget'],
        },
      ],
      {
        model: 'gemini-3.5-flash-lite',
        delayMs: 0,
        caller: async () => ({
          projectType: 'website',
          confidence: 0.9,
          items: [
            {
              kind: 'unclear',
              category: 'style',
              quote: 'Build a modern bakery website',
              claim: 'Modern look needs style examples',
              question: 'What look do you want?',
            },
            {
              kind: 'unclear',
              category: 'constraint',
              quote: 'super simple and intuitive',
              claim: 'Simplicity criteria unclear',
              question: 'What steps should users take?',
            },
          ],
        }),
      },
    );

    expect(summary.matchedVague).toBe(3);
    expect(summary.expectedVague).toBe(3);
  });
});
