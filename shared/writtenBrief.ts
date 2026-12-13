import { displayClientName, formatContactLine, type AboutInfo } from './about.js';
import type { AnalysisState, Item, View } from './types.js';

export interface StyleChoiceSummary {
  name: string;
  platform: 'website' | 'apk';
  palette: string[];
  fonts?: string;
}

export interface WrittenBriefDraft {
  subject: string;
  paragraphs: string[];
  questions: string[];
  contactLine: string;
  signOff: string;
}

export interface WrittenBrief {
  subject: string;
  body: string;
  source: 'ai' | 'fallback';
  notice?: string;
}

/** Combine subject + body into one editable plain-text brief. */
export function formatWrittenBriefText(subject: string, body: string): string {
  const cleanSubject = subject.trim() || 'Project brief';
  const cleanBody = body.trim();
  return cleanBody ? `Subject: ${cleanSubject}\n\n${cleanBody}` : `Subject: ${cleanSubject}`;
}

/** Split an edited plain-text brief into subject and body. */
export function parseWrittenBriefText(
  text: string,
  fallbackSubject = 'Project brief',
): { subject: string; body: string } {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  const match = normalized.match(/^subject:\s*(.+?)(?:\n+([\s\S]*))?$/i);
  if (!match) {
    return { subject: fallbackSubject, body: normalized };
  }
  const subject = match[1].trim() || fallbackSubject;
  const body = (match[2] ?? '').trim();
  return { subject, body };
}

/** Build a mailto: URL using encodeURIComponent so spaces, line breaks, ₹, and non-ASCII scripts encode cleanly. */
export function buildMailtoHref(briefText: string, fallbackSubject = 'Project brief'): string {
  const { subject, body } = parseWrittenBriefText(briefText, fallbackSubject);
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function hasInventedContactDetail(line: string, about?: Partial<AboutInfo> | null): boolean {
  const emails = line.match(/\b[\w.+-]+@[\w-]+\.[\w.-]{2,}\b/gi) ?? [];
  const expectedEmail = about?.email?.trim().toLowerCase() ?? '';
  if (emails.some((e) => e.toLowerCase() !== expectedEmail)) return true;

  const phones = line.match(/(\+?\d[\d\s-]{6,}\d)/g) ?? [];
  const expectedDigits = (about?.phone ?? '').replace(/\D/g, '');
  if (phones.some((p) => {
    const digits = p.replace(/\D/g, '');
    return !expectedDigits || digits !== expectedDigits;
  })) {
    return true;
  }
  return false;
}

/**
 * Assemble a validated WrittenBriefDraft into the final subject + body,
 * enforcing that contact details and client name are never invented.
 */
export function assembleWrittenBrief(
  draft: WrittenBriefDraft,
  about?: Partial<AboutInfo> | null,
  source: 'ai' | 'fallback' = 'ai',
  notice?: string,
): WrittenBrief {
  const clientName = displayClientName(about);
  const tone = about?.tone ?? 'friendly';

  const paragraphs = draft.paragraphs
    .map((p) => p.trim())
    .filter(Boolean);

  const questions = draft.questions
    .map((q) => q.trim())
    .filter(Boolean);

  const parts: string[] = [...paragraphs];

  if (questions.length > 0) {
    const intro =
      tone === 'formal'
        ? 'Before proceeding, I would like to clarify a few details:'
        : "Before we start, there are a few things I'd like to confirm with you:";
    parts.push(`${intro}\n${questions.map((q, i) => `${i + 1}. ${q}`).join('\n')}`);
  }

  const rawContact = draft.contactLine.trim();
  const safeContact =
    !rawContact || hasInventedContactDetail(rawContact, about)
      ? formatContactLine(about)
      : rawContact;
  parts.push(safeContact);

  let signOff = draft.signOff.trim();
  if (!signOff) {
    signOff = `${tone === 'formal' ? 'Sincerely,' : 'Best,'}\n${clientName}`;
  } else if (!about?.name?.trim() && !signOff.includes(clientName)) {
    signOff = `${tone === 'formal' ? 'Sincerely,' : 'Best,'}\n${clientName}`;
  } else if (about?.name?.trim() && !signOff.toLowerCase().includes(about.name.trim().toLowerCase())) {
    signOff = `${signOff}\n${clientName}`;
  }
  parts.push(signOff);

  return {
    subject: draft.subject.trim() || 'Project brief',
    body: parts.join('\n\n'),
    source,
    ...(notice ? { notice } : {}),
  };
}

const PROJECT_NOUNS: Record<string, string> = {
  website: 'a website',
  mobile_app: 'a mobile app',
  software_api: 'a software or API project',
  design: 'a design project',
  marketing: 'a marketing project',
  generic: 'a new project',
};

const SUBJECT_PREFIXES: Record<string, string> = {
  website: 'Website project brief',
  mobile_app: 'Mobile app project brief',
  software_api: 'Software project brief',
  design: 'Design project brief',
  marketing: 'Marketing project brief',
  generic: 'Project brief',
};

function cleanSentence(raw: string): string {
  const trimmed = raw.trim().replace(/^[a-z]/, (c) => c.toUpperCase());
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function collectPoliteQuestions(view: View): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (q?: string) => {
    const clean = q?.trim();
    if (!clean) return;
    const key = clean.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };

  for (const q of view.questions) push(q.text);
  for (const u of view.unclear) {
    push(u.question ?? (u.quote ? `Could you clarify what you mean by "${u.quote}"?` : u.claim));
  }
  for (const m of view.missing) push(m.question);
  return out;
}

/**
 * Clean template-based written brief used when OpenAI is unavailable, timed out, or offline.
 * Produces the same first-person structure from verified facts without inventing details.
 */
export function writeFallbackBrief(input: {
  state: AnalysisState;
  view: View;
  about?: Partial<AboutInfo> | null;
  chosen?: StyleChoiceSummary | null;
  notice?: string;
}): WrittenBrief {
  const { state, view, about, chosen } = input;
  const tone = about?.tone ?? 'friendly';
  const hasRealName = Boolean(about?.name?.trim());
  const clientName = displayClientName(about);
  const projectNoun = PROJECT_NOUNS[state.projectType] ?? PROJECT_NOUNS.generic;
  const subjectBase = SUBJECT_PREFIXES[state.projectType] ?? SUBJECT_PREFIXES.generic;
  const subject = hasRealName ? `${subjectBase} — ${clientName}` : subjectBase;

  const confirmed = view.confirmed;
  const budgetItems = confirmed.filter((i) => i.category === 'budget' || i.decisionId === 'budget');
  const deadlineItems = confirmed.filter((i) => i.category === 'deadline' || i.decisionId === 'deadline');
  const styleItems = confirmed.filter((i) => i.category === 'style' || i.decisionId === 'style');
  const doneItem = confirmed.find((i) => i.decisionId === 'done');
  const scopeItems = confirmed.filter(
    (i) =>
      !budgetItems.includes(i) &&
      !deadlineItems.includes(i) &&
      !styleItems.includes(i) &&
      i !== doneItem,
  );

  const paragraphs: string[] = [];

  // 1. What and why
  const opener =
    tone === 'formal'
      ? hasRealName
        ? `Hello, my name is ${clientName}. I am writing to share a brief for ${projectNoun}.`
        : `Hello, I am writing to share a brief for ${projectNoun}.`
      : hasRealName
        ? `Hi, I'm ${clientName}, and I'd like to build ${projectNoun}.`
        : `Hi, I'm looking to build ${projectNoun}.`;

  const leadItem: Item | undefined =
    scopeItems.find((i) => i.category === 'deliverable' && i.source !== 'client_answer') ??
    scopeItems.find((i) => i.category === 'feature' && i.source !== 'client_answer') ??
    scopeItems[0];

  const whatWhySentences = [opener];
  if (leadItem) {
    whatWhySentences.push(
      tone === 'formal'
        ? `Specifically, the core requirement is: ${cleanSentence(leadItem.claim)}`
        : `In short, here is what I have in mind: ${cleanSentence(leadItem.claim)}`,
    );
  }
  paragraphs.push(whatWhySentences.join(' '));

  // 2. Look and feel
  const refs = state.designReferences ?? [];
  if (chosen) {
    const platformLabel = chosen.platform === 'apk' ? 'an Android app (APK)' : 'a website';
    const fontPart = chosen.fonts ? ` paired with ${chosen.fonts} typography` : '';
    const refPart = refs.length > 0 ? ` I also attached reference files (${refs.join(', ')}).` : '';
    paragraphs.push(
      `For the look and feel, I'd like the ${chosen.name} direction for ${platformLabel}, using the ${chosen.palette.join(', ')} palette${fontPart}.${refPart}`,
    );
  } else if (styleItems.length > 0 || refs.length > 0) {
    const notes = [
      ...styleItems.map((i) => cleanSentence(i.claim)),
      ...(refs.length > 0 ? [`I have attached visual reference files (${refs.join(', ')}).`] : []),
    ];
    paragraphs.push(`For the visual direction: ${notes.join(' ')}`);
  }

  // 3. Budget and timeline
  const budgetText = budgetItems.map((i) => i.claim.trim()).join('; ');
  const deadlineText = deadlineItems.map((i) => i.claim.trim()).join('; ');
  if (budgetText && deadlineText) {
    paragraphs.push(`Regarding budget and timeline, ${cleanSentence(budgetText)} ${cleanSentence(deadlineText)}`);
  } else if (budgetText) {
    paragraphs.push(`On budget, ${cleanSentence(budgetText)} The target timeline is still open to discuss.`);
  } else if (deadlineText) {
    paragraphs.push(`On timing, ${cleanSentence(deadlineText)} The budget is still open to discuss.`);
  } else {
    paragraphs.push(
      tone === 'formal'
        ? 'Budget and target timeline have not been finalised yet and remain open to discussion.'
        : "I haven't locked in a fixed budget or timeline yet, so we can align on both once we review the scope.",
    );
  }

  // 4. Scope and deliverables
  const remainingScope = scopeItems.filter((i) => i !== leadItem);
  if (remainingScope.length > 0 || doneItem) {
    const scopeParts = remainingScope.map((i) => cleanSentence(i.claim));
    if (doneItem) {
      scopeParts.push(`For completion criteria: ${cleanSentence(doneItem.claim)}`);
    }
    paragraphs.push(
      tone === 'formal'
        ? `Confirmed scope and deliverables include the following details: ${scopeParts.join(' ')}`
        : `Here are the confirmed details I'd like included: ${scopeParts.join(' ')}`,
    );
  }

  const notice =
    input.notice ??
    'A simpler template-based brief was used because AI writing was unavailable.';

  return assembleWrittenBrief(
    {
      subject,
      paragraphs,
      questions: collectPoliteQuestions(view),
      contactLine: formatContactLine(about),
      signOff: `${tone === 'formal' ? 'Sincerely,' : 'Best,'}\n${clientName}`,
    },
    about,
    'fallback',
    notice,
  );
}
