import { describe, expect, it } from 'vitest';
import { createInitialAboutInfo } from '../shared/about.js';
import { buildWrittenBriefUserPrompt, WRITTEN_BRIEF_SYSTEM_PROMPT } from '../shared/briefPrompt.js';
import { verifyWrittenBriefDraft } from '../shared/briefVerify.js';
import { analyze, buildView } from '../shared/pipeline.js';
import { localQuestionOptions } from '../shared/questionBank.js';
import { writeFallbackBrief, type WrittenBriefDraft } from '../shared/writtenBrief.js';

describe('Multilingual output, templates, and question bank (A7)', () => {
  it('outputs Bengali questions, brief sections, and template brief for Bengali request', async () => {
    const req = 'আমার বেকারির জন্য একটি আধুনিক ওয়েবসাইট চাই। গ্রাহকরা কেক অর্ডার করতে পারবে।';
    const state = await analyze(req);
    expect(state.outputLang).toBe('bn');

    const view = buildView(state);
    expect(view.brief.sections.find((s) => s.id === 'summary')?.title).toBe('প্রজেক্টের সারসংক্ষেপ');
    expect(view.brief.sections.find((s) => s.id === 'questions')?.title).toBe('ক্লায়েন্টের জন্য প্রশ্ন');
    expect(view.questions.some((q) => q.text.includes('আপনি বলেছেন'))).toBe(true);

    const pills = localQuestionOptions(view.questions.map((q) => q.text), 'bn');
    expect(pills.some((p) => p.options.some((o) => /[\u0980-\u09FF]/.test(o)))).toBe(true);

    const about = { ...createInitialAboutInfo(req), name: 'প্রিয়া', email: 'priya@example.com' };
    const written = writeFallbackBrief({ state, view, about });
    expect(written.body).toContain('যে বিষয়গুলো এখনও ঠিক করিনি:');
    expect(written.body).toContain('ধন্যবাদ,\nপ্রিয়া');
  });

  it('outputs Hindi sections, local options, and template brief, and respects outputLang override', async () => {
    const req = 'मुझे मेरी दुकान के लिए एक सुंदर वेबसाइट बनवानी है। काम जल्दी चाहिए।';
    const state = await analyze(req);
    expect(state.outputLang).toBe('hi');

    const hiView = buildView(state);
    expect(hiView.brief.sections.find((s) => s.id === 'summary')?.title).toBe('प्रोजेक्ट का सारांश');
    expect(hiView.questions.some((q) => q.text.includes('आपने कहा'))).toBe(true);

    const pills = localQuestionOptions(hiView.questions.map((q) => q.text), 'hi');
    expect(pills.some((p) => p.options.some((o) => /[\u0900-\u097F]/.test(o)))).toBe(true);

    const about = { ...createInitialAboutInfo(req), name: 'रोहित' };
    const writtenHi = writeFallbackBrief({ state, view: hiView, about });
    expect(writtenHi.body).toContain('जो बातें अभी तय नहीं की हैं:');
    expect(writtenHi.body).toContain('धन्यवाद,\nरोहित');

    // Override output language to English on the same state
    const enView = buildView(state, 'en');
    expect(enView.brief.sections.find((s) => s.id === 'summary')?.title).toBe('Project summary');
    const writtenEn = writeFallbackBrief({ state, view: enView, about, outputLang: 'en' });
    expect(writtenEn.body).toContain("Things I haven't decided yet:");
    expect(writtenEn.body).toContain('Thanks,\nरोहित');
  });

  it('defaults mixed-language requests to dominant script', async () => {
    const bnDom = 'আমার বেকারির জন্য একটা website আর WhatsApp অর্ডারিং দরকার।';
    const bnState = await analyze(bnDom);
    expect(bnState.outputLang).toBe('bn');

    const enDom = 'Build an ecommerce website with online cart and checkout for আমার দোকান।';
    const enState = await analyze(enDom);
    expect(enState.outputLang).toBe('en');
  });

  it('includes outputLanguage in brief prompt and enforces briefVerify in en, bn, and hi', async () => {
    expect(WRITTEN_BRIEF_SYSTEM_PROMPT).toMatch(/outputLanguage/);
    const reqBn = 'আমার ৫ পাতার ওয়েবসাইট চাই, বাজেট ১৫,০০০ টাকা, তারিখ ২০ ডিসেম্বর।';
    const state = await analyze(reqBn);
    const view = buildView(state);
    const about = { ...createInitialAboutInfo(reqBn), name: 'অনন্যা' };

    const prompt = buildWrittenBriefUserPrompt({
      original: reqBn,
      projectType: state.projectType,
      view,
      about,
      chosen: null,
      outputLang: 'bn',
    });
    expect(prompt).toContain('"outputLanguage": "Bengali (বাংলা)"');

    const validBnDraft: WrittenBriefDraft = {
      subject: 'ওয়েবসাইট প্রজেক্ট ব্রিফ — অনন্যা',
      paragraphs: [
        'হ্যালো, আমি অনন্যা। আমি ৫ পাতার ওয়েবসাইট তৈরি করাতে চাই, যেখানে বাজেট ১৫,০০০ টাকা এবং তারিখ ২০ ডিসেম্বর।',
      ],
      questions: ['কাজটি সম্পূর্ণ হয়েছে তা কীভাবে অনুমোদন করা হবে তা এখনও ঠিক করিনি।'],
      contactLine: 'আমার সাথে ইমেইলে যোগাযোগ করতে পারেন।',
      signOff: 'ধন্যবাদ,\nঅনন্যা',
    };
    expect(verifyWrittenBriefDraft(validBnDraft, { original: reqBn, view, about })).toEqual({ ok: true });

    const inventedMonthBn: WrittenBriefDraft = {
      ...validBnDraft,
      paragraphs: ['হ্যালো, আমি অনন্যা। কাজটি আগামী জানুয়ারি মাসে শেষ করতে চাই।'],
    };
    const rejectedMonth = verifyWrittenBriefDraft(inventedMonthBn, { original: reqBn, view, about });
    expect(rejectedMonth.ok).toBe(false);

    const inventedNumberHi: WrittenBriefDraft = {
      subject: 'वेबसाइट ब्रीफ',
      paragraphs: ['नमस्ते, मुझे १० पेज की वेबसाइट चाहिए।'],
      questions: [],
      contactLine: 'आप मुझसे ईमेल पर संपर्क कर सकते हैं।',
      signOff: 'धन्यवाद,\n[आपका नाम]',
    };
    const hiState = await analyze('मुझे वेबसाइट बनवानी है।');
    const hiView = buildView(hiState);
    const rejectedNum = verifyWrittenBriefDraft(inventedNumberHi, {
      original: hiState.original,
      view: hiView,
      about: { ...about, name: '' },
    });
    expect(rejectedNum.ok).toBe(false);
  });

  it('matches "modern" look/screenshots questions to visual style options instead of screen counts', async () => {
    const req =
      'Hi, I need a website for my bakery. Should look modern, people can order cakes online. Budget is Rs 20,000. Need it in 3 weeks. No login needed.';
    const state = await analyze(req);
    const view = buildView(state);
    const modernQ = view.questions.find((q) => /modern/i.test(q.text));
    expect(modernQ).toBeDefined();

    const [modernOpts, screenOpts] = localQuestionOptions(
      [modernQ!.text, 'What are the main screens, and what does the user do on each?'],
      'en',
      req,
    );
    expect(modernOpts.options).toContain('I will send examples');
    expect(modernOpts.options.some((o) => /screens/i.test(o))).toBe(false);
    expect(screenOpts.options).toContain('3–5 screens');
  });
});
