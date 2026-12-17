import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInitialAboutInfo } from '../shared/about.js';
import { MAX_CHARS } from '../shared/guard.js';
import { analyze, buildView } from '../shared/pipeline.js';
import { decodeClarifyLink } from '../shared/clarifyLink.js';
import {
  analyzeOffline,
  analyzeRequest,
  requestWrittenBrief,
  transcribeImages,
} from '../src/lib/api.js';

describe('Resilience: timeouts, offline, quota, broken links, and extreme input', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('rejects empty input clearly and truncates very long input safely with warning', async () => {
    await expect(analyzeRequest('   ')).rejects.toThrow(/enter a client request/i);

    const huge = 'Build a website. '.repeat(400);
    expect(huge.length).toBeGreaterThan(MAX_CHARS);
    const local = await analyzeOffline(huge);
    expect(local.original.length).toBeLessThanOrEqual(MAX_CHARS);
    expect(local.warnings.some((w) => /4000/.test(w))).toBe(true);
  });

  it('falls back cleanly on fetch timeout / slow AI without hanging UI', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((_url, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const err = new Error('The operation was aborted');
            err.name = 'AbortError';
            reject(err);
          });
        }),
      ),
    );

    const analyzed = await analyzeRequest('Build a website for my bakery.', { timeoutMs: 15 });
    expect(analyzed.mode).toBe('fallback');
    expect(analyzed.notice).toMatch(/timed out/i);

    const view = buildView(analyzed);
    const brief = await requestWrittenBrief({
      state: analyzed,
      view,
      about: createInitialAboutInfo(''),
      chosen: null,
      timeoutMs: 15,
    });
    expect(brief.source).toBe('fallback');
    expect(brief.notice).toMatch(/timed out/i);
  });

  it('handles offline mode gracefully for analyze, written brief, and image transcription', async () => {
    vi.stubGlobal('navigator', { onLine: false });

    const analyzed = await analyzeRequest('Build a clinic website.');
    expect(analyzed.mode).toBe('fallback');
    expect(analyzed.notice).toMatch(/offline/i);

    const view = buildView(analyzed);
    const brief = await requestWrittenBrief({
      state: analyzed,
      view,
      about: createInitialAboutInfo(''),
      chosen: null,
    });
    expect(brief.source).toBe('fallback');
    expect(brief.notice).toMatch(/offline/i);

    await expect(transcribeImages([])).rejects.toThrow(/offline/i);
  });

  it('surfaces clear quota limit messages on 429 and still allows rule-based continuation', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 429,
        json: async () => ({ error: 'Daily AI limit hit. Try again tomorrow.' }),
      }),
    );

    await expect(analyzeRequest('Build a bakery website.')).rejects.toThrow(/Daily AI limit hit/i);

    const recovered = await analyzeOffline('Build a bakery website.');
    expect(recovered.mode).toBe('fallback');
    expect(buildView(recovered).brief.sections.length).toBeGreaterThanOrEqual(7);
  });

  it('gives clear actionable errors for broken and expired clarify links', async () => {
    const broken = await decodeClarifyLink('#c=not_valid_base64_%%%');
    expect(broken.ok).toBe(false);
    if (!broken.ok) expect(broken.message.length).toBeGreaterThan(10);

    const s = await analyze('Build a bakery site.');
    expect(s.mode).toBe('fallback');
  });
});
