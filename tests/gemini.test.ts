import { afterEach, describe, expect, it, vi } from 'vitest';
import analyzeHandler from '../api/analyze.js';
import writeBriefHandler from '../api/write-brief.js';
import { aiProvider, callModel, generateWrittenBrief } from '../shared/ai.js';
import { verifyWrittenBriefDraft } from '../shared/briefVerify.js';
import {
  callGemini,
  callGeminiJson,
  stripCodeFences,
  transcribeImagesWithGemini,
} from '../shared/gemini.js';
import { analyze, buildView } from '../shared/pipeline.js';

function makeMockRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let body: unknown = null;
  const res = {
    setHeader(name: string, value: string) {
      headers[name.toLowerCase()] = value;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(data: unknown) {
      body = data;
      return res;
    },
  };
  return {
    res,
    getStatus: () => statusCode,
    getBody: () => body,
    getHeaders: () => headers,
  };
}

describe('Gemini client, provider switch, and post-check', () => {
  const origKey = process.env.GEMINI_API_KEY;
  const origModel = process.env.GEMINI_MODEL;
  const origProvider = process.env.AI_PROVIDER;
  const origOpenAIKey = process.env.OPENAI_API_KEY;

  afterEach(() => {
    vi.restoreAllMocks();
    if (origKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = origKey;
    if (origModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = origModel;
    if (origProvider === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = origProvider;
    if (origOpenAIKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = origOpenAIKey;
  });

  it('throws when GEMINI_API_KEY is missing', async () => {
    delete process.env.GEMINI_API_KEY;
    await expect(callGemini('Build a site', '')).rejects.toThrow(/GEMINI_API_KEY/);
  });

  it('uses current default model, header auth, omits deprecated temperature, and skips thought parts', async () => {
    process.env.GEMINI_API_KEY = 'AIza-test-key-secret';
    delete process.env.GEMINI_MODEL;

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{
          finishReason: 'STOP',
          content: {
            parts: [
              { thought: true, text: 'internal reasoning' },
              { text: '{"projectType":"website","confidence":0.9,"items":[]}' },
            ],
          },
        }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await callGemini('Build a website', '');
    expect(result).toEqual({ projectType: 'website', confidence: 0.9, items: [] });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('gemini-3.5-flash-lite:generateContent');
    expect(url).not.toContain('AIza-test-key-secret');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('AIza-test-key-secret');
    const body = JSON.parse(String(init.body));
    expect(body.generationConfig).toMatchObject({
      responseMimeType: 'application/json',
      maxOutputTokens: 2500,
      thinkingConfig: { thinkingLevel: 'MINIMAL' },
    });
    expect(body.generationConfig.responseJsonSchema).toBeDefined();
    expect(body.generationConfig.responseJsonSchema.additionalProperties).toBeUndefined();
    expect(body.generationConfig.temperature).toBeUndefined();
  });

  it('transcribes client-message images verbatim via Gemini', async () => {
    process.env.GEMINI_API_KEY = 'AIza-test-key';
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '  Hi, need a bakery website  ' }] } }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const text = await transcribeImagesWithGemini([{ mimeType: 'image/png', data: 'AQID' }]);
    expect(text).toBe('Hi, need a bakery website');
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body.contents[0].parts[0]).toEqual({ inlineData: { mimeType: 'image/png', data: 'AQID' } });
  });

  it('strips markdown code fences before parsing JSON', async () => {
    process.env.GEMINI_API_KEY = 'AIza-test-key';
    expect(stripCodeFences('```json\n{"a":1}\n```')).toBe('{"a":1}');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '```json\n{"ok":true}\n```' }] } }],
        }),
      }),
    );
    await expect(callGeminiJson('sys', 'usr')).resolves.toEqual({ ok: true });
  });

  it('rejects invalid JSON, empty candidates, safety blocks, and MAX_TOKENS truncation', async () => {
    process.env.GEMINI_API_KEY = 'AIza-secret-never-leak';

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'not json {' }] } }],
        }),
      }),
    );
    await expect(callGeminiJson('sys', 'usr')).rejects.toThrow('Gemini returned invalid JSON.');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ candidates: [] }) }),
    );
    await expect(callGeminiJson('sys', 'usr')).rejects.toThrow('Gemini returned no candidates.');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({ promptFeedback: { blockReason: 'SAFETY' } }),
      }),
    );
    await expect(callGeminiJson('sys', 'usr')).rejects.toThrow('Gemini blocked prompt (SAFETY).');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{ finishReason: 'SAFETY', content: { parts: [{ text: '{}' }] } }],
        }),
      }),
    );
    await expect(callGeminiJson('sys', 'usr')).rejects.toThrow('Gemini response blocked (SAFETY).');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: '{"partial":' }] } }],
        }),
      }),
    );
    await expect(callGeminiJson('sys', 'usr')).rejects.toThrow('Gemini response truncated (MAX_TOKENS).');
  });

  it('retries once on 429 and 503, does not retry on 401/403 or timeout, and never leaks key', async () => {
    process.env.GEMINI_API_KEY = 'AIza-super-secret-value';

    const fetch429 = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 429, headers: new Headers({ 'retry-after': '0' }) })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{"ok":1}' }] } }],
        }),
      });
    vi.stubGlobal('fetch', fetch429);
    await expect(callGeminiJson('sys', 'usr', { retryDelayMs: 1 })).resolves.toEqual({ ok: 1 });
    expect(fetch429).toHaveBeenCalledTimes(2);

    const fetch503 = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503, headers: new Headers() })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{"ok":2}' }] } }],
        }),
      });
    vi.stubGlobal('fetch', fetch503);
    await expect(callGeminiJson('sys', 'usr', { retryDelayMs: 1 })).resolves.toEqual({ ok: 2 });
    expect(fetch503).toHaveBeenCalledTimes(2);

    for (const status of [401, 403]) {
      const fetchAuth = vi.fn().mockResolvedValue({ ok: false, status, headers: new Headers() });
      vi.stubGlobal('fetch', fetchAuth);
      let caught: Error | undefined;
      try {
        await callGeminiJson('sys', 'usr', { retryDelayMs: 1 });
      } catch (e) {
        caught = e as Error;
      }
      expect(caught?.message).toBe(`Gemini returned HTTP ${status}.`);
      expect(caught?.message).not.toContain('AIza-super-secret-value');
      expect(fetchAuth).toHaveBeenCalledTimes(1);
    }

    const timeoutErr = new Error('Timed out');
    timeoutErr.name = 'TimeoutError';
    const fetchTimeout = vi.fn().mockRejectedValue(timeoutErr);
    vi.stubGlobal('fetch', fetchTimeout);
    await expect(callGeminiJson('sys', 'usr', { timeoutMs: 5 })).rejects.toThrow('Gemini request timed out.');
    expect(fetchTimeout).toHaveBeenCalledTimes(1);
  });

  it('uses Gemini by default for /api/analyze and /api/write-brief, and switches to OpenAI when AI_PROVIDER=openai', async () => {
    delete process.env.AI_PROVIDER;
    expect(aiProvider()).toBe('gemini');

    process.env.GEMINI_API_KEY = 'AIza-secret-123';
    const analyzeProposal = {
      projectType: 'website',
      confidence: 0.95,
      items: [
        {
          kind: 'confirmed',
          category: 'deliverable',
          quote: 'website for my bakery',
          claim: 'Website for the bakery',
          question: null,
        },
        {
          kind: 'unclear',
          category: 'feature',
          quote: 'online cake catalouge',
          claim: 'Cake catalogue scope is unclear',
          question: 'Should customers only browse cakes or pay online too?',
        },
      ],
    };

    const briefDraft = {
      subject: 'Bakery website with online cake catalogue — Priya',
      paragraphs: [
        "Hi, I'm Priya, and I'd like a website for my bakery featuring an online cake catalogue.",
      ],
      questions: ["I haven't decided yet whether customers should browse only or pay online too."],
      contactLine: 'You can reach me by email at priya@bakery.in.',
      signOff: 'Thanks,\nPriya',
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(analyzeProposal) }] } }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(briefDraft) }] } }],
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const aRes = makeMockRes();
    await analyzeHandler(
      {
        method: 'POST',
        headers: { 'x-forwarded-for': '10.1.0.1' },
        body: { text: 'Hi, I need a website for my bakery with an online cake catalouge.' },
      } as never,
      aRes.res as never,
    );
    expect(aRes.getStatus()).toBe(200);
    const aBody = aRes.getBody() as { state: { mode: string }; view: unknown };
    expect(aBody.state.mode).toBe('ai');
    expect(aRes.getHeaders()['x-ai-providers']).toBe('Gemini');

    const wRes = makeMockRes();
    await writeBriefHandler(
      {
        method: 'POST',
        headers: { 'x-forwarded-for': '10.1.0.2' },
        body: {
          state: aBody.state,
          about: {
            name: 'Priya',
            email: 'priya@bakery.in',
            contactMethod: 'email',
            phone: '',
            tone: 'friendly',
          },
          chosen: null,
        },
      } as never,
      wRes.res as never,
    );
    expect(wRes.getStatus()).toBe(200);
    const wBody = wRes.getBody() as { brief: { source: string; body: string } };
    expect(wBody.brief.source).toBe('ai');
    expect(wBody.brief.body).toContain('catalogue');
    expect(JSON.stringify(wBody)).not.toContain('AIza-secret-123');
    expect(fetchMock.mock.calls[0][0]).toContain('generativelanguage.googleapis.com');
    expect(fetchMock.mock.calls[1][0]).toContain('generativelanguage.googleapis.com');

    // Switch to OpenAI via AI_PROVIDER=openai
    process.env.AI_PROVIDER = 'openai';
    process.env.OPENAI_API_KEY = 'sk-test-openai-switch';
    const openAiFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: 'completed',
        output_text: JSON.stringify(analyzeProposal),
      }),
    });
    vi.stubGlobal('fetch', openAiFetch);
    await callModel('Build a website', '');
    expect(openAiFetch.mock.calls[0][0]).toBe('https://api.openai.com/v1/responses');
  });

  it('rejects invented names, numbers, dates, or emails in post-check and falls back in /api/write-brief', async () => {
    const state = await analyze('Build a bakery website.');
    const view = buildView(state);
    const ctx = {
      original: state.original,
      view,
      about: { name: '', email: '', contactMethod: 'email' as const, phone: '', tone: 'friendly' as const },
      chosen: null,
    };

    expect(
      verifyWrittenBriefDraft(
        {
          subject: 'Bakery website',
          paragraphs: ["Hi, I'm Rahul and I need a bakery website."],
          questions: [],
          contactLine: 'You can reach me by email.',
          signOff: 'Best,\n[Your name]',
        },
        ctx,
      ).ok,
    ).toBe(false);

    expect(
      verifyWrittenBriefDraft(
        {
          subject: 'Bakery website',
          paragraphs: ['I need a bakery website for ₹50,000.'],
          questions: [],
          contactLine: 'You can reach me by email.',
          signOff: 'Best,\n[Your name]',
        },
        ctx,
      ).ok,
    ).toBe(false);

    expect(
      verifyWrittenBriefDraft(
        {
          subject: 'Bakery website',
          paragraphs: ['I need a bakery website ready by December.'],
          questions: [],
          contactLine: 'You can reach me by email.',
          signOff: 'Best,\n[Your name]',
        },
        ctx,
      ).ok,
    ).toBe(false);

    expect(
      verifyWrittenBriefDraft(
        {
          subject: 'Bakery website',
          paragraphs: ['I need a bakery website.'],
          questions: [],
          contactLine: 'Email me at fake@invented.com.',
          signOff: 'Best,\n[Your name]',
        },
        ctx,
      ).ok,
    ).toBe(false);

    // Confirm /api/write-brief falls back cleanly when Gemini returns invented facts or fails
    delete process.env.AI_PROVIDER;
    process.env.GEMINI_API_KEY = 'AIza-secret-key-xyz';

    const inventedDraft = {
      subject: 'Bakery website ready in December',
      paragraphs: ['Hi, I need a bakery website for ₹80,000 by December.'],
      questions: [],
      contactLine: 'Reach me at fake@invented.com.',
      signOff: 'Best,\nRohan',
    };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(inventedDraft) }] } }],
        }),
      }),
    );

    const res = makeMockRes();
    await writeBriefHandler(
      {
        method: 'POST',
        headers: { 'x-forwarded-for': '10.1.0.3' },
        body: {
          state,
          about: { name: '', email: '', contactMethod: 'email', phone: '', tone: 'friendly' },
          chosen: null,
        },
      } as never,
      res.res as never,
    );
    expect(res.getStatus()).toBe(200);
    const body = res.getBody() as { brief: { source: string; body: string; notice?: string } };
    expect(body.brief.source).toBe('fallback');
    expect(body.brief.body).not.toContain('80,000');
    expect(body.brief.body).not.toContain('December');
    expect(body.brief.body).not.toContain('fake@invented.com');
    expect(body.brief.body).not.toContain('Rohan');
    expect(body.brief.body).toContain('[Your name]');

    // Also confirm fallback when Gemini returns safety block or empty candidates
    for (const badPayload of [
      { candidates: [] },
      { candidates: [{ finishReason: 'SAFETY', content: { parts: [{ text: '{}' }] } }] },
      { candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: '{"a":' }] } }] },
    ]) {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({ ok: true, json: async () => badPayload }),
      );
      const r2 = makeMockRes();
      await writeBriefHandler(
        {
          method: 'POST',
          headers: { 'x-forwarded-for': '10.1.0.4' },
          body: {
            state,
            about: { name: 'Priya', email: '', contactMethod: 'email', phone: '', tone: 'friendly' },
            chosen: null,
          },
        } as never,
        r2.res as never,
      );
      expect(r2.getStatus()).toBe(200);
      expect((r2.getBody() as { brief: { source: string } }).brief.source).toBe('fallback');
    }

    // Confirm generateWrittenBrief uses Gemini by default
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [
            {
              finishReason: 'STOP',
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      subject: 'Bakery website',
                      paragraphs: ['I need a bakery website.'],
                      questions: [],
                      contactLine: 'You can reach me by email.',
                      signOff: 'Best,\n[Your name]',
                    }),
                  },
                ],
              },
            },
          ],
        }),
      }),
    );
    const generated = await generateWrittenBrief({
      original: state.original,
      projectType: state.projectType,
      view,
      about: { name: '', email: '', contactMethod: 'email', phone: '', tone: 'friendly' },
      chosen: null,
    });
    expect((generated as { subject: string }).subject).toBe('Bakery website');
  });
});
