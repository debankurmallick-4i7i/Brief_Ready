import { describe, expect, it } from 'vitest';
import { analyze, buildView } from '../shared/pipeline.js';
import { findContradictions, verifyItems } from '../shared/verify.js';
import { findQuote } from '../shared/quote.js';

const text = 'Build a modern website for my business as soon as possible. I need customers to be able to contact me.';

describe('quote matching', () => {
  it('finds a quote ignoring case and whitespace', () => {
    expect(findQuote(text, 'build a  modern website')).not.toBeNull();
  });
  it('rejects words that are not in the request', () => {
    expect(findQuote(text, 'contact form with email')).toBeNull();
  });
});

describe('verifier', () => {
  it('keeps a faithful Confirmed item', () => {
    const [item] = verifyItems(text, [{ kind: 'confirmed', category: 'feature',
      quote: 'customers to be able to contact me', claim: 'Customers must be able to contact the client' }]);
    expect(item.label).toBe('confirmed');
    expect(item.quote).toBe('customers to be able to contact me');
  });
  it('demotes a claim that invents a contact form', () => {
    const [item] = verifyItems(text, [{ kind: 'confirmed', category: 'feature',
      quote: 'customers to be able to contact me', claim: 'Site needs a contact form with email' }]);
    expect(item.label).toBe('unclear');
    expect(item.demotedReason).toMatch(/form|email/);
  });
  it('demotes an item whose quote is not in the text', () => {
    const [item] = verifyItems(text, [{ kind: 'confirmed', category: 'feature',
      quote: 'with an online shop', claim: 'Online shop' }]);
    expect(item.label).toBe('unclear');
    expect(item.quote).toBeNull();
  });
  it('demotes a claim that invents a number', () => {
    const [item] = verifyItems(text, [{ kind: 'confirmed', category: 'deliverable',
      quote: 'Build a modern website', claim: 'Build a 5 page website' }]);
    expect(item.label).toBe('unclear');
  });
  it('demotes a Confirmed item that contains a hedge word', () => {
    const soft = 'I need it before Diwali ideally.';
    const [item] = verifyItems(soft, [{ kind: 'confirmed', category: 'deadline',
      quote: 'before Diwali ideally', claim: 'Ready before Diwali' }]);
    expect(item.label).toBe('unclear');
    expect(item.demotedReason).toMatch(/ideally/i);
    expect(item.question).toBe('Is this a hard deadline? What exact date?');
  });
  it('keeps faithful formatted numbers and hyphenated tech terms Confirmed', () => {
    const budgetText = 'Create a website with e-mail alerts. Budget is 15,000 rupees.';
    const items = verifyItems(budgetText, [
      { kind: 'confirmed', category: 'budget', quote: 'Budget is 15,000 rupees', claim: 'Budget is 15000 rupees' },
      { kind: 'confirmed', category: 'feature', quote: 'with e-mail alerts', claim: 'Send email alerts' },
    ]);
    expect(items[0].label).toBe('confirmed');
    expect(items[1].label).toBe('confirmed');
  });

  it('keeps faithful translated claims with Bengali/Devanagari digits and transliterated tools Confirmed', () => {
    const req = 'আমাদের ৫ পাতার ওয়েবসাইট ও পেমেন্ট দরকার, বাজেট ১৫,০০০ টাকা। मुझे ५ पेज की वेबसाइट और व्हाट्सएप ऑर्डरिंग चाहिए।';
    const items = verifyItems(req, [
      { kind: 'confirmed', category: 'deliverable', quote: 'আমাদের ৫ পাতার ওয়েবসাইট ও পেমেন্ট দরকার', claim: '5 page website with payment' },
      { kind: 'confirmed', category: 'budget', quote: 'বাজেট ১৫,০০০ টাকা', claim: 'Budget is 15000 rupees' },
      { kind: 'confirmed', category: 'feature', quote: 'मुझे ५ पेज की वेबसाइट और व्हाट्सएप ऑर्डरिंग चाहिए', claim: 'Website with 5 pages and WhatsApp ordering' },
    ]);
    expect(items[0].label).toBe('confirmed');
    expect(items[1].label).toBe('confirmed');
    expect(items[2].label).toBe('confirmed');
  });

  it('demotes translated claims that invent a number, named tool, or contain Bengali/Hindi hedges', () => {
    const req = 'আমার বেকারির জন্য ওয়েবসাইট চাই। বাজেট আনুমানিক ১৫,০০০ টাকা। मुझे शायद अगले महीने तक वेबसाइट चाहिए और लगभग १०,००० बजट है। अगर हो सके तो जल्दी।';
    const items = verifyItems(req, [
      { kind: 'confirmed', category: 'deliverable', quote: 'আমার বেকারির জন্য ওয়েবসাইট চাই', claim: 'Build a 6 page website' },
      { kind: 'confirmed', category: 'deliverable', quote: 'আমার বেকারির জন্য ওয়েবসাইট চাই', claim: 'Build a Shopify website' },
      { kind: 'confirmed', category: 'budget', quote: 'বাজেট আনুমানিক ১৫,০০০ টাকা', claim: 'Budget is 15000 rupees' },
      { kind: 'confirmed', category: 'deadline', quote: 'मुझे शायद अगले महीने तक वेबसाइट चाहिए', claim: 'Ready next month' },
      { kind: 'confirmed', category: 'budget', quote: 'लगभग १०,००० बजट है', claim: 'Budget is 10000' },
      { kind: 'confirmed', category: 'constraint', quote: 'अगर हो सके तो जल्दी', claim: 'Fast delivery' },
    ]);
    expect(items.every((i) => i.label === 'unclear')).toBe(true);
    expect(items[0].demotedReason).toMatch(/number 6/);
    expect(items[1].demotedReason).toMatch(/shopify/);
    expect(items[2].demotedReason).toContain('আনুমানিক');
    expect(items[3].demotedReason).toContain('शायद');
    expect(items[4].demotedReason).toContain('लगभग');
    expect(items[5].demotedReason).toContain('अगर हो सके');
  });

  it('demotes flipped negation claims in English, Bengali, and Hindi, while keeping unrelated negations Confirmed', () => {
    // 1. Flipped claims -> MUST demote to Unclear
    const flippedCases = [
      { req: 'We do not need a login.', quote: 'do not need a login', claim: 'Login required' },
      { req: 'Build a site without a blog.', quote: 'without a blog', claim: 'Include blog' },
      { req: 'No payment needed.', quote: 'No payment needed', claim: 'Online payment support' },
      { req: 'আমাদের লগইন লাগবে না।', quote: 'লগইন লাগবে না', claim: 'Login required' },
      { req: 'অ্যাডমিন প্যানেল নেই, শুধু পেজ চাই।', quote: 'অ্যাডমিন প্যানেল নেই', claim: 'Admin panel' },
      { req: 'পেমেন্ট না, শুধু ক্যাটালগ।', quote: 'পেমেন্ট না', claim: 'Payment integration' },
      { req: 'हमें लॉगिन नहीं चाहिए।', quote: 'लॉगिन नहीं चाहिए', claim: 'Login required' },
      { req: 'बिना पेमेंट की वेबसाइट बनानी है।', quote: 'बिना पेमेंट', claim: 'Payment integration' },
    ];

    for (const c of flippedCases) {
      const [item] = verifyItems(c.req, [{ kind: 'confirmed', category: 'feature', quote: c.quote, claim: c.claim }]);
      expect(item.label).toBe('unclear');
      expect(item.demotedReason).toMatch(/negation|polarity/i);
    }

    // 2. Negation is about something else -> MUST NOT demote
    const validCases = [
      { req: 'We do not want a blog, but we need a login.', quote: 'We do not want a blog, but we need a login', claim: 'Need a login' },
      { req: 'Build a shop without a chatbot and with payment.', quote: 'Build a shop without a chatbot and with payment', claim: 'Shop with payment' },
      { req: 'ব্লগ লাগবে না, কিন্তু পেমেন্ট দরকার।', quote: 'ব্লগ লাগবে না, কিন্তু পেমেন্ট দরকার', claim: 'Payment needed' },
      { req: 'ब्लॉग नहीं चाहिए, लेकिन लॉगिन ज़रूरी है।', quote: 'ब्लॉग नहीं चाहिए, लेकिन लॉगिन ज़रूरी है', claim: 'Login needed' },
    ];

    for (const v of validCases) {
      const [item] = verifyItems(v.req, [{ kind: 'confirmed', category: 'feature', quote: v.quote, claim: v.claim }]);
      expect(item.label).toBe('confirmed');
    }
  });

  it('flags contradictions like "5 pages" vs "single page" and asks one clear question', async () => {
    const req = 'I need a single page website for my bakery. Also build 5 pages for cakes and prices.';
    const contradictions = findContradictions(req);
    expect(contradictions).toHaveLength(1);
    expect(contradictions[0].label).toBe('unclear');
    expect(contradictions[0].decisionId).toBe('pages');
    expect(contradictions[0].question).toMatch(/single page.*5 pages/i);

    const view = buildView(await analyze(req));
    const pageQuestions = view.questions.filter((q) => /single page.*5 pages/i.test(q.text));
    expect(pageQuestions).toHaveLength(1);

    // Feature affirmative vs negative contradiction in the same request
    const featureConflict = findContradictions('Customers need login to order. Actually we do not need login.');
    expect(featureConflict).toHaveLength(1);
    expect(featureConflict[0].question).toMatch(/login/i);
  });
});
