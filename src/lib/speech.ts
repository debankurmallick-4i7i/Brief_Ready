export type SpeechLang = 'en-IN' | 'bn-IN' | 'hi-IN';

export const SPEECH_LANGUAGES: { code: SpeechLang; label: string }[] = [
  { code: 'en-IN', label: 'English (en-IN)' },
  { code: 'bn-IN', label: 'বাংলা (bn-IN)' },
  { code: 'hi-IN', label: 'हिन्दी (hi-IN)' },
];

export const CHROME_SPEECH_NOTICE =
  'Browser voice input in Chrome sends audio to Google’s speech service for transcription.';

const DEFAULT_RESTART_DELAY_MS = 150;
const MAX_SILENT_RESTARTS = 8;
const MAX_NETWORK_FAILURES = 3;
const MAX_TOTAL_RESTARTS = 50;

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
      return 'No speech was detected for a while, so listening stopped. Tap Voice to resume or keep editing.';
    case 'network':
      return 'Voice input hit repeated network errors contacting Chrome’s speech service.';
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

export interface SpeechSessionOptions {
  restartDelayMs?: number;
  maxSilentRestarts?: number;
  maxNetworkFailures?: number;
  maxTotalRestarts?: number;
}

export interface ActiveSpeechSession {
  stop: () => void;
  abort: () => void;
}

function extractDeltaAfterOverlap(prevChunk: string, nextChunk: string): string {
  if (!prevChunk) return nextChunk;
  if (nextChunk === prevChunk) return '';
  if (nextChunk.startsWith(prevChunk)) {
    const rest = nextChunk.slice(prevChunk.length);
    if (!rest || /^[\s.,!?;:\u0964\u0965]/.test(rest)) {
      return rest.trim();
    }
  }
  return nextChunk;
}

/**
 * Start continuous Web Speech recognition (`continuous = true`, `interimResults = true`).
 * Automatically restarts on natural pauses/silence/auto-stop until Stop is pressed,
 * fatal hardware/permission errors occur, or bounded retry limits are reached.
 * Deduplicates Android Chrome's cumulative/repeated final result emissions.
 */
export function startSpeechSession(
  lang: SpeechLang,
  handlers: SpeechSessionHandlers,
  win?: SpeechWindowLike,
  options?: SpeechSessionOptions,
): ActiveSpeechSession | null {
  const Ctor = getSpeechRecognitionCtor(win);
  if (!Ctor) {
    handlers.onListeningChange(false);
    handlers.onError('Voice input is not supported in this browser.');
    return null;
  }

  const restartDelayMs = options?.restartDelayMs ?? DEFAULT_RESTART_DELAY_MS;
  const maxSilentRestarts = options?.maxSilentRestarts ?? MAX_SILENT_RESTARTS;
  const maxNetworkFailures = options?.maxNetworkFailures ?? MAX_NETWORK_FAILURES;
  const maxTotalRestarts = options?.maxTotalRestarts ?? MAX_TOTAL_RESTARTS;

  let userStopped = false;
  let currentRec: SpeechRecognitionLike | null = null;
  let restartTimer: ReturnType<typeof setTimeout> | null = null;
  let silentRestarts = 0;
  let networkFailures = 0;
  let totalRestarts = 0;
  let lastCrossRestartFinalText = '';
  let allowCarryoverDedup = false;

  const clearRestartTimer = () => {
    if (restartTimer !== null) {
      clearTimeout(restartTimer);
      restartTimer = null;
    }
  };

  const stopSession = (errorMsg?: string) => {
    if (userStopped) return;
    userStopped = true;
    clearRestartTimer();
    handlers.onInterim('');
    if (errorMsg) handlers.onError(errorMsg);
    handlers.onListeningChange(false);
  };

  const launchInstance = () => {
    if (userStopped) return;

    const rec = new Ctor();
    currentRec = rec;
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 1;

    let instanceActive = true;
    let instanceHadSpeech = false;
    let instanceHadFatalError = false;
    let instanceHadNetworkError = false;
    const finalizedByIndex = new Map<number, string>();
    let lastSessionFinalText = '';

    const detachInstance = () => {
      instanceActive = false;
      rec.onstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onnomatch = null;
      rec.onend = null;
    };

    rec.onstart = () => {
      if (!instanceActive || userStopped) return;
      handlers.onListeningChange(true);
    };

    rec.onresult = (event) => {
      if (!instanceActive || userStopped || !event.results) return;

      const finalChunks: string[] = [];
      const interimParts: string[] = [];

      // Scan from 0 to guard against Android Chrome setting resultIndex=0 or mutating earlier slots.
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const rawText = res?.[0]?.transcript?.trim() ?? '';
        if (!rawText) continue;

        if (res?.isFinal) {
          const prevAtIdx = finalizedByIndex.get(i);
          if (prevAtIdx === rawText) continue;

          const baseForIndex = prevAtIdx ?? lastSessionFinalText;
          let delta = extractDeltaAfterOverlap(baseForIndex, rawText);
          if (allowCarryoverDedup) {
            delta = extractDeltaAfterOverlap(lastCrossRestartFinalText, delta || rawText);
            allowCarryoverDedup = false;
          }
          finalizedByIndex.set(i, rawText);
          lastSessionFinalText = rawText;
          lastCrossRestartFinalText = rawText;

          if (delta) {
            finalChunks.push(delta);
          }
        } else {
          interimParts.push(rawText);
        }
      }

      if (finalChunks.length > 0 || interimParts.length > 0) {
        instanceHadSpeech = true;
        silentRestarts = 0;
        networkFailures = 0;
      }

      handlers.onInterim(interimParts.join(' ').trim());
      if (finalChunks.length > 0) {
        handlers.onFinalTranscript(finalChunks.join(' ').trim());
      }
    };

    rec.onnomatch = () => {
      // Transient no-match during continuous mode should not kill listening unless restarts exhaust limits.
      if (!instanceActive || userStopped) return;
      handlers.onInterim('');
    };

    rec.onerror = (event) => {
      if (!instanceActive || userStopped) return;
      const code = event.error;

      if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
        instanceHadFatalError = true;
        detachInstance();
        stopSession(mapSpeechError(code));
        return;
      }

      if (code === 'aborted') {
        if (userStopped) {
          detachInstance();
          stopSession();
        }
        return;
      }

      if (code === 'network') {
        instanceHadNetworkError = true;
        networkFailures++;
        if (networkFailures >= maxNetworkFailures) {
          instanceHadFatalError = true;
          detachInstance();
          stopSession(mapSpeechError('network'));
        }
        return;
      }

      // 'no-speech' (and non-fatal events) let `onend` restart smoothly within bounded caps.
    };

    rec.onend = () => {
      if (!instanceActive) return;
      detachInstance();
      handlers.onInterim('');

      if (userStopped || instanceHadFatalError) {
        stopSession();
        return;
      }

      if (!instanceHadSpeech && !instanceHadNetworkError) {
        silentRestarts++;
        if (silentRestarts > maxSilentRestarts) {
          stopSession(mapSpeechError('no-speech'));
          return;
        }
      }

      totalRestarts++;
      if (totalRestarts > maxTotalRestarts) {
        stopSession('Voice input stopped after extended continuous listening. Tap Voice to continue.');
        return;
      }

      allowCarryoverDedup = Boolean(lastCrossRestartFinalText);
      const delay = instanceHadNetworkError ? restartDelayMs * 2 : restartDelayMs;
      if (delay <= 0) {
        launchInstance();
      } else {
        restartTimer = setTimeout(() => {
          restartTimer = null;
          launchInstance();
        }, delay);
      }
    };

    try {
      handlers.onListeningChange(true);
      rec.start();
    } catch {
      detachInstance();
      stopSession('Could not start the microphone. Try again or type directly.');
    }
  };

  launchInstance();
  if (userStopped) return null;

  return {
    stop: () => {
      const rec = currentRec;
      stopSession();
      try {
        rec?.stop();
      } catch {
        /* ignore stop errors if already ended */
      }
    },
    abort: () => {
      const rec = currentRec;
      stopSession();
      try {
        rec?.abort?.();
      } catch {
        /* ignore abort errors */
      }
    },
  };
}
