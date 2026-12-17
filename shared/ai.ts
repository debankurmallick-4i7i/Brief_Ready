import {
  callGemini,
  callGeminiJson,
  generateWrittenBriefWithGemini,
  geminiModel,
  transcribeImagesWithGemini,
  verifyClaimsWithGemini,
} from './gemini.js';
import type { SemanticJudge } from './support.js';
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
import { STYLE_IDEA_SYSTEM, buildStyleIdeaPrompt } from './styleIdeas.js';
import { QUESTION_SYSTEM, buildQuestionPrompt } from './questionIdeas.js';
import type { View } from './types.js';
import type { StyleChoiceSummary } from './writtenBrief.js';

export type AiProvider = 'openai' | 'gemini';

/** Active AI provider controlled by AI_PROVIDER=gemini|openai (defaults to gemini). */
export function aiProvider(): AiProvider {
  return process.env.AI_PROVIDER?.trim().toLowerCase() === 'openai' ? 'openai' : 'gemini';
}

/** Names of the configured active provider on this server. */
export function availableProviders(): string[] {
  const provider = aiProvider();
  if (provider === 'openai') {
    return process.env.OPENAI_API_KEY?.trim() ? ['OpenAI'] : [];
  }
  return process.env.GEMINI_API_KEY?.trim() ? ['Gemini'] : [];
}

/** True when the active AI provider has its API key set. */
export function hasAiKey(): boolean {
  return availableProviders().length > 0;
}

/**
 * Text analysis: uses Gemini by default (generateContent + responseJsonSchema),
 * or OpenAI when AI_PROVIDER=openai. Throws if the active provider key is missing.
 */
export async function callModel(text: string, hints: string): Promise<unknown> {
  if (aiProvider() === 'openai') {
    return callOpenAI(text, hints);
  }
  return callGemini(text, hints);
}

/**
 * New UI style ideas for one request. Returns raw JSON (validated by normaliseStyleIdeas).
 */
export async function generateStyleIdeas(text: string, exclude: string[]): Promise<unknown> {
  const user = buildStyleIdeaPrompt(text, exclude);
  if (aiProvider() === 'openai') {
    return callOpenAIStructured(STYLE_IDEA_SYSTEM, user, {
      schemaName: 'style_ideas',
      schema: STYLE_IDEAS_JSON_SCHEMA,
      maxOutputTokens: 1500,
    });
  }
  return callGeminiJson(STYLE_IDEA_SYSTEM, user, {
    responseJsonSchema: STYLE_IDEAS_JSON_SCHEMA,
    maxOutputTokens: 1500,
  });
}

/**
 * Answer options for the client questions. Returns raw JSON (validated by normaliseQuestionOptions).
 */
export async function generateQuestionOptions(text: string, questions: string[]): Promise<unknown> {
  const user = buildQuestionPrompt(text, questions);
  if (aiProvider() === 'openai') {
    return callOpenAIStructured(QUESTION_SYSTEM, user, {
      schemaName: 'question_options',
      schema: QUESTION_OPTIONS_JSON_SCHEMA,
      maxOutputTokens: 1500,
    });
  }
  return callGeminiJson(QUESTION_SYSTEM, user, {
    responseJsonSchema: QUESTION_OPTIONS_JSON_SCHEMA,
    maxOutputTokens: 1500,
  });
}

/**
 * Image transcription: uses active AI_PROVIDER (default Gemini; OpenAI when AI_PROVIDER=openai).
 */
export async function transcribeImages(images: TranscribeImageInput[]): Promise<string> {
  if (aiProvider() === 'openai') {
    return transcribeImagesWithOpenAI(images);
  }
  return transcribeImagesWithGemini(images);
}

/** Optional Layer 1 semantic claim judge (uses Gemini when GEMINI_API_KEY is configured). */
export const callSemanticJudge: SemanticJudge = async (pairs) => {
  if (!process.env.GEMINI_API_KEY?.trim()) {
    throw new Error('GEMINI_API_KEY is not set.');
  }
  return verifyClaimsWithGemini(pairs);
};

export function activeSemanticModel(): string {
  return aiProvider() === 'gemini' ? geminiModel() : 'openai';
}

/**
 * Written client brief: uses active AI_PROVIDER (default Gemini with responseJsonSchema;
 * OpenAI Responses API when AI_PROVIDER=openai). Returns parsed JSON (validated server-side with Zod).
 */
export async function generateWrittenBrief(input: {
  original: string;
  projectType: string;
  view: View;
  about: AboutInfo;
  chosen: StyleChoiceSummary | null;
  designReferences?: string[];
  outputLang?: 'en' | 'bn' | 'hi';
}): Promise<unknown> {
  if (aiProvider() === 'openai') {
    const user = buildWrittenBriefUserPrompt(input);
    return callOpenAIStructured(WRITTEN_BRIEF_SYSTEM_PROMPT, user, {
      schemaName: 'written_brief',
      schema: WRITTEN_BRIEF_JSON_SCHEMA,
      maxOutputTokens: 2500,
    });
  }
  return generateWrittenBriefWithGemini(input);
}
