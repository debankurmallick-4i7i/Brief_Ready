export type SpeechLang = 'en-IN' | 'bn-IN' | 'hi-IN';

export const SPEECH_LANGUAGES: { code: SpeechLang; label: string }[] = [
  { code: 'en-IN', label: 'English (en-IN)' },
  { code: 'bn-IN', label: 'বাংলা (bn-IN)' },
  { code: 'hi-IN', label: 'हिन्दी (hi-IN)' },
];

export const CHROME_SPEECH_NOTICE =
  'Browser voice input in Chrome sends audio to Google’s speech service for transcription.';

export interface SpeechAlternativeLike {
  transcript?: string;
}

export interface SpeechResultLike {
  isFinal?: boolean;
  length: number;
  [index: number]: SpeechAlternativeLike | undefined;
}

export interface SpeechResultEventLike {
  resultIndex?: number;
  results?: ArrayLike<SpeechResultLike>;
}

export interface SpeechErrorEventLike {
  error?: string;
}

export interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives?: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechResultEventLike) => void) | null;
  onerror: ((event: SpeechErrorEventLike) => void) | null;
  onnomatch?: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

export type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface SpeechWindowLike {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
}

let sessionSpeechConsent = false;

export function hasSpeechConsent(): boolean {
  return sessionSpeechConsent;
}

export function grantSpeechConsent(): void {
  sessionSpeechConsent = true;
}

export function resetSpeechConsent(): void {
  sessionSpeechConsent = false;
}

export function getSpeechRecognitionCtor(
  win: SpeechWindowLike | undefined = typeof window !== 'undefined' ? (window as unknown as SpeechWindowLike) : undefined,
): SpeechRecognitionCtor | null {
  if (!win) return null;
  const ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
  return typeof ctor === 'function' ? ctor : null;
}

/** Hide voice input completely on unsupported browsers (such as Firefox). */
export function isSpeechSupported(
  win: SpeechWindowLike | undefined = typeof window !== 'undefined' ? (window as unknown as SpeechWindowLike) : undefined,
): boolean {
  return getSpeechRecognitionCtor(win) !== null;
}

export function defaultSpeechLang(lang?: string): SpeechLang {
  if (lang === 'bn' || lang === 'bn-IN') return 'bn-IN';
  if (lang === 'hi' || lang === 'hi-IN') return 'hi-IN';
  return 'en-IN';
}

/** Insert recognized speech at the current cursor/selection, adding boundary spaces cleanly. */
export function insertTranscriptAtCursor(
  value: string,
  transcript: string,
  selectionStart?: number | null,
  selectionEnd?: number | null,
): { nextValue: string; nextCursor: number } {
  const clean = transcript.trim();
  const len = value.length;
  const rawStart = typeof selectionStart === 'number' && selectionStart >= 0 ? Math.min(selectionStart, len) : len;
  const rawEnd =
    typeof selectionEnd === 'number' && selectionEnd >= rawStart ? Math.min(selectionEnd, len) : rawStart;

  if (!clean) {
    return { nextValue: value, nextCursor: rawEnd };
  }

  const before = value.slice(0, rawStart);
  const after = value.slice(rawEnd);
  const needsLeadingSpace = before.length > 0 && !/[\s(\[{“"']$/.test(before);
  const needsTrailingSpace = after.length > 0 && !/^[\s.,!?;:\u0964\u0965)\]}"']/.test(after);

  const prefix = needsLeadingSpace ? ' ' : '';
  const suffix = needsTrailingSpace ? ' ' : '';
  const inserted = `${prefix}${clean}${suffix}`;

  return {
    nextValue: `${before}${inserted}${after}`,
    nextCursor: before.length + prefix.length + clean.length,
  };
}

export function mapSpeechError(code?: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was denied. Allow mic access or keep typing instead.';
    case 'no-speech':
      return 'No speech was detected. Try speaking closer to the mic or type instead.';
    case 'network':
      return 'Voice input hit a network error contacting the speech service.';
    case 'audio-capture':
      return 'No working microphone was detected on this device.';
    case 'no-match':
      return 'Could not recognise what was said. Try again or type directly.';
    case 'aborted':
      return '';
    default:
      return 'Voice input stopped. You can keep editing or try again.';
  }
}

export interface SpeechSessionHandlers {
  onListeningChange: (listening: boolean) => void;
  onInterim: (interimText: string) => void;
  onFinalTranscript: (transcript: string) => void;
  onError: (message: string) => void;
}

export interface ActiveSpeechSession {
  stop: () => void;
  abort: () => void;
}

/**
 * Start one Web Speech recognition session and guarantee listening never gets stuck on
 * permission-denied, no-speech, network, no-match, or auto-stop events.
 */
export function startSpeechSession(
  lang: SpeechLang,
  handlers: SpeechSessionHandlers,
  win?: SpeechWindowLike,
): ActiveSpeechSession | null {
  const Ctor = getSpeechRecognitionCtor(win);
  if (!Ctor) {
    handlers.onListeningChange(false);
    handlers.onError('Voice input is not supported in this browser.');
    return null;
  }

  const rec = new Ctor();
  rec.lang = lang;
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 1;

  let active = true;
  const finish = () => {
    if (!active) return;
    active = false;
    handlers.onInterim('');
    handlers.onListeningChange(false);
  };

  rec.onstart = () => {
    if (active) handlers.onListeningChange(true);
  };

  rec.onresult = (event) => {
    if (!active || !event.results) return;
    const startIdx = typeof event.resultIndex === 'number' ? event.resultIndex : 0;
    const finalParts: string[] = [];
    const interimParts: string[] = [];

    for (let i = startIdx; i < event.results.length; i++) {
      const res = event.results[i];
      const text = res?.[0]?.transcript?.trim() ?? '';
      if (!text) continue;
      if (res?.isFinal) finalParts.push(text);
      else interimParts.push(text);
    }

    handlers.onInterim(interimParts.join(' ').trim());
    if (finalParts.length > 0) {
      handlers.onFinalTranscript(finalParts.join(' ').trim());
    }
  };

  rec.onnomatch = () => {
    handlers.onError(mapSpeechError('no-match'));
    finish();
  };

  rec.onerror = (event) => {
    const msg = mapSpeechError(event.error);
    if (msg) handlers.onError(msg);
    finish();
  };

  rec.onend = () => {
    finish();
  };

  try {
    handlers.onListeningChange(true);
    rec.start();
  } catch {
    handlers.onError('Could not start the microphone. Try again or type directly.');
    finish();
    return null;
  }

  return {
    stop: () => {
      try {
        rec.stop();
      } catch {
        finish();
      }
    },
    abort: () => {
      try {
        rec.abort?.();
      } finally {
        finish();
      }
    },
  };
}
