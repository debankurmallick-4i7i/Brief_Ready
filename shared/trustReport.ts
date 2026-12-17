import { findQuote } from './quote.js';
import type { AnalysisState, SupportStatus } from './types.js';

export interface DemotedClaimSummary {
  id: string;
  claim: string;
  reason: string;
}

export interface ConfirmedTraceSummary {
  id: string;
  claim: string;
  quote: string | null;
  source: string;
  aiWording?: string;
  status: SupportStatus;
  caveatOrReason?: string;
}

export interface TrustReport {
  aiOn: boolean;
  notice: string;
  totalItems: number;
  quotesVerified: number;
  clientAnswers: number;
  demotedCount: number;
  inventedRemoved: number;
  excludedCount: number;
  supersededCount: number;
  demotedClaims: DemotedClaimSummary[];
  confirmedTraces: ConfirmedTraceSummary[];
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
  let excludedCount = 0;
  let supersededCount = 0;
  const demotedClaims: DemotedClaimSummary[] = [];
  const confirmedTraces: ConfirmedTraceSummary[] = [];
  let inventedRemoved = 0;

  for (const item of state.items) {
    if (item.certainty === 'excluded') excludedCount++;
    if (item.certainty === 'superseded') supersededCount++;

    if (item.source === 'client_answer') {
      clientAnswers++;
    } else if (item.quote !== null && findQuote(state.original, item.quote) !== null) {
      quotesVerified++;
    }

    if (item.label === 'confirmed' && (!item.certainty || item.certainty === 'confirmed')) {
      confirmedTraces.push({
        id: item.id,
        claim: item.claim,
        quote: item.quote,
        source: item.source,
        aiWording: item.aiClaim ?? item.support?.aiInterpretation,
        status: item.support?.status ?? 'supported',
        caveatOrReason: item.support?.reason,
      });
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
      ? 'AI proposals were checked against meaning-delta invariants and exact quotes.'
      : 'Rules-only mode (AI unavailable): AI was off, so deterministic rules built and verified this brief.',
    totalItems: state.items.length,
    quotesVerified,
    clientAnswers,
    demotedCount: demotedClaims.length,
    inventedRemoved,
    excludedCount,
    supersededCount,
    demotedClaims,
    confirmedTraces,
  };
}
