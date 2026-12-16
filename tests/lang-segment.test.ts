import { describe, expect, it } from 'vitest';
import { detectLanguage, detectScriptStats, dominantLanguage } from '../shared/lang.js';
import { segment } from '../shared/segment.js';

describe('script and language detection (A2)', () => {
  it('detects pure English, Bengali, and Hindi requests', () => {
    expect(detectLanguage('Build a website for my bakery with online cake orders.')).toBe('en');
    expect(detectLanguage('আমার বেকারির জন্য একটি ওয়েবসাইট তৈরি করতে চাই।')).toBe('bn');
    expect(detectLanguage('मेरी बेकरी के लिए एक वेबसाइट बनवानी है।')).toBe('hi');
  });

  it('does not misclassify Bengali text ending with danda as mixed with Hindi', () => {
    const bnWithDanda = 'আমার দোকানের জন্য ওয়েবসাইট চাই। আর পেমেন্ট লাগবে॥';
    expect(detectLanguage(bnWithDanda)).toBe('bn');
    expect(detectScriptStats(bnWithDanda).counts.hi).toBe(0);
  });

  it('detects mixed-language requests and resolves dominant script', () => {
    const bnMixed = 'আমার একটি ecommerce website এবং WhatsApp ordering দরকার।';
    expect(detectLanguage(bnMixed)).toBe('mixed');
    expect(['bn', 'en']).toContain(dominantLanguage(bnMixed));

    const hiMixed = 'मुझे अपनी बेकरी की दुकान के लिए एक website और WhatsApp ऑर्डरिंग चाहिए।';
    expect(detectLanguage(hiMixed)).toBe('mixed');
    expect(dominantLanguage(hiMixed)).toBe('hi');

    const enMixed = 'Build a responsive ecommerce website with online booking for আমার বেকারির দোকান।';
    expect(detectLanguage(enMixed)).toBe('mixed');
    expect(dominantLanguage(enMixed)).toBe('en');

    const hiBnMixed = 'আমি ওয়েবসাইট চাই और मुझे मोबाइल ऐप भी चाहिए।';
    expect(detectLanguage(hiBnMixed)).toBe('mixed');
  });

  it('handles empty or symbol-only input gracefully', () => {
    expect(detectLanguage('')).toBe('en');
    expect(detectLanguage('₹15,000 ???')).toBe('en');
  });
});

describe('multilingual sentence segmentation (A2)', () => {
  it('splits on danda ।, double danda ॥, ?, !, ., and newlines with exact offsets', () => {
    const mixed =
      '  আমার ওয়েবসাইট চাই। পেমেন্ট লাগবে॥\nCan it support UPI? मुझे जल्दी चाहिए!\nDone.  ';
    const parts = segment(mixed);
    expect(parts.map((p) => p.text)).toEqual([
      'আমার ওয়েবসাইট চাই।',
      'পেমেন্ট লাগবে॥',
      'Can it support UPI?',
      'मुझे जल्दी चाहिए!',
      'Done.',
    ]);
    for (const part of parts) {
      expect(mixed.slice(part.start, part.end)).toBe(part.text);
    }
  });
});
