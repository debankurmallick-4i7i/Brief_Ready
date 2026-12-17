import { Suspense, lazy, useRef, useState } from 'react';
import { hasPersonalData, MAX_CHARS, PERSONAL_DATA_WARNING } from '../../shared/guard';
import { AlertIcon } from './Icons';

const MicButton = lazy(() => import('./MicButton').then((m) => ({ default: m.MicButton })));

export const DEMO_MULTILINGUAL_THREAD = [
  'Hi, people should be able to buy tickets from their mobile.',
  'Amader app ta Android e cholbe.',
  'Sir, app ta Android ar iPhone dutotei lagbe.',
  'Our budget is around 20,000. 20k should be fine.',
  'Customers can reach us via email. Actually, make it WhatsApp instead.',
  'Include online payment. দাদা, website-এ online payment লাগবে না, cash on delivery only.',
  'Maybe pore blog add korte pari.',
  'If possible, add dark mode.',
].join(' ');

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
    aria: 'हिन्दी — fill a Hindi example request',
    text: 'मुझे अपनी बेकरी के लिए एक वेबसाइट चाहिए जो आधुनिक दिखे, ग्राहक ऑनलाइन केक ऑर्डर कर सकें, बजट ज़्यादा नहीं है और दिवाली से पहले चाहिए।',
  },
];

export function RequestInput({ text, onTextChange, onContinue }: {
  text: string; onTextChange: (text: string) => void; onContinue: () => void;
}) {
  const overLimit = text.length > MAX_CHARS;
  const personalData = hasPersonalData(text);
  const reqRef = useRef<HTMLTextAreaElement>(null);
  const [dictated, setDictated] = useState(false);

  return (
    <section className="mx-auto w-full max-w-3xl space-y-4">
      <div className="space-y-1 text-center sm:text-left">
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 sm:text-2xl">
          Clear requirements, before the first line of code.
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Turn a messy client message into verified scope, open gaps, and ranked questions.
        </p>
      </div>

      <div className="ui-card rounded-lg p-4 sm:p-6">
        <div className="ui-header-divider flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="req" className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Client request
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setDictated(false);
                onTextChange(DEMO_MULTILINGUAL_THREAD);
              }}
              className="rounded-md border border-indigo-600 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-800 hover:bg-indigo-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-200 dark:hover:bg-indigo-900/60 dark:focus-visible:outline-indigo-400"
            >
              Load demo conversation
            </button>
            <span className="text-xs text-zinc-600 dark:text-zinc-400">Examples:</span>
            {EXAMPLES.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => {
                  setDictated(false);
                  onTextChange(ex.text);
                }}
                className="ui-tile rounded-md px-2.5 py-1 text-xs font-medium text-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-zinc-200 dark:focus-visible:outline-indigo-400"
              >
                {ex.label}
              </button>
            ))}
          </div>
        </div>

        <div className="ui-tile mt-3 overflow-hidden rounded-lg focus-within:ring-1 focus-within:ring-indigo-600 dark:focus-within:ring-indigo-400">
          <textarea
            ref={reqRef}
            id="req"
            name="request"
            value={text}
            onChange={(e) => {
              setDictated(false);
              onTextChange(e.target.value);
            }}
            rows={6}
            className="block w-full resize-y bg-transparent px-3 pt-2.5 pb-2 text-sm leading-6 text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500 sm:text-base"
            placeholder="Paste the client's WhatsApp message, email, or notes here…"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 bg-zinc-50 px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900/80">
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
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                <span className="text-zinc-600 dark:text-zinc-400">Try:</span>
                {LANGUAGE_EXAMPLES.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    aria-label={ex.aria}
                    onClick={() => {
                      setDictated(false);
                      onTextChange(ex.text);
                    }}
                    className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 dark:focus-visible:outline-indigo-400"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
              <span className={overLimit ? 'font-semibold text-amber-800 dark:text-amber-300' : 'text-zinc-500 dark:text-zinc-400'}>
                {text.length} / {MAX_CHARS}
              </span>
            </div>
          </div>
        </div>

        {overLimit && (
          <p role="status" className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-200">
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
            <span>This message is over {MAX_CHARS} characters, so only the first {MAX_CHARS} will be analysed.</span>
          </p>
        )}

        {personalData && (
          <p role="status" className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-200">
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
            <span>{PERSONAL_DATA_WARNING}</span>
          </p>
        )}

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            className="flow-primary w-full sm:w-auto"
            disabled={!text.trim()}
            onClick={onContinue}
          >
            Next
          </button>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {text.trim()
              ? 'Remove personal contact details if you can.'
              : 'Paste or dictate a message above, or pick an example, then click Next.'}
          </p>
        </div>
      </div>
    </section>
  );
}
