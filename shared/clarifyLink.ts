import type { OutputLang, ProjectType, Question } from './types.js';

export const CLARIFY_VERSION = 1;
export const CLARIFY_HASH_PREFIX = '#c=';
export const MAX_CLARIFY_QUESTIONS = 12;
export const MAX_CLARIFY_ANSWER_CHARS = 600;
export const MAX_CLARIFY_TOKEN_CHARS = 1850;
export const MAX_CLARIFY_AGE_MS = 14 * 24 * 60 * 60 * 1000;

export interface ClarifyAskQuestion {
  id: string;
  targetItemId?: string;
  targetDecisionId?: string;
  text: string;
  options?: string[];
}

export interface ClarifyAskPayload {
  v: 1;
  kind: 'ask';
  iat: number;
  askId: string;
  projectType: ProjectType;
  projectTitle: string;
  lang: OutputLang;
  questions: ClarifyAskQuestion[];
  original?: string;
  omittedCount?: number;
  /** Non-cryptographic corruption check (FNV-1a); anyone can recompute it. */
  sig: string;
}

export interface ClarifyReplyEntry {
  questionId: string;
  targetItemId?: string;
  targetDecisionId?: string;
  questionText?: string;
  answer: string;
}

export interface ClarifyReplyPayload {
  v: 1;
  kind: 'reply';
  iat: number;
  askId: string;
  lang: OutputLang;
  answers: ClarifyReplyEntry[];
  /** Non-cryptographic corruption check (FNV-1a); anyone can recompute it. */
  sig: string;
}

export type ClarifyPayload = ClarifyAskPayload | ClarifyReplyPayload;

export type ClarifyErrorCode =
  | 'malformed'
  | 'corrupted'
  | 'unknown_version'
  | 'expired'
  | 'wrong_brief'
  | 'empty_answers';

export type ClarifyDecodeResult =
  | { ok: true; payload: ClarifyPayload }
  | {
      ok: false;
      code: ClarifyErrorCode;
      message: string;
      /** Supplied for `expired` so UI can offer an explicit "Open anyway" override. */
      expiredPayload?: ClarifyPayload;
    };

/** Deterministic FNV-1a 32-bit hex digest (UTF-8 safe, zero crypto API async overhead). */
function fnv1aHex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/** Deterministic ID binding replies to a specific brief's original request and project type. */
export function computeBriefAskId(original: string, projectType: ProjectType): string {
  return fnv1aHex(`${projectType}\n${original.trim()}`);
}

function canonicalJson(val: unknown): string {
  if (val === null || typeof val !== 'object') return JSON.stringify(val);
  if (Array.isArray(val)) return `[${val.map(canonicalJson).join(',')}]`;
  const rec = val as Record<string, unknown>;
  const keys = Object.keys(rec)
    .filter((k) => rec[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(rec[k])}`).join(',')}}`;
}

function sanitizePlainText(s: string): string {
  // Strip ASCII control characters except tab and newline; JSX escapes HTML automatically on render.
  return s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}

/** Non-cryptographic corruption check checksum (anyone can recompute it). */
export function payloadChecksum(payloadWithoutChecksum: Record<string, unknown>): string {
  const canonical = canonicalJson(payloadWithoutChecksum);
  return fnv1aHex(`briefready:clarify:v1:${canonical}`);
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(encoded: string): Uint8Array {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function compressDeflateRaw(raw: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream !== 'function') return null;
  try {
    const cs = new CompressionStream('deflate-raw');
    const readerPromise = new Response(cs.readable).arrayBuffer();
    readerPromise.catch(() => {});
    const writer = cs.writable.getWriter();
    await writer.write(new Uint8Array(raw));
    await writer.close();
    const buf = await readerPromise;
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

async function decompressDeflateRaw(compressed: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream !== 'function') return null;
  try {
    const ds = new DecompressionStream('deflate-raw');
    const readerPromise = new Response(ds.readable).arrayBuffer();
    readerPromise.catch(() => {});
    const writer = ds.writable.getWriter();
    await writer.write(new Uint8Array(compressed));
    await writer.close();
    const buf = await readerPromise;
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

async function encodePayloadBytes(payload: Record<string, unknown>, forceUncompressed = false): Promise<string> {
  const json = JSON.stringify(payload);
  const raw = new TextEncoder().encode(json);
  const rawToken = `u${toBase64Url(raw)}`;
  if (forceUncompressed) return rawToken;

  const compressed = await compressDeflateRaw(raw);
  if (!compressed) return rawToken;
  const compressedToken = `z${toBase64Url(compressed)}`;
  return compressedToken.length < rawToken.length ? compressedToken : rawToken;
}

/** Extract `#c=...` token from a URL, hash fragment, or raw pasted token string. */
export function extractClarifyToken(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const hashIdx = trimmed.indexOf('#');
  const candidate = hashIdx >= 0 ? trimmed.slice(hashIdx) : trimmed;
  const match = candidate.match(/(?:^|[#?&])c=([A-Za-z0-9_-]+)/);
  if (match) return match[1];
  if (/^[zu][A-Za-z0-9_-]{8,}$/.test(trimmed)) return trimmed;
  return null;
}

export interface EncodeAskInput {
  askId: string;
  projectType: ProjectType;
  projectTitle: string;
  lang: OutputLang;
  questions: Question[];
  optionsByQuestion?: Record<string, string[]>;
  original?: string;
  includeOriginal?: boolean;
  iat?: number;
  maxTokenChars?: number;
  forceUncompressed?: boolean;
}

export interface EncodedClarifyLink {
  token: string;
  hash: string;
  url: string;
  includedCount: number;
  omittedCount: number;
  askId: string;
}

export function buildClarifyUrl(token: string, baseUrl?: string): string {
  const hash = `${CLARIFY_HASH_PREFIX}${token}`;
  if (baseUrl) {
    const cleanBase = baseUrl.split('#')[0];
    return `${cleanBase}${hash}`;
  }
  if (typeof window !== 'undefined' && window.location) {
    return `${window.location.origin}${window.location.pathname}${hash}`;
  }
  return hash;
}

/**
 * Encode an Ask link containing only open questions (and optional original message).
 * Never includes contact info. Trims options / lowest-priority questions to fit under ~2,000 chars.
 */
export async function encodeAskLink(input: EncodeAskInput, baseUrl?: string): Promise<EncodedClarifyLink> {
  const maxToken = input.maxTokenChars ?? MAX_CLARIFY_TOKEN_CHARS;
  const capped = input.questions.slice(0, MAX_CLARIFY_QUESTIONS);
  const droppedAtCap = Math.max(0, input.questions.length - capped.length);

  const buildQuestions = (count: number, withOptions: boolean): ClarifyAskQuestion[] =>
    capped.slice(0, count).map((q) => {
      const opts = withOptions ? (input.optionsByQuestion?.[q.text] ?? []).slice(0, 4).map((o) => o.slice(0, 80)) : [];
      return {
        id: q.id.slice(0, 24),
        ...(q.targetItemId ? { targetItemId: q.targetItemId.slice(0, 40) } : {}),
        ...(q.targetDecisionId ? { targetDecisionId: q.targetDecisionId.slice(0, 60) } : {}),
        text: q.text.slice(0, 300),
        ...(opts.length > 0 ? { options: opts } : {}),
      };
    });

  const makePayload = (
    questions: ClarifyAskQuestion[],
    origText: string | undefined,
    omitted: number,
  ): ClarifyAskPayload => {
    const base: Omit<ClarifyAskPayload, 'sig'> = {
      v: 1,
      kind: 'ask',
      iat: input.iat ?? Date.now(),
      askId: input.askId,
      projectType: input.projectType,
      projectTitle: input.projectTitle.slice(0, 80) || 'Project brief',
      lang: input.lang,
      questions,
      ...(origText ? { original: origText } : {}),
      ...(omitted > 0 ? { omittedCount: omitted } : {}),
    };
    return { ...base, sig: payloadChecksum(base) };
  };

  let includeOrig = input.includeOriginal ? input.original?.trim().slice(0, 1000) : undefined;
  let withOptions = true;
  let count = capped.length;
  let token = '';

  while (count >= 1) {
    const qs = buildQuestions(count, withOptions);
    const omitted = droppedAtCap + (capped.length - count);
    const payload = makePayload(qs, includeOrig, omitted);
    token = await encodePayloadBytes(payload as unknown as Record<string, unknown>, input.forceUncompressed);
    if (token.length <= maxToken) {
      return {
        token,
        hash: `${CLARIFY_HASH_PREFIX}${token}`,
        url: buildClarifyUrl(token, baseUrl),
        includedCount: count,
        omittedCount: omitted,
        askId: input.askId,
      };
    }
    if (withOptions) {
      withOptions = false;
      continue;
    }
    if (includeOrig && includeOrig.length > 0) {
      includeOrig = includeOrig.length > 300 ? includeOrig.slice(0, 280) + '…' : undefined;
      continue;
    }
    count--;
  }

  // Worst-case fallback with 1 truncated question
  const minQs = buildQuestions(Math.min(1, capped.length), false);
  const omitted = droppedAtCap + Math.max(0, capped.length - minQs.length);
  const minPayload = makePayload(minQs, undefined, omitted);
  token = await encodePayloadBytes(minPayload as unknown as Record<string, unknown>, input.forceUncompressed);
  return {
    token,
    hash: `${CLARIFY_HASH_PREFIX}${token}`,
    url: buildClarifyUrl(token, baseUrl),
    includedCount: minQs.length,
    omittedCount: omitted,
    askId: input.askId,
  };
}

export interface EncodeReplyInput {
  askId: string;
  lang: OutputLang;
  answers: ClarifyReplyEntry[];
  iat?: number;
  forceUncompressed?: boolean;
}

export async function encodeReplyLink(input: EncodeReplyInput, baseUrl?: string): Promise<EncodedClarifyLink> {
  const cleanAnswers: ClarifyReplyEntry[] = input.answers
    .slice(0, MAX_CLARIFY_QUESTIONS)
    .map((a) => ({
      questionId: a.questionId.slice(0, 24),
      ...(a.targetItemId ? { targetItemId: a.targetItemId.slice(0, 40) } : {}),
      ...(a.targetDecisionId ? { targetDecisionId: a.targetDecisionId.slice(0, 60) } : {}),
      ...(a.questionText ? { questionText: a.questionText.slice(0, 200) } : {}),
      answer: a.answer.trim().slice(0, MAX_CLARIFY_ANSWER_CHARS),
    }))
    .filter((a) => a.answer.length > 0);

  const base: Omit<ClarifyReplyPayload, 'sig'> = {
    v: 1,
    kind: 'reply',
    iat: input.iat ?? Date.now(),
    askId: input.askId,
    lang: input.lang,
    answers: cleanAnswers,
  };
  const payload: ClarifyReplyPayload = { ...base, sig: payloadChecksum(base) };
  const token = await encodePayloadBytes(payload as unknown as Record<string, unknown>, input.forceUncompressed);
  return {
    token,
    hash: `${CLARIFY_HASH_PREFIX}${token}`,
    url: buildClarifyUrl(token, baseUrl),
    includedCount: cleanAnswers.length,
    omittedCount: Math.max(0, input.answers.length - cleanAnswers.length),
    askId: input.askId,
  };
}

const VALID_PROJECT_TYPES = new Set(['website', 'mobile_app', 'software_api', 'design', 'marketing', 'generic']);
const VALID_LANGS = new Set(['en', 'bn', 'hi']);

function isPlainRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Decode and strictly validate (without Zod) a `#c=` clarify URL, hash, or token.
 * Produces distinct, actionable error states for malformed, corrupted (checksum mismatch),
 * unknown_version, expired (>14 days, with override support), wrong_brief, and empty_answers.
 */
export async function decodeClarifyLink(
  rawInput: string,
  options?: { expectedAskId?: string; now?: number; allowExpired?: boolean },
): Promise<ClarifyDecodeResult> {
  const token = extractClarifyToken(rawInput);
  if (!token || token.length < 10) {
    return {
      ok: false,
      code: 'malformed',
      message: 'This clarification link looks incomplete or malformed. Ask for a fresh link.',
    };
  }

  const mode = token[0];
  const b64 = token.slice(1);
  if ((mode !== 'z' && mode !== 'u') || !/^[A-Za-z0-9_-]+$/.test(b64)) {
    return {
      ok: false,
      code: 'malformed',
      message: 'This clarification link is malformed. Ask for a fresh link.',
    };
  }

  let rawBytes: Uint8Array | null = null;
  try {
    const decodedBytes = fromBase64Url(b64);
    rawBytes = mode === 'z' ? await decompressDeflateRaw(decodedBytes) : decodedBytes;
  } catch {
    rawBytes = null;
  }

  if (!rawBytes) {
    return {
      ok: false,
      code: 'malformed',
      message: 'This clarification link could not be unpacked (it may have been cut off when pasted). Ask for a full copy.',
    };
  }

  let parsed: unknown;
  try {
    const json = new TextDecoder('utf-8', { fatal: true }).decode(rawBytes);
    parsed = JSON.parse(json);
  } catch {
    return {
      ok: false,
      code: 'malformed',
      message: 'This clarification link is damaged or truncated. Ask for a fresh link.',
    };
  }

  if (!isPlainRecord(parsed) || typeof parsed.v !== 'number' || !Number.isInteger(parsed.v)) {
    return {
      ok: false,
      code: 'malformed',
      message: 'This clarification link has an invalid structure.',
    };
  }

  if (parsed.v !== CLARIFY_VERSION) {
    return {
      ok: false,
      code: 'unknown_version',
      message: `This clarification link uses version ${parsed.v}, which this version of BriefReady cannot open. Refresh the app or ask for a new link.`,
    };
  }

  const { sig, ...withoutChecksum } = parsed;
  if (typeof sig !== 'string' || sig !== payloadChecksum(withoutChecksum)) {
    return {
      ok: false,
      code: 'corrupted',
      message: 'This clarification link failed its corruption check (damaged during copy or paste). Ask for a fresh link.',
    };
  }

  if (
    (parsed.kind !== 'ask' && parsed.kind !== 'reply') ||
    typeof parsed.iat !== 'number' ||
    !Number.isFinite(parsed.iat) ||
    parsed.iat <= 0 ||
    typeof parsed.askId !== 'string' ||
    parsed.askId.length < 4 ||
    parsed.askId.length > 32 ||
    typeof parsed.lang !== 'string' ||
    !VALID_LANGS.has(parsed.lang)
  ) {
    return {
      ok: false,
      code: 'malformed',
      message: 'This clarification link is missing required fields.',
    };
  }

  let validated: ClarifyPayload;

  if (parsed.kind === 'ask') {
    if (
      typeof parsed.projectType !== 'string' ||
      !VALID_PROJECT_TYPES.has(parsed.projectType) ||
      typeof parsed.projectTitle !== 'string' ||
      parsed.projectTitle.length > 100 ||
      !Array.isArray(parsed.questions) ||
      parsed.questions.length === 0 ||
      parsed.questions.length > MAX_CLARIFY_QUESTIONS
    ) {
      return {
        ok: false,
        code: 'malformed',
        message: 'This client question link is incomplete or invalid.',
      };
    }

    const questions: ClarifyAskQuestion[] = [];
    for (const q of parsed.questions) {
      if (
        !isPlainRecord(q) ||
        typeof q.id !== 'string' ||
        !q.id ||
        q.id.length > 24 ||
        typeof q.text !== 'string' ||
        !q.text.trim() ||
        q.text.length > 350
      ) {
        return { ok: false, code: 'malformed', message: 'One of the questions in the link is invalid.' };
      }
      if (q.targetItemId !== undefined && (typeof q.targetItemId !== 'string' || q.targetItemId.length > 40)) {
        return { ok: false, code: 'malformed', message: 'Question metadata in the link is invalid.' };
      }
      if (q.targetDecisionId !== undefined && (typeof q.targetDecisionId !== 'string' || q.targetDecisionId.length > 60)) {
        return { ok: false, code: 'malformed', message: 'Question metadata in the link is invalid.' };
      }
      let options: string[] | undefined;
      if (q.options !== undefined) {
        if (!Array.isArray(q.options) || q.options.length > 6) {
          return { ok: false, code: 'malformed', message: 'Answer options in the link are invalid.' };
        }
        options = [];
        for (const opt of q.options) {
          if (typeof opt !== 'string' || opt.length > 100) {
            return { ok: false, code: 'malformed', message: 'Answer options in the link are invalid.' };
          }
          if (opt.trim()) options.push(opt.trim());
        }
      }
        questions.push({
        id: sanitizePlainText(q.id),
        ...(q.targetItemId ? { targetItemId: sanitizePlainText(q.targetItemId) } : {}),
        ...(q.targetDecisionId ? { targetDecisionId: sanitizePlainText(q.targetDecisionId) } : {}),
        text: sanitizePlainText(q.text),
        ...(options && options.length > 0 ? { options: options.map(sanitizePlainText) } : {}),
      });
    }

    if (parsed.original !== undefined && (typeof parsed.original !== 'string' || parsed.original.length > 4000)) {
      return { ok: false, code: 'malformed', message: 'Original text in the link exceeds limits.' };
    }

    validated = {
      v: 1,
      kind: 'ask',
      iat: parsed.iat,
      askId: parsed.askId,
      projectType: parsed.projectType as ProjectType,
      projectTitle: sanitizePlainText(parsed.projectTitle),
      lang: parsed.lang as OutputLang,
      questions,
      ...(typeof parsed.original === 'string' ? { original: sanitizePlainText(parsed.original) } : {}),
      ...(typeof parsed.omittedCount === 'number' ? { omittedCount: parsed.omittedCount } : {}),
      sig,
    };
  } else {
    if (!Array.isArray(parsed.answers) || parsed.answers.length > MAX_CLARIFY_QUESTIONS) {
      return { ok: false, code: 'malformed', message: 'This reply link has an invalid answers list.' };
    }
    const answers: ClarifyReplyEntry[] = [];
    for (const a of parsed.answers) {
      if (
        !isPlainRecord(a) ||
        typeof a.questionId !== 'string' ||
        !a.questionId ||
        a.questionId.length > 24 ||
        typeof a.answer !== 'string' ||
        a.answer.length > MAX_CLARIFY_ANSWER_CHARS
      ) {
        return { ok: false, code: 'malformed', message: 'An answer inside the reply link is invalid or too long.' };
      }
      if (a.targetItemId !== undefined && (typeof a.targetItemId !== 'string' || a.targetItemId.length > 40)) {
        return { ok: false, code: 'malformed', message: 'Reply target metadata is invalid.' };
      }
      if (a.targetDecisionId !== undefined && (typeof a.targetDecisionId !== 'string' || a.targetDecisionId.length > 60)) {
        return { ok: false, code: 'malformed', message: 'Reply target metadata is invalid.' };
      }
      const trimmedAnswer = sanitizePlainText(a.answer).trim();
      if (trimmedAnswer) {
        answers.push({
          questionId: sanitizePlainText(a.questionId),
          ...(a.targetItemId ? { targetItemId: sanitizePlainText(a.targetItemId) } : {}),
          ...(a.targetDecisionId ? { targetDecisionId: sanitizePlainText(a.targetDecisionId) } : {}),
          ...(typeof a.questionText === 'string' ? { questionText: sanitizePlainText(a.questionText).slice(0, 200) } : {}),
          answer: trimmedAnswer,
        });
      }
    }

    if (options?.expectedAskId && parsed.askId !== options.expectedAskId) {
      return {
        ok: false,
        code: 'wrong_brief',
        message: 'This reply link belongs to a different brief and was not merged.',
      };
    }

    if (answers.length === 0) {
      return {
        ok: false,
        code: 'empty_answers',
        message: 'This reply link does not contain any written answers yet.',
      };
    }

    validated = {
      v: 1,
      kind: 'reply',
      iat: parsed.iat,
      askId: parsed.askId,
      lang: parsed.lang as OutputLang,
      answers,
      sig,
    };
  }

  const now = options?.now ?? Date.now();
  if (!options?.allowExpired && now - validated.iat > MAX_CLARIFY_AGE_MS) {
    return {
      ok: false,
      code: 'expired',
      message: 'This clarification link is older than 14 days.',
      expiredPayload: validated,
    };
  }

  return { ok: true, payload: validated };
}
