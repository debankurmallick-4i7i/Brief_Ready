import { afterEach, describe, expect, it, vi } from 'vitest';
import { callGemini, transcribeImagesWithGemini } from '../shared/gemini.js';

describe('callGemini', () => {
  const origKey = process.env.GEMINI_API_KEY;
  const origModel = process.env.GEMINI_MODEL;

  afterEach(() => {
    vi.restoreAllMocks();
    if (origKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = origKey;
    if (origModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = origModel;
  });

  it('throws when GEMINI_API_KEY is missing', async () => {
    delete process.env.GEMINI_API_KEY;
    await expect(callGemini('Build a site', '')).rejects.toThrow(/GEMINI_API_KEY/);
  });

  it('uses current default model, omits deprecated temperature, and skips thought parts', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    delete process.env.GEMINI_MODEL;

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{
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
    process.env.GEMINI_API_KEY = 'test-key';
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: '  Hi, need a bakery website  ' }] } }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const text = await transcribeImagesWithGemini([{ mimeType: 'image/png', data: 'AQID' }]);
    expect(text).toBe('Hi, need a bakery website');
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body.contents[0].parts[0]).toEqual({ inlineData: { mimeType: 'image/png', data: 'AQID' } });
  });
});
