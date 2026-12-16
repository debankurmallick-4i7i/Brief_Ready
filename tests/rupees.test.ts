import { describe, expect, it } from 'vitest';
import {
  detectClientCurrency,
  enforceOptionCurrency,
  formatIndianRupees,
  formatRupeeStrings,
  localQuestionOptions,
} from '../shared/questionBank.js';
import { QUESTION_SYSTEM, normaliseQuestionOptions } from '../shared/questionIdeas.js';
import { analyze, applyAnswer, buildView } from '../shared/pipeline.js';
import { evaluateRealityCheck } from '../shared/realityCheck.js';

describe('Rupees by default with Indian grouping', () => {
  it('formats Rupee numbers with Indian 3,2,2 grouping', () => {
    expect(formatIndianRupees(25000)).toBe('₹25,000');
    expect(formatIndianRupees(150000)).toBe('₹1,50,000');
    expect(formatIndianRupees(1250000)).toBe('₹12,50,000');

    expect(formatRupeeStrings('Rs. 25000 – Rs 150000')).toBe('₹25,000 – ₹1,50,000');
    expect(formatRupeeStrings('INR 150,000')).toBe('₹1,50,000');
    expect(formatRupeeStrings('₹২৫০০০ থেকে ₹১৫০০০০')).toBe('₹২৫,০০০ থেকে ₹১,৫০,০০০');
  });

  it('uses ₹ with Indian grouping across en, bn, and hi question bank options', () => {
    const en = localQuestionOptions(['What is your budget, as a number or a range?'], 'en')[0].options;
    expect(en).toContain('₹25,000 – ₹75,000');
    expect(en).toContain('₹75,000 – ₹1,50,000');
    expect(en.some((o) => /\$|USD|EUR|GBP/.test(o))).toBe(false);

    const bn = localQuestionOptions(['আপনার বাজেট কত?'], 'bn')[0].options;
    expect(bn).toContain('₹২৫,০০০ – ₹৭৫,০০০');
    expect(bn).toContain('₹৭৫,০০০ – ₹১,৫০,০০০');

    const hi = localQuestionOptions(['आपका बजट कितना है?'], 'hi')[0].options;
    expect(hi).toContain('₹२५,००० – ₹७५,०००');
    expect(hi).toContain('₹७५,००० – ₹१,५०,०००');
  });

  it('states Indian Rupee defaults and non-conversion rules in QUESTION_SYSTEM', () => {
    expect(QUESTION_SYSTEM).toContain('₹25,000');
    expect(QUESTION_SYSTEM).toContain('₹1,50,000');
    expect(QUESTION_SYSTEM).toMatch(/never convert/i);
  });

  it('rejects USD/EUR AI options when client gave no currency, and normalises Indian grouping', () => {
    const question = 'What is your budget, as a number or a range?';
    const request = 'Build a bakery website. Need online cake orders.';

    // All dollar options from AI -> stripped, leaving < 2 options so bad AI set is discarded
    const badDollarAi = {
      questions: [
        {
          question,
          options: ['$500 – $1,000', '$1,000 – $3,000', 'Above $3,000', 'Not sure yet'],
        },
      ],
    };
    expect(normaliseQuestionOptions(badDollarAi, [question], request)).toEqual([]);

    // Mixed unformatted INR / Rs strings -> reformatted to ₹ + Indian grouping
    const messyRupeeAi = {
      questions: [
        {
          question,
          options: ['Rs. 25000 – 50000', 'INR 150,000', 'Above ₹200000', 'Not sure yet'],
        },
      ],
    };
    const cleaned = normaliseQuestionOptions(messyRupeeAi, [question], request);
    expect(cleaned[0]?.options).toEqual(['₹25,000 – 50000', '₹1,50,000', 'Above ₹2,00,000', 'Not sure yet']);
  });

  it('preserves dollars or other foreign currencies verbatim without converting to ₹', async () => {
    const usdRequest = 'Need a bakery website with ordering. Budget is around $1,200.';
    expect(detectClientCurrency(usdRequest)).toBe('USD');

    // Local question options do not overwrite dollars with ₹ ranges
    const localOpts = localQuestionOptions(['What is your budget?'], 'en', usdRequest)[0].options;
    expect(localOpts.some((o) => /₹|rs\.?|inr/i.test(o))).toBe(false);
    expect(localOpts).toContain('Keep the exact budget I wrote');

    // AI options attempting to convert $ into ₹ are rejected; options in $ are preserved
    expect(
      enforceOptionCurrency(['₹1,00,000', 'Around $1,200', 'Flexible up to $1,500', 'Not sure yet'], usdRequest),
    ).toEqual(['Around $1,200', 'Flexible up to $1,500', 'Not sure yet']);

    // Reality check also keeps EUR / USD exact as written
    const eurState = await analyze('Build an e-commerce website with budget €2,500.');
    const eurReport = evaluateRealityCheck({ state: eurState, view: buildView(eurState) });
    expect(eurReport.budget.status).toBe('explicit');
    expect(eurReport.budget.currency).toBe('EUR');
    if (eurReport.budget.status === 'explicit') {
      expect(eurReport.budget.min).toBe(2500);
      expect(eurReport.budget.quote).toBe('€2,500');
    }

    const ansState = applyAnswer(await analyze('Need a bakery site.'), { decisionId: 'budget' }, '$1,500 max');
    expect(ansState.items.find((i) => i.decisionId === 'budget')?.claim).toBe('Budget: $1,500 max');
    const ansReport = evaluateRealityCheck({ state: ansState, view: buildView(ansState) });
    expect(ansReport.budget.status).toBe('explicit');
    expect(ansReport.budget.currency).toBe('USD');
  });
});
