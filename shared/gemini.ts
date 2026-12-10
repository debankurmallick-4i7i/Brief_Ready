import { SYSTEM_PROMPT, buildUserPrompt } from './prompt.js';

interface GeminiResponse {
  candidates?: {
    content?: {
      parts?: { text?: string; thought?: boolean }[];
    };
  }[];
}

/**
 * Server-side only. Needs GEMINI_API_KEY. Check the current Gemini docs for the model name
 * and request shape; both change over time. Returns parsed JSON (unvalidated).
 */
export async function callGemini(text: string, hints: string): Promise<unknown> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: buildUserPrompt(text, hints) }] }],
      generationConfig: { responseMimeType: 'application/json' },
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`Gemini returned ${res.status}`);
  const data = (await res.json()) as GeminiResponse;
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const out = parts.find((p) => !p.thought && typeof p.text === 'string')?.text;
  if (!out) throw new Error('Gemini returned no text');
  return JSON.parse(out);
}
