import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildWhatsAppShare,
} from '../../shared/writtenBrief';
import {
  MAX_CLARIFY_ANSWER_CHARS,
  decodeClarifyLink,
  encodeReplyLink,
  type ClarifyAskPayload,
  type ClarifyDecodeResult,
} from '../../shared/clarifyLink';
import type { OutputLang } from '../../shared/types';
import { CopyButton } from './CopyButton';
import { AlertIcon, CheckCircleIcon } from './Icons';
import { MicButton } from './MicButton';

interface ClientStrings {
  titleFallback: string;
  progress: (answered: number, total: number) => string;
  stepOf: (n: number, total: number) => string;
  originalToggle: string;
  suggestedTitle: string;
  answerLabel: string;
  answerPlaceholder: string;
  prevBtn: string;
  skipBtn: string;
  nextBtn: string;
  finishBtn: string;
  createReplyBtn: string;
  creatingReply: string;
  noAnswersNotice: string;
  readyHeading: string;
  readyDesc: string;
  copyReplyBtn: string;
  whatsappReplyBtn: string;
  editAnswersBtn: string;
  openAnywayBtn: string;
  goHomeBtn: string;
  replyNoticeHeading: string;
  replyNoticeBody: string;
}

// NEEDS NATIVE REVIEW: Client-facing clarification page UI strings in en, bn, and hi.
const STRINGS: Record<OutputLang, ClientStrings> = {
  en: {
    titleFallback: 'Project questions',
    progress: (a, t) => `${a} of ${t} answered`,
    stepOf: (n, t) => `Question ${n} of ${t}`,
    originalToggle: 'View original project message',
    suggestedTitle: 'Quick options (tap to use, then edit if needed)',
    answerLabel: 'Your answer',
    answerPlaceholder: 'Type your answer here…',
    prevBtn: 'Back',
    skipBtn: 'Skip',
    nextBtn: 'Next',
    finishBtn: 'Review & create reply link',
    createReplyBtn: 'Create my reply link',
    creatingReply: 'Creating link…',
    noAnswersNotice: 'Answer at least one question before creating a reply link, or go back to add details.',
    readyHeading: 'Your reply link is ready',
    readyDesc: 'Send this link back to your developer on WhatsApp or email. Nothing was sent to any server.',
    copyReplyBtn: 'Copy reply link',
    whatsappReplyBtn: 'Share on WhatsApp',
    editAnswersBtn: 'Edit my answers',
    openAnywayBtn: 'Open expired link anyway',
    goHomeBtn: 'Open BriefReady',
    replyNoticeHeading: 'This is a client reply link',
    replyNoticeBody:
      'Open this link inside your active BriefReady session (or use Questions → Paste reply link) to merge these answers.',
  },
  bn: {
    titleFallback: 'প্রজেক্টের প্রশ্ন',
    progress: (a, t) => `${t}টির মধ্যে ${a}টির উত্তর দেওয়া হয়েছে`,
    stepOf: (n, t) => `প্রশ্ন ${n} / ${t}`,
    originalToggle: 'মূল বার্তা দেখুন',
    suggestedTitle: 'সহজ উত্তর (ট্যাপ করে নির্বাচন করুন)',
    answerLabel: 'আপনার উত্তর',
    answerPlaceholder: 'এখানে আপনার উত্তর লিখুন…',
    prevBtn: 'পেছনে',
    skipBtn: 'এড়িয়ে যান',
    nextBtn: 'পরবর্তী',
    finishBtn: 'রিপ্লাই লিংক তৈরি করুন',
    createReplyBtn: 'আমার রিপ্লাই লিংক তৈরি করুন',
    creatingReply: 'তৈরি হচ্ছে…',
    noAnswersNotice: 'রিপ্লাই লিংক তৈরি করার আগে অন্তত একটি প্রশ্নের উত্তর দিন।',
    readyHeading: 'আপনার রিপ্লাই লিংক তৈরি',
    readyDesc: 'এই লিংকটি ডেভেলপারকে হোয়াটসঅ্যাপ বা ইমেইলে পাঠিয়ে দিন। কোনো সার্ভারে তথ্য জমা হয়নি।',
    copyReplyBtn: 'রিপ্লাই লিংক কপি করুন',
    whatsappReplyBtn: 'হোয়াটসঅ্যাপে পাঠান',
    editAnswersBtn: 'উত্তর পরিবর্তন করুন',
    openAnywayBtn: 'মেয়াদ শেষ হলেও খুলুন',
    goHomeBtn: 'BriefReady খুলুন',
    replyNoticeHeading: 'এটি ক্লায়েন্টের উত্তর লিংক',
    replyNoticeBody:
      'উত্তরগুলো যুক্ত করতে আপনার চালু থাকা BriefReady সেশনে এই লিংক খুলুন বা "Paste reply link" ব্যবহার করুন।',
  },
  hi: {
    titleFallback: 'प्रोजेक्ट के सवाल',
    progress: (a, t) => `${t} में से ${a} का जवाब दिया गया`,
    stepOf: (n, t) => `सवाल ${n} / ${t}`,
    originalToggle: 'मूल संदेश देखें',
    suggestedTitle: 'त्वरित विकल्प (टैप करके चुनें)',
    answerLabel: 'आपका जवाब',
    answerPlaceholder: 'यहाँ अपना जवाब लिखें…',
    prevBtn: 'पीछे',
    skipBtn: 'छोड़ें',
    nextBtn: 'आगे',
    finishBtn: 'रिप्लाई लिंक बनाएँ',
    createReplyBtn: 'मेरा रिप्लाई लिंक बनाएँ',
    creatingReply: 'लिंक बन रहा है…',
    noAnswersNotice: 'रिप्लाई लिंक बनाने से पहले कम से कम एक सवाल का जवाब दें।',
    readyHeading: 'आपका रिप्लाई लिंक तैयार है',
    readyDesc: 'यह लिंक अपने डेवलपर को व्हाट्सएप या ईमेल से भेज दें। कोई डेटा सर्वर पर सेव नहीं हुआ है।',
    copyReplyBtn: 'रिप्लाई लिंक कॉपी करें',
    whatsappReplyBtn: 'व्हाट्सएप पर भेजें',
    editAnswersBtn: 'जवाब बदलें',
    openAnywayBtn: 'पुराना लिंक फिर भी खोलें',
    goHomeBtn: 'BriefReady खोलें',
    replyNoticeHeading: 'यह क्लाइंट का रिप्लाई लिंक है',
    replyNoticeBody:
      'जवाब जोड़ने के लिए अपने सक्रिय BriefReady सत्र में यह लिंक खोलें या "Paste reply link" का उपयोग करें।',
  },
};

export interface ClarifyClientPageProps {
  hash: string;
  onExitToApp: () => void;
}

/**
 * Stateless mobile-first page rendered when `#c=` is present in URL hash.
 * Runs 100% in browser memory; never sends answers to any server.
 */
export function ClarifyClientPage({ hash, onExitToApp }: ClarifyClientPageProps) {
  const [decoded, setDecoded] = useState<ClarifyDecodeResult | null>(null);
  const [allowExpired, setAllowExpired] = useState(false);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [dictatedIds, setDictatedIds] = useState<Record<string, boolean>>({});
  const [replyUrl, setReplyUrl] = useState<string | null>(null);
  const [replyBusy, setReplyBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let cancelled = false;
    setReplyUrl(null);
    setNotice(null);
    setStep(0);
    decodeClarifyLink(hash, { allowExpired }).then((res) => {
      if (!cancelled) setDecoded(res);
    });
    return () => {
      cancelled = true;
    };
  }, [hash, allowExpired]);

  const askPayload: ClarifyAskPayload | null =
    decoded?.ok && decoded.payload.kind === 'ask' ? decoded.payload : null;

  const uiLang: OutputLang = askPayload?.lang ?? 'en';
  const t = STRINGS[uiLang] ?? STRINGS.en;

  // Lazy load Indic fonts only when ask link uses Bengali/Hindi.
  useEffect(() => {
    if (uiLang === 'en' || typeof document === 'undefined' || document.getElementById('indic-fonts')) return;
    const link = document.createElement('link');
    link.id = 'indic-fonts';
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;600;700&family=Noto+Sans+Devanagari:wght@400;600;700&display=swap';
    document.head.appendChild(link);
  }, [uiLang]);

  const answeredCount = useMemo(() => {
    if (!askPayload) return 0;
    return askPayload.questions.filter((q) => (answers[q.id] ?? '').trim().length > 0).length;
  }, [askPayload, answers]);

  if (!decoded) {
    return (
      <section className="mx-auto max-w-xl rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <p role="status" className="text-sm text-zinc-600 dark:text-zinc-400">Opening questions…</p>
      </section>
    );
  }

  if (!decoded.ok) {
    return (
      <section aria-label="Clarification link problem" className="mx-auto max-w-xl space-y-4 rounded-lg border border-amber-200 bg-white p-5 dark:border-amber-800/70 dark:bg-zinc-900 sm:p-6">
        <div className="flex items-start gap-2.5 text-amber-900 dark:text-amber-200">
          <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />
          <div className="space-y-1">
            <h1 className="text-base font-semibold">Cannot open this clarification link</h1>
            <p className="text-sm text-zinc-700 dark:text-zinc-300">{decoded.message}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {decoded.code === 'expired' && (
            <button
              type="button"
              onClick={() => setAllowExpired(true)}
              className="min-h-[44px] rounded-lg border border-indigo-600 bg-white px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-400 dark:bg-zinc-900 dark:text-indigo-300 dark:hover:bg-indigo-950/60"
            >
              {t.openAnywayBtn}
            </button>
          )}
          <button
            type="button"
            onClick={onExitToApp}
            className="min-h-[44px] rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 dark:hover:bg-indigo-500"
          >
            {t.goHomeBtn}
          </button>
        </div>
      </section>
    );
  }

  if (decoded.payload.kind === 'reply') {
    return (
      <section aria-label={t.replyNoticeHeading} className="mx-auto max-w-xl space-y-4 rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
        <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">{t.replyNoticeHeading}</h1>
        <p className="text-sm text-zinc-700 dark:text-zinc-300">{t.replyNoticeBody}</p>
        <div className="flex flex-wrap gap-2">
          <CopyButton label={t.copyReplyBtn} variant="primary" getText={() => window.location.href} />
          <button
            type="button"
            onClick={onExitToApp}
            className="min-h-[44px] rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {t.goHomeBtn}
          </button>
        </div>
      </section>
    );
  }

  const ask = decoded.payload;
  const total = ask.questions.length;
  const current = ask.questions[Math.min(step, total - 1)];
  const currentVal = answers[current.id] ?? '';
  const progressPct = total > 0 ? Math.round((answeredCount / total) * 100) : 100;

  async function createReply() {
    setNotice(null);
    const entries = ask.questions
      .map((q) => ({
        questionId: q.id,
        targetItemId: q.targetItemId,
        targetDecisionId: q.targetDecisionId,
        questionText: q.text,
        answer: (answers[q.id] ?? '').trim(),
      }))
      .filter((e) => e.answer.length > 0);

    if (entries.length === 0) {
      setNotice(t.noAnswersNotice);
      return;
    }

    setReplyBusy(true);
    try {
      const encoded = await encodeReplyLink({
        askId: ask.askId,
        lang: ask.lang,
        answers: entries,
      });
      setReplyUrl(encoded.url);
    } finally {
      setReplyBusy(false);
    }
  }

  function shareOnWhatsApp() {
    if (!replyUrl) return;
    const message = `${ask.projectTitle}\n${replyUrl}`;
    const { url } = buildWhatsAppShare(message);
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  return (
    <section aria-label={ask.projectTitle || t.titleFallback} className="mx-auto max-w-xl space-y-4">
      <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800">
          <div>
            <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">{ask.projectTitle || t.titleFallback}</h1>
            <p className="text-xs font-medium text-indigo-700 dark:text-indigo-400">{t.progress(answeredCount, total)}</p>
          </div>
          <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            {t.stepOf(Math.min(step + 1, total), total)}
          </span>
        </div>

        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
          <div className="h-full rounded-full bg-indigo-600 transition-all dark:bg-indigo-500" style={{ width: `${progressPct}%` }} />
        </div>

        {ask.original && (
          <details className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-300">
            <summary className="cursor-pointer font-medium text-zinc-800 dark:text-zinc-200">{t.originalToggle}</summary>
            <p className="mt-2 whitespace-pre-wrap leading-5">{ask.original}</p>
          </details>
        )}

        {replyUrl ? (
          <div className="mt-4 space-y-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800/70 dark:bg-emerald-950/60">
            <div className="flex items-start gap-2.5 text-emerald-950 dark:text-emerald-200">
              <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <div>
                <h2 className="text-base font-semibold">{t.readyHeading}</h2>
                <p className="mt-0.5 text-xs text-emerald-900 dark:text-emerald-300">{t.readyDesc}</p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
              <CopyButton label={t.copyReplyBtn} variant="primary" getText={() => replyUrl} />
              <button
                type="button"
                onClick={shareOnWhatsApp}
                className="min-h-[44px] rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                {t.whatsappReplyBtn}
              </button>
              <button
                type="button"
                onClick={() => setReplyUrl(null)}
                className="min-h-[44px] rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                {t.editAnswersBtn}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <p dir="auto" className="text-lg font-semibold leading-snug text-zinc-900 dark:text-zinc-100">
              {current.text}
            </p>

            {current.options && current.options.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">{t.suggestedTitle}</p>
                <div className="grid gap-2">
                  {current.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setNotice(null);
                        setDictatedIds((prev) => ({ ...prev, [current.id]: false }));
                        setAnswers((prev) => ({ ...prev, [current.id]: opt }));
                      }}
                      aria-pressed={currentVal === opt}
                      className={`min-h-[44px] rounded-lg border px-4 py-2.5 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:focus-visible:outline-indigo-400 ${
                        currentVal === opt
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-zinc-200 bg-white text-zinc-800 hover:border-indigo-300 hover:bg-indigo-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:border-indigo-500 dark:hover:bg-indigo-950/60'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor={`client-q-${current.id}`} className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {t.answerLabel}
              </label>
              <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white focus-within:border-indigo-600 focus-within:ring-1 focus-within:ring-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:focus-within:border-indigo-400 dark:focus-within:ring-indigo-400">
                <textarea
                  ref={inputRef}
                  id={`client-q-${current.id}`}
                  rows={3}
                  maxLength={MAX_CLARIFY_ANSWER_CHARS}
                  value={currentVal}
                  onChange={(e) => {
                    setNotice(null);
                    setDictatedIds((prev) => ({ ...prev, [current.id]: false }));
                    setAnswers((prev) => ({ ...prev, [current.id]: e.target.value }));
                  }}
                  placeholder={t.answerPlaceholder}
                  className="block w-full resize-y bg-transparent p-3 pb-1.5 text-base text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
                />
                <div className="border-t border-zinc-100 bg-zinc-50 px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/80">
                  <MicButton
                    targetRef={inputRef}
                    value={currentVal}
                    onChange={(next) => {
                      setNotice(null);
                      setAnswers((prev) => ({ ...prev, [current.id]: next.slice(0, MAX_CLARIFY_ANSWER_CHARS) }));
                    }}
                    dictated={Boolean(dictatedIds[current.id])}
                    onDictatedChange={(flag) => setDictatedIds((prev) => ({ ...prev, [current.id]: flag }))}
                    defaultLang={uiLang}
                    fieldLabel="your answer"
                  />
                </div>
              </div>
            </div>

            {notice && (
              <p role="status" className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-200">
                <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
                <span>{notice}</span>
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="flex flex-wrap gap-2">
                {step > 0 && (
                  <button
                    type="button"
                    onClick={() => setStep((s) => Math.max(0, s - 1))}
                    className="min-h-[44px] rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    {t.prevBtn}
                  </button>
                )}
                {step < total - 1 && (
                  <button
                    type="button"
                    onClick={() => setStep((s) => Math.min(total - 1, s + 1))}
                    className="min-h-[44px] rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    {t.skipBtn}
                  </button>
                )}
              </div>

              {step < total - 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(total - 1, s + 1))}
                  className="min-h-[44px] rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-700 dark:hover:bg-indigo-500"
                >
                  {t.nextBtn}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={replyBusy}
                  onClick={() => void createReply()}
                  className="min-h-[44px] rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 dark:hover:bg-indigo-500"
                >
                  {replyBusy ? t.creatingReply : t.createReplyBtn}
                </button>
              )}
            </div>

            {step < total - 1 && answeredCount > 0 && (
              <button
                type="button"
                disabled={replyBusy}
                onClick={() => void createReply()}
                className="w-full min-h-[44px] rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-800 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200 dark:hover:bg-indigo-900/60"
              >
                {t.finishBtn}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
