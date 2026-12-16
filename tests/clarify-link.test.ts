import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import gold from './gold/requests.json';
import {
  computeBriefAskId,
  decodeClarifyLink,
  encodeAskLink,
  encodeReplyLink,
  MAX_CLARIFY_AGE_MS,
  MAX_CLARIFY_ANSWER_CHARS,
  MAX_CLARIFY_TOKEN_CHARS,
  payloadChecksum,
} from '../shared/clarifyLink.js';
import { analyze, buildView, mergeClarifyReply } from '../shared/pipeline.js';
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

function encodeUncompressedForTest(obj: Record<string, unknown>): string {
  const b64 = Buffer.from(JSON.stringify(obj), 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
  return `#c=u${b64}`;
}

describe('Clarification link validation, error states, and fuzzing (C2)', () => {
  const askId = computeBriefAskId('Bakery site', 'website');

  it('never imports zod in clarifyLink.ts or uses dangerouslySetInnerHTML/fetch in ClarifyClientPage', () => {
    const codecSrc = readFileSync(resolve(process.cwd(), 'shared/clarifyLink.ts'), 'utf8');
    const pageSrc = readFileSync(resolve(process.cwd(), 'src/components/ClarifyClientPage.tsx'), 'utf8');
    expect(codecSrc).not.toMatch(/zod/);
    expect(codecSrc).not.toMatch(/dangerouslySetInnerHTML/);
    expect(pageSrc).not.toMatch(/dangerouslySetInnerHTML/);
    expect(pageSrc).not.toMatch(/\bfetch\s*\(/);
  });

  it('returns distinct actionable errors for unknown version, wrong brief, empty answers, and oversized caps', async () => {
    const futureVersion = encodeUncompressedForTest({ v: 99, kind: 'ask' });
    const resVer = await decodeClarifyLink(futureVersion);
    expect(resVer.ok).toBe(false);
    if (!resVer.ok) expect(resVer.code).toBe('unknown_version');

    const replyWrong = await encodeReplyLink({
      askId: computeBriefAskId('Different project', 'mobile_app'),
      lang: 'en',
      answers: [{ questionId: 'q1', targetDecisionId: 'pages', answer: '5 pages' }],
    });
    const resWrong = await decodeClarifyLink(replyWrong.hash, { expectedAskId: askId });
    expect(resWrong.ok).toBe(false);
    if (!resWrong.ok) expect(resWrong.code).toBe('wrong_brief');

    const replyEmptyBase = { v: 1, kind: 'reply', iat: Date.now(), askId, lang: 'en', answers: [{ questionId: 'q1', answer: '   ' }] };
    const replyEmpty = encodeUncompressedForTest({ ...replyEmptyBase, sig: payloadChecksum(replyEmptyBase) });
    const resEmpty = await decodeClarifyLink(replyEmpty);
    expect(resEmpty.ok).toBe(false);
    if (!resEmpty.ok) expect(resEmpty.code).toBe('empty_answers');

    const overLenBase = {
      v: 1,
      kind: 'reply',
      iat: Date.now(),
      askId,
      lang: 'en',
      answers: [{ questionId: 'q1', answer: 'x'.repeat(MAX_CLARIFY_ANSWER_CHARS + 1) }],
    };
    const overLen = encodeUncompressedForTest({ ...overLenBase, sig: payloadChecksum(overLenBase) });
    const resOverLen = await decodeClarifyLink(overLen);
    expect(resOverLen.ok).toBe(false);
    if (!resOverLen.ok) expect(resOverLen.code).toBe('malformed');
  });

  it('flags expired links (>14 days) and supports explicit override', async () => {
    const issued = 1_700_000_000_000;
    const encoded = await encodeAskLink({
      askId,
      projectType: 'website',
      projectTitle: 'Bakery site',
      lang: 'en',
      questions: [{ id: 'q1', tier: 'ask_first', weight: 4, text: 'Target date?', targetDecisionId: 'deadline' }],
      iat: issued,
    });

    const staleNow = issued + MAX_CLARIFY_AGE_MS + 1000;
    const blocked = await decodeClarifyLink(encoded.hash, { now: staleNow });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.code).toBe('expired');
      expect(blocked.expiredPayload?.kind).toBe('ask');
    }

    const overridden = await decodeClarifyLink(encoded.hash, { now: staleNow, allowExpired: true });
    expect(overridden.ok).toBe(true);
  });

  it('rejects corrupted payloads via corruption check and every truncated prefix cleanly without throwing', async () => {
    const encoded = await encodeAskLink({
      askId,
      projectType: 'website',
      projectTitle: 'Clinic site',
      lang: 'en',
      questions: [{ id: 'q1', tier: 'ask_first', weight: 4, text: 'Budget range?', targetDecisionId: 'budget' }],
      forceUncompressed: true,
    });

    // Mutate JSON while keeping valid base64url + structure -> caught by corruption check
    const corruptedBase = {
      v: 1,
      kind: 'ask',
      iat: Date.now(),
      askId,
      projectType: 'website',
      projectTitle: 'Clinic site',
      lang: 'en',
      questions: [{ id: 'q1', text: 'Send $99999 instead' }],
    };
    const corruptedLink = encodeUncompressedForTest({ ...corruptedBase, sig: '00000000' });
    const resCorrupt = await decodeClarifyLink(corruptedLink);
    expect(resCorrupt.ok).toBe(false);
    if (!resCorrupt.ok) {
      expect(resCorrupt.code).toBe('corrupted');
      expect(resCorrupt.message).toMatch(/corruption check/i);
    }

    // Truncation & mutation fuzzing across both compressed and uncompressed tokens
    const comp = await encodeAskLink({
      askId,
      projectType: 'website',
      projectTitle: 'Clinic site',
      lang: 'en',
      questions: [{ id: 'q1', tier: 'ask_first', weight: 4, text: 'How many pages?', targetDecisionId: 'pages' }],
    });

    for (const token of [encoded.token, comp.token]) {
      for (let len = 0; len < token.length; len += 7) {
        const res = await decodeClarifyLink(`#c=${token.slice(0, len)}`);
        expect(res.ok).toBe(false);
      }
      // Flip characters in multiple positions across the valid token
      for (let pos = 2; pos < token.length - 1; pos += 11) {
        const flipped = `${token.slice(0, pos)}${token[pos] === 'A' ? 'B' : 'A'}${token.slice(pos + 1)}`;
        const res = await decodeClarifyLink(`#c=${flipped}`);
        expect(res.ok).toBe(false);
        if (!res.ok) expect(['malformed', 'corrupted']).toContain(res.code);
      }
    }
  });
});

describe('Clarification reply merge logic (C3)', () => {
  it('confirms real answers with client_answer source, keeps non-answers unclear, and is idempotent', async () => {
    const req = 'Build a modern website for my bakery as soon as possible.';
    const state = await analyze(req);
    const view = buildView(state);
    const deadlineQ = view.questions.find((q) => q.targetItemId && /date/i.test(q.text))!;
    const styleQ = view.questions.find((q) => q.targetItemId && /look|example/i.test(q.text))!;
    const askId = computeBriefAskId(state.original, state.projectType);

    const encodedReply = await encodeReplyLink({
      askId,
      lang: 'en',
      answers: [
        { questionId: deadlineQ.id, targetItemId: deadlineQ.targetItemId, answer: '20 December 2026' },
        { questionId: styleQ.id, targetItemId: styleQ.targetItemId, answer: "don't know" },
        { questionId: 'q_pages', targetDecisionId: 'pages', answer: '5 pages total' },
        { questionId: 'q_budget', targetDecisionId: 'budget', answer: 'Not sure yet' },
      ],
    });

    const decoded = await decodeClarifyLink(encodedReply.hash, { expectedAskId: askId });
    expect(decoded.ok).toBe(true);
    if (!decoded.ok || decoded.payload.kind !== 'reply') throw new Error('expected reply');

    const first = mergeClarifyReply(state, decoded.payload);
    expect(first.mergedCount).toBe(2);
    expect(first.skippedNonAnswers).toBe(2);
    expect(first.changedItemIds).toContain(deadlineQ.targetItemId);

    const mergedView = buildView(first.nextState);
    expect(
      mergedView.confirmed.some(
        (i) => i.id === deadlineQ.targetItemId && i.source === 'client_answer' && i.claim === '20 December 2026',
      ),
    ).toBe(true);
    expect(
      mergedView.confirmed.some(
        (i) => i.decisionId === 'pages' && i.source === 'client_answer' && i.claim === 'Page count and names: 5 pages total',
      ),
    ).toBe(true);
    // Non-answers stayed Unclear / Missing
    expect(mergedView.unclear.some((i) => i.id === styleQ.targetItemId)).toBe(true);
    expect(mergedView.missing.some((m) => m.decisionId === 'budget')).toBe(true);

    // Merging the same reply a second time is strictly idempotent
    const second = mergeClarifyReply(first.nextState, decoded.payload);
    expect(second.mergedCount).toBe(0);
    expect(second.nextState).toBe(first.nextState);
  });
});

describe('End-to-end clarification link round trip on 3 gold-set requests (C6)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('completes create link -> client answer -> reply link -> merge on 3 gold requests (en, bn, hi) with zero network/server calls', async () => {
    const scenarios = [
      { id: 'g01', answerText: '15 January 2027', nonAnswer: 'not sure' },
      { id: 'g21', answerText: '২০ ডিসেম্বর ২০২৬', nonAnswer: 'জানি না' },
      { id: 'g24', answerText: '২५ दिसंबर २०२६', nonAnswer: 'पता नहीं' },
    ];

    const fetchSpy = vi.fn().mockRejectedValue(new Error('Network call forbidden during stateless link flow'));
    vi.stubGlobal('fetch', fetchSpy);

    for (const sc of scenarios) {
      const req = gold.find((g) => g.id === sc.id)!;
      expect(req).toBeDefined();

      const state = await analyze(req.text);
      const view = buildView(state);
      expect(view.questions.length).toBeGreaterThanOrEqual(2);

      const askId = computeBriefAskId(state.original, state.projectType);
      fetchSpy.mockClear();

      // 1. Developer creates ask link (default: original excluded, zero network calls)
      const askLink = await encodeAskLink({
        askId,
        projectType: state.projectType,
        projectTitle: `${state.projectType} brief`,
        lang: state.outputLang ?? 'en',
        questions: view.questions,
        original: state.original,
        includeOriginal: false,
      });
      expect(askLink.hash.startsWith('#c=')).toBe(true);
      expect(askLink.token.length).toBeLessThanOrEqual(MAX_CLARIFY_TOKEN_CHARS);
      expect(fetchSpy).not.toHaveBeenCalled();

      // 2. Client opens link & decodes payload offline
      const decodedAsk = await decodeClarifyLink(askLink.url);
      expect(decodedAsk.ok).toBe(true);
      if (!decodedAsk.ok || decodedAsk.payload.kind !== 'ask') throw new Error('expected ask');
      expect(decodedAsk.payload.original).toBeUndefined();

      // 3. Client answers first question and writes a non-answer on second question
      const q1 = decodedAsk.payload.questions[0];
      const q2 = decodedAsk.payload.questions[1];
      const replyLink = await encodeReplyLink({
        askId: decodedAsk.payload.askId,
        lang: decodedAsk.payload.lang,
        answers: [
          { questionId: q1.id, targetItemId: q1.targetItemId, targetDecisionId: q1.targetDecisionId, answer: sc.answerText },
          { questionId: q2.id, targetItemId: q2.targetItemId, targetDecisionId: q2.targetDecisionId, answer: sc.nonAnswer },
        ],
      });
      expect(fetchSpy).not.toHaveBeenCalled();

      // 4. Developer pastes / opens reply link and merges idempotently
      const decodedReply = await decodeClarifyLink(replyLink.hash, { expectedAskId: askId });
      expect(decodedReply.ok).toBe(true);
      if (!decodedReply.ok || decodedReply.payload.kind !== 'reply') throw new Error('expected reply');

      const merged = mergeClarifyReply(state, decodedReply.payload);
      expect(merged.mergedCount).toBe(1);
      expect(merged.skippedNonAnswers).toBe(1);
      expect(fetchSpy).not.toHaveBeenCalled();

      const updatedView = buildView(merged.nextState);
      expect(
        updatedView.confirmed.some((i) => i.source === 'client_answer' && i.claim.includes(sc.answerText)),
      ).toBe(true);

      // Re-merging is idempotent and makes no server call
      const reMerged = mergeClarifyReply(merged.nextState, decodedReply.payload);
      expect(reMerged.mergedCount).toBe(0);
      expect(reMerged.nextState).toBe(merged.nextState);
      expect(fetchSpy).not.toHaveBeenCalled();
    }
  });
});
