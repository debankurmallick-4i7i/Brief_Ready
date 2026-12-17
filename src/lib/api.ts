import type { AboutInfo } from '../../shared/about';
import type { AllowedImageMime } from '../../shared/gemini';
import type { QuestionOptions } from '../../shared/questionBank';
import type { StyleIdea } from '../../shared/styleBank';
import type { AnalysisState, View } from '../../shared/types';
import type { StyleChoiceSummary, WrittenBrief } from '../../shared/writtenBrief';

const EXPLICIT_SERVER_STATUSES = new Set([400, 413, 429, 500]);

export const API_TIMEOUTS_MS = {
  analyze: 18_000,
  brief: 18_000,
  options: 12_000,
  styles: 12_000,
  transcribe: 25_000,
} as const;

export function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : undefined;
  try {
    return await fetch(url, controller ? { ...init, signal: controller.signal } : init);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/** Run the rule-based analyzer directly in the browser when offline or bypassing a stalled/quota-limited API. */
export async function analyzeOffline(
  text: string,
  reason = 'AI is off. Using rule-based review.',
): Promise<AnalysisState> {
  const { analyze, buildView } = await import('../../shared/pipeline');
  const local = await analyze(text);
  buildView(local);
  return { ...local, notice: reason };
}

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
export async function analyzeRequest(
  text: string,
  options?: { timeoutMs?: number },
): Promise<AnalysisState> {
  if (!text.trim()) {
    throw new Error('Please enter a client request before analyzing.');
  }

  if (isBrowserOffline()) {
    return analyzeOffline(
      text,
      'You are offline, so this review ran in your browser with rules only.',
    );
  }

  let unavailableReason: string | null = null;

  try {
    const res = await fetchWithTimeout(
      '/api/analyze',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text }),
      },
      options?.timeoutMs ?? API_TIMEOUTS_MS.analyze,
    );

    if (res.ok) {
      return ((await res.json()) as { state: AnalysisState }).state;
    }

    if (EXPLICIT_SERVER_STATUSES.has(res.status)) {
      const defaultMsg =
        res.status === 429
          ? 'Daily or per-minute AI quota limit reached (HTTP 429). You can continue with rule-based review below.'
          : `Request failed (${res.status}).`;
      const msg = await readErrorMessage(res, defaultMsg);
      throw new Error(msg);
    }

    unavailableReason = `The AI server was unavailable (HTTP ${res.status}), so this review ran in your browser with rules only.`;
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      unavailableReason = 'The AI server took too long to respond (timed out), so this review ran in your browser with rules only.';
    } else if (e instanceof Error && unavailableReason === null) {
      // Re-throw explicit server error messages (400/413/429/500).
      if (!(e instanceof TypeError) && !/fetch|network|abort/i.test(e.message)) {
        throw e;
      }
      unavailableReason = 'Could not reach the server (network error), so this review ran in your browser with rules only.';
    } else {
      unavailableReason = 'Could not reach the server (network error), so this review ran in your browser with rules only.';
    }
  }

  return analyzeOffline(text, unavailableReason);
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
  if (isBrowserOffline()) {
    throw new Error('You are offline — showing local styles instead.');
  }
  const res = await fetchWithTimeout(
    '/api/styles',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: text.slice(0, 4000), exclude: exclude.slice(0, 60) }),
    },
    API_TIMEOUTS_MS.styles,
  );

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
  if (isBrowserOffline()) {
    throw new Error('Offline — using local answer options.');
  }
  const res = await fetchWithTimeout(
    '/api/questions',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: text.slice(0, 4000), questions: questions.slice(0, 10) }),
    },
    API_TIMEOUTS_MS.options,
  );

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
  if (isBrowserOffline()) {
    throw new Error('You are offline. Image transcription needs a connection — type or paste the text directly.');
  }
  const payload = {
    images: images.map((img) => ({
      mimeType: img.mimeType,
      data: img.dataUrl.replace(/^data:[^;]+;base64,/i, ''),
    })),
  };

  let res: Response;
  try {
    res = await fetchWithTimeout(
      '/api/transcribe',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      },
      API_TIMEOUTS_MS.transcribe,
    );
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      throw new Error('Image transcription timed out. Try a smaller image or type the text directly.');
    }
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
  timeoutMs?: number;
}): Promise<WrittenBrief> {
  const { state, view, about, chosen, timeoutMs } = input;
  let unavailableReason: string | null = null;

  if (isBrowserOffline()) {
    unavailableReason = 'You are offline, so a simpler template-based brief was used.';
  } else {
    try {
      const res = await fetchWithTimeout(
        '/api/write-brief',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ state, about, chosen }),
        },
        timeoutMs ?? API_TIMEOUTS_MS.brief,
      );

      if (res.ok) {
        const data = (await res.json()) as { brief?: WrittenBrief };
        if (data?.brief && typeof data.brief.body === 'string' && typeof data.brief.subject === 'string') {
          return data.brief;
        }
        unavailableReason = 'The brief server returned an unexpected response, so a simpler template-based brief was used.';
      } else if (res.status === 429) {
        unavailableReason = 'AI quota or rate limit hit right now, so a simpler template-based brief was used.';
      } else {
        unavailableReason = `The AI writing service was unavailable (HTTP ${res.status}), so a simpler template-based brief was used.`;
      }
    } catch (e) {
      unavailableReason =
        e instanceof Error && e.name === 'AbortError'
          ? 'The AI writing service timed out, so a simpler template-based brief was used.'
          : 'Could not reach the server (network error), so a simpler template-based brief was used.';
    }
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
