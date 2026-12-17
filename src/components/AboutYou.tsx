import { useState } from 'react';
import { isValidEmail, type AboutInfo, type ContactMethod, type ToneChoice } from '../../shared/about';
import { tileTiltHandlers } from '../lib/tileTilt';
import { AlertIcon } from './Icons';

export interface AboutYouProps {
  value: AboutInfo;
  busy?: boolean;
  error?: string | null;
  onChange: (next: AboutInfo) => void;
  onBack: () => void;
  onContinue: () => void;
  onSkip: () => void;
  onFallbackAnalyse?: () => void;
}

const CONTACT_OPTIONS: { id: ContactMethod; label: string }[] = [
  { id: 'email', label: 'Email' },
  { id: 'phone', label: 'Phone or WhatsApp' },
  { id: 'either', label: 'Either' },
];

const TONE_OPTIONS: { id: ToneChoice; label: string; hint: string }[] = [
  { id: 'friendly', label: 'Friendly', hint: 'Warm, conversational, approachable' },
  { id: 'formal', label: 'Formal', hint: 'Polite, direct, business-like' },
];

/** Short intake step for client name, contact preference, and brief tone before results. */
export function AboutYou({
  value,
  busy = false,
  error = null,
  onChange,
  onBack,
  onContinue,
  onSkip,
  onFallbackAnalyse,
}: AboutYouProps) {
  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  const showPhone = value.contactMethod === 'phone' || value.contactMethod === 'either';

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    let valid = true;

    if (!value.name.trim()) {
      setNameError('Enter your name for the sign-off, or click Skip to use a placeholder.');
      valid = false;
    } else {
      setNameError(null);
    }

    if (!isValidEmail(value.email)) {
      setEmailError('Enter a valid email address (for example, name@example.com), or leave it blank.');
      valid = false;
    } else {
      setEmailError(null);
    }

    if (!valid) return;
    onContinue();
  }

  function handleSkip() {
    setNameError(null);
    if (!isValidEmail(value.email)) {
      onChange({ ...value, name: '', email: '' });
    }
    setEmailError(null);
    onSkip();
  }

  return (
    <section
      aria-label="About you"
      className="ui-card mx-auto w-full max-w-2xl space-y-5 rounded-lg p-4 sm:p-6"
    >
      <div className="ui-header-divider space-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 sm:text-xl">About you</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Used only to sign your written brief and tell the developer how to reach you. Nothing is stored on our server.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="about-name" className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
            Your name <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">(used for the sign-off)</span>
          </label>
          <input
            id="about-name"
            name="name"
            type="text"
            autoComplete="name"
            disabled={busy}
            value={value.name}
            onChange={(e) => {
              setNameError(null);
              onChange({ ...value, name: e.target.value });
            }}
            placeholder="e.g. Priya Sen"
            className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-600 focus:outline-2 focus:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-indigo-400 dark:focus:outline-indigo-400"
          />
          {nameError && (
            <p role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs text-amber-800 dark:text-amber-300">
              <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
              <span>{nameError}</span>
            </p>
          )}
        </div>

        <div>
          <label htmlFor="about-email" className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
            Your email <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>
          </label>
          <input
            id="about-email"
            name="email"
            type="email"
            autoComplete="email"
            disabled={busy}
            value={value.email}
            onChange={(e) => {
              setEmailError(null);
              onChange({ ...value, email: e.target.value });
            }}
            placeholder="you@example.com"
            className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-600 focus:outline-2 focus:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-indigo-400 dark:focus:outline-indigo-400"
          />
          {emailError && (
            <p role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs text-red-700 dark:text-red-400">
              <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" />
              <span>{emailError}</span>
            </p>
          )}
        </div>

        <fieldset disabled={busy} className="space-y-2">
          <legend className="text-sm font-medium text-zinc-900 dark:text-zinc-100">How should the developer contact you?</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {CONTACT_OPTIONS.map((opt) => {
              const active = value.contactMethod === opt.id;
              return (
                <label
                  key={opt.id}
                  {...tileTiltHandlers}
                  className={`interactive-tile flex cursor-pointer items-center justify-center rounded-lg border px-3 py-2 text-sm font-medium focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-indigo-600 ${
                    active
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-900 ring-1 ring-indigo-600 dark:border-indigo-400 dark:bg-indigo-950/70 dark:text-indigo-200 dark:ring-indigo-400'
                      : 'ui-tile text-zinc-700 dark:text-zinc-200'
                  }`}
                >
                  <input
                    type="radio"
                    name="contactMethod"
                    value={opt.id}
                    checked={active}
                    onChange={() => onChange({ ...value, contactMethod: opt.id })}
                    className="sr-only"
                  />
                  <span>{opt.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {showPhone && (
          <div>
            <label htmlFor="about-phone" className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Phone or WhatsApp number <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>
            </label>
            <input
              id="about-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              disabled={busy}
              value={value.phone}
              onChange={(e) => onChange({ ...value, phone: e.target.value })}
              placeholder="+91 98765 43210"
              className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-600 focus:outline-2 focus:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-indigo-400 dark:focus:outline-indigo-400"
            />
          </div>
        )}

        <fieldset disabled={busy} className="space-y-2">
          <legend className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Writing tone</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {TONE_OPTIONS.map((opt) => {
              const active = value.tone === opt.id;
              return (
                <label
                  key={opt.id}
                  {...tileTiltHandlers}
                  className={`interactive-tile flex cursor-pointer flex-col rounded-lg border p-3 text-left focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-indigo-600 ${
                    active
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-950 ring-1 ring-indigo-600 dark:border-indigo-400 dark:bg-indigo-950/70 dark:text-indigo-100 dark:ring-indigo-400'
                      : 'ui-tile text-zinc-700 dark:text-zinc-200'
                  }`}
                >
                  <input
                    type="radio"
                    name="tone"
                    value={opt.id}
                    checked={active}
                    onChange={() => onChange({ ...value, tone: opt.id })}
                    className="sr-only"
                  />
                  <span className="text-sm font-medium">{opt.label}</span>
                  <span className="text-xs text-zinc-600 dark:text-zinc-400">{opt.hint}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {busy && (
          <div role="status" className="ui-tile space-y-2 rounded-lg p-3 text-xs text-zinc-600 dark:text-zinc-300">
            <p className="font-medium text-indigo-700 dark:text-indigo-300">Analysing request and preparing questions…</p>
            <div className="h-2.5 w-2/3 animate-pulse rounded bg-zinc-200 dark:bg-zinc-700" />
          </div>
        )}

        {error && (
          <div role="alert" className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800/70 dark:bg-red-950/60 dark:text-red-300">
            <p>{error}</p>
            {onFallbackAnalyse && (
              <button
                type="button"
                disabled={busy}
                onClick={onFallbackAnalyse}
                className="rounded-md border border-indigo-600 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-400 dark:bg-zinc-900 dark:text-indigo-300 dark:hover:bg-indigo-950/60"
              >
                Use rule-based review instead
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
          <button
            type="button"
            disabled={busy}
            onClick={onBack}
            className="text-sm font-medium text-zinc-600 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-zinc-400 dark:hover:text-zinc-100 dark:focus-visible:outline-indigo-400"
          >
            ← Back to styles
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="flow-secondary" disabled={busy} onClick={handleSkip}>
              Skip
            </button>
            <button type="submit" className="flow-primary" disabled={busy}>
              {busy ? 'Preparing questions…' : 'Continue'}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
