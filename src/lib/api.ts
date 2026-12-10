import { analyze, buildView } from '../../shared/pipeline';
import type { AnalysisState } from '../../shared/types';

/**
 * Ask the server (AI + rules). If the server is unreachable, run the rule-based
 * pipeline in the browser so the product still works.
 */
export async function analyzeRequest(text: string): Promise<AnalysisState> {
  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    if (res.status === 429) throw new Error('Too many requests. Wait a minute and try again.');
    if (res.ok) return ((await res.json()) as { state: AnalysisState }).state;
  } catch (e) {
    if (e instanceof Error && e.message.startsWith('Too many')) throw e;
  }
  const local = await analyze(text);
  buildView(local);
  return { ...local, notice: 'The server could not be reached, so this review was made in your browser with rules only.' };
}
