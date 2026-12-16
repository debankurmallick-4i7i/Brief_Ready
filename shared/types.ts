export type Label = 'confirmed' | 'unclear' | 'missing';
export type OutputLang = 'en' | 'bn' | 'hi';
export type Category =
  | 'deliverable' | 'feature' | 'constraint' | 'deadline'
  | 'budget' | 'responsibility' | 'style' | 'other';
export type ProjectType =
  | 'website' | 'mobile_app' | 'software_api' | 'design' | 'marketing' | 'generic';
export type ItemSource = 'ai' | 'rules' | 'fallback' | 'client_answer';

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
}
/** Everything derived from the state. Always recomputed, never stored. */
export interface View {
  confirmed: Item[];
  unclear: Item[];
  missing: MissingDecision[];
  questions: Question[];
  brief: Brief;
}
