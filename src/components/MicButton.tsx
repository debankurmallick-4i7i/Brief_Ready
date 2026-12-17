import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  CHROME_SPEECH_NOTICE,
  SPEECH_LANGUAGES,
  defaultSpeechLang,
  grantSpeechConsent,
  hasSpeechConsent,
  insertTranscriptAtCursor,
  isSpeechSupported,
  startSpeechSession,
  type ActiveSpeechSession,
  type SpeechLang,
} from '../lib/speech';
import { AlertIcon } from './Icons';

export interface MicButtonProps {
  targetRef: RefObject<HTMLTextAreaElement | HTMLInputElement | null>;
  value: string;
  onChange: (nextValue: string) => void;
  dictated?: boolean;
  onDictatedChange?: (dictated: boolean) => void;
  defaultLang?: string;
  disabled?: boolean;
  fieldLabel?: string;
}

/**
 * Browser Web Speech API dictation control (hidden completely when unsupported, e.g. Firefox).
 * Never stores audio on a server; requires session consent before Chrome sends audio to Google.
 */
export function MicButton({
  targetRef,
  value,
  onChange,
  dictated = false,
  onDictatedChange,
  defaultLang,
  disabled = false,
  fieldLabel = 'text',
}: MicButtonProps) {
  const supported = isSpeechSupported();
  const [lang, setLang] = useState<SpeechLang>(() => defaultSpeechLang(defaultLang));
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [askingConsent, setAskingConsent] = useState(false);

  const sessionRef = useRef<ActiveSpeechSession | null>(null);
  const dictationCursorRef = useRef<number | null>(null);
  const latestValueRef = useRef(value);
  if (latestValueRef.current !== value && !listening) {
    dictationCursorRef.current = null;
  }
  latestValueRef.current = value;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onDictatedRef = useRef(onDictatedChange);
  onDictatedRef.current = onDictatedChange;

  useEffect(() => {
    return () => {
      sessionRef.current?.abort();
      sessionRef.current = null;
    };
  }, []);

  if (!supported) return null;

  function beginRecognition() {
    setError(null);
    sessionRef.current?.abort();
    const el = targetRef.current;
    const hasFocus = typeof document !== 'undefined' && el !== null && document.activeElement === el;
    dictationCursorRef.current = hasFocus && typeof el.selectionStart === 'number' ? el.selectionStart : latestValueRef.current.length;

    const session = startSpeechSession(lang, {
      onListeningChange: (next) => {
        setListening(next);
        if (!next) sessionRef.current = null;
      },
      onInterim: setInterim,
      onFinalTranscript: (transcript) => {
        const activeEl = targetRef.current;
        const isFocused = typeof document !== 'undefined' && activeEl !== null && document.activeElement === activeEl;
        const curStart =
          isFocused && typeof activeEl.selectionStart === 'number'
            ? activeEl.selectionStart
            : dictationCursorRef.current ?? latestValueRef.current.length;
        const curEnd =
          isFocused && typeof activeEl.selectionEnd === 'number' ? activeEl.selectionEnd : curStart;
        const { nextValue, nextCursor } = insertTranscriptAtCursor(
          latestValueRef.current,
          transcript,
          curStart,
          curEnd,
        );
        latestValueRef.current = nextValue;
        dictationCursorRef.current = nextCursor;
        onChangeRef.current(nextValue);
        onDictatedRef.current?.(true);
        window.requestAnimationFrame(() => {
          const input = targetRef.current;
          if (!input) return;
          try {
            input.focus({ preventScroll: true });
            input.setSelectionRange(nextCursor, nextCursor);
          } catch {
            /* ignore selection errors on detached/hidden inputs */
          }
        });
      },
      onError: (msg) => {
        if (msg) setError(msg);
      },
    });
    sessionRef.current = session;
  }

  function handleMicClick() {
    if (disabled) return;
    setError(null);
    if (listening) {
      sessionRef.current?.stop();
      return;
    }
    if (!hasSpeechConsent()) {
      setAskingConsent(true);
      return;
    }
    beginRecognition();
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <div
          className={`inline-flex items-center divide-x divide-zinc-200 overflow-hidden rounded-md border text-xs transition-colors dark:divide-zinc-700 ${
            listening
              ? 'border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/70 dark:text-red-200'
              : 'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200'
          }`}
        >
          <select
            aria-label={`Voice input language for ${fieldLabel}`}
            value={lang}
            disabled={disabled || listening}
            onChange={(e) => setLang(e.target.value as SpeechLang)}
            className="bg-transparent py-1 pl-2 pr-1 text-[11px] font-medium text-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-indigo-600 disabled:opacity-50 dark:bg-zinc-900 dark:text-zinc-200 dark:focus-visible:outline-indigo-400"
          >
            {SPEECH_LANGUAGES.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={disabled}
            aria-pressed={listening}
            aria-label={
              listening
                ? `Listening · Stop voice input for ${fieldLabel}`
                : `Voice input for ${fieldLabel}`
            }
            onClick={handleMicClick}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:outline-indigo-400 ${
              listening
                ? 'bg-red-50 text-red-800 hover:bg-red-100 dark:bg-red-950/70 dark:text-red-200 dark:hover:bg-red-900/70'
                : 'bg-white text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 dark:hover:text-white'
            }`}
          >
            {listening ? (
              <>
                <span aria-hidden="true" className="h-2 w-2 animate-pulse rounded-full bg-red-600 dark:bg-red-400" />
                <span>Listening · Stop</span>
              </>
            ) : (
              <>
                <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400">
                  <path d="M10 2a3 3 0 0 0-3 3v5a3 3 0 1 0 6 0V5a3 3 0 0 0-3-3Z" />
                  <path d="M5 9.5a.75.75 0 0 0-1.5 0 6.5 6.5 0 0 0 5.75 6.45V18H7.25a.75.75 0 0 0 0 1.5h5.5a.75.75 0 0 0 0-1.5H10.75v-2.05A6.5 6.5 0 0 0 16.5 9.5a.75.75 0 0 0-1.5 0 5 5 0 0 1-10 0Z" />
                </svg>
                <span>Voice</span>
              </>
            )}
          </button>
        </div>

        {dictated && (
          <span
            role="status"
            className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300"
          >
            dictated
          </span>
        )}
      </div>

      {askingConsent && (
        <div
          role="dialog"
          aria-label="Browser voice input notice"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
        >
          <span>{CHROME_SPEECH_NOTICE}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                grantSpeechConsent();
                setAskingConsent(false);
                beginRecognition();
              }}
              className="rounded-md bg-indigo-600 px-2.5 py-1 font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:hover:bg-indigo-500"
            >
              Continue
            </button>
            <button
              type="button"
              onClick={() => setAskingConsent(false)}
              className="rounded-md border border-zinc-200 bg-white px-2.5 py-1 font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {listening && interim && (
        <p aria-live="polite" className="text-xs italic text-zinc-600 dark:text-zinc-400">
          Hearing: &ldquo;{interim}&rdquo;
        </p>
      )}

      {error && (
        <p role="status" className="flex items-start gap-1.5 text-xs text-amber-800 dark:text-amber-300">
          <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
