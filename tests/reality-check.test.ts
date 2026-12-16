import { describe, expect, it } from 'vitest';
import { parseBudget } from '../shared/realityCheck.js';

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
