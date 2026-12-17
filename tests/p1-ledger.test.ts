import { describe, expect, it } from 'vitest';
import { analyze, buildView } from '../shared/pipeline.js';

describe('P1.1 Statement ledger and supersession', () => {
  it('supersedes email with WhatsApp on ordered replacement ("Actually, make it WhatsApp instead")', async () => {
    const req = 'Customers can contact us via email. Actually, make it WhatsApp instead.';
    const state = await analyze(req);
    const view = buildView(state);

    expect(view.confirmed.some((i) => /whats ?app/i.test(i.quote ?? ''))).toBe(true);
    expect(view.confirmed.some((i) => /\bemail\b/i.test(i.quote ?? ''))).toBe(false);
    expect(view.superseded?.some((i) => /\bemail\b/i.test(i.quote ?? ''))).toBe(true);
    expect(state.statementLedger?.some((e) => e.certainty === 'superseded' && /\bemail\b/i.test(e.text))).toBe(true);
  });

  it('merges Android + also iPhone as platform extension without contradiction', async () => {
    const req = 'Build an app for Android only. Also add iPhone support.';
    const state = await analyze(req);
    const view = buildView(state);

    expect(view.confirmed.some((i) => /android/i.test(i.quote ?? ''))).toBe(true);
    expect(view.confirmed.some((i) => /iphone/i.test(i.quote ?? ''))).toBe(true);
    expect(view.unclear.some((i) => /contradiction|conflict/i.test(i.claim))).toBe(false);
    expect(view.questions.some((q) => q.targetDecisionId === 'platforms')).toBe(false);
  });

  it('handles online payment -> "no online payment, COD only" by superseding payment, excluding online payment, and confirming COD', async () => {
    const req = 'Include online payment for orders. Actually, no online payment, COD only.';
    const state = await analyze(req);
    const view = buildView(state);

    expect(view.confirmed.some((i) => /\bcod\b/i.test(i.claim))).toBe(true);
    expect(view.confirmed.some((i) => /include online payment/i.test(i.claim))).toBe(false);
    expect(view.superseded?.some((i) => /include online payment/i.test(i.quote ?? ''))).toBe(true);
    expect(view.excluded?.some((i) => /no online payment/i.test(i.quote ?? ''))).toBe(true);
  });

  it('does not let a tentative later statement supersede a firm earlier one and keeps firm unordered conflicts unresolved', async () => {
    const tentativeReq = 'Customers reach us by email. Actually, maybe WhatsApp later if possible.';
    const tView = buildView(await analyze(tentativeReq));
    expect(tView.confirmed.some((i) => /\bemail\b/i.test(i.quote ?? ''))).toBe(true);
    expect(tView.superseded ?? []).toHaveLength(0);
    expect(tView.unclear.some((i) => /conflict/i.test(i.claim))).toBe(true);

    const ambiguousReq = 'Customers reach us by email. Customers contact us on WhatsApp.';
    const aView = buildView(await analyze(ambiguousReq));
    expect(aView.unclear.some((i) => /contradiction/i.test(i.claim))).toBe(true);
  });
});
