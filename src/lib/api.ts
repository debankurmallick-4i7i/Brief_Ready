import { analyze, buildView } from '../../shared/pipeline';
import type { AllowedImageMime } from '../../shared/gemini';
import type { AnalysisState } from '../../shared/types';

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

  const local = await analyze(text);
  buildView(local);
  return { ...local, notice: unavailableReason };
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
