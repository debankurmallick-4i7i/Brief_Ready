import { describe, expect, it } from 'vitest';
import {
  ESTIMATE_ASSUMPTIONS,
  ESTIMATE_LABEL,
  estimateEffort,
} from '../shared/effortTable.js';
import { analyze, buildView } from '../shared/pipeline.js';
import type { Item } from '../shared/types.js';
import { writeFallbackBrief } from '../shared/writtenBrief.js';

describe('Effort table and trust boundary (B3)', () => {
  it('computes per-feature and total hour ranges per project type, always labelled as Estimate', async () => {
    const req =
      'Build a 5 page website for my clinic. Customers should reach us via contact form and order kits online.';
    const state = await analyze(req);
    const view = buildView(state);
    const est = estimateEffort(state.projectType, view.confirmed);

    expect(est.label).toBe('Estimate, not a requirement');
    expect(est.assumptions).toBe(ESTIMATE_ASSUMPTIONS);
    expect(est.items.length).toBeGreaterThanOrEqual(2);
    for (const item of est.items) {
      expect(item.estimateTag).toBe(ESTIMATE_LABEL);
      expect(item.minHours).toBeGreaterThan(0);
      expect(item.maxHours).toBeGreaterThanOrEqual(item.minHours);
    }
    expect(est.totalMinHours).toBe(est.items.reduce((s, i) => s + i.minHours, 0));
    expect(est.totalMaxHours).toBe(est.items.reduce((s, i) => s + i.maxHours, 0));
  });

  it('ignores unclear/missing items so unconfirmed scope never inflates estimates', () => {
    const items: Item[] = [
      {
        id: 'u1',
        label: 'unclear',
        category: 'feature',
        claim: 'Online payment and dashboard',
        quote: 'maybe payment and dashboard',
        start: 0,
        end: 27,
        source: 'ai',
      },
    ];
    const est = estimateEffort('website', items);
    expect(est.items).toEqual([]);
    expect(est.totalMinHours).toBe(0);
    expect(est.totalMaxHours).toBe(0);
  });

  it('never inserts estimate hours or labels into confirmed items or the written brief', async () => {
    const req = 'Create a 5 page website for my bakery where people can order cakes online.';
    const state = await analyze(req);
    const view = buildView(state);
    const est = estimateEffort(state.projectType, view.confirmed);

    expect(est.totalMaxHours).toBeGreaterThan(0);
    expect(state.items.some((i) => i.claim.includes(ESTIMATE_LABEL) || /\bhours\b/i.test(i.claim))).toBe(false);
    expect(view.confirmed.some((i) => i.claim.includes(ESTIMATE_LABEL))).toBe(false);

    const written = writeFallbackBrief({ state, view });
    expect(written.body).not.toContain(ESTIMATE_LABEL);
    expect(written.body).not.toMatch(/\d+\s*hours/i);
  });
});
