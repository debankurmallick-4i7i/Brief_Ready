import { describe, expect, it } from 'vitest';
import { findQuote } from '../shared/quote.js';

describe('quote matching with normalization and offset map (A1)', () => {
  it('matches NFC quote against NFD (decomposed) original text and slices exact original', () => {
    // Decomposed Bengali: ক + ে + া (কো), য + ় (য়), ড + ় (ড়), and Latin café (e + U+0301)
    const original = 'আমার \u0995\u09C7\u09BE\u09A5\u09BE\u09AF\u09BC \u09AC\u09BE\u09A1\u09BC\u09BF এবং cafe\u0301 ওয়েবসাইট চাই।';
    const banglaQuote = 'কোথায় বাড়ি'.normalize('NFC');
    const hit1 = findQuote(original, banglaQuote);
    expect(hit1).not.toBeNull();
    expect(original.slice(hit1!.start, hit1!.end)).toBe('\u0995\u09C7\u09BE\u09A5\u09BE\u09AF\u09BC \u09AC\u09BE\u09A1\u09BC\u09BF');

    const cafeHit = findQuote(original, 'café'.normalize('NFC'));
    expect(cafeHit).not.toBeNull();
    expect(original.slice(cafeHit!.start, cafeHit!.end)).toBe('cafe\u0301');
  });

  it('matches NFD quote against NFC original text (Bengali & Hindi)', () => {
    const hindiOriginal = 'मुझे बड़ी और नई वेबसाइट चाहिए॥';
    const nfdQuote = 'बड़ी और नई वेबसाइट'.normalize('NFD');
    const hit = findQuote(hindiOriginal, nfdQuote);
    expect(hit).not.toBeNull();
    expect(hindiOriginal.slice(hit!.start, hit!.end)).toBe('बड़ी और नई वेबसाइट');
  });

  it('handles ZWJ, ZWNJ, and zero-width spaces while preserving exact original slice', () => {
    const original = 'আমাদের একটি অ\u200D্যাপ\u200C এবং \u200Bর\u09CD\u200Dযাপিড ডেলিভারি দরকার।';
    const hit = findQuote(original, 'অ্যাপ এবং র\u09CDযাপিড ডেলিভারি');
    expect(hit).not.toBeNull();
    expect(original.slice(hit!.start, hit!.end)).toBe('অ\u200D্যাপ\u200C এবং \u200Bর\u09CD\u200Dযাপিড ডেলিভারি');
  });

  it('normalizes danda ।, double danda ॥, curly quotes, and whitespace', () => {
    const original = '“সবার\n  জন্য” সহজ সাইট চাই।\u0964  আর পেমেন্ট॥';
    const hit = findQuote(original, '"সবার জন্য" সহজ সাইট চাই.');
    expect(hit).not.toBeNull();
    expect(original.slice(hit!.start, hit!.end)).toBe('“সবার\n  জন্য” সহজ সাইট চাই।\u0964');

    const hit2 = findQuote(original, 'আর পেমেন্ট।');
    expect(hit2).not.toBeNull();
    expect(original.slice(hit2!.start, hit2!.end)).toBe('আর পেমেন্ট॥');
  });

  it('handles mixed Latin + Indic quotes and enforces Unicode word boundaries', () => {
    const mixed = 'मुझे e-commerce website और WhatsApp\u200C ऑर्डरिंग चाहिए।';
    const hit = findQuote(mixed, 'E-Commerce   Website और whatsapp ऑर्डरिंग');
    expect(hit).not.toBeNull();
    expect(mixed.slice(hit!.start, hit!.end)).toBe('e-commerce website और WhatsApp\u200C ऑर्डरिंग');

    // Must not match a substring inside an Indic word or cut off before combining mark
    expect(findQuote('আমাদের ওয়েবসাইটটি সুন্দর', 'সাইট')).toBeNull();
    expect(findQuote('हमें काम चाहिए', 'का')).toBeNull();
    expect(findQuote('ওয়েবসাইট তৈরি', 'ওয়েবসাই')).toBeNull();
    // Should match whole token when boundary holds
    const full = 'সাইট আর ওয়েবসাইট দুইটাই চাই';
    const boundHit = findQuote(full, 'সাইট');
    expect(boundHit).toEqual({ start: 0, end: 4 });
  });
});
