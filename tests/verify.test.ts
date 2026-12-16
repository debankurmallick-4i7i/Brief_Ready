import { describe, expect, it } from 'vitest';
import { verifyItems } from '../shared/verify.js';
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
});
