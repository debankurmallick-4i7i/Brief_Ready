import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createInitialAboutInfo,
  formatContactLine,
  inferContactFromRequest,
  isValidEmail,
} from '../shared/about.js';
import { aiProvider, generateWrittenBrief } from '../shared/ai.js';
import { WRITTEN_BRIEF_SYSTEM_PROMPT } from '../shared/briefPrompt.js';
import { writtenBriefDraftSchema } from '../shared/briefSchema.js';
import { callOpenAI, callOpenAIStructured, openAIModel } from '../shared/openai.js';
import { analyze, buildView } from '../shared/pipeline.js';
import {
  assembleWrittenBrief,
  buildGmailCompose,
  buildMailtoHref,
  buildWhatsAppShare,
  formatUnresolvedStatusNotice,
  formatWrittenBriefText,
  MAX_SHARE_URL_LENGTH,
  parseWrittenBriefText,
  writeFallbackBrief,
} from '../shared/writtenBrief.js';
import { copyToClipboard } from '../src/components/CopyButton.js';
import writeBriefHandler from '../api/write-brief.js';
import { requestWrittenBrief } from '../src/lib/api.js';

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

describe('About You helpers', () => {
  it('validates email format cleanly when provided and allows empty email', () => {
    expect(isValidEmail('')).toBe(true);
    expect(isValidEmail('priya@example.com')).toBe(true);
    expect(isValidEmail('not-an-email')).toBe(false);
    expect(isValidEmail('bad@domain')).toBe(false);
  });

  it('infers contact method and details from client request text', () => {
    expect(inferContactFromRequest('Please reach me on WhatsApp at +91 98765 43210')).toEqual({
      contactMethod: 'phone',
      phone: '+91 98765 43210',
    });

    expect(inferContactFromRequest('Email me at owner@bakery.in or call 9876543210')).toEqual({
      contactMethod: 'either',
      email: 'owner@bakery.in',
      phone: '9876543210',
    });

    const initial = createInitialAboutInfo('Send details by email to studio@craft.co');
    expect(initial.contactMethod).toBe('email');
    expect(initial.email).toBe('studio@craft.co');
    expect(initial.tone).toBe('friendly');
  });

  it('formats contact line when email is missing or phone is selected', () => {
    expect(formatContactLine({ contactMethod: 'email', email: '', phone: '' })).toBe(
      'You can reach me by email.',
    );
    expect(
      formatContactLine({ contactMethod: 'phone', email: '', phone: '+91 98765 43210' }),
    ).toBe('You can reach me by phone or WhatsApp at +91 98765 43210.');
    expect(
      formatContactLine({
        contactMethod: 'either',
        email: 'a@b.com',
        phone: '+91 98765 43210',
      }),
    ).toBe('You can reach me by email at a@b.com or by phone / WhatsApp at +91 98765 43210.');
  });
});

describe('Written brief assembly, fallback, and mailto encoding', () => {
  it('falls back to [Your name] when name is missing and does not invent email/phone', async () => {
    const state = await analyze('Build a bakery website with online cake orders.');
    const view = buildView(state);

    const brief = writeFallbackBrief({
      state,
      view,
      about: { name: '', email: '', contactMethod: 'email', phone: '', tone: 'friendly' },
      chosen: {
        name: 'Warm Craft',
        platform: 'website',
        palette: ['#fff8f0', '#7c2d12', '#f59e0b'],
        fonts: 'Fraunces + Inter',
      },
    });

    expect(brief.source).toBe('fallback');
    expect(brief.body).toContain('[Your name]');
    expect(brief.body).toContain('Warm Craft');
    expect(brief.body).toContain('#fff8f0, #7c2d12, #f59e0b');
    expect(brief.body).toContain('Fraunces + Inter');
    expect(brief.body).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.-]{2,}/);
  });

  it('blocks invented email, phone, or name in AI-assembled brief', () => {
    const assembled = assembleWrittenBrief(
      {
        subject: 'Bakery website brief',
        paragraphs: ['Hi, I would like a website for my bakery where customers can order cakes.'],
        questions: ['What date would you like to launch?'],
        contactLine: 'Email me at fake.invented@example.com or call +1 555 010 9999.',
        signOff: 'Best,\nInvented Person',
      },
      { name: '', email: '', contactMethod: 'phone', phone: '+91 98765 43210', tone: 'friendly' },
      'ai',
    );

    expect(assembled.body).not.toContain('fake.invented@example.com');
    expect(assembled.body).not.toContain('555 010 9999');
    expect(assembled.body).not.toContain('Invented Person');
    expect(assembled.body).toContain('You can reach me by phone or WhatsApp at +91 98765 43210.');
    expect(assembled.body).toContain('[Your name]');
  });

  it('turns unclear and missing items into max 6 first-person statements and puts Thanks + name on separate lines', async () => {
    const state = await analyze(
      'Hi, I need a website for my bakery. Should look modern, people can order cakes online. Budget is not too high. Need it before Diwali. Also maybe an app later.',
    );
    const view = buildView(state);
    const brief = writeFallbackBrief({
      state,
      view,
      about: { name: 'Asha', email: 'asha@example.com', contactMethod: 'email', phone: '', tone: 'formal' },
      chosen: null,
    });

    expect(brief.subject).toContain('Asha');
    expect(brief.body).toContain("Things I haven't decided yet:\n1. ");
    expect(brief.body).not.toContain('?');
    expect(brief.body.toLowerCase()).not.toContain('what do you have in mind');
    const itemsSection = brief.body.split("Things I haven't decided yet:\n")[1]?.split('\n\n')[0] ?? '';
    const itemLines = itemsSection.split('\n').filter(Boolean);
    expect(itemLines.length).toBeGreaterThan(0);
    expect(itemLines.length).toBeLessThanOrEqual(6);
    expect(brief.body).toContain('You can reach me by email at asha@example.com.\n\nThanks,\nAsha');
    expect(brief.notice).toBeTruthy();
  });

  it('classifies "Need it in 3 weeks" as a confirmed deadline and does not say timeline is open', async () => {
    const req =
      'Hi, I need a website for my bakery. Should look modern, people can order cakes online. Budget is Rs 20,000. Need it in 3 weeks. No login needed.';
    const state = await analyze(req);
    const view = buildView(state);
    expect(view.confirmed.some((i) => i.category === 'deadline' && /3 weeks/i.test(i.quote ?? ''))).toBe(true);

    const brief = writeFallbackBrief({
      state,
      view,
      about: { name: 'Priya', email: '', contactMethod: 'email', phone: '', tone: 'friendly' },
    });
    expect(brief.body).toContain('3 weeks');
    expect(brief.body).not.toMatch(/timeline is still open|target timeline have not been finalised/i);
  });

  it('strips greeting from the requirement sentence and avoids "On budget, Budget is"', async () => {
    const req =
      'Hi, I need a website for my bakery. Should look modern, people can order cakes online. Budget is Rs 20,000. Need it in 3 weeks. No login needed.';
    const state = await analyze(req);
    const view = buildView(state);
    expect(view.confirmed[0]?.quote).toBe('I need a website for my bakery');

    const brief = writeFallbackBrief({
      state,
      view,
      about: { name: 'Priya', email: '', contactMethod: 'email', phone: '', tone: 'friendly' },
    });
    expect(brief.body).toContain('looking for: I need a website for my bakery.');
    expect(brief.body).not.toContain('looking for: Hi,');
    expect(brief.body).not.toMatch(/on budget,\s*budget is/i);

    const budgetOnlyState = await analyze('Build a bakery website. Budget is Rs 20,000.');
    const budgetOnlyView = buildView(budgetOnlyState);
    const budgetOnlyBrief = writeFallbackBrief({
      state: budgetOnlyState,
      view: budgetOnlyView,
      about: { name: 'Priya', email: '', contactMethod: 'email', phone: '', tone: 'friendly' },
    });
    expect(budgetOnlyBrief.body).toContain('My budget is Rs 20,000.');
    expect(budgetOnlyBrief.body).not.toMatch(/on budget,\s*budget is/i);
  });

  it('labels follow-up question counts and missing checklist decisions distinctly without contradiction', async () => {
    const req =
      'Hi, I need a website for my bakery. Should look modern, people can order cakes online. Budget is Rs 20,000. Need it in 3 weeks. No login needed.';
    const state = await analyze(req);
    const view = buildView(state);
    const msg = formatUnresolvedStatusNotice(view.questions.length, view.missing.length);
    expect(msg).toContain(`${view.questions.length} follow-up question`);
    expect(msg).toContain(`${view.missing.length} missing checklist decision`);
    expect(formatUnresolvedStatusNotice(3, 0)).toBe(
      '3 unresolved questions remain — polite follow-ups are included in the brief.',
    );
    expect(formatUnresolvedStatusNotice(0, 0)).toBeNull();
  });

  it('caps model-returned open points at 6 and splits single-line sign-off onto two lines', () => {
    const assembled = assembleWrittenBrief(
      {
        subject: 'Bakery website',
        paragraphs: ['Hi, I am Priya and I need a bakery website.'],
        questions: ['P1.', 'P2.', 'P3.', 'P4.', 'P5.', 'P6.', 'P7.', 'P8.'],
        contactLine: 'You can reach me by email at priya@bakery.in.',
        signOff: 'Thanks, Priya',
      },
      { name: 'Priya', email: 'priya@bakery.in', contactMethod: 'email', phone: '', tone: 'friendly' },
      'ai',
    );

    expect(assembled.body).toContain("Things I haven't decided yet:");
    expect(assembled.body).toContain('6. P6.');
    expect(assembled.body).not.toContain('7. P7.');
    expect(assembled.body).toContain('You can reach me by email at priya@bakery.in.\n\nThanks,\nPriya');
  });

  it('encodes mailto links cleanly with line breaks, INR symbol, and Bengali text', () => {
    const raw = formatWrittenBriefText(
      'বইয়ের ওয়েবসাইট — ₹25,000',
      'হ্যালো,\nআমাদের বইয়ের catalouge থেকে অর্ডার নেওয়ার জন্য একটি ওয়েবসাইট দরকার।\nবাজেট: ₹25,000।',
    );
    const parsed = parseWrittenBriefText(raw);
    expect(parsed.subject).toBe('বইয়ের ওয়েবসাইট — ₹25,000');
    expect(parsed.body).toContain('\n');

    const href = buildMailtoHref(raw);
    expect(href.startsWith('mailto:?subject=')).toBe(true);
    expect(href).toContain('%0A');
    expect(href).not.toContain('+');

    const [, query] = href.split('?');
    const params = new URLSearchParams(query);
    expect(params.get('subject')).toBe('বইয়ের ওয়েবসাইট — ₹25,000');
    expect(params.get('body')).toContain('₹25,000');
    expect(params.get('body')).toContain('আমাদের বইয়ের');
  });

  it('builds Gmail and WhatsApp share URLs for short text, newlines, ₹, Bengali, empty brief, and long briefs', () => {
    // 1. Short text: spaces are %20 (not +), newlines are %0A, ₹ and Bengali encode cleanly
    const shortBrief = formatWrittenBriefText(
      'বইয়ের সাইট — ₹25,000',
      'Hi,\nI need a bakery website for ₹25,000.\n\nThanks,\nPriya',
    );
    const gmailShort = buildGmailCompose(shortBrief);
    expect(gmailShort.truncated).toBe(false);
    expect(gmailShort.url).toContain('https://mail.google.com/mail/?view=cm&fs=1&su=');
    expect(gmailShort.url).not.toContain('+');
    expect(gmailShort.url).toContain('%20');
    expect(gmailShort.url).toContain('%0A');
    expect(decodeURIComponent(gmailShort.url)).toContain('₹25,000');
    expect(decodeURIComponent(gmailShort.url)).toContain('বইয়ের সাইট');

    const waShort = buildWhatsAppShare(shortBrief);
    expect(waShort.truncated).toBe(false);
    expect(waShort.url.startsWith('https://wa.me/?text=')).toBe(true);
    expect(waShort.url).toContain('%0A');
    expect(waShort.url).not.toContain('+');

    const waWithPhone = buildWhatsAppShare('Hello', '+91 98765 43210');
    expect(waWithPhone.url).toBe('https://wa.me/919876543210?text=Hello');

    // 2. Empty brief
    const gmailEmpty = buildGmailCompose('');
    expect(gmailEmpty.truncated).toBe(false);
    expect(gmailEmpty.url).toBe('https://mail.google.com/mail/?view=cm&fs=1&su=Project%20brief&body=');
    const waEmpty = buildWhatsAppShare('   ');
    expect(waEmpty.truncated).toBe(false);
    expect(waEmpty.url).toBe('https://wa.me/?text=');

    // 3. Long brief over MAX_SHARE_URL_LENGTH
    const longParagraph = 'We need custom cake ordering with delivery slots and flavour options. '.repeat(35);
    const longBrief = formatWrittenBriefText(
      'Bakery website brief',
      `Hi, I'm Priya.\n\n${longParagraph}\n\nThanks,\nPriya`,
    );
    const gmailLong = buildGmailCompose(longBrief);
    expect(gmailLong.truncated).toBe(true);
    expect(gmailLong.url.length).toBeLessThanOrEqual(MAX_SHARE_URL_LENGTH);
    expect(gmailLong.body).toMatch(/copied to your clipboard/i);

    const waLong = buildWhatsAppShare(longBrief);
    expect(waLong.truncated).toBe(true);
    expect(waLong.url.length).toBeLessThanOrEqual(MAX_SHARE_URL_LENGTH);
    expect(waLong.text).toContain('Subject: Bakery website brief');
    expect(waLong.text).toContain('use Copy for the full brief');
  });

  it('falls back to document.execCommand copy when navigator.clipboard is unavailable', async () => {
    const execMock = vi.fn().mockReturnValue(true);
    const appended: unknown[] = [];
    const removed: unknown[] = [];
    const fakeTextarea = {
      value: '',
      style: {} as Record<string, string>,
      setAttribute: vi.fn(),
      focus: vi.fn(),
      select: vi.fn(),
      setSelectionRange: vi.fn(),
    };
    vi.stubGlobal('document', {
      activeElement: null,
      createElement: () => fakeTextarea,
      execCommand: execMock,
      body: {
        appendChild: (el: unknown) => appended.push(el),
        removeChild: (el: unknown) => removed.push(el),
      },
    });

    const ok = await copyToClipboard('Hello brief', undefined);
    expect(ok).toBe(true);
    expect(execMock).toHaveBeenCalledWith('copy');
    expect(fakeTextarea.value).toBe('Hello brief');
    expect(appended).toHaveLength(1);
    expect(removed).toHaveLength(1);

    // Returns false when both fail
    vi.stubGlobal('document', undefined);
    const fail = await copyToClipboard('Hello brief', {
      writeText: async () => {
        throw new Error('denied');
      },
    });
    expect(fail).toBe(false);
  });
});

describe('OpenAI Responses API integration, retries, timeout, and fallback', () => {
  const origKey = process.env.OPENAI_API_KEY;
  const origModel = process.env.OPENAI_MODEL;
  const origProvider = process.env.AI_PROVIDER;

  afterEach(() => {
    vi.restoreAllMocks();
    if (origKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = origKey;
    if (origModel === undefined) delete process.env.OPENAI_MODEL;
    else process.env.OPENAI_MODEL = origModel;
    if (origProvider === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = origProvider;
  });

  it('defaults AI_PROVIDER to gemini and allows switching to openai', () => {
    delete process.env.AI_PROVIDER;
    delete process.env.OPENAI_MODEL;
    expect(aiProvider()).toBe('gemini');
    expect(openAIModel()).toBe('gpt-5-mini');

    process.env.AI_PROVIDER = 'openai';
    expect(aiProvider()).toBe('openai');

    process.env.OPENAI_MODEL = 'gpt-4.1-mini';
    expect(openAIModel()).toBe('gpt-4.1-mini');
  });

  it('throws a safe error when OPENAI_API_KEY is missing', async () => {
    delete process.env.OPENAI_API_KEY;
    await expect(callOpenAI('Build a website', '')).rejects.toThrow(/OPENAI_API_KEY/);
  });

  it('calls OpenAI Responses API with structured JSON schema when AI_PROVIDER=openai', async () => {
    process.env.AI_PROVIDER = 'openai';
    process.env.OPENAI_API_KEY = 'sk-test-secret-do-not-leak';
    process.env.OPENAI_MODEL = 'gpt-5-mini';

    const mockDraft = {
      subject: 'Online cake catalogue website — Priya',
      paragraphs: [
        "Hi, I'm Priya, and I'd like a website for my bakery where customers can browse our cake catalogue and place orders online.",
        'For the look and feel, I chose Warm Craft using #fff8f0, #7c2d12, #f59e0b with Fraunces + Inter.',
      ],
      questions: ['What date would you like the website to launch?'],
      contactLine: 'You can reach me by email at priya@bakery.in.',
      signOff: 'Best,\nPriya',
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: 'completed',
        output: [
          {
            type: 'message',
            content: [{ type: 'output_text', text: JSON.stringify(mockDraft) }],
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const state = await analyze('Need bakery website with online cake catalouge.');
    const view = buildView(state);
    const raw = await generateWrittenBrief({
      original: state.original,
      projectType: state.projectType,
      view,
      about: {
        name: 'Priya',
        email: 'priya@bakery.in',
        contactMethod: 'email',
        phone: '',
        tone: 'friendly',
      },
      chosen: {
        name: 'Warm Craft',
        platform: 'website',
        palette: ['#fff8f0', '#7c2d12', '#f59e0b'],
        fonts: 'Fraunces + Inter',
      },
    });

    const parsed = writtenBriefDraftSchema.safeParse(raw);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      const assembled = assembleWrittenBrief(parsed.data, {
        name: 'Priya',
        email: 'priya@bakery.in',
        contactMethod: 'email',
        phone: '',
        tone: 'friendly',
      });
      expect(assembled.body).toContain('catalogue');
      expect(assembled.body).not.toContain('catalouge');
    }

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.openai.com/v1/responses');
    const sent = JSON.parse(String(init.body));
    expect(sent.model).toBe('gpt-5-mini');
    expect(sent.text.format.type).toBe('json_schema');
    expect(sent.text.format.strict).toBe(true);
    expect(sent.instructions).toBe(WRITTEN_BRIEF_SYSTEM_PROMPT);
    expect(sent.max_output_tokens).toBeGreaterThan(0);
  });

  it('retries on 429 and 503 with backoff, and succeeds on third attempt', async () => {
    process.env.OPENAI_API_KEY = 'sk-test-secret';
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 429, headers: new Headers({ 'retry-after': '0' }) })
      .mockResolvedValueOnce({ ok: false, status: 503, headers: new Headers() })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          output_text: JSON.stringify({ projectType: 'website', confidence: 0.9, items: [] }),
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const out = await callOpenAIStructured('sys', 'usr', {
      schemaName: 'proposal',
      schema: { type: 'object', additionalProperties: false, required: ['projectType', 'confidence', 'items'], properties: {} },
      maxRetries: 2,
      retryDelayMs: 1,
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(out).toEqual({ projectType: 'website', confidence: 0.9, items: [] });
  });

  it('does not retry on 401 and never leaks the API key in error messages', async () => {
    process.env.OPENAI_API_KEY = 'sk-super-secret-value';
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 401, headers: new Headers() });
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      callOpenAIStructured('sys', 'usr', {
        schemaName: 'test',
        schema: { type: 'object', additionalProperties: false, required: [], properties: {} },
        maxRetries: 2,
        retryDelayMs: 1,
      }),
    ).rejects.toThrow('OpenAI returned HTTP 401.');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('handles timeout aborts cleanly without retrying', async () => {
    process.env.OPENAI_API_KEY = 'sk-test-secret';
    const timeoutErr = new Error('The operation timed out');
    timeoutErr.name = 'TimeoutError';
    const fetchMock = vi.fn().mockRejectedValue(timeoutErr);
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      callOpenAIStructured('sys', 'usr', {
        schemaName: 'test',
        schema: { type: 'object', additionalProperties: false, required: [], properties: {} },
        timeoutMs: 5,
        maxRetries: 2,
      }),
    ).rejects.toThrow('OpenAI request timed out.');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns fallback brief from /api/write-brief when API key is missing or provider fails', async () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.AI_PROVIDER;
    const state = await analyze('Build a website for my clinic.');
    const payload = {
      state,
      about: {
        name: 'Dr. Roy',
        email: 'roy@clinic.in',
        contactMethod: 'email',
        phone: '',
        tone: 'formal',
      },
      chosen: null,
    };

    const m1 = makeMockRes();
    await writeBriefHandler(
      { method: 'POST', headers: { 'x-forwarded-for': '10.0.0.1' }, body: payload } as never,
      m1.res as never,
    );
    expect(m1.getStatus()).toBe(200);
    const body1 = m1.getBody() as { brief: { source: string; body: string; notice?: string } };
    expect(body1.brief.source).toBe('fallback');
    expect(body1.brief.notice).toMatch(/template-based brief/i);
    expect(body1.brief.body).toContain('Dr. Roy');

    // Now simulate Gemini key present (default provider) failing with 500
    process.env.GEMINI_API_KEY = 'AIza-secret-key-never-returned';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 500, headers: new Headers() }),
    );
    const m2 = makeMockRes();
    await writeBriefHandler(
      { method: 'POST', headers: { 'x-forwarded-for': '10.0.0.2' }, body: payload } as never,
      m2.res as never,
    );
    expect(m2.getStatus()).toBe(200);
    const body2 = m2.getBody() as { brief: { source: string; notice?: string } };
    expect(body2.brief.source).toBe('fallback');
    expect(JSON.stringify(body2)).not.toContain('AIza-secret-key-never-returned');
  });

  it('returns an AI-written brief from /api/write-brief when OpenAI succeeds with AI_PROVIDER=openai', async () => {
    process.env.AI_PROVIDER = 'openai';
    process.env.OPENAI_API_KEY = 'sk-test-secret';
    const state = await analyze('Build a website for my bakery with an online cake catalouge.');
    const payload = {
      state,
      about: {
        name: 'Priya',
        email: 'priya@bakery.in',
        contactMethod: 'email',
        phone: '',
        tone: 'friendly',
      },
      chosen: {
        name: 'Warm Craft',
        platform: 'website',
        palette: ['#fff8f0', '#7c2d12'],
        fonts: 'Fraunces + Inter',
      },
    };

    const mockDraft = {
      subject: 'Bakery website with online cake catalogue — Priya',
      paragraphs: [
        "Hi, I'm Priya, and I'd like a website for my bakery featuring an online cake catalogue.",
        'For the look and feel, I picked Warm Craft using #fff8f0 and #7c2d12 with Fraunces + Inter.',
      ],
      questions: ['What date do you need this live?'],
      contactLine: 'You can reach me by email at priya@bakery.in.',
      signOff: 'Best,\nPriya',
    };

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          status: 'completed',
          output_text: JSON.stringify(mockDraft),
        }),
      }),
    );

    const m = makeMockRes();
    await writeBriefHandler(
      { method: 'POST', headers: { 'x-forwarded-for': '10.0.0.3' }, body: payload } as never,
      m.res as never,
    );
    expect(m.getStatus()).toBe(200);
    const body = m.getBody() as { brief: { source: string; subject: string; body: string } };
    expect(body.brief.source).toBe('ai');
    expect(body.brief.subject).toContain('catalogue');
    expect(body.brief.body).toContain('Priya');
  });

  it('falls back in the browser client when /api/write-brief is unreachable', async () => {
    const state = await analyze('Build a website for my cafe.');
    const view = buildView(state);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('network down')));

    const brief = await requestWrittenBrief({
      state,
      view,
      about: { name: 'Rina', email: '', contactMethod: 'phone', phone: '9876543210', tone: 'friendly' },
      chosen: null,
    });
    expect(brief.source).toBe('fallback');
    expect(brief.notice).toMatch(/network error/i);
    expect(brief.body).toContain('Rina');
    expect(brief.body).toContain('9876543210');
  });
});
