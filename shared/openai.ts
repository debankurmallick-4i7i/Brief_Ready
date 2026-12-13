import { SYSTEM_PROMPT, buildUserPrompt } from './prompt.js';
import type { TranscribeImageInput } from './gemini.js';

interface ResponsesContentPart {
  type?: string;
  text?: string;
  refusal?: string;
}

interface ResponsesOutputItem {
  type?: string;
  content?: ResponsesContentPart[];
}

interface OpenAIResponsesPayload {
  status?: string;
  incomplete_details?: { reason?: string } | null;
  output_text?: string;
  output?: ResponsesOutputItem[];
}

export interface OpenAIRequestOptions {
  timeoutMs?: number;
  maxRetries?: number;
  retryDelayMs?: number;
  maxOutputTokens?: number;
}

export interface OpenAIStructuredOptions extends OpenAIRequestOptions {
  schemaName: string;
  schema: Record<string, unknown>;
}

const DEFAULT_MODEL = 'gpt-5-mini';
const DEFAULT_TIMEOUT_MS = 25_000;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_RETRY_DELAY_MS = 350;
const DEFAULT_MAX_OUTPUT_TOKENS = 2500;
const OPENAI_RESPONSES_URL = 'https://api.openai.com/v1/responses';

const TRANSCRIBE_SYSTEM_PROMPT =
  'You transcribe screenshots or photos of client project messages verbatim. Copy the exact wording, punctuation, and language/script shown in the image(s). Do not summarize, translate, answer, or add anything that is not visibly written. Return plain text only.';

export const PROPOSAL_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['projectType', 'confidence', 'items'],
  properties: {
    projectType: {
      type: 'string',
      enum: ['website', 'mobile_app', 'software_api', 'design', 'marketing', 'generic'],
    },
    confidence: { type: 'number' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['kind', 'category', 'quote', 'claim', 'question'],
        properties: {
          kind: { type: 'string', enum: ['confirmed', 'unclear'] },
          category: {
            type: 'string',
            enum: ['deliverable', 'feature', 'constraint', 'deadline', 'budget', 'responsibility', 'style', 'other'],
          },
          quote: { type: 'string' },
          claim: { type: 'string' },
          question: { type: ['string', 'null'] },
        },
      },
    },
  },
};

export const STYLE_IDEAS_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['styles'],
  properties: {
    styles: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'blurb', 'bestFor', 'accent', 'palette', 'tags', 'layout', 'fonts'],
        properties: {
          name: { type: 'string' },
          blurb: { type: 'string' },
          bestFor: { type: 'string' },
          accent: { type: 'string' },
          palette: { type: 'array', items: { type: 'string' } },
          tags: { type: 'array', items: { type: 'string' } },
          layout: { type: 'string', enum: ['editorial', 'hero', 'cards', 'split', 'dashboard', 'gallery'] },
          fonts: { type: ['string', 'null'] },
        },
      },
    },
  },
};

export const QUESTION_OPTIONS_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['questions'],
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['question', 'options'],
        properties: {
          question: { type: 'string' },
          options: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
};

export function openAIModel(): string {
  return process.env.OPENAI_MODEL?.trim() || DEFAULT_MODEL;
}

function isReasoningModel(model: string): boolean {
  return model.startsWith('gpt-5') || /^o\d/.test(model);
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status <= 599);
}

function parseRetryAfterMs(headerValue: string | null, fallbackMs: number): number {
  if (!headerValue) return fallbackMs;
  const seconds = Number(headerValue);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(5000, Math.round(seconds * 1000));
  }
  return fallbackMs;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractOutputText(data: OpenAIResponsesPayload): string {
  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    return data.output_text;
  }
  const chunks: string[] = [];
  for (const item of data.output ?? []) {
    if (item.type !== 'message') continue;
    for (const part of item.content ?? []) {
      if (part.type === 'refusal') {
        throw new Error('OpenAI refused the request.');
      }
      if (part.type === 'output_text' && typeof part.text === 'string') {
        chunks.push(part.text);
      }
    }
  }
  const joined = chunks.join('').trim();
  if (!joined) {
    if (data.status === 'incomplete') {
      throw new Error(`OpenAI response incomplete (${data.incomplete_details?.reason ?? 'limit'}).`);
    }
    throw new Error('OpenAI returned no text.');
  }
  return joined;
}

async function requestOpenAI(body: Record<string, unknown>, opts: OpenAIRequestOptions = {}): Promise<string> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) throw new Error('OPENAI_API_KEY is not set.');

  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxRetries = opts.maxRetries ?? DEFAULT_MAX_RETRIES;
  const retryDelayMs = opts.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    let res: Response;
    try {
      res = await fetch(OPENAI_RESPONSES_URL, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${key}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'TimeoutError' || name === 'AbortError') {
        throw new Error('OpenAI request timed out.');
      }
      if (attempt < maxRetries) {
        await sleep(retryDelayMs * (attempt + 1));
        continue;
      }
      throw new Error('OpenAI network request failed.');
    }

    if (res.ok) {
      const data = (await res.json()) as OpenAIResponsesPayload;
      return extractOutputText(data);
    }

    if (isRetryableStatus(res.status) && attempt < maxRetries) {
      const backoff = retryDelayMs * 2 ** attempt;
      const waitMs = parseRetryAfterMs(res.headers?.get?.('retry-after') ?? null, backoff);
      await sleep(waitMs);
      continue;
    }

    throw new Error(`OpenAI returned HTTP ${res.status}.`);
  }

  throw new Error('OpenAI request failed after retries.');
}

/**
 * Server-side only. Calls OpenAI Responses API with Structured Outputs (`json_schema`, strict mode)
 * and returns parsed JSON (validated downstream with Zod).
 */
export async function callOpenAIStructured(
  instructions: string,
  input: string,
  opts: OpenAIStructuredOptions,
): Promise<unknown> {
  const model = openAIModel();
  const body: Record<string, unknown> = {
    model,
    instructions,
    input,
    max_output_tokens: opts.maxOutputTokens ?? DEFAULT_MAX_OUTPUT_TOKENS,
    text: {
      format: {
        type: 'json_schema',
        name: opts.schemaName,
        strict: true,
        schema: opts.schema,
      },
    },
  };
  if (isReasoningModel(model)) {
    body.reasoning = { effort: 'low' };
  }

  const out = await requestOpenAI(body, opts);
  return JSON.parse(out);
}

/**
 * Server-side only. Needs OPENAI_API_KEY. Sends one system prompt and one user prompt,
 * and returns parsed JSON (unvalidated).
 */
export async function callOpenAIJson(
  system: string,
  user: string,
  opts?: OpenAIStructuredOptions,
): Promise<unknown> {
  if (opts) {
    return callOpenAIStructured(system, user, opts);
  }
  const model = openAIModel();
  const body: Record<string, unknown> = {
    model,
    instructions: system,
    input: user,
    max_output_tokens: DEFAULT_MAX_OUTPUT_TOKENS,
    text: { format: { type: 'json_object' } },
  };
  if (isReasoningModel(model)) {
    body.reasoning = { effort: 'low' };
  }
  const out = await requestOpenAI(body);
  return JSON.parse(out);
}

/** Server-side only. Needs OPENAI_API_KEY. Returns parsed JSON (validated by proposalSchema). */
export async function callOpenAI(
  text: string,
  hints: string,
  opts?: OpenAIRequestOptions,
): Promise<unknown> {
  return callOpenAIStructured(SYSTEM_PROMPT, buildUserPrompt(text, hints), {
    ...opts,
    schemaName: 'proposal',
    schema: PROPOSAL_JSON_SCHEMA,
  });
}

/** Server-side only. Sends client-message images to OpenAI Responses API for verbatim text transcription. */
export async function transcribeImagesWithOpenAI(
  images: TranscribeImageInput[],
  opts?: OpenAIRequestOptions,
): Promise<string> {
  const model = openAIModel();
  const content = [
    ...images.map((img) => ({
      type: 'input_image',
      image_url: `data:${img.mimeType};base64,${img.data}`,
    })),
    { type: 'input_text', text: 'Transcribe the client message shown in these images verbatim.' },
  ];
  const body: Record<string, unknown> = {
    model,
    instructions: TRANSCRIBE_SYSTEM_PROMPT,
    input: [{ role: 'user', content }],
    max_output_tokens: opts?.maxOutputTokens ?? 1500,
  };
  if (isReasoningModel(model)) {
    body.reasoning = { effort: 'low' };
  }
  const out = await requestOpenAI(body, opts);
  return out.trim();
}
