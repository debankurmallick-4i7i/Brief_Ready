export type Label = 'confirmed' | 'unclear' | 'missing';
export type OutputLang = 'en' | 'bn' | 'hi';
export type Category =
  | 'deliverable' | 'feature' | 'constraint' | 'deadline'
  | 'budget' | 'responsibility' | 'style' | 'other';
export type ProjectType =
  | 'website' | 'mobile_app' | 'software_api' | 'design' | 'marketing' | 'generic';
export type ItemSource = 'ai' | 'rules' | 'fallback' | 'client_answer';

export type SupportStatus = 'supported' | 'supported_with_caveat' | 'unverified' | 'contradicted';
export type StatementCertainty =
  | 'confirmed'
  | 'tentative_preference'
  | 'possible_future'
  | 'estimate'
  | 'client_question'
  | 'excluded'
  | 'superseded';
export type DecisionState =
  | 'answered'
  | 'partially_answered'
  | 'ambiguous'
  | 'missing'
  | 'optional'
  | 'irrelevant'
  | 'excluded'
  | 'deferred';

export interface SemanticSlots {
  actor?: string;
  polarity?: 'positive' | 'negative';
  modality?: 'firm' | 'tentative' | 'estimate' | 'future';
  quantity?: string;
  date?: string;
  scope?: string;
  responsibleParty?: string;
}

export interface SupportRecord {
  quote: string;
  sourceLocation?: string;
  aiInterpretation: string;
  finalText: string;
  status: SupportStatus;
  verifierUsed: 'gemini' | 'rules' | 'both';
  failedInvariants: string[];
  modification?: string;
  reason: string;
  quoteSlots?: SemanticSlots;
  claimSlots?: SemanticSlots;
}

export interface LedgerEntry {
  index: number;
  text: string;
  quote: string;
  start: number;
  end: number;
  lang: string;
  certainty: StatementCertainty;
  topic?: string;
  relation?: 'initial' | 'replace' | 'extend' | 'exclude' | 'conflict' | 'unrelated';
  supersededByIndex?: number;
  supersedesIndex?: number;
}

/** What the AI is allowed to return. It can only point at the client's text. */
export interface RawItem {
  kind: 'confirmed' | 'unclear';
  category: Category;
  quote: string;
  claim: string;
  question?: string;
}
export interface Proposal {
  projectType: ProjectType;
  confidence: number;
  items: RawItem[];
}

/** A verified item that is part of the review. */
export interface Item {
  id: string;
  label: 'confirmed' | 'unclear';
  category: Category;
  claim: string;
  quote: string | null;      // exact words from the client; null if none was proven
  start: number | null;      // offsets into the original text, for highlighting
  end: number | null;
  question?: string;
  decisionId?: string;       // which checklist decision this item speaks to
  source: ItemSource;
  demotedReason?: string;    // why the verifier downgraded it, if it did
  certainty?: StatementCertainty;
  support?: SupportRecord;
  aiClaim?: string;
}

export interface Decision {
  id: string;
  label: string;
  question: string;
  weight: 1 | 2 | 3 | 4;     // 4 blocks the start, 3 changes cost, 2 changes scope, 1 cosmetic
  pattern: RegExp;           // concrete client wording that settles the decision
  deliverable?: boolean;     // shows up in the deliverables checklist when missing
}
export interface MissingDecision {
  decisionId: string;
  label: string;
  question: string;
  weight: number;
}

export interface Question {
  id: string;
  text: string;
  weight: number;
  tier: 'ask_first' | 'ask_next';
  targetItemId?: string;
  targetDecisionId?: string;
  whyAsked?: string;
  decisionState?: DecisionState;
}

export interface BriefSection { id: string; title: string; lines: string[] }
export interface Brief { sections: BriefSection[] }

/** Everything the app needs to remember. Small, serialisable, lives in browser memory. */
export interface AnalysisState {
  original: string;
  projectType: ProjectType;
  outputLang?: OutputLang;
  mode: 'ai' | 'fallback';
  notice?: string;
  warnings: string[];
  items: Item[];
  designReferences?: string[];
  topicStates?: Record<string, DecisionState>;
  statementLedger?: LedgerEntry[];
}
/** Everything derived from the state. Always recomputed, never stored. */
export interface View {
  confirmed: Item[];
  unclear: Item[];
  missing: MissingDecision[];
  questions: Question[];
  brief: Brief;
  excluded?: Item[];
  superseded?: Item[];
  topicStates?: Record<string, DecisionState>;
}
