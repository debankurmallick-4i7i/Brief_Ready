import { describe, expect, it } from 'vitest';
import { analyze, buildView } from '../shared/pipeline.js';
import {
  evaluateRealityCheck,
  formatRealityCheckForBrief,
  parseBudget,
  parseDeadline,
} from '../shared/realityCheck.js';

describe('Budget parser (B1)', () => {
  const cases: {
    name: string;
    input: string;
    expected: Partial<ReturnType<typeof parseBudget>> & { sliceCheck?: boolean };
  }[] = [
    {
      name: '₹ formatted INR',
      input: 'Need a site, budget is ₹15,000.',
      expected: { status: 'explicit', min: 15000, max: 15000, currency: 'INR', quote: '₹15,000', sliceCheck: true },
    },
    {
      name: 'Rs prefix',
      input: 'Our limit is Rs. 25,000 total.',
      expected: { status: 'explicit', min: 25000, max: 25000, currency: 'INR', quote: 'Rs. 25,000', sliceCheck: true },
    },
    {
      name: 'INR prefix with range',
      input: 'Budget INR 10,000 - 15,000.',
      expected: { status: 'explicit', min: 10000, max: 15000, currency: 'INR', quote: 'INR 10,000 - 15,000', sliceCheck: true },
    },
    {
      name: '$ USD',
      input: 'With a budget of $1,200 for this campaign.',
      expected: { status: 'explicit', min: 1200, max: 1200, currency: 'USD', quote: '$1,200', sliceCheck: true },
    },
    {
      name: 'USD text',
      input: 'Target spend USD 800 to 1200.',
      expected: { status: 'explicit', min: 800, max: 1200, currency: 'USD', quote: 'USD 800 to 1200', sliceCheck: true },
    },
    {
      name: 'Euro €',
      input: 'We can spend €500.',
      expected: { status: 'explicit', min: 500, max: 500, currency: 'EUR', quote: '€500', sliceCheck: true },
    },
    {
      name: 'Compact k range without currency symbol',
      input: 'Budget 10-15k.',
      expected: { status: 'explicit', min: 10000, max: 15000, currency: null, quote: '10-15k', sliceCheck: true },
    },
    {
      name: 'Lakh and lac',
      input: 'Allocated 1.5 lakh for the portal.',
      expected: { status: 'explicit', min: 150000, max: 150000, currency: 'INR', quote: '1.5 lakh', sliceCheck: true },
    },
    {
      name: 'Crore',
      input: 'Enterprise fund 1.2 crore.',
      expected: { status: 'explicit', min: 12000000, max: 12000000, currency: 'INR', quote: '1.2 crore', sliceCheck: true },
    },
    {
      name: 'Bengali digits & হাজার + টাকা',
      input: 'আমার বাজেট ১৫ হাজার টাকা।',
      expected: { status: 'explicit', min: 15000, max: 15000, currency: 'INR', quote: '১৫ হাজার টাকা', sliceCheck: true },
    },
    {
      name: 'Bengali comma digits with ₹',
      input: 'মোট খরচ ₹১৫,০০০ থেকে ₹২০,০০০।',
      expected: { status: 'explicit', min: 15000, max: 20000, currency: 'INR', quote: '₹১৫,০০০ থেকে ₹২০,০০০', sliceCheck: true },
    },
    {
      name: 'Devanagari digits & हज़ार + रुपये',
      input: 'मेरा बजट १०-१५ हज़ार रुपये है।',
      expected: { status: 'explicit', min: 10000, max: 15000, currency: 'INR', quote: '१०-१५ हज़ार रुपये', sliceCheck: true },
    },
    {
      name: 'Devanagari digits with ₹',
      input: 'बजट ₹२५,००० है।',
      expected: { status: 'explicit', min: 25000, max: 25000, currency: 'INR', quote: '₹२५,०००', sliceCheck: true },
    },
    {
      name: 'Ambiguous unitless budget flagged, never guessed',
      input: 'Build a website. Budget is 15.',
      expected: { status: 'ambiguous', currency: null, quote: 'Budget is 15', sliceCheck: true },
    },
    {
      name: 'Vague budget phrase flagged',
      input: 'Want a website that is affordable.',
      expected: { status: 'vague', quote: 'affordable', sliceCheck: true },
    },
    {
      name: 'Non-money k count (10k followers) ignored',
      input: 'Grow my page to 10k followers.',
      expected: { status: 'none', quote: null },
    },
    {
      name: 'No budget mentioned',
      input: 'Build me an Android app for my gym.',
      expected: { status: 'none', quote: null },
    },
    {
      name: 'Prefers amount next to budget word over earlier unit price (cakes at Rs 500 each)',
      input: 'My bakery sells cakes at Rs 500 each, budget is Rs 20,000.',
      expected: { status: 'explicit', min: 20000, max: 20000, currency: 'INR', quote: 'Rs 20,000', sliceCheck: true },
    },
    {
      name: 'Prefers budget word in Bengali and Hindi over prices/sales',
      input: 'প্রতি কেক ₹৫০০ দামে বিক্রি করি, মোট বিক্রি ₹১ লাখ, তবে ওয়েবসাইটের বাজেট ₹২০,০০০।',
      expected: { status: 'explicit', min: 20000, max: 20000, currency: 'INR', quote: '₹২০,০০০', sliceCheck: true },
    },
    {
      name: 'Prefers Hindi budget cue over earlier revenue/visitor figures',
      input: 'हर महीने 50k visitors आते हैं और ₹500 प्रति आइटम कीमत है, वेबसाइट का बजट ₹30,000 है।',
      expected: { status: 'explicit', min: 30000, max: 30000, currency: 'INR', quote: '₹30,000', sliceCheck: true },
    },
    {
      name: 'Ignores standalone sales, prices, and visitor counts',
      input: 'We sell courses priced at ₹2,500 per student, have monthly revenue of ₹4 lakh, and get 80k visitors.',
      expected: { status: 'none', quote: null },
    },
    {
      name: 'Returns ambiguous when multiple amounts or unlabelled amounts leave uncertainty',
      input: 'Need a website for my shop, maybe $500 or $1,500.',
      expected: { status: 'ambiguous', currency: null, sliceCheck: true },
    },
    {
      name: 'Returns ambiguous for unlabelled bare money figure with no budget wording',
      input: 'Build a bakery site. ₹20,000.',
      expected: { status: 'ambiguous', currency: null, quote: '₹20,000', sliceCheck: true },
    },
  ];

  for (const tc of cases) {
    it(tc.name, () => {
      const res = parseBudget(tc.input);
      expect(res.status).toBe(tc.expected.status);
      if (tc.expected.min !== undefined) expect(res.min).toBe(tc.expected.min);
      if (tc.expected.max !== undefined) expect(res.max).toBe(tc.expected.max);
      if (tc.expected.currency !== undefined) expect(res.currency).toBe(tc.expected.currency);
      if (tc.expected.quote !== undefined) expect(res.quote).toBe(tc.expected.quote);
      if (tc.expected.sliceCheck && res.start !== null && res.end !== null) {
        expect(tc.input.slice(res.start, res.end)).toBe(res.quote);
      }
    });
  }
});

describe('Deadline parser with injectable today (B2)', () => {
  const TODAY = new Date(2026, 11, 1); // 2026-12-01

  it('parses absolute calendar dates ("by 20 Dec", "20/12/2026", ISO, Indic)', () => {
    const r1 = parseDeadline('Need the site ready by 20 Dec.', TODAY);
    expect(r1).toMatchObject({ status: 'explicit', dateIso: '2026-12-20', daysAvailable: 19, soft: false });
    expect('Need the site ready by 20 Dec.'.slice(r1.start!, r1.end!)).toBe(r1.quote);

    const r2 = parseDeadline('Launch deadline: 20/12/2026.', TODAY);
    expect(r2).toMatchObject({ status: 'explicit', dateIso: '2026-12-20', daysAvailable: 19, soft: false });

    const r3 = parseDeadline('डेडलाइन २० दिसंबर है।', TODAY);
    expect(r3).toMatchObject({ status: 'explicit', dateIso: '2026-12-20', daysAvailable: 19, soft: false });

    // Wraps to next year if month/day without year is already past relative to TODAY
    const r4 = parseDeadline('Ready by 15 Jan.', TODAY);
    expect(r4).toMatchObject({ status: 'explicit', dateIso: '2027-01-15', daysAvailable: 45, soft: false });
  });

  it('parses relative deadlines against fixed today', () => {
    const r1 = parseDeadline('Launch in 2 weeks.', TODAY);
    expect(r1).toMatchObject({ status: 'relative', dateIso: '2026-12-15', daysAvailable: 14, soft: false });

    const r2 = parseDeadline('Maybe ready by next month.', TODAY);
    expect(r2).toMatchObject({ status: 'soft', dateIso: '2027-01-01', daysAvailable: 31, soft: true });

    const r3 = parseDeadline('काम १० दिनों में चाहिए।', TODAY);
    expect(r3).toMatchObject({ status: 'relative', dateIso: '2026-12-11', daysAvailable: 10, soft: false });
  });

  it('reports hedged dates as soft and fuzzy/ASAP deadlines as vague without inventing dates', () => {
    const soft = parseDeadline('Target launch ideally by 20 Dec.', TODAY);
    expect(soft.status).toBe('soft');
    expect(soft.soft).toBe(true);
    expect(soft.dateIso).toBe('2026-12-20');
    expect(soft.quote).toContain('ideally by 20 Dec');

    const fuzzy = parseDeadline('Need it before Diwali.', TODAY);
    expect(fuzzy.status).toBe('vague');
    expect(fuzzy.soft).toBe(true);
    expect(fuzzy.dateIso).toBeUndefined();
    expect(fuzzy.quote).toBe('before Diwali');

    const asap = parseDeadline('Build it as soon as possible.', TODAY);
    expect(asap.status).toBe('vague');
    expect(asap.dateIso).toBeUndefined();

    const none = parseDeadline('Build a website for my bakery.', TODAY);
    expect(none).toEqual({ status: 'none', soft: false, quote: null, start: null, end: null });
  });

  it('rejects 24/7, past dates like opened on 5 March 2019, and dates lacking deadline wording', () => {
    const support = parseDeadline('Build a site with 24/7 customer support.', TODAY);
    expect(support).toEqual({ status: 'none', soft: false, quote: null, start: null, end: null });

    const opened = parseDeadline('My bakery opened on 5 March 2019 and needs an ordering site.', TODAY);
    expect(opened).toEqual({ status: 'none', soft: false, quote: null, start: null, end: null });

    const noCueFuture = parseDeadline('Our annual bake sale is on 20 Dec 2026. Build a site.', TODAY);
    expect(noCueFuture).toEqual({ status: 'none', soft: false, quote: null, start: null, end: null });

    // Skips past historical date and finds the real future deadline later in the message
    const mixed = parseDeadline('Shop opened on 5 March 2019, and I need the new site ready by 20 Dec.', TODAY);
    expect(mixed).toMatchObject({ status: 'explicit', dateIso: '2026-12-20', daysAvailable: 19, soft: false });

    // Clamps "next month" cleanly across shorter months (Jan 31 -> Feb 28, not Mar 3)
    const jan31 = new Date(2026, 0, 31);
    const nextMonthClamped = parseDeadline('Need the app ready by next month.', jan31);
    expect(nextMonthClamped).toMatchObject({ status: 'relative', dateIso: '2026-02-28', daysAvailable: 28, soft: false });

    // Ignores "next month" without deadline wording
    const nextMonthNonDeadline = parseDeadline('Our team grows next month so we want a site.', TODAY);
    expect(nextMonthNonDeadline).toEqual({ status: 'none', soft: false, quote: null, start: null, end: null });
  });
});

describe('Reality check verdicts and boundary cases (B4)', () => {
  const TODAY = new Date(2026, 11, 1); // 2026-12-01

  it('returns cannot_tell when rate or hours/week are empty even when explicit budget/deadline exist', async () => {
    const req =
      'Build a 5 page website for my clinic. Customers can order kits online. Budget is ₹25,000. Ready by 20 Dec.';
    const state = await analyze(req);
    const view = buildView(state);
    const report = evaluateRealityCheck({ state, view, today: TODAY });

    expect(report.budgetCheck.verdict).toBe('cannot_tell');
    expect(report.budgetCheck.reason).toMatch(/without your hourly rate/i);
    expect(report.budgetCheck.quote).toBe('₹25,000');

    expect(report.deadlineCheck.verdict).toBe('cannot_tell');
    expect(report.deadlineCheck.reason).toMatch(/weekly hours/i);
    expect(report.deadlineCheck.quote).toBe('by 20 Dec');
  });

  it('flags conflict, tight, and fits accurately across boundary rates and capacities', async () => {
    const req =
      'Build a 5 page website for my clinic with an order form. Budget is ₹50,000. Deadline is 20 December.';
    const state = await analyze(req);
    const view = buildView(state);
    // Estimate: web-multi-page (14-28) + web-ordering (10-24) = 24-52 hrs

    // Conflict on both: ₹2500/hr -> min 60,000 > ₹50,000; 7 hrs/wk -> 24 hrs needs 24 days > 19 days
    const conflict = evaluateRealityCheck({ state, view, hourlyRate: 2500, hoursPerWeek: 7, today: TODAY });
    expect(conflict.overall).toBe('conflict');
    expect(conflict.budgetCheck.verdict).toBe('conflict');
    expect(conflict.deadlineCheck.verdict).toBe('conflict');

    // Tight on both: ₹1500/hr -> min 36,000 <= 50,000 < max 78,000; 14 hrs/wk -> 12..26 days vs 19 days
    const tight = evaluateRealityCheck({ state, view, hourlyRate: 1500, hoursPerWeek: 14, today: TODAY });
    expect(tight.overall).toBe('tight');
    expect(tight.budgetCheck.verdict).toBe('tight');
    expect(tight.deadlineCheck.verdict).toBe('tight');

    // Fits on both: ₹800/hr -> max 41,600 <= 50,000; 30 hrs/wk -> max 13 days <= 19 days
    const fits = evaluateRealityCheck({ state, view, hourlyRate: 800, hoursPerWeek: 30, today: TODAY });
    expect(fits.overall).toBe('fits');
    expect(fits.budgetCheck.verdict).toBe('fits');
    expect(fits.deadlineCheck.verdict).toBe('fits');
  });

  it('never invents numbers for vague or missing budget/deadline', async () => {
    const req = 'Hey, I run a bakery and want a website. Ideally before Diwali, and cheap.';
    const state = await analyze(req);
    const view = buildView(state);
    const report = evaluateRealityCheck({ state, view, hourlyRate: 1000, hoursPerWeek: 25, today: TODAY });

    expect(report.budgetCheck.verdict).toBe('cannot_tell');
    expect(report.budgetCheck.quote).toBe('cheap');
    expect(report.budget.min).toBeUndefined();

    expect(report.deadlineCheck.verdict).toBe('cannot_tell');
    expect(report.deadlineCheck.quote).toBe('Ideally before Diwali');
    expect(report.deadline.dateIso).toBeUndefined();
  });

  it('derives developer cut suggestions from largest effort items and formats labelled brief appendix (B5)', async () => {
    const req =
      'Build a 5 page website for my clinic with an order form and contact form. Budget is ₹30,000. Deadline is 12 December.';
    const state = await analyze(req);
    const view = buildView(state);
    const report = evaluateRealityCheck({
      state,
      view,
      hourlyRate: 2000,
      hoursPerWeek: 10,
      today: TODAY,
    });

    expect(report.overall).toBe('conflict');
    expect(report.suggestions.length).toBeGreaterThanOrEqual(2);
    expect(report.suggestions[0]).toMatch(/^Suggestion \(for developer\): Consider moving/i);
    expect(report.suggestions[0]).toContain('Multi-page website');

    const appendix = formatRealityCheckForBrief(report);
    expect(appendix).toContain('Estimate, not a requirement');
    expect(appendix).toContain('Budget check [conflict]');
    expect(appendix).toContain('Deadline check [conflict]');
  });
});
