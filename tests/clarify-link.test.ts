import { describe, expect, it } from 'vitest';
import {
  computeBriefAskId,
  decodeClarifyLink,
  encodeAskLink,
  encodeReplyLink,
  MAX_CLARIFY_TOKEN_CHARS,
} from '../shared/clarifyLink.js';
import type { Question } from '../shared/types.js';

describe('Stateless clarification link codec (C1)', () => {
  it('round-trips Ask and Reply payloads across ASCII, Bengali, Hindi, and emoji (compressed & uncompressed fallback)', async () => {
    const askId = computeBriefAskId('আমার বেকারির ওয়েবসাইট 🍰', 'website');
    const questions: Question[] = [
      { id: 'q1', tier: 'ask_first', weight: 4, text: 'কেক ডেলিভারির তারিখ কবে?', targetItemId: 'i2' },
      { id: 'q2', tier: 'ask_first', weight: 3, text: 'बजट कितना है? 💰', targetDecisionId: 'budget' },
    ];

    for (const forceUncompressed of [false, true]) {
      const encodedAsk = await encodeAskLink({
        askId,
        projectType: 'website',
        projectTitle: 'Bakery site 🍰',
        lang: 'bn',
        questions,
        optionsByQuestion: {
          'কেক ডেলিভারির তারিখ কবে?': ['২০ ডিসেম্বর', '২ সপ্তাহের মধ্যে'],
        },
        original: 'আমার বেকারির ওয়েবসাইট চাই 🍰',
        includeOriginal: true,
        forceUncompressed,
      });

      expect(encodedAsk.hash.startsWith('#c=')).toBe(true);
      expect(encodedAsk.includedCount).toBe(2);
      expect(encodedAsk.omittedCount).toBe(0);

      const decodedAsk = await decodeClarifyLink(encodedAsk.url);
      expect(decodedAsk.ok).toBe(true);
      if (!decodedAsk.ok || decodedAsk.payload.kind !== 'ask') throw new Error('expected ask');
      expect(decodedAsk.payload.askId).toBe(askId);
      expect(decodedAsk.payload.lang).toBe('bn');
      expect(decodedAsk.payload.questions.map((q) => q.text)).toEqual([
        'কেক ডেলিভারির তারিখ কবে?',
        'बजट कितना है? 💰',
      ]);
      expect(decodedAsk.payload.original).toBe('আমার বেকারির ওয়েবসাইট চাই 🍰');

      const encodedReply = await encodeReplyLink({
        askId,
        lang: 'bn',
        answers: [
          { questionId: 'q1', targetItemId: 'i2', answer: '২০ ডিসেম্বর 😊' },
          { questionId: 'q2', targetDecisionId: 'budget', answer: '₹२०,०००' },
        ],
        forceUncompressed,
      });
      const decodedReply = await decodeClarifyLink(encodedReply.hash, { expectedAskId: askId });
      expect(decodedReply.ok).toBe(true);
      if (!decodedReply.ok || decodedReply.payload.kind !== 'reply') throw new Error('expected reply');
      expect(decodedReply.payload.answers[0].answer).toBe('২০ ডিসেম্বর 😊');
      expect(decodedReply.payload.answers[1].answer).toBe('₹२०,०००');
    }
  });

  it('enforces link size cap under ~2000 chars and reports omittedCount when too many questions exist', async () => {
    const askId = computeBriefAskId('Big project', 'website');
    const manyQuestions: Question[] = Array.from({ length: 15 }, (_, idx) => ({
      id: `q${idx + 1}`,
      tier: idx < 3 ? 'ask_first' : 'ask_next',
      weight: 4,
      text: `Detailed client follow-up question ${idx + 1}: clarify unique milestone #${(idx * 7919) % 10000} and workflow.`,
      targetDecisionId: `d${idx + 1}`,
    }));
    const optionsByQuestion = Object.fromEntries(
      manyQuestions.map((q) => [
        q.text,
        ['Option A with custom workflow description', 'Option B with custom timeline description'],
      ]),
    );

    const cappedAt12 = await encodeAskLink({
      askId,
      projectType: 'website',
      projectTitle: 'Very Large Multi-Tenant Marketplace Portal',
      lang: 'en',
      questions: manyQuestions,
      optionsByQuestion,
    });
    expect(cappedAt12.token.length).toBeLessThanOrEqual(MAX_CLARIFY_TOKEN_CHARS);
    expect(cappedAt12.includedCount).toBeLessThanOrEqual(12);
    expect(cappedAt12.omittedCount).toBe(15 - cappedAt12.includedCount);

    const tightCap = await encodeAskLink({
      askId,
      projectType: 'website',
      projectTitle: 'Tight budget link',
      lang: 'en',
      questions: manyQuestions.slice(0, 10),
      optionsByQuestion,
      maxTokenChars: 450,
      forceUncompressed: true,
    });
    expect(tightCap.token.length).toBeLessThanOrEqual(450);
    expect(tightCap.includedCount).toBeLessThan(10);
    expect(tightCap.omittedCount).toBe(10 - tightCap.includedCount);

    const decoded = await decodeClarifyLink(tightCap.hash);
    expect(decoded.ok).toBe(true);
    if (decoded.ok && decoded.payload.kind === 'ask') {
      expect(decoded.payload.omittedCount).toBe(tightCap.omittedCount);
      expect(decoded.payload.questions.length).toBe(tightCap.includedCount);
    }
  });
});
