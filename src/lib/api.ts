import type { AboutInfo } from '../../shared/about';
import type { AllowedImageMime } from '../../shared/gemini';
import type { QuestionOptions } from '../../shared/questionBank';
import type { StyleIdea } from '../../shared/styleBank';
import type { AnalysisState, View } from '../../shared/types';
import type { StyleChoiceSummary, WrittenBrief } from '../../shared/writtenBrief';

const EXPLICIT_SERVER_STATUSES = new Set([400, 413, 429, 500]);

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: unknown };
    if (typeof data?.error === 'string' && data.error.trim()) return data.error;
  } catch {
    /* ignore non-JSON body */
  }
  return fallback;
}

/**
 * Ask the server (AI + rules). Shows real server errors for 400/413/429/500.
 * Uses the browser fallback only for network errors or unreachable/gateway failures.
 */
export async function analyzeRequest(text: string): Promise<AnalysisState> {
  let unavailableReason: string | null = null;

  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text }),
    });

    if (res.ok) {
      return ((await res.json()) as { state: AnalysisState }).state;
    }

    if (EXPLICIT_SERVER_STATUSES.has(res.status)) {
      const msg = await readErrorMessage(res, `Request failed (${res.status}).`);
      throw new Error(msg);
    }

    unavailableReason = `The AI server was unavailable (HTTP ${res.status}), so this review ran in your browser with rules only.`;
  } catch (e) {
    if (e instanceof Error && unavailableReason === null) {
      // Re-throw explicit server error messages (400/413/429/500).
      if (!(e instanceof TypeError) && !/fetch|network|abort/i.test(e.message)) {
        throw e;
      }
    }
    unavailableReason = 'Could not reach the server (network error), so this review ran in your browser with rules only.';
  }

  const { analyze, buildView } = await import('../../shared/pipeline');
  const local = await analyze(text);
  buildView(local);
  return { ...local, notice: unavailableReason };
}

export interface StyleIdeaResponse {
  styles: StyleIdea[];
  source: 'ai' | 'rules' | 'local';
}

/**
 * Get new UI style ideas from the server. AI when a key is set, a local bank otherwise.
 * Throws only when the server cannot be reached, so the caller can use its own picks.
 */
export async function requestStyleIdeas(text: string, exclude: string[]): Promise<StyleIdeaResponse> {
  const res = await fetch('/api/styles', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text: text.slice(0, 4000), exclude: exclude.slice(0, 60) }),
  });

  if (!res.ok) {
    if (res.status === 404) throw new Error('Style ideas need the API server, which is not running here.');
    const msg = await readErrorMessage(res, `Could not make new styles (HTTP ${res.status}).`);
    throw new Error(msg);
  }

  const data = (await res.json()) as Partial<StyleIdeaResponse>;
  return {
    styles: Array.isArray(data.styles) ? data.styles : [],
    source: data.source === 'ai' || data.source === 'rules' ? data.source : 'local',
  };
}

export interface QuestionOptionsResponse {
  questions: QuestionOptions[];
  source: 'ai' | 'rules' | 'local';
}

/**
 * Get AI answer options for the open questions. The caller falls back to local options on error.
 */
export async function requestQuestionOptions(
  text: string,
  questions: string[],
): Promise<QuestionOptionsResponse> {
  const res = await fetch('/api/questions', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text: text.slice(0, 4000), questions: questions.slice(0, 10) }),
  });

  if (!res.ok) {
    if (res.status === 404) throw new Error('Question options need the API server, which is not running here.');
    const msg = await readErrorMessage(res, `Could not make answer options (HTTP ${res.status}).`);
    throw new Error(msg);
  }

  const data = (await res.json()) as Partial<QuestionOptionsResponse>;
  return {
    questions: Array.isArray(data.questions) ? data.questions : [],
    source: data.source === 'ai' || data.source === 'rules' ? data.source : 'local',
  };
}

export interface TranscribePayloadImage {
  mimeType: AllowedImageMime;
  dataUrl: string;
}

/** Send "Client message" images to the server for exact Gemini transcription. */
export async function transcribeImages(images: TranscribePayloadImage[]): Promise<string> {
  const payload = {
    images: images.map((img) => ({
      mimeType: img.mimeType,
      data: img.dataUrl.replace(/^data:[^;]+;base64,/i, ''),
    })),
  };

  let res: Response;
  try {
    res = await fetch('/api/transcribe', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error('Could not reach the server to transcribe the image. Check your connection or type the text directly.');
  }

  if (!res.ok) {
    if (res.status === 404) {
      throw new Error('Image transcription endpoint (/api/transcribe) is not running here. Type or paste the message text directly.');
    }
    const msg = await readErrorMessage(res, `Transcription failed (HTTP ${res.status}).`);
    throw new Error(msg);
  }

  const data = (await res.json()) as { text?: unknown };
  if (typeof data.text !== 'string' || !data.text.trim()) {
    throw new Error('No readable text was returned from transcription.');
  }
  return data.text.trim();
}

/**
 * Generate the first-person written brief via /api/write-brief, falling back to
 * a clean template-based brief if offline, rate-limited, or the server fails.
 */
export async function requestWrittenBrief(input: {
  state: AnalysisState;
  view: View;
  about: AboutInfo;
  chosen: StyleChoiceSummary | null;
}): Promise<WrittenBrief> {
  const { state, view, about, chosen } = input;
  let unavailableReason: string | null = null;

  try {
    const res = await fetch('/api/write-brief', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ state, about, chosen }),
    });

    if (res.ok) {
      const data = (await res.json()) as { brief?: WrittenBrief };
      if (data?.brief && typeof data.brief.body === 'string' && typeof data.brief.subject === 'string') {
        return data.brief;
      }
      unavailableReason = 'The brief server returned an unexpected response, so a simpler template-based brief was used.';
    } else if (res.status === 429) {
      unavailableReason = 'Too many requests right now, so a simpler template-based brief was used.';
    } else {
      unavailableReason = `The AI writing service was unavailable (HTTP ${res.status}), so a simpler template-based brief was used.`;
    }
  } catch {
    unavailableReason = 'Could not reach the server (network error), so a simpler template-based brief was used.';
  }

  const { writeFallbackBrief } = await import('../../shared/writtenBrief');
  return writeFallbackBrief({
    state,
    view,
    about,
    chosen,
    notice: unavailableReason,
  });
}
