import { displayClientName, formatContactLine, type AboutInfo } from './about.js';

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
