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

  start() {
    MockSpeechRecognition.lastInstance = this;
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

  static lastInstance: MockSpeechRecognition | null = null;
}

describe('Voice input speech helpers & session lifecycle (A9)', () => {
  afterEach(() => {
    MockSpeechRecognition.lastInstance = null;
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

  it('handles interim results, final transcript callback, and auto-stop cleanly', () => {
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
    );

    expect(session).not.toBeNull();
    expect(listening).toBe(true);
    const rec = MockSpeechRecognition.lastInstance!;
    expect(rec.lang).toBe('bn-IN');
    expect(rec.interimResults).toBe(true);

    // Interim transcript
    rec.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: false, length: 1, 0: { transcript: 'আমার বেকারির' } }],
    });
    expect(interim).toBe('আমার বেকারির');
    expect(finals).toEqual([]);

    // Final transcript + auto-stop (onend)
    rec.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: true, length: 1, 0: { transcript: 'আমার বেকারির জন্য ওয়েবসাইট' } }],
    });
    expect(finals).toEqual(['আমার বেকারির জন্য ওয়েবসাইট']);

    rec.onend?.();
    expect(listening).toBe(false);
    expect(interim).toBe('');
    expect(errors).toEqual([]);
  });

  it('handles not-allowed, no-speech, network, and no-match errors without leaving UI stuck listening', () => {
    for (const code of ['not-allowed', 'no-speech', 'network', 'no-match'] as const) {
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
      );
      expect(listening).toBe(true);
      const rec = MockSpeechRecognition.lastInstance!;
      if (code === 'no-match') {
        rec.onnomatch?.();
      } else {
        rec.onerror?.({ error: code });
      }
      expect(listening).toBe(false);
      expect(errors).toEqual([mapSpeechError(code)]);
    }
  });

  it('never places MicButton in AboutYou (name, email, phone)', () => {
    const aboutSrc = readFileSync(resolve(process.cwd(), 'src/components/AboutYou.tsx'), 'utf8');
    expect(aboutSrc).not.toMatch(/MicButton/);
  });
});
