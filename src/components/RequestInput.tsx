import { useState } from 'react';
import { hasPersonalData, MAX_CHARS, PERSONAL_DATA_WARNING } from '../../shared/guard';

const EXAMPLE = 'Build a modern website for my business as soon as possible. I need customers to be able to contact me.';

export function RequestInput({ busy, error, onAnalyse }: { busy: boolean; error: string | null; onAnalyse: (t: string) => void }) {
  const [text, setText] = useState('');
  const overLimit = text.length > MAX_CHARS;
  const personalData = hasPersonalData(text);
  return (
    <section className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-bold tracking-tight">Clear requirements, before the first line of code.</h1>
      <p className="mt-2 text-slate-600">
        Paste a vague client message. You get what the client actually said, what is unclear, what is missing, and the questions to ask.
      </p>
      <label htmlFor="req" className="mt-6 block text-sm font-medium">Client request</label>
      <textarea
        id="req" name="request" value={text} onChange={(e) => setText(e.target.value)} rows={8}
        className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 text-base focus:outline-2 focus:outline-indigo-500"
        placeholder="Paste the message you received…"
      />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button
          type="button" disabled={busy || !text.trim()} onClick={() => onAnalyse(text)}
          className="rounded-md bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50"
        >
          {busy ? 'Analysing…' : 'Create a brief'}
        </button>
        <button
          type="button"
          className="rounded text-sm text-indigo-700 underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          onClick={() => setText(EXAMPLE)}
        >
          Try an example
        </button>
        <span className={`ml-auto text-xs ${overLimit ? 'font-medium text-amber-700' : 'text-slate-500'}`}>
          {text.length} / {MAX_CHARS}
        </span>
      </div>
      {overLimit && (
        <p role="status" className="mt-3 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
          This message is over {MAX_CHARS} characters, so only the first {MAX_CHARS} will be analysed.
        </p>
      )}
      {personalData && (
        <p role="status" className="mt-3 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
          {PERSONAL_DATA_WARNING}
        </p>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      <p className="mt-4 rounded-md bg-slate-100 p-3 text-xs text-slate-600">
        Privacy: your text is sent to a third-party AI service (Google Gemini) to find what it says. We store nothing and keep no logs of it.
        Remove names, emails and phone numbers if you can.
      </p>
    </section>
  );
}
