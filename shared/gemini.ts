import { SYSTEM_PROMPT, buildUserPrompt } from './prompt.js';

export type AllowedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export interface TranscribeImageInput {
  mimeType: AllowedImageMime;
  data: string;
}

interface GeminiResponse {
  candidates?: {
    content?: {
      parts?: { text?: string; thought?: boolean }[];
    };
  }[];
}

const TRANSCRIBE_SYSTEM_PROMPT =
  'You transcribe screenshots or photos of client project messages verbatim. Copy the exact wording, punctuation, and language/script shown in the image(s). Do not summarize, translate, answer, or add anything that is not visibly written. Return plain text only.';

async function requestGemini(body: unknown): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`Gemini returned ${res.status}`);
  const data = (await res.json()) as GeminiResponse;
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const out = parts.find((p) => !p.thought && typeof p.text === 'string')?.text;
  if (!out) throw new Error('Gemini returned no text');
  return out;
}

/**
 * Server-side only. Needs GEMINI_API_KEY. Sends one system prompt and one user prompt,
 * and returns parsed JSON (unvalidated). Check the current Gemini docs for the model name
 * and request shape; both change over time.
 */
export async function callGeminiJson(system: string, user: string): Promise<unknown> {
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const thinkingLevel = model.includes('flash-lite') ? 'MINIMAL' : 'LOW';
  const out = await requestGemini({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: user }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel },
    },
  });
  return JSON.parse(out);
}

/** Server-side only. Needs GEMINI_API_KEY. Returns parsed JSON (unvalidated). */
export async function callGemini(text: string, hints: string): Promise<unknown> {
  return callGeminiJson(SYSTEM_PROMPT, buildUserPrompt(text, hints));
}

/** Server-side only. Sends client-message images to Gemini for verbatim text transcription. */
export async function transcribeImagesWithGemini(images: TranscribeImageInput[]): Promise<string> {
  const parts = [
    ...images.map((img) => ({ inlineData: { mimeType: img.mimeType, data: img.data } })),
    { text: 'Transcribe the client message shown in these images verbatim.' },
  ];
  const text = await requestGemini({
    systemInstruction: { parts: [{ text: TRANSCRIBE_SYSTEM_PROMPT }] },
    contents: [{ role: 'user', parts }],
  });
  return text.trim();
}
