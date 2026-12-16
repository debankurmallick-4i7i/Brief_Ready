import { createInitialAboutInfo, type AboutInfo } from '../../shared/about';
import type { AnalysisState, Item, OutputLang, Question } from '../../shared/types';
import type { WrittenBrief } from '../../shared/writtenBrief';
import type { StylePlatform } from '../components/StyleCatalog';
import type { StorageLike } from './theme';
import type { StylePick } from './styleCatalog';

export interface SessionStorageLike extends StorageLike {
  removeItem?(key: string): void;
}

export const SESSION_STORAGE_KEY = 'briefready:session';
export const DRAFT_STORAGE_KEY = 'briefready:draft';
export const SESSION_VERSION = 1;
export const MAX_SESSION_BYTES = 200_000;

export type SavedIntakeStage = 'request' | 'styles' | 'about';
export type SavedResultTab = 'questions' | 'review' | 'brief';

export interface SavedStyleChoice {
  style: StylePick;
  platform: StylePlatform;
}

export interface SavedSession {
  v: typeof SESSION_VERSION;
  intake: SavedIntakeStage;
  draftText: string;
  state: AnalysisState | null;
  history: AnalysisState[];
  activeTab: SavedResultTab;
  activeId: string | null;
  questionStep: number;
  questionRound: Question[];
  manualEdits: Record<string, string[]>;
  staleEditedIds: string[];
  answerOptions: Record<string, string[]>;
  chosen: SavedStyleChoice | null;
  styleNotes: string;
  browsingStyles: boolean;
  about: AboutInfo;
  aboutTouched: boolean;
  outputLang: OutputLang;
  hourlyRate: string;
  hoursPerWeek: string;
  includeRealityInBrief: boolean;
  writtenBrief: WrittenBrief | null;
  writtenBriefText: string;
  writtenBriefEdited: boolean;
  writtenBriefKey: string | null;
}

const VALID_INTAKES = new Set<SavedIntakeStage>(['request', 'styles', 'about']);
const VALID_TABS = new Set<SavedResultTab>(['questions', 'review', 'brief']);
const VALID_LANGS = new Set<OutputLang>(['en', 'bn', 'hi']);
const VALID_PROJECT_TYPES = new Set(['website', 'mobile_app', 'software_api', 'design', 'marketing', 'generic']);
const VALID_CONTACT_METHODS = new Set(['email', 'phone', 'either']);
const VALID_TONES = new Set(['friendly', 'formal']);

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string');
}

function isStringArrayRecord(v: unknown): v is Record<string, string[]> {
  if (!isRecord(v)) return false;
  return Object.values(v).every(isStringArray);
}

function isValidItem(v: unknown): v is Item {
  if (!isRecord(v)) return false;
  return (
    typeof v.id === 'string' &&
    (v.label === 'confirmed' || v.label === 'unclear') &&
    typeof v.category === 'string' &&
    typeof v.claim === 'string' &&
    (v.quote === null || typeof v.quote === 'string') &&
    (v.start === null || typeof v.start === 'number') &&
    (v.end === null || typeof v.end === 'number') &&
    (v.source === 'ai' || v.source === 'rules' || v.source === 'fallback' || v.source === 'client_answer')
  );
}

function isValidQuestion(v: unknown): v is Question {
  return (
    isRecord(v) &&
    typeof v.id === 'string' &&
    typeof v.text === 'string' &&
    typeof v.weight === 'number' &&
    (v.tier === 'ask_first' || v.tier === 'ask_next')
  );
}

function isValidAnalysisState(v: unknown): v is AnalysisState {
  if (!isRecord(v)) return false;
  if (typeof v.original !== 'string') return false;
  if (typeof v.projectType !== 'string' || !VALID_PROJECT_TYPES.has(v.projectType)) return false;
  if (v.mode !== 'ai' && v.mode !== 'fallback') return false;
  if (!isStringArray(v.warnings)) return false;
  if (!Array.isArray(v.items) || !v.items.every(isValidItem)) return false;
  if (v.outputLang !== undefined && !VALID_LANGS.has(v.outputLang as OutputLang)) return false;
  if (v.notice !== undefined && typeof v.notice !== 'string') return false;
  if (v.designReferences !== undefined && !isStringArray(v.designReferences)) return false;
  return true;
}

function isValidStyleChoice(v: unknown): v is SavedStyleChoice {
  if (!isRecord(v)) return false;
  if (v.platform !== 'website' && v.platform !== 'apk') return false;
  if (!isRecord(v.style)) return false;
  return (
    typeof v.style.id === 'string' &&
    typeof v.style.name === 'string' &&
    isStringArray(v.style.palette)
  );
}

function isValidAbout(v: unknown): v is AboutInfo {
  if (!isRecord(v)) return false;
  return (
    typeof v.name === 'string' &&
    typeof v.email === 'string' &&
    typeof v.phone === 'string' &&
    VALID_CONTACT_METHODS.has(v.contactMethod as string) &&
    VALID_TONES.has(v.tone as string)
  );
}

function isValidWrittenBrief(v: unknown): v is WrittenBrief {
  if (!isRecord(v)) return false;
  return (
    typeof v.subject === 'string' &&
    typeof v.body === 'string' &&
    (v.source === 'ai' || v.source === 'fallback')
  );
}

function utf8Length(str: string): number {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str).length;
  return str.length * 2;
}

/** Validate and parse raw session JSON. Returns null on corrupt, old, wrong-typed, or oversized data. */
export function parseSavedSession(raw: string | null): SavedSession | null {
  if (!raw || utf8Length(raw) > MAX_SESSION_BYTES) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed) || parsed.v !== SESSION_VERSION) return null;
  if (!VALID_INTAKES.has(parsed.intake as SavedIntakeStage)) return null;
  if (!VALID_TABS.has(parsed.activeTab as SavedResultTab)) return null;
  if (!VALID_LANGS.has(parsed.outputLang as OutputLang)) return null;
  if (typeof parsed.draftText !== 'string') return null;
  if (parsed.state !== null && !isValidAnalysisState(parsed.state)) return null;
  if (!Array.isArray(parsed.history) || !parsed.history.every(isValidAnalysisState)) return null;
  if (parsed.activeId !== null && typeof parsed.activeId !== 'string') return null;
  if (typeof parsed.questionStep !== 'number' || !Number.isInteger(parsed.questionStep) || parsed.questionStep < 0) {
    return null;
  }
  if (!Array.isArray(parsed.questionRound) || !parsed.questionRound.every(isValidQuestion)) return null;
  if (!isStringArrayRecord(parsed.manualEdits)) return null;
  if (!isStringArray(parsed.staleEditedIds)) return null;
  if (!isStringArrayRecord(parsed.answerOptions)) return null;
  if (parsed.chosen !== null && !isValidStyleChoice(parsed.chosen)) return null;
  if (typeof parsed.styleNotes !== 'string') return null;
  if (typeof parsed.browsingStyles !== 'boolean') return null;
  if (!isValidAbout(parsed.about)) return null;
  if (typeof parsed.aboutTouched !== 'boolean') return null;
  if (typeof parsed.hourlyRate !== 'string' || typeof parsed.hoursPerWeek !== 'string') return null;
  if (typeof parsed.includeRealityInBrief !== 'boolean') return null;
  if (parsed.writtenBrief !== null && !isValidWrittenBrief(parsed.writtenBrief)) return null;
  if (typeof parsed.writtenBriefText !== 'string') return null;
  if (typeof parsed.writtenBriefEdited !== 'boolean') return null;
  if (parsed.writtenBriefKey !== null && typeof parsed.writtenBriefKey !== 'string') return null;

  return parsed as unknown as SavedSession;
}

function defaultSessionStorage(): StorageLike | undefined {
  return typeof window !== 'undefined' ? window.sessionStorage : undefined;
}

/** Load saved tab session from sessionStorage, starting clean if corrupt, stale, or unavailable. */
export function loadSession(storage: SessionStorageLike | undefined = defaultSessionStorage()): SavedSession | null {
  try {
    const raw = storage?.getItem(SESSION_STORAGE_KEY) ?? null;
    if (raw) {
      const parsed = parseSavedSession(raw);
      if (parsed) return parsed;
      storage?.removeItem?.(SESSION_STORAGE_KEY);
      return null;
    }
    const legacyDraft = storage?.getItem(DRAFT_STORAGE_KEY) ?? '';
    if (!legacyDraft) return null;
    return {
      v: SESSION_VERSION,
      intake: 'request',
      draftText: legacyDraft,
      state: null,
      history: [],
      activeTab: 'questions',
      activeId: null,
      questionStep: 0,
      questionRound: [],
      manualEdits: {},
      staleEditedIds: [],
      answerOptions: {},
      chosen: null,
      styleNotes: '',
      browsingStyles: true,
      about: createInitialAboutInfo(''),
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
  } catch {
    return null;
  }
}

/**
 * Save tab session into sessionStorage within MAX_SESSION_BYTES.
 * Compacts bulky history/answerOptions if near the cap; if still too large, clears instead of crashing.
 */
export function saveSession(
  session: SavedSession,
  storage: SessionStorageLike | undefined = defaultSessionStorage(),
): boolean {
  if (!storage) return false;
  try {
    const candidates: SavedSession[] = [
      session,
      { ...session, history: session.history.slice(-5), answerOptions: {} },
      { ...session, history: [], answerOptions: {} },
    ];
    for (const candidate of candidates) {
      const encoded = JSON.stringify(candidate);
      if (utf8Length(encoded) <= MAX_SESSION_BYTES) {
        storage.setItem(SESSION_STORAGE_KEY, encoded);
        return true;
      }
    }
    storage.removeItem?.(SESSION_STORAGE_KEY);
    return false;
  } catch {
    return false;
  }
}

/** Return false when viewing a #c= link so a developer's saved brief is never overwritten. */
export function shouldPersistSession(clarifyHash: string | null): boolean {
  return !clarifyHash;
}

/** Remove all saved session and draft data from sessionStorage. */
export function clearSession(storage: SessionStorageLike | undefined = defaultSessionStorage()): void {
  try {
    storage?.removeItem?.(SESSION_STORAGE_KEY);
    storage?.removeItem?.(DRAFT_STORAGE_KEY);
  } catch {
    /* ignore storage errors */
  }
}
