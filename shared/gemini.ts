import {
  WRITTEN_BRIEF_JSON_SCHEMA,
  WRITTEN_BRIEF_SYSTEM_PROMPT,
  buildWrittenBriefUserPrompt,
} from './briefPrompt.js';
import type { AboutInfo } from './about.js';
import { PROPOSAL_JSON_SCHEMA } from './openai.js';
import { SYSTEM_PROMPT, buildUserPrompt } from './prompt.js';
import type { View } from './types.js';
import type { StyleChoiceSummary } from './writtenBrief.js';
import type { SemanticPairInput } from './support.js';

export type AllowedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export interface TranscribeImageInput {
  mimeType: AllowedImageMime;
  data: string;
}

export interface GeminiRequestOptions {
  timeoutMs?: number;
  maxRetries?: number;
  retryDelayMs?: number;
  maxOutputTokens?: number;
  responseJsonSchema?: Record<string, unknown>;
}

interface GeminiResponse {
  promptFeedback?: { blockReason?: string };
  candidates?: {
    finishReason?: string;
    content?: {
      parts?: { text?: string; thought?: boolean }[];
    };
  }[];
}

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_RETRIES = 1;
const DEFAULT_RETRY_DELAY_MS = 350;
const DEFAULT_MAX_OUTPUT_TOKENS = 2500;

const TRANSCRIBE_SYSTEM_PROMPT =
  'You transcribe screenshots or photos of client project messages verbatim. Copy the exact wording, punctuation, and language/script shown in the image(s). Do not summarize, translate, answer, or add anything that is not visibly written. Return plain text only.';

const BLOCKED_FINISH_REASONS = new Set([
  'SAFETY',
  'RECITATION',
  'LANGUAGE',
  'BLOCKLIST',
  'PROHIBITED_CONTENT',
  'SPII',
  'IMAGE_SAFETY',
  'IMAGE_PROHIBITED_CONTENT',
  'IMAGE_RECITATION',
  'MALFORMED_RESPONSE',
  'ESCALATION',
  'PUP_LIMITED_DISABLED',
]);

export function geminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

/**
 * Strip unsupported keywords such as `additionalProperties` and `$schema` so
 * Gemini's structured-output validator accepts the schema cleanly.
 */
export function toGeminiJsonSchema(schema: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(schema)) {
    if (key === 'additionalProperties' || key === '$schema') continue;
    if (Array.isArray(val)) {
      out[key] = val.map((item) =>
        item && typeof item === 'object' && !Array.isArray(item)
          ? toGeminiJsonSchema(item as Record<string, unknown>)
          : item,
      );
    } else if (val && typeof val === 'object') {
      out[key] = toGeminiJsonSchema(val as Record<string, unknown>);
    } else {
      out[key] = val;
    }
  }
  return out;
}

/** Strip optional markdown code fences (` ```json ... ``` `) before JSON.parse. */
export function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*\r?\n?([\s\S]*?)\r?\n?```$/i);
  return match ? match[1].trim() : trimmed;
}

function parseJsonSafe(raw: string): unknown {
  const cleaned = stripCodeFences(raw);
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new Error('Gemini returned invalid JSON.');
  }
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status <= 599);
}

function parseRetryAfterMs(headerValue: string | null, fallbackMs: number): number {
  if (!headerValue) return fallbackMs;
  const seconds = Number(headerValue);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(1500, Math.round(seconds * 1000));
  }
  return fallbackMs;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractGeminiText(data: GeminiResponse): string {
  if (data.promptFeedback?.blockReason) {
    throw new Error(`Gemini blocked prompt (${data.promptFeedback.blockReason}).`);
  }

  const candidate = data.candidates?.[0];
  if (!candidate) {
    throw new Error('Gemini returned no candidates.');
  }

  const reason = candidate.finishReason;
  if (reason === 'MAX_TOKENS' || reason === 'CONTINUATION') {
    throw new Error(`Gemini response truncated (${reason}).`);
  }
  if (reason && reason !== 'STOP' && BLOCKED_FINISH_REASONS.has(reason)) {
    throw new Error(`Gemini response blocked (${reason}).`);
  }
  if (reason && reason !== 'STOP') {
    throw new Error(`Gemini did not finish cleanly (${reason}).`);
  }

  const parts = candidate.content?.parts ?? [];
  const textParts = parts
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text as string);
  const out = textParts.join('').trim();
  if (!out) {
    throw new Error('Gemini returned no text.');
  }
  return out;
}

function shouldTryBackupKey(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : '';
  return (
    msg === 'Gemini network request failed.' ||
    /^Gemini returned HTTP (?:400|401|403|429|5\d\d)\.$/.test(msg)
  );
}

async function requestGeminiWithKey(
  key: string,
  body: unknown,
  opts: GeminiRequestOptions = {},
): Promise<string> {
  const model = geminiModel();
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxRetries = opts.maxRetries ?? DEFAULT_MAX_RETRIES;
  const retryDelayMs = opts.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-goog-api-key': key,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'TimeoutError' || name === 'AbortError') {
        throw new Error('Gemini request timed out.');
      }
      if (attempt < maxRetries) {
        await sleep(retryDelayMs * (attempt + 1));
        continue;
      }
      throw new Error('Gemini network request failed.');
    }

    if (res.ok) {
      const data = (await res.json()) as GeminiResponse;
      return extractGeminiText(data);
    }

    if (isRetryableStatus(res.status) && attempt < maxRetries) {
      const backoff = retryDelayMs * 2 ** attempt;
      const waitMs = parseRetryAfterMs(res.headers?.get?.('retry-after') ?? null, backoff);
      await sleep(waitMs);
      continue;
    }

    throw new Error(`Gemini returned HTTP ${res.status}.`);
  }

  throw new Error('Gemini request failed after retries.');
}

async function requestGemini(body: unknown, opts: GeminiRequestOptions = {}): Promise<string> {
  const keys = [process.env.GEMINI_API_KEY?.trim(), process.env.GEMINI_API_KEY_2?.trim()].filter(
    (k): k is string => Boolean(k),
  );
  if (keys.length === 0) throw new Error('GEMINI_API_KEY is not set.');

  try {
    return await requestGeminiWithKey(keys[0], body, opts);
  } catch (err) {
    if (keys[1] && shouldTryBackupKey(err)) {
      return requestGeminiWithKey(keys[1], body, opts);
    }
    throw err;
  }
}

/**
 * Server-side only. Needs GEMINI_API_KEY. Sends one system prompt and one user prompt,
 * and returns parsed JSON (validated by Zod on the server).
 */
export async function callGeminiJson(
  system: string,
  user: string,
  opts: GeminiRequestOptions = {},
): Promise<unknown> {
  const model = geminiModel();
  const thinkingLevel = model.includes('flash-lite') ? 'MINIMAL' : 'LOW';
  const generationConfig: Record<string, unknown> = {
    responseMimeType: 'application/json',
    maxOutputTokens: opts.maxOutputTokens ?? DEFAULT_MAX_OUTPUT_TOKENS,
    thinkingConfig: { thinkingLevel },
  };
  if (opts.responseJsonSchema) {
    generationConfig.responseJsonSchema = toGeminiJsonSchema(opts.responseJsonSchema);
  }

  const out = await requestGemini(
    {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig,
    },
    opts,
  );
  return parseJsonSafe(out);
}

/** Server-side only. Needs GEMINI_API_KEY. Returns parsed JSON (validated by proposalSchema). */
export async function callGemini(
  text: string,
  hints: string,
  opts: GeminiRequestOptions = {},
): Promise<unknown> {
  return callGeminiJson(SYSTEM_PROMPT, buildUserPrompt(text, hints), {
    ...opts,
    responseJsonSchema: opts.responseJsonSchema ?? PROPOSAL_JSON_SCHEMA,
  });
}

/** Server-side only. Generates the first-person written brief via Gemini with structured output. */
export async function generateWrittenBriefWithGemini(
  input: {
    original: string;
    projectType: string;
    view: View;
    about: AboutInfo;
    chosen: StyleChoiceSummary | null;
    designReferences?: string[];
    outputLang?: 'en' | 'bn' | 'hi';
  },
  opts: GeminiRequestOptions = {},
): Promise<unknown> {
  const user = buildWrittenBriefUserPrompt(input);
  return callGeminiJson(WRITTEN_BRIEF_SYSTEM_PROMPT, user, {
    ...opts,
    responseJsonSchema: WRITTEN_BRIEF_JSON_SCHEMA,
  });
}

/** Server-side only. Sends client-message images to Gemini for verbatim text transcription. */
export async function transcribeImagesWithGemini(
  images: TranscribeImageInput[],
  opts: GeminiRequestOptions = {},
): Promise<string> {
  const parts = [
    ...images.map((img) => ({ inlineData: { mimeType: img.mimeType, data: img.data } })),
    { text: 'Transcribe the client message shown in these images verbatim.' },
  ];
  const text = await requestGemini(
    {
      systemInstruction: { parts: [{ text: TRANSCRIBE_SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts }],
      generationConfig: {
        maxOutputTokens: opts.maxOutputTokens ?? 1500,
      },
    },
    opts,
  );
  return text.trim();
}

const SEMANTIC_VERIFY_SYSTEM = `You are a strict semantic claim verifier. For each (id, quote, claim) pair, decide whether the claim is entailed by the exact quote across any language or script (English, Bengali, Hindi, Banglish, Hinglish).
Rules:
- "entailed": honest paraphrase keeping meaning, polarity, certainty/modality, actor/responsibility, numbers/currency/dates, and scope.
- "partially_entailed": mostly accurate paraphrase with a minor omission or caveat.
- "not_entailed": strengthens tentative/estimate/future wording into firm, swaps actors, narrows/widens scope ("only/all/iOS only"), changes numbers/dates, or adds unsupported features/entities.
- "contradicted": reverses polarity/negation or directly conflicts with the quote.
Return JSON only matching the schema.`;

const SLOT_SCHEMA = {
  type: 'object',
  properties: {
    actor: { type: 'string' },
    polarity: { type: 'string', enum: ['positive', 'negative'] },
    modality: { type: 'string', enum: ['firm', 'tentative', 'estimate', 'future'] },
    quantity: { type: 'string' },
    date: { type: 'string' },
    scope: { type: 'string' },
    responsibleParty: { type: 'string' },
  },
};

export const SEMANTIC_VERIFY_JSON_SCHEMA = {
  type: 'object',
  required: ['results'],
  properties: {
    results: {
      type: 'array',
      items: {
        type: 'object',
        required: ['id', 'verdict', 'reason'],
        properties: {
          id: { type: 'string' },
          verdict: { type: 'string', enum: ['entailed', 'partially_entailed', 'not_entailed', 'contradicted'] },
          quoteSlots: SLOT_SCHEMA,
          claimSlots: SLOT_SCHEMA,
          reason: { type: 'string' },
        },
      },
    },
  },
};

/** Batched Layer 1 semantic claim check via Gemini structured output. */
export async function verifyClaimsWithGemini(
  pairs: SemanticPairInput[],
  opts: GeminiRequestOptions = {},
): Promise<unknown> {
  if (pairs.length === 0) return { results: [] };
  const user = JSON.stringify({ pairs }, null, 2);
  return callGeminiJson(SEMANTIC_VERIFY_SYSTEM, user, {
    timeoutMs: opts.timeoutMs ?? 8_000,
    maxRetries: opts.maxRetries ?? 1,
    maxOutputTokens: opts.maxOutputTokens ?? 2000,
    responseJsonSchema: SEMANTIC_VERIFY_JSON_SCHEMA,
  });
}
