import { Suspense, lazy, useRef, useState } from 'react';
import { hasPersonalData, MAX_CHARS, PERSONAL_DATA_WARNING } from '../../shared/guard';
import { AlertIcon } from './Icons';
import { FollowText, HeroStage } from './fx/HeroStage';

const MicButton = lazy(() => import('./MicButton').then((m) => ({ default: m.MicButton })));
const EXAMPLES: { id: string; label: string; text: string }[] = [
  {
    id: 'website',
    label: 'Website',
    text: 'Hi, I need a website for my bakery. Should look modern, people can order cakes online. Budget is not too high. Need it before Diwali. Also maybe an app later.',
  },
  {
    id: 'app',
    label: 'Mobile app',
    text: 'Make me a mobile app for my gym with a loyalty program, Android and iOS, ready in 6 weeks.',
  },
];

/** Examples in the client's own language. They sit in the corner of the box, not in the main row. */
const LANGUAGE_EXAMPLES: { id: string; label: string; aria: string; text: string }[] = [
  {
    id: 'hinglish',
    label: 'Hinglish',
    aria: 'Fill a Hinglish example request',
    text: 'mujhe ek website chahiye jo modern ho, sasta aur jaldi chahiye, customers WhatsApp par order kar sakein',
  },
  {
    id: 'hindi',
    label: 'हिन्दी',
    aria: 'Fill a Hindi example request',
    text: 'मुझे अपनी बेकरी के लिए एक वेबसाइट चाहिए जो आधुनिक दिखे, ग्राहक ऑनलाइन केक ऑर्डर कर सकें, बजट ज़्यादा नहीं है और दिवाली से पहले चाहिए।',
  },
];

export function RequestInput({ text, onTextChange, onContinue, live }: {
  text: string; onTextChange: (text: string) => void; onContinue: () => void; live: boolean;
}) {
  const overLimit = text.length > MAX_CHARS;
  const personalData = hasPersonalData(text);
  const reqRef = useRef<HTMLTextAreaElement>(null);
  const [dictated, setDictated] = useState(false);
  return (
    <section className="space-y-6">
      {/* Hero: silk cloth, setting sun, letters that follow the cursor (desktop only). */}
      <HeroStage live={live}>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-xs font-semibold text-indigo-800 ring-1 ring-indigo-200">
              The AI proposes. Code verifies.
            </span>
            <h1
              aria-label="Clear requirements, before the first line of code."
              className="text-3xl font-bold leading-tight tracking-tight text-slate-900 transition-colors sm:text-4xl lg:text-5xl"
            >
              <span aria-hidden="true">
                <FollowText text="Clear requirements," />
                <br />
                <span className="text-indigo-700">
                  <FollowText text="before the first line of code." />
                </span>
              </span>
            </h1>
            <p className="max-w-xl text-base text-slate-600 transition-colors sm:text-lg">
              Turn a messy client message into verified requirements, open gaps, and ranked questions.
            </p>
          </div>

        </div>
      </HeroStage>

      <div className="water-surface">
        {/* Main input card */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 relative">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="req" className="text-sm font-semibold text-slate-900">
              Client request
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500">Examples:</span>
              {EXAMPLES.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => { onTextChange(ex.text); }}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </div>

          <textarea
            ref={reqRef}
            id="req"
            name="request"
            value={text}
            onChange={(e) => {
              setDictated(false);
              onTextChange(e.target.value);
            }}
            rows={9}
            className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
            placeholder="Paste the client's WhatsApp message, email, or screenshot text here…"
          />

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <Suspense fallback={null}>
              <MicButton
                targetRef={reqRef}
                value={text}
                onChange={onTextChange}
                dictated={dictated}
                onDictatedChange={setDictated}
                fieldLabel="client request"
              />
            </Suspense>
            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              <span className="text-slate-500">Try in:</span>
              {LANGUAGE_EXAMPLES.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  aria-label={ex.aria}
                  onClick={() => { onTextChange(ex.text); }}
                  className="rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  {ex.label}
                </button>
              ))}
            </div>
            <span className={overLimit ? 'font-semibold text-amber-800' : 'text-slate-500'}>
              {text.length} / {MAX_CHARS}
            </span>
          </div>

          {overLimit && (
            <p role="status" className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>This message is over {MAX_CHARS} characters, so only the first {MAX_CHARS} will be analysed.</span>
            </p>
          )}

          {personalData && (
            <p role="status" className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>{PERSONAL_DATA_WARNING}</span>
            </p>
          )}

          <button type="button" className="flow-primary mt-4" disabled={!text.trim()} onClick={onContinue}>Next</button>

          <p className="mt-4 rounded-lg border border-slate-200 bg-slate-100 p-3 text-xs leading-5 text-slate-700">
            <strong>Privacy:</strong> Your request text and any &ldquo;Client message&rdquo; images are sent to an AI provider
            (OpenAI or Google Gemini, whichever this server is set up with) for analysis, suggestions or transcription, and are
            never logged or stored by this server. Remove names, emails, and phone numbers if you can.
          </p>
        </div>
      </div>
    </section>
  );
}
