import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  defaultSpeechLang,
  grantSpeechConsent,
  hasSpeechConsent,
  insertTranscriptAtCursor,
  isSpeechSupported,
  mapSpeechError,
  resetSpeechConsent,
  startSpeechSession,
  type SpeechRecognitionLike,
} from '../src/lib/speech.js';

class MockSpeechRecognition implements SpeechRecognitionLike {
  lang = 'en-IN';
  interimResults = false;
  continuous = true;
  maxAlternatives = 1;
  onstart: (() => void) | null = null;
  onresult: ((e: { resultIndex?: number; results?: ArrayLike<{ isFinal?: boolean; length: number; 0?: { transcript?: string } }> }) => void) | null = null;
  onerror: ((e: { error?: string }) => void) | null = null;
  onnomatch: (() => void) | null = null;
  onend: (() => void) | null = null;
  stopped = false;
  aborted = false;

  static instances: MockSpeechRecognition[] = [];
  static get lastInstance(): MockSpeechRecognition | null {
    return MockSpeechRecognition.instances[MockSpeechRecognition.instances.length - 1] ?? null;
  }

  start() {
    MockSpeechRecognition.instances.push(this);
    this.onstart?.();
  }
  stop() {
    this.stopped = true;
    this.onend?.();
  }
  abort() {
    this.aborted = true;
    this.onend?.();
  }
}

describe('Voice input speech helpers & session lifecycle (A9)', () => {
  afterEach(() => {
    MockSpeechRecognition.instances = [];
    resetSpeechConsent();
  });

  it('detects SpeechRecognition and webkitSpeechRecognition and hides on unsupported browsers', () => {
    expect(isSpeechSupported({})).toBe(false);
    expect(isSpeechSupported({ SpeechRecognition: MockSpeechRecognition })).toBe(true);
    expect(isSpeechSupported({ webkitSpeechRecognition: MockSpeechRecognition })).toBe(true);
    expect(defaultSpeechLang('bn')).toBe('bn-IN');
    expect(defaultSpeechLang('hi')).toBe('hi-IN');
    expect(defaultSpeechLang('en')).toBe('en-IN');
  });

  it('tracks session consent only in memory', () => {
    expect(hasSpeechConsent()).toBe(false);
    grantSpeechConsent();
    expect(hasSpeechConsent()).toBe(true);
    resetSpeechConsent();
    expect(hasSpeechConsent()).toBe(false);
  });

  it('inserts dictated transcript cleanly at cursor and selection bounds', () => {
    // Append at end
    expect(insertTranscriptAtCursor('Build a bakery site', 'with cake ordering', null, null)).toEqual({
      nextValue: 'Build a bakery site with cake ordering',
      nextCursor: 'Build a bakery site with cake ordering'.length,
    });
    // Insert in middle at cursor
    expect(insertTranscriptAtCursor('Build a site today.', 'modern', 8, 8)).toEqual({
      nextValue: 'Build a modern site today.',
      nextCursor: 14,
    });
    // Bengali script insert before danda ('ওয়েবসাইট' len 9)
    expect(insertTranscriptAtCursor('ওয়েবসাইট।', 'দ্রুত', 9, 9)).toEqual({
      nextValue: 'ওয়েবসাইট দ্রুত।',
      nextCursor: 15,
    });
  });

  it('sets continuous = true and interimResults = true, auto-restarts across pauses, and stops only on Stop', () => {
    let listening = false;
    let interim = '';
    const finals: string[] = [];
    const errors: string[] = [];

    const session = startSpeechSession(
      'bn-IN',
      {
        onListeningChange: (v) => { listening = v; },
        onInterim: (v) => { interim = v; },
        onFinalTranscript: (t) => finals.push(t),
        onError: (e) => errors.push(e),
      },
      { webkitSpeechRecognition: MockSpeechRecognition },
      { restartDelayMs: 0 },
    );

    expect(session).not.toBeNull();
    expect(listening).toBe(true);
    const rec1 = MockSpeechRecognition.instances[0]!;
    expect(rec1.lang).toBe('bn-IN');
    expect(rec1.continuous).toBe(true);
    expect(rec1.interimResults).toBe(true);

    // Interim then final speech before pause
    rec1.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: false, length: 1, 0: { transcript: 'আমার বেকারির' } }],
    });
    expect(interim).toBe('আমার বেকারির');

    rec1.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: true, length: 1, 0: { transcript: 'আমার বেকারির জন্য ওয়েবসাইট' } }],
    });
    expect(finals).toEqual(['আমার বেকারির জন্য ওয়েবসাইট']);
    expect(interim).toBe('');

    // User pauses -> browser fires no-speech and ends recognition automatically
    rec1.onerror?.({ error: 'no-speech' });
    rec1.onend?.();

    expect(MockSpeechRecognition.instances).toHaveLength(2);
    expect(listening).toBe(true);
    expect(errors).toEqual([]);

    // User resumes speaking in restarted instance
    const rec2 = MockSpeechRecognition.instances[1]!;
    expect(rec2.continuous).toBe(true);
    rec2.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: true, length: 1, 0: { transcript: 'কেক অর্ডার করার জন্য' } }],
    });
    expect(finals).toEqual([
      'আমার বেকারির জন্য ওয়েবসাইট',
      'কেক অর্ডার করার জন্য',
    ]);

    // Another silent pause (bare onend without error) also restarts
    rec2.onend?.();
    expect(MockSpeechRecognition.instances).toHaveLength(3);
    expect(listening).toBe(true);

    // User clicks Stop -> stops cleanly and never restarts again
    session!.stop();
    expect(MockSpeechRecognition.instances).toHaveLength(3);
    expect(MockSpeechRecognition.instances[2]!.stopped).toBe(true);
    expect(listening).toBe(false);
    expect(interim).toBe('');
    expect(errors).toEqual([]);
  });

  it('deduplicates Android Chrome re-emitted and cumulative final results without duplicate words', () => {
    const finals: string[] = [];
    const errors: string[] = [];

    const session = startSpeechSession(
      'en-IN',
      {
        onListeningChange: () => {},
        onInterim: () => {},
        onFinalTranscript: (t) => finals.push(t),
        onError: (e) => errors.push(e),
      },
      { SpeechRecognition: MockSpeechRecognition },
      { restartDelayMs: 0 },
    );

    const rec1 = MockSpeechRecognition.instances[0]!;

    // Chrome Android emits result 0 as final
    rec1.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: true, length: 1, 0: { transcript: 'I need a bakery website' } }],
    });
    // Chrome Android expands the same index cumulatively instead of incrementing cleanly
    rec1.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: true, length: 1, 0: { transcript: 'I need a bakery website with online cake ordering' } }],
    });
    // Chrome Android fires resultIndex: 0 again with index 0 repeated + new index 1
    rec1.onresult?.({
      resultIndex: 0,
      results: [
        { isFinal: true, length: 1, 0: { transcript: 'I need a bakery website with online cake ordering' } },
        { isFinal: true, length: 1, 0: { transcript: 'and WhatsApp notifications' } },
      ],
    });
    // Exact duplicate after pause/restart should be suppressed once if echoed identically
    rec1.onend?.();
    const rec2 = MockSpeechRecognition.instances[1]!;
    rec2.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: true, length: 1, 0: { transcript: 'and WhatsApp notifications' } }],
    });

    session!.stop();
    expect(finals.join(' ')).toBe(
      'I need a bakery website with online cake ordering and WhatsApp notifications',
    );
    expect(errors).toEqual([]);
  });

  it('stops on fatal errors and bounded retry caps (network, prolonged silence, total restarts)', () => {
    // Fatal permission / hardware errors stop immediately with no restart
    for (const code of ['not-allowed', 'audio-capture'] as const) {
      MockSpeechRecognition.instances = [];
      let listening = false;
      const errors: string[] = [];

      startSpeechSession(
        'hi-IN',
        {
          onListeningChange: (v) => { listening = v; },
          onInterim: () => {},
          onFinalTranscript: () => {},
          onError: (e) => errors.push(e),
        },
        { SpeechRecognition: MockSpeechRecognition },
        { restartDelayMs: 0 },
      );

      expect(listening).toBe(true);
      const rec = MockSpeechRecognition.instances[0]!;
      rec.onerror?.({ error: code });
      rec.onend?.();
      expect(MockSpeechRecognition.instances).toHaveLength(1);
      expect(listening).toBe(false);
      expect(errors).toEqual([mapSpeechError(code)]);
    }

    // Repeated network errors stop once maxNetworkFailures is reached
    MockSpeechRecognition.instances = [];
    let networkListening = false;
    const networkErrors: string[] = [];
    startSpeechSession(
      'en-IN',
      {
        onListeningChange: (v) => { networkListening = v; },
        onInterim: () => {},
        onFinalTranscript: () => {},
        onError: (e) => networkErrors.push(e),
      },
      { SpeechRecognition: MockSpeechRecognition },
      { restartDelayMs: 0, maxNetworkFailures: 2 },
    );
    MockSpeechRecognition.instances[0]!.onerror?.({ error: 'network' });
    MockSpeechRecognition.instances[0]!.onend?.();
    expect(networkListening).toBe(true);
    expect(MockSpeechRecognition.instances).toHaveLength(2);
    MockSpeechRecognition.instances[1]!.onerror?.({ error: 'network' });
    MockSpeechRecognition.instances[1]!.onend?.();
    expect(networkListening).toBe(false);
    expect(MockSpeechRecognition.instances).toHaveLength(2);
    expect(networkErrors).toEqual([mapSpeechError('network')]);

    // Prolonged silence stops cleanly once maxSilentRestarts is exceeded
    MockSpeechRecognition.instances = [];
    let silentListening = false;
    const silentErrors: string[] = [];
    startSpeechSession(
      'en-IN',
      {
        onListeningChange: (v) => { silentListening = v; },
        onInterim: () => {},
        onFinalTranscript: () => {},
        onError: (e) => silentErrors.push(e),
      },
      { SpeechRecognition: MockSpeechRecognition },
      { restartDelayMs: 0, maxSilentRestarts: 2 },
    );
    MockSpeechRecognition.instances[0]!.onend?.(); // silent restart 1
    MockSpeechRecognition.instances[1]!.onend?.(); // silent restart 2
    expect(silentListening).toBe(true);
    MockSpeechRecognition.instances[2]!.onend?.(); // exceeds maxSilentRestarts (2)
    expect(silentListening).toBe(false);
    expect(MockSpeechRecognition.instances).toHaveLength(3);
    expect(silentErrors).toEqual([mapSpeechError('no-speech')]);
  });

  it('never places MicButton in AboutYou (name, email, phone)', () => {
    const aboutSrc = readFileSync(resolve(process.cwd(), 'src/components/AboutYou.tsx'), 'utf8');
    expect(aboutSrc).not.toMatch(/MicButton/);
  });
});
