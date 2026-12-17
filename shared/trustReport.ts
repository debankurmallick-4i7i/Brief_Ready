import { findQuote } from './quote.js';
import type { AnalysisState } from './types.js';

export interface DemotedClaimSummary {
  id: string;
  claim: string;
  reason: string;
}

export interface TrustReport {
  aiOn: boolean;
  notice: string;
  totalItems: number;
  quotesVerified: number;
  clientAnswers: number;
  demotedCount: number;
  inventedRemoved: number;
  demotedClaims: DemotedClaimSummary[];
}

const INVENTED_REASON_RE =
  /quote was not found|mentions "|mentions the number|negation|polarity/i;

/**
 * Compute verification counts strictly from the actual AnalysisState items and original request.
 * Never hardcodes counts.
 */
export function buildTrustReport(state: AnalysisState): TrustReport {
  const aiOn = state.mode === 'ai';
  let quotesVerified = 0;
  let clientAnswers = 0;
  const demotedClaims: DemotedClaimSummary[] = [];
  let inventedRemoved = 0;

  for (const item of state.items) {
    if (item.source === 'client_answer') {
      clientAnswers++;
    } else if (item.quote !== null && findQuote(state.original, item.quote) !== null) {
      quotesVerified++;
    }

    if (item.demotedReason) {
      demotedClaims.push({
        id: item.id,
        claim: item.claim,
        reason: item.demotedReason,
      });
      if (INVENTED_REASON_RE.test(item.demotedReason)) {
        inventedRemoved++;
      }
    }
  }

  return {
    aiOn,
    notice: aiOn
      ? 'AI proposals were checked word-for-word against the original message.'
      : 'AI was off. This brief was built using deterministic rules only; no AI claims were proposed.',
    totalItems: state.items.length,
    quotesVerified,
    clientAnswers,
    demotedCount: demotedClaims.length,
    inventedRemoved,
    demotedClaims,
  };
}
