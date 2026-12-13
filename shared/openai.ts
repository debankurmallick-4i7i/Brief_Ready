import { SYSTEM_PROMPT, buildUserPrompt } from './prompt.js';
import type { TranscribeImageInput } from './gemini.js';

interface OpenAIResponse {
  choices?: { message?: { content?: string } }[];
}

const TRANSCRIBE_SYSTEM_PROMPT =
  'You transcribe screenshots or photos of client project messages verbatim. Copy the exact wording, punctuation, and language/script shown in the image(s). Do not summarize, translate, answer, or add anything that is not visibly written. Return plain text only.';

export function openAIModel(): string {
  return process.env.OPENAI_MODEL || 'gpt-4o-mini';
}

async function requestOpenAI(body: unknown): Promise<string> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('OPENAI_API_KEY is not set');
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`OpenAI returned ${res.status}`);
  const data = (await res.json()) as OpenAIResponse;
  const out = data.choices?.[0]?.message?.content;
  if (!out) throw new Error('OpenAI returned no text');
  return out;
}

/**
 * Server-side only. Needs OPENAI_API_KEY. Sends one system prompt and one user prompt,
 * and returns parsed JSON (unvalidated).
 */
export async function callOpenAIJson(system: string, user: string): Promise<unknown> {
  const out = await requestOpenAI({
    model: openAIModel(),
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  });
  return JSON.parse(out);
}

/** Server-side only. Needs OPENAI_API_KEY. Returns parsed JSON (unvalidated). */
export async function callOpenAI(text: string, hints: string): Promise<unknown> {
  return callOpenAIJson(SYSTEM_PROMPT, buildUserPrompt(text, hints));
}

/** Server-side only. Sends client-message images to OpenAI for verbatim text transcription. */
export async function transcribeImagesWithOpenAI(images: TranscribeImageInput[]): Promise<string> {
  const content = [
    ...images.map((img) => ({
      type: 'image_url',
      image_url: { url: `data:${img.mimeType};base64,${img.data}` },
    })),
    { type: 'text', text: 'Transcribe the client message shown in these images verbatim.' },
  ];
  const out = await requestOpenAI({
    model: openAIModel(),
    messages: [
      { role: 'system', content: TRANSCRIBE_SYSTEM_PROMPT },
      { role: 'user', content },
    ],
  });
  return out.trim();
}
