import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { analyze } from '../shared/pipeline.js';
import { buildTrustReport } from '../shared/trustReport.js';
import { TrustReportPanel } from '../src/components/TrustReportPanel.js';

describe('Trust report verification stats', () => {
  it('computes real counts in rule mode and clearly states AI was off', async () => {
    const state = await analyze('Build a modern website for my bakery. Budget is Rs 20,000.');
    expect(state.mode).toBe('fallback');
    const report = buildTrustReport(state);

    expect(report.aiOn).toBe(false);
    expect(report.notice).toMatch(/AI was off/i);
    expect(report.totalItems).toBe(state.items.length);
    expect(report.quotesVerified).toBe(state.items.filter((i) => i.quote !== null).length);
    expect(report.demotedCount).toBe(0);
    expect(report.inventedRemoved).toBe(0);

    const html = renderToStaticMarkup(createElement(TrustReportPanel, { state }));
    expect(html).toContain('Trust report');
    expect(html).toContain('AI was off');
    expect(html).toContain(String(report.totalItems));
  });

  it('counts verified quotes, demoted AI claims with exact reasons, and removed inventions accurately', async () => {
    const req = 'Build a website for my bakery. Customers can contact me. We do not need a login.';
    const state = await analyze(req, async () => ({
      projectType: 'website',
      confidence: 1,
      items: [
        { kind: 'confirmed', category: 'deliverable', quote: 'Build a website for my bakery', claim: 'Bakery website' },
        { kind: 'confirmed', category: 'feature', quote: 'Customers can contact me', claim: 'Contact form with email' },
        { kind: 'confirmed', category: 'feature', quote: 'do not need a login', claim: 'Login required' },
        { kind: 'confirmed', category: 'feature', quote: 'mobile push notifications', claim: 'Push notifications' },
      ],
    }));

    expect(state.mode).toBe('ai');
    const report = buildTrustReport(state);
    expect(report.aiOn).toBe(true);
    expect(report.totalItems).toBe(4);
    expect(report.quotesVerified).toBe(3);
    expect(report.demotedCount).toBe(3);
    expect(report.inventedRemoved).toBe(3);
    expect(report.demotedClaims).toHaveLength(3);

    const html = renderToStaticMarkup(createElement(TrustReportPanel, { state }));
    expect(html).toContain('AI verified by code');
    expect(html).toContain('Contact form with email');
    expect(html).toContain('Login required');
    expect(html).toContain('Push notifications');
  });
});
