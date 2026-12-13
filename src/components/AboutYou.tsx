import { useState } from 'react';
import { isValidEmail, type AboutInfo, type ContactMethod, type ToneChoice } from '../../shared/about';
import { AlertIcon } from './Icons';

export interface AboutYouProps {
  value: AboutInfo;
  busy?: boolean;
  error?: string | null;
  onChange: (next: AboutInfo) => void;
  onBack: () => void;
  onContinue: () => void;
  onSkip: () => void;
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
      className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
    >
      <div className="space-y-1">
        <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800 ring-1 ring-indigo-200">
          Almost ready
        </span>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">About you</h2>
        <p className="text-sm text-slate-600">
          Used only to sign your written brief and tell the developer how to reach you. Nothing is stored on our server.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="about-name" className="block text-sm font-semibold text-slate-900">
            Your name <span className="text-xs font-normal text-slate-500">(used for the sign-off)</span>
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
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
          />
          {nameError && (
            <p role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs text-amber-800">
              <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
              <span>{nameError}</span>
            </p>
          )}
        </div>

        <div>
          <label htmlFor="about-email" className="block text-sm font-semibold text-slate-900">
            Your email <span className="text-xs font-normal text-slate-500">(optional)</span>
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
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
          />
          {emailError && (
            <p role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs text-red-700">
              <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
              <span>{emailError}</span>
            </p>
          )}
        </div>

        <fieldset disabled={busy} className="space-y-2">
          <legend className="text-sm font-semibold text-slate-900">How should the developer contact you?</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {CONTACT_OPTIONS.map((opt) => {
              const active = value.contactMethod === opt.id;
              return (
                <label
                  key={opt.id}
                  className={`flex cursor-pointer items-center justify-center rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-900 ring-1 ring-indigo-600'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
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
            <label htmlFor="about-phone" className="block text-sm font-semibold text-slate-900">
              Phone or WhatsApp number <span className="text-xs font-normal text-slate-500">(optional)</span>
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
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
            />
          </div>
        )}

        <fieldset disabled={busy} className="space-y-2">
          <legend className="text-sm font-semibold text-slate-900">Writing tone</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {TONE_OPTIONS.map((opt) => {
              const active = value.tone === opt.id;
              return (
                <label
                  key={opt.id}
                  className={`flex cursor-pointer flex-col rounded-lg border p-3 text-left transition-colors ${
                    active
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-950 ring-1 ring-indigo-600'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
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
                  <span className="text-sm font-semibold">{opt.label}</span>
                  <span className="text-xs text-slate-600">{opt.hint}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={busy}
            onClick={onBack}
            className="text-sm font-medium text-slate-700 hover:text-slate-900"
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
