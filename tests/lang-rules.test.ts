import { describe, expect, it } from 'vitest';
import { analyze, buildView } from '../shared/pipeline.js';
import { findQuote } from '../shared/quote.js';

describe('Bengali and Hindi rule-based analysis and checklists (A5)', () => {
  it('completes fallback analysis on a Bengali request and flags vague terms', async () => {
    const req =
      'আমার বেকারির জন্য একটি আধুনিক ও সুন্দর ওয়েবসাইট চাই। গ্রাহকরা কেক অর্ডার করতে পারবে এবং সহজ হতে হবে। জলদি দরকার, কম বাজেটে।';
    const state = await analyze(req);
    expect(state.mode).toBe('fallback');
    expect(state.projectType).toBe('website');

    const view = buildView(state);
    expect(view.confirmed.length).toBeGreaterThanOrEqual(2);
    for (const c of view.confirmed) {
      expect(c.quote).not.toBeNull();
      expect(findQuote(state.original, c.quote!)).not.toBeNull();
    }

    const vagueQuotes = view.unclear.map((u) => u.quote);
    expect(vagueQuotes).toContain('আধুনিক');
    expect(vagueQuotes).toContain('সুন্দর');
    expect(vagueQuotes).toContain('সহজ');
    expect(vagueQuotes).toContain('জলদি');
    expect(vagueQuotes).toContain('কম বাজেটে');
  });

  it('completes fallback analysis on a Hindi request and covers concrete decisions', async () => {
    const req =
      'मुझे मेरी दुकान के लिए ५ पेज की आधुनिक वेबसाइट बनवानी है। ग्राहक व्हाट्सएप पर ऑर्डर कर सकें। बजट १५,००० रुपये है और डेडलाइन २० दिसंबर है।';
    const state = await analyze(req);
    expect(state.mode).toBe('fallback');
    expect(state.projectType).toBe('website');

    const view = buildView(state);
    expect(view.confirmed.length).toBeGreaterThanOrEqual(2);
    expect(view.unclear.some((u) => u.quote === 'आधुनिक')).toBe(true);

    const missingIds = view.missing.map((m) => m.decisionId);
    expect(missingIds).not.toContain('budget');
    expect(missingIds).not.toContain('deadline');
    expect(missingIds).not.toContain('pages');
    expect(missingIds).not.toContain('ordering_method');
  });

  it('recognizes Hindi vague terms (सुंदर, जल्दी, आसान, कम बजट) and Bengali fuzzy deadline', async () => {
    const hiReq = 'मुझे एक सुंदर वेबसाइट जल्दी चाहिए, बहुत आसान हो और कम बजट में बने।';
    const hiView = buildView(await analyze(hiReq));
    const hiQuotes = hiView.unclear.map((u) => u.quote);
    expect(hiQuotes).toContain('सुंदर');
    expect(hiQuotes).toContain('जल्दी');
    expect(hiQuotes).toContain('आसान');
    expect(hiQuotes).toContain('कम बजट');

    const bnReq = 'আমার ওয়েবসাইট চাই। পুজোর আগে তাড়াতাড়ি দরকার।';
    const bnView = buildView(await analyze(bnReq));
    expect(bnView.unclear.some((u) => u.decisionId === 'deadline' && u.quote?.includes('পুজোর আগে'))).toBe(true);
    expect(bnView.missing.some((m) => m.decisionId === 'deadline')).toBe(false);
  });
});
