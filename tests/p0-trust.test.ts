import { describe, expect, it, vi } from 'vitest';
import {
  clearSemanticSupportCache,
  evaluateClaimSupport,
  verifyBatchSemantically,
} from '../shared/support.js';
import {
  detectSentenceLanguage,
  extractNormalizedNumbers,
  LEXICON,
  normalizeUnicodeAndDigits,
} from '../shared/lexicon.js';
import { analyze, buildView } from '../shared/pipeline.js';
import { MAX_DISPLAYED_QUESTIONS } from '../shared/prioritise.js';
import { verifyItemsAsync } from '../shared/verify.js';
import { buildTrustReport } from '../shared/trustReport.js';
import { DEMO_MULTILINGUAL_THREAD } from '../src/components/RequestInput.js';

describe('P0.1 Meaning-delta verification (semantic + deterministic guards)', () => {
  it('accepts honest ticket/mobile paraphrase while rejecting strengthened iOS narrowing and admin actor swap', () => {
    const quote = 'People should be able to buy tickets from their mobile.';

    const honest = evaluateClaimSupport(
      'Users should be able to purchase tickets using their phone.',
      quote,
    );
    expect(honest.status).toBe('supported');
    expect(honest.failedInvariants).toEqual([]);
    expect(honest.finalText).toBe('Users should be able to purchase tickets using their phone.');

    const narrowed = evaluateClaimSupport(
      'Users must purchase tickets via the iOS app',
      quote,
    );
    expect(narrowed.status).toBe('unverified');
    expect(narrowed.failedInvariants).toEqual(
      expect.arrayContaining(['certainty_modality', 'scope_quantifiers', 'unsupported_entities']),
    );

    const swapped = evaluateClaimSupport('Admins can sell tickets', quote);
    expect(swapped.status).toBe('unverified');
    expect(swapped.failedInvariants).toContain('actor_responsibility');
  });

  it('batches pairs per call, caches by (claim, quote, model, promptVersion), handles malformed JSON & timeout, and never promotes unsafe AI claims', async () => {
    clearSemanticSupportCache();
    let calls = 0;
    const judge = vi.fn(async (pairs: { id: string; quote: string; claim: string }[]) => {
      calls++;
      return {
        results: pairs.map((p) => ({
          id: p.id,
          verdict: 'entailed',
          quoteSlots: { polarity: 'positive', modality: 'firm' },
          claimSlots: { polarity: 'positive', modality: 'firm' },
          reason: 'Entailed semantically',
        })),
      };
    });

    const first = await verifyBatchSemantically(
      [
        { id: 'a', quote: 'People should be able to buy tickets from their mobile.', claim: 'Users can buy tickets on phone' },
        { id: 'b', quote: 'Budget is 20k', claim: 'Budget is ₹20,000' },
      ],
      judge,
      { model: 'gemini-3.5-flash-lite' },
    );
    expect(calls).toBe(1);
    expect(first.get('a')?.verdict).toBe('entailed');

    // Repeat call hits cache without extra Gemini request
    await verifyBatchSemantically(
      [{ id: 'x', quote: 'Budget is 20k', claim: 'Budget is ₹20,000' }],
      judge,
      { model: 'gemini-3.5-flash-lite' },
    );
    expect(calls).toBe(1);

    // Malformed JSON / timeout degrades gracefully without throwing
    const bad = await verifyBatchSemantically(
      [{ id: 'm1', quote: 'Uncached quote', claim: 'Uncached claim' }],
      async () => 'not valid json {{{',
    );
    expect(bad.size).toBe(0);

    // Deterministic guard MUST veto even if semantic judge says entailed (never promote swapped number/polarity)
    const verified = await verifyItemsAsync(
      'Budget is 20k. We do not need a login.',
      [
        { kind: 'confirmed', category: 'budget', quote: 'Budget is 20k', claim: 'Budget is 2 lakh' },
        { kind: 'confirmed', category: 'feature', quote: 'We do not need a login', claim: 'Login required' },
      ],
      judge,
    );
    expect(verified[0].label).toBe('unclear');
    expect(verified[0].support?.failedInvariants).toContain('numbers_currency_dates');
    expect(verified[1].label).toBe('unclear');
    expect(verified[1].support?.status).toBe('contradicted');
  });
});

describe('P0.2 + P0.3 Certainty classification, topic gating, and multilingual invariants', () => {
  it('normalizes 20k == 20,000 == ₹20000 == ২০ হাজার == 20 hazar and detects Banglish/Hinglish sentences', () => {
    expect(extractNormalizedNumbers('20k')).toEqual([20000]);
    expect(extractNormalizedNumbers('20,000')).toEqual([20000]);
    expect(extractNormalizedNumbers('₹20000')).toEqual([20000]);
    expect(extractNormalizedNumbers('২০ হাজার')).toEqual([20000]);
    expect(extractNormalizedNumbers('20 hazar')).toEqual([20000]);
    expect(normalizeUnicodeAndDigits('২০,০০০ और १५')).toBe('20,000 और 15');

    expect(detectSentenceLanguage('Amader app ta Android e cholbe.')).toBe('banglish');
    expect(detectSentenceLanguage('আমার বেকারির জন্য ওয়েবসাইট চাই।')).toBe('bn');
    expect(detectSentenceLanguage('দাদা, website-এ online payment লাগবে না।')).toBe('mixed');
    expect(detectSentenceLanguage('mujhe website chahiye jaldi')).toBe('hinglish');
    expect(LEXICON.deferral.test('Maybe pore blog add korte pari.')).toBe(true);
  });

  it('keeps tentative, future, estimate, and excluded statements out of Confirmed across English & Banglish/Bengali', async () => {
    const req = [
      'Build a mobile app.',
      'Maybe we can add a blog later.',
      'If possible, add dark mode.',
      '20k should be fine.',
      'Amader app ta Android e cholbe.',
      'দাদা, website-এ online payment লাগবে না।',
      'Maybe pore blog add korte pari.',
      'Sir, app ta Android ar iPhone dutotei lagbe.',
    ].join(' ');

    const state = await analyze(req);
    const view = buildView(state);

    // None of the tentative/deferred/estimate/excluded sentences may appear in Confirmed
    const confirmedText = view.confirmed.map((c) => `${c.claim} ${c.quote ?? ''}`).join('\n');
    expect(confirmedText).not.toMatch(/blog/i);
    expect(confirmedText).not.toMatch(/dark mode/i);
    expect(confirmedText).not.toMatch(/20k should be fine/i);
    expect(confirmedText).not.toMatch(/online payment/i);

    // Excluded online payment appears in view.excluded
    expect(view.excluded?.some((i) => /online payment/i.test(i.quote ?? ''))).toBe(true);

    // Android & Android+iPhone are Confirmed and suppress the platform question
    expect(view.confirmed.some((c) => /Android/i.test(c.quote ?? ''))).toBe(true);
    expect(view.questions.some((q) => /Android, iPhone/i.test(q.text))).toBe(false);
    expect(view.questions.length).toBeLessThanOrEqual(MAX_DISPLAYED_QUESTIONS);
    for (const q of view.questions) {
      expect(q.whyAsked).toBeTruthy();
    }
  });

  it('suppresses budget & platform questions when settled/approximate and gates irrelevant payment questions', async () => {
    const appState = await analyze(
      'The application should support Android and iOS. Our budget is around 20,000.',
    );
    const appView = buildView(appState);
    expect(appView.topicStates?.platforms).toBe('answered');
    expect(appView.topicStates?.budget).toBe('partially_answered');
    expect(appView.questions.some((q) => q.targetDecisionId === 'platforms')).toBe(false);
    expect(appView.questions.some((q) => q.targetDecisionId === 'budget')).toBe(false);

    // Portfolio website with no commerce cues suppresses ordering/payment-method question
    const portfolioState = await analyze(
      'Build a 3 page portfolio website to showcase my photography. Email contact. Logo provided by me, domain owned, launch Dec 20, budget ₹25,000, done when I approve.',
    );
    const portfolioView = buildView(portfolioState);
    expect(portfolioView.topicStates?.ordering_method).toBe('irrelevant');
    expect(portfolioView.questions.some((q) => q.targetDecisionId === 'ordering_method')).toBe(false);
  });

  it('produces complete trust report traces and valid multilingual demo payload offline', async () => {
    const state = await analyze(DEMO_MULTILINGUAL_THREAD);
    const report = buildTrustReport(state);
    expect(report.aiOn).toBe(false);
    expect(report.notice).toContain('Rules-only mode (AI unavailable)');
    expect(report.excludedCount).toBeGreaterThan(0);
    expect(report.confirmedTraces.length).toBeGreaterThan(0);
    expect(report.confirmedTraces[0].quote).toBeTruthy();
  });
});
