import { callGemini, callGeminiJson, transcribeImagesWithGemini } from './gemini.js';
import type { TranscribeImageInput } from './gemini.js';
import {
  QUESTION_OPTIONS_JSON_SCHEMA,
  STYLE_IDEAS_JSON_SCHEMA,
  callOpenAI,
  callOpenAIStructured,
  transcribeImagesWithOpenAI,
} from './openai.js';
import {
  WRITTEN_BRIEF_JSON_SCHEMA,
  WRITTEN_BRIEF_SYSTEM_PROMPT,
  buildWrittenBriefUserPrompt,
} from './briefPrompt.js';
import type { AboutInfo } from './about.js';
import type { View } from './types.js';
import type { StyleChoiceSummary } from './writtenBrief.js';
import { STYLE_IDEA_SYSTEM, buildStyleIdeaPrompt } from './styleIdeas.js';
import { QUESTION_SYSTEM, buildQuestionPrompt } from './questionIdeas.js';

export type AiProvider = 'openai' | 'gemini';

/** Active AI provider controlled by AI_PROVIDER=openai|gemini (defaults to openai). */
export function aiProvider(): AiProvider {
  return process.env.AI_PROVIDER?.trim().toLowerCase() === 'gemini' ? 'gemini' : 'openai';
}

/** Names of the configured active provider on this server. */
export function availableProviders(): string[] {
  const provider = aiProvider();
  if (provider === 'gemini') {
    return process.env.GEMINI_API_KEY?.trim() ? ['Gemini'] : [];
  }
  return process.env.OPENAI_API_KEY?.trim() ? ['OpenAI'] : [];
}

/** True when the active AI provider has its API key set. */
export function hasAiKey(): boolean {
  return availableProviders().length > 0;
}

/**
 * Text analysis: uses OpenAI by default (Responses API + strict JSON schema),
 * or Gemini when AI_PROVIDER=gemini. Throws if the active provider key is missing.
 */
export async function callModel(text: string, hints: string): Promise<unknown> {
  if (aiProvider() === 'gemini') {
    return callGemini(text, hints);
  }
  return callOpenAI(text, hints);
}

/**
 * New UI style ideas for one request. Returns raw JSON (validated by normaliseStyleIdeas).
 */
export async function generateStyleIdeas(text: string, exclude: string[]): Promise<unknown> {
  const user = buildStyleIdeaPrompt(text, exclude);
  if (aiProvider() === 'gemini') {
    return callGeminiJson(STYLE_IDEA_SYSTEM, user);
  }
  return callOpenAIStructured(STYLE_IDEA_SYSTEM, user, {
    schemaName: 'style_ideas',
    schema: STYLE_IDEAS_JSON_SCHEMA,
    maxOutputTokens: 1500,
  });
}

/**
 * Answer options for the client questions. Returns raw JSON (validated by normaliseQuestionOptions).
 */
export async function generateQuestionOptions(text: string, questions: string[]): Promise<unknown> {
  const user = buildQuestionPrompt(text, questions);
  if (aiProvider() === 'gemini') {
    return callGeminiJson(QUESTION_SYSTEM, user);
  }
  return callOpenAIStructured(QUESTION_SYSTEM, user, {
    schemaName: 'question_options',
    schema: QUESTION_OPTIONS_JSON_SCHEMA,
    maxOutputTokens: 1500,
  });
}

/**
 * Image transcription: uses active AI_PROVIDER (default OpenAI; Gemini when AI_PROVIDER=gemini).
 */
export async function transcribeImages(images: TranscribeImageInput[]): Promise<string> {
  if (aiProvider() === 'gemini') {
    return transcribeImagesWithGemini(images);
  }
  return transcribeImagesWithOpenAI(images);
}

/**
 * Written client brief: uses OpenAI Responses API with Structured Outputs (or Gemini when AI_PROVIDER=gemini).
 * Returns parsed JSON (validated server-side with writtenBriefDraftSchema).
 */
export async function generateWrittenBrief(input: {
  original: string;
  projectType: string;
  view: View;
  about: AboutInfo;
  chosen: StyleChoiceSummary | null;
  designReferences?: string[];
}): Promise<unknown> {
  const user = buildWrittenBriefUserPrompt(input);
  if (aiProvider() === 'gemini') {
    return callGeminiJson(WRITTEN_BRIEF_SYSTEM_PROMPT, user);
  }
  return callOpenAIStructured(WRITTEN_BRIEF_SYSTEM_PROMPT, user, {
    schemaName: 'written_brief',
    schema: WRITTEN_BRIEF_JSON_SCHEMA,
    maxOutputTokens: 2500,
  });
}
