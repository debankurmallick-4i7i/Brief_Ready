import { callGemini, callGeminiJson, transcribeImagesWithGemini } from './gemini.js';
import type { TranscribeImageInput } from './gemini.js';
import { callOpenAI, callOpenAIJson, transcribeImagesWithOpenAI } from './openai.js';
import { STYLE_IDEA_SYSTEM, buildStyleIdeaPrompt } from './styleIdeas.js';
import { QUESTION_SYSTEM, buildQuestionPrompt } from './questionIdeas.js';

/** Names of the providers that have a key set on this server, best first. */
export function availableProviders(): string[] {
  const out: string[] = [];
  if (process.env.OPENAI_API_KEY) out.push('OpenAI');
  if (process.env.GEMINI_API_KEY) out.push('Gemini');
  return out;
}

/** True when at least one AI key is set. */
export function hasAiKey(): boolean {
  return availableProviders().length > 0;
}

/**
 * Text analysis: OpenAI first because it follows the strict JSON and quote rules well.
 * Gemini is the second choice. If both keys are missing, this throws.
 */
export async function callModel(text: string, hints: string): Promise<unknown> {
  if (process.env.OPENAI_API_KEY) {
    try {
      return await callOpenAI(text, hints);
    } catch {
      /* try the other provider */
    }
  }
  if (process.env.GEMINI_API_KEY) return callGemini(text, hints);
  throw new Error('No AI key is set (OPENAI_API_KEY or GEMINI_API_KEY).');
}

/**
 * New UI style ideas for one request: OpenAI first, then Gemini. Returns raw JSON (unvalidated).
 * Throws when no key is set.
 */
export async function generateStyleIdeas(text: string, exclude: string[]): Promise<unknown> {
  const user = buildStyleIdeaPrompt(text, exclude);
  if (process.env.OPENAI_API_KEY) {
    try {
      return await callOpenAIJson(STYLE_IDEA_SYSTEM, user);
    } catch {
      /* try the other provider */
    }
  }
  if (process.env.GEMINI_API_KEY) return callGeminiJson(STYLE_IDEA_SYSTEM, user);
  throw new Error('No AI key is set (OPENAI_API_KEY or GEMINI_API_KEY).');
}

/**
 * Answer options for the client questions: OpenAI first, then Gemini. Returns raw JSON.
 * Throws when no key is set.
 */
export async function generateQuestionOptions(text: string, questions: string[]): Promise<unknown> {
  const user = buildQuestionPrompt(text, questions);
  if (process.env.OPENAI_API_KEY) {
    try {
      return await callOpenAIJson(QUESTION_SYSTEM, user);
    } catch {
      /* try the other provider */
    }
  }
  if (process.env.GEMINI_API_KEY) return callGeminiJson(QUESTION_SYSTEM, user);
  throw new Error('No AI key is set (OPENAI_API_KEY or GEMINI_API_KEY).');
}

/**
 * Image transcription: Gemini first because it reads images on the free tier.
 * OpenAI is the second choice.
 */
export async function transcribeImages(images: TranscribeImageInput[]): Promise<string> {
  if (process.env.GEMINI_API_KEY) {
    try {
      return await transcribeImagesWithGemini(images);
    } catch {
      /* try the other provider */
    }
  }
  if (process.env.OPENAI_API_KEY) return transcribeImagesWithOpenAI(images);
  throw new Error('No AI key is set (OPENAI_API_KEY or GEMINI_API_KEY).');
}
