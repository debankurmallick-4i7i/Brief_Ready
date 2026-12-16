import { describe, expect, it } from 'vitest';
import { analyze, applyAnswer, buildView } from '../shared/pipeline.js';
import {
  clearSession,
  DRAFT_STORAGE_KEY,
  loadSession,
  MAX_SESSION_BYTES,
  parseSavedSession,
  saveSession,
  shouldPersistSession,
  SESSION_STORAGE_KEY,
  SESSION_VERSION,
  type SavedSession,
  type SessionStorageLike,
} from '../src/lib/session.js';

function createMemoryStorage(initial: Record<string, string> = {}): SessionStorageLike & { dump: () => Record<string, string> } {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
    dump: () => Object.fromEntries(map),
  };
}

describe('sessionStorage reload persistence', () => {
  it('saves and restores every session field cleanly without data loss', async () => {
    const initial = await analyze('Build a bakery website with cake orders. Budget around ₹40,000.');
    const answered = applyAnswer(initial, { decisionId: 'pages' }, 'Home, Menu, Order, Contact');
    const round = buildView(initial, 'en').questions;

    const storage = createMemoryStorage();
    const session: SavedSession = {
      v: SESSION_VERSION,
      intake: 'about',
      draftText: initial.original,
      state: answered,
      history: [initial],
      activeTab: 'brief',
      activeId: answered.items[0]?.id ?? null,
      questionStep: 2,
      questionRound: round,
      manualEdits: { style: ['Style: Warm Bakery Craft'] },
      staleEditedIds: ['summary'],
      answerOptions: { 'en:pages': ['One page', '3–5 pages'] },
      chosen: {
        style: {
          id: 'editorial',
          name: 'Warm Editorial',
          blurb: 'Soft cream and ink',
          bestFor: 'Bakeries',
          accent: '#B45309',
          palette: ['#FAF7F2', '#1C1917', '#B45309'],
          tags: ['warm', 'editorial'],
          layout: 'editorial',
          fonts: 'Fraunces + Inter',
          source: 'catalog',
        },
        platform: 'website',
      },
      styleNotes: 'Keep headings classic',
      browsingStyles: false,
      about: {
        name: 'Priya',
        email: 'priya@example.com',
        phone: '+91 9876543210',
        contactMethod: 'either',
        tone: 'friendly',
      },
      aboutTouched: true,
      outputLang: 'bn',
      hourlyRate: '1500',
      hoursPerWeek: '25',
      includeRealityInBrief: true,
      writtenBrief: {
        subject: 'Bakery website brief',
        body: 'Hi, I am Priya...',
        source: 'fallback',
      },
      writtenBriefText: 'Subject: Bakery website brief\n\nHi, I am Priya (edited)...',
      writtenBriefEdited: true,
      writtenBriefKey: 'snapshot-1',
    };

    expect(saveSession(session, storage)).toBe(true);
    const restored = loadSession(storage);
    expect(restored).toEqual(JSON.parse(JSON.stringify(session)));
  });

  it('starts clean when stored JSON is corrupt, old version, or malformed', () => {
    const corruptStorage = createMemoryStorage({ [SESSION_STORAGE_KEY]: '{not valid json' });
    expect(loadSession(corruptStorage)).toBeNull();
    expect(corruptStorage.dump()).toEqual({});

    const oldVersionStorage = createMemoryStorage({
      [SESSION_STORAGE_KEY]: JSON.stringify({ v: SESSION_VERSION + 1, draftText: 'hi' }),
    });
    expect(loadSession(oldVersionStorage)).toBeNull();
    expect(oldVersionStorage.dump()).toEqual({});

    const badTypes = JSON.stringify({
      v: SESSION_VERSION,
      intake: 'unknown_screen',
      activeTab: 'brief',
      outputLang: 'en',
      draftText: 'hello',
    });
    expect(parseSavedSession(badTypes)).toBeNull();
  });

  it('compacts bulky history before saving, and refuses oversized payloads without crashing', async () => {
    const baseState = await analyze('Build a website for a clinic.');
    const baseSession: SavedSession = {
      v: SESSION_VERSION,
      intake: 'about',
      draftText: baseState.original,
      state: baseState,
      history: Array.from({ length: 120 }, () => ({
        ...baseState,
        original: 'x'.repeat(2000),
      })),
      activeTab: 'review',
      activeId: null,
      questionStep: 1,
      questionRound: [],
      manualEdits: {},
      staleEditedIds: [],
      answerOptions: { large: ['a'.repeat(50_000)] },
      chosen: null,
      styleNotes: '',
      browsingStyles: true,
      about: { name: '', email: '', phone: '', contactMethod: 'email', tone: 'friendly' },
      aboutTouched: false,
      outputLang: 'en',
      hourlyRate: '',
      hoursPerWeek: '',
      includeRealityInBrief: false,
      writtenBrief: null,
      writtenBriefText: '',
      writtenBriefEdited: false,
      writtenBriefKey: null,
    };

    const storage = createMemoryStorage();
    // Compaction trims history and answerOptions so it still saves cleanly
    expect(saveSession(baseSession, storage)).toBe(true);
    const loaded = loadSession(storage);
    expect(loaded).not.toBeNull();
    expect(loaded!.history.length).toBeLessThanOrEqual(5);

    // Payload exceeding MAX_SESSION_BYTES even after compaction fails gracefully and clears key
    const hugeSession: SavedSession = {
      ...baseSession,
      history: [],
      answerOptions: {},
      writtenBriefText: 'z'.repeat(MAX_SESSION_BYTES + 10_000),
    };
    expect(saveSession(hugeSession, storage)).toBe(false);
    expect(loadSession(storage)).toBeNull();
    expect(parseSavedSession('a'.repeat(MAX_SESSION_BYTES + 50))).toBeNull();
  });

  it('clears all session and draft data on New request', () => {
    const storage = createMemoryStorage({
      [SESSION_STORAGE_KEY]: '{"v":1}',
      [DRAFT_STORAGE_KEY]: 'Some unsaved text',
      'briefready:theme': 'dark',
    });

    clearSession(storage);

    expect(storage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    expect(storage.getItem(DRAFT_STORAGE_KEY)).toBeNull();
    // Theme preference in localStorage / separate key is unrelated and untouched
    expect(storage.getItem('briefready:theme')).toBe('dark');
  });

  it('migrates legacy draft key when no v1 session exists', () => {
    const storage = createMemoryStorage({ [DRAFT_STORAGE_KEY]: 'Need a portfolio site' });
    const restored = loadSession(storage);
    expect(restored?.intake).toBe('request');
    expect(restored?.draftText).toBe('Need a portfolio site');
  });

  it('never overwrites the developer brief while a #c= client or reply link is active', () => {
    const storage = createMemoryStorage({
      [SESSION_STORAGE_KEY]: JSON.stringify({ v: SESSION_VERSION, draftText: 'Saved developer brief' }),
    });
    expect(shouldPersistSession('#c=abc123')).toBe(false);
    expect(shouldPersistSession(null)).toBe(true);
    expect(JSON.parse(storage.getItem(SESSION_STORAGE_KEY)!).draftText).toBe('Saved developer brief');
  });
});
