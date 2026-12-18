import { useEffect, useRef } from 'react';
import { CloseIcon } from './Icons';

export interface GuideStep {
  id: string;
  title: string;
  text: string;
  image: string;
  alt: string;
}

/** Short guide for new users. Each step shows a real screenshot of the app in dark mode. */
export const GUIDE_STEPS: GuideStep[] = [
  {
    id: 'request',
    title: "Paste the client's request",
    text:
      "Copy the client's message, email, or notes into the box. You can also click Load demo conversation, pick an example, or use the Voice button. Then click Next.",
    image: '/guide/step-1-request.png',
    alt: 'The Request page with a demo client message in the box and a Next button below it.',
  },
  {
    id: 'style',
    title: 'Pick a visual style (optional)',
    text:
      'Open a style to see a live preview. Click Use style to add it to your brief, or click Skip to go on without one. You can also add reference images and notes at the bottom of the page.',
    image: '/guide/step-2-style.png',
    alt: 'The Style page with a grid of visual style cards such as Soft glass, Dark tech and Minimal editorial.',
  },
  {
    id: 'about',
    title: 'Tell us about you (optional)',
    text:
      'Add your name for the sign-off, how the developer should reach you, and the tone you want: Friendly or Formal. Click Continue to run the review, or click Skip to go on without these details.',
    image: '/guide/step-3-about.png',
    alt: 'The About you page with fields for name, email, contact method, phone number and writing tone.',
  },
  {
    id: 'questions',
    title: 'Answer the questions one at a time',
    text:
      "BriefReady asks the open questions one by one. Pick a suggested answer, or write the client's exact words in the box. Click Next for the next question. You can also create a client link, send it to your client, and paste the reply link back here.",
    image: '/guide/step-4-questions.png',
    alt: 'The Questions tab with one question, an answer box and a Next button.',
  },
  {
    id: 'review',
    title: 'Review what is clear and what is not',
    text:
      'Every item is marked Confirmed, Unclear, or Missing. Click an item to see the client\'s own words on the left. Answer an item in place to move it to Confirmed, then open the Brief tab when you are done.',
    image: '/guide/step-5-review.png',
    alt: 'The Review tab with the client\'s words highlighted on the left and a Confirmed item on the right.',
  },
  {
    id: 'brief',
    title: 'Copy, send, or download the brief',
    text:
      'Edit the Written brief if you need to. Then copy it, send it with WhatsApp, Gmail, or your email app, download it as a .md file, or print it as PDF. Your chosen visual style is shown below the brief.',
    image: '/guide/step-6-brief.png',
    alt: 'The Brief tab with an editable written brief and buttons to copy, share, download and print it.',
  },
];

export function HowToUse({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousFocus = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
    const previousOverflow = typeof document !== 'undefined' ? document.body.style.overflow : '';
    if (typeof document !== 'undefined') document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/70 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="how-to-use-title"
        className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-zinc-200 bg-white text-zinc-900 shadow-xl dark:border-[#3A3A44] dark:bg-[#151518] dark:text-zinc-100"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-zinc-200 bg-white px-4 py-3 dark:border-[#3A3A44] dark:bg-[#151518] sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">Guide</p>
            <h2 id="how-to-use-title" className="text-lg font-semibold tracking-tight sm:text-xl">
              How to use BriefReady
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close how to use"
            title="Close"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:focus-visible:outline-indigo-400"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Six short steps turn a messy client message into a clear brief. Nothing is stored on our server.
          </p>

          <ol className="space-y-4">
            {GUIDE_STEPS.map((step, index) => (
              <li
                key={step.id}
                className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-[#3A3A44] dark:bg-[#1C1C21] sm:p-4"
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md bg-indigo-600 text-xs font-semibold text-white"
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 sm:text-base">{step.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{step.text}</p>
                  </div>
                </div>
                <img
                  src={step.image}
                  alt={step.alt}
                  width={1600}
                  height={910}
                  decoding="async"
                  className="mt-3 w-full rounded-md border border-zinc-200 dark:border-[#3A3A44]"
                />
              </li>
            ))}
          </ol>

          <div className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-[#3A3A44] dark:bg-[#151518]">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Good to know</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-zinc-700 marker:text-indigo-600 dark:text-zinc-300 dark:marker:text-indigo-400">
              <li>The sun and moon button in the top bar switches between Light and Dark theme.</li>
              <li>
                In dark theme, <strong className="font-semibold">Animation on/off</strong> turns the moving background on or off.
              </li>
              <li>
                <strong className="font-semibold">New request</strong> clears the current brief and starts again from the Request step.
              </li>
              <li>Data stays in this browser tab and is cleared when the tab closes.</li>
            </ul>
          </div>
        </div>

        <div className="flex shrink-0 justify-end border-t border-zinc-200 bg-white px-4 py-3 dark:border-[#3A3A44] dark:bg-[#151518] sm:px-6">
          <button type="button" onClick={onClose} className="flow-primary">
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
