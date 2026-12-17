import { displayClientName, formatContactLine, type AboutInfo } from './about.js';
import { getI18n, type OutputLang } from './i18n.js';
import { dominantLanguage } from './lang.js';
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

/** Label follow-up questions vs missing checklist decisions consistently with the Questions tab count. */
export function formatUnresolvedStatusNotice(questionCount: number, missingDecisionCount = 0): string | null {
  const q = Math.max(0, questionCount);
  const m = Math.max(0, missingDecisionCount);
  if (q === 0 && m === 0) return null;
  if (q > 0 && m > 0) {
    return `${q} follow-up question${q === 1 ? '' : 's'} and ${m} missing checklist decision${m === 1 ? '' : 's'} remain open — polite points are included in the brief.`;
  }
  if (q > 0) {
    return `${q} unresolved question${q === 1 ? '' : 's'} remain — polite follow-ups are included in the brief.`;
  }
  return `${m} missing checklist decision${m === 1 ? '' : 's'} remain open — polite points are included in the brief.`;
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

export const MAX_SHARE_URL_LENGTH = 1800;

export interface WhatsAppShareResult {
  url: string;
  text: string;
  truncated: boolean;
}

/**
 * Build a WhatsApp share URL (`https://wa.me/...`) using encodeURIComponent.
 * Shortens to subject + opening paragraphs if the encoded URL exceeds MAX_SHARE_URL_LENGTH.
 */
export function buildWhatsAppShare(briefText: string, recipientPhone?: string): WhatsAppShareResult {
  const digits = (recipientPhone ?? '').replace(/\D/g, '');
  const base = digits.length >= 7 ? `https://wa.me/${digits}?text=` : 'https://wa.me/?text=';
  const clean = briefText.replace(/\r\n/g, '\n').trim();

  if (!clean) {
    return { url: base, text: '', truncated: false };
  }

  const fullUrl = `${base}${encodeURIComponent(clean)}`;
  if (fullUrl.length <= MAX_SHARE_URL_LENGTH) {
    return { url: fullUrl, text: clean, truncated: false };
  }

  const suffix = '\n\n[Shortened — use Copy for the full brief.]';
  const blocks = clean.split(/\n\n+/);
  let candidate = '';
  for (const block of blocks) {
    const next = candidate ? `${candidate}\n\n${block}` : block;
    if (`${base}${encodeURIComponent(next + suffix)}`.length <= MAX_SHARE_URL_LENGTH) {
      candidate = next;
    } else {
      break;
    }
  }

  if (!candidate) {
    // Even the first block was too long; trim by code points until the encoded URL fits.
    const chars = Array.from(clean);
    let end = Math.min(chars.length, 600);
    while (end > 0 && `${base}${encodeURIComponent(chars.slice(0, end).join('') + '…' + suffix)}`.length > MAX_SHARE_URL_LENGTH) {
      end -= Math.max(1, Math.floor(end / 10));
    }
    candidate = end > 0 ? `${chars.slice(0, end).join('').trimEnd()}…` : '';
  }

  const shortened = `${candidate}${suffix}`.trim();
  return {
    url: `${base}${encodeURIComponent(shortened)}`,
    text: shortened,
    truncated: true,
  };
}

export interface GmailComposeResult {
  url: string;
  subject: string;
  body: string;
  truncated: boolean;
}

const GMAIL_SHORT_BODY =
  'The full project brief has been copied to your clipboard — please paste it here.';

/**
 * Build a Gmail web compose URL using encodeURIComponent (`%20` for spaces, `%0A` for newlines).
 * If the encoded URL exceeds MAX_SHARE_URL_LENGTH, returns a short body instructing to paste.
 */
export function buildGmailCompose(
  briefText: string,
  fallbackSubject = 'Project brief',
): GmailComposeResult {
  const { subject, body } = parseWrittenBriefText(briefText, fallbackSubject);
  const makeUrl = (su: string, b: string) =>
    `https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(su)}&body=${encodeURIComponent(b)}`;

  const fullUrl = makeUrl(subject, body);
  if (fullUrl.length <= MAX_SHARE_URL_LENGTH) {
    return { url: fullUrl, subject, body, truncated: false };
  }

  let safeSubject = subject;
  while (safeSubject.length > 20 && makeUrl(safeSubject, GMAIL_SHORT_BODY).length > MAX_SHARE_URL_LENGTH) {
    safeSubject = safeSubject.slice(0, -10).trimEnd();
  }

  return {
    url: makeUrl(safeSubject, GMAIL_SHORT_BODY),
    subject: safeSubject,
    body: GMAIL_SHORT_BODY,
    truncated: true,
  };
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

const MAX_OPEN_POINTS = 6;

function localizedContactLine(about: Partial<AboutInfo> | null | undefined, lang: OutputLang): string {
  if (lang === 'en') return formatContactLine(about);
  const w = getI18n(lang).writtenBrief;
  const method = about?.contactMethod ?? 'email';
  const email = about?.email?.trim();
  const phone = about?.phone?.trim();
  if (method === 'phone') return w.contactPhone(phone);
  if (method === 'either') return w.contactEither(email, phone);
  return w.contactEmail(email);
}

function formatSignOff(rawSignOff: string, about: Partial<AboutInfo> | null | undefined, lang: OutputLang): string {
  const w = getI18n(lang).writtenBrief;
  const clientName = displayClientName(about, w.namePlaceholder);
  const hasRealName = Boolean(about?.name?.trim());
  const trimmed = rawSignOff.trim();
  if (!trimmed) {
    return `${w.thanksLine}\n${clientName}`;
  }

  // If the model put "Thanks, Priya" on one line, split onto two lines.
  const oneLine = trimmed.replace(/\s*\r?\n\s*/g, '\n');
  if (oneLine.includes('\n')) {
    const [closingLine, ...rest] = oneLine.split('\n');
    const nameLine = rest.join(' ').trim();
    if (!hasRealName && !nameLine.includes(clientName)) {
      return `${w.thanksLine}\n${clientName}`;
    }
    if (hasRealName && !nameLine.toLowerCase().includes(clientName.toLowerCase())) {
      return `${closingLine.trim()}\n${clientName}`;
    }
    return `${closingLine.trim()}\n${nameLine || clientName}`;
  }

  const commaSplit = oneLine.match(/^([^,]+),\s*(.+)$/);
  if (commaSplit) {
    const closing = `${commaSplit[1].trim()},`;
    const maybeName = commaSplit[2].trim();
    if (!hasRealName && !maybeName.includes(clientName)) {
      return `${w.thanksLine}\n${clientName}`;
    }
    if (hasRealName && !maybeName.toLowerCase().includes(clientName.toLowerCase())) {
      return `${closing}\n${clientName}`;
    }
    return `${closing}\n${maybeName}`;
  }

  return `${w.thanksLine}\n${clientName}`;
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
  lang: OutputLang = 'en',
): WrittenBrief {
  const w = getI18n(lang).writtenBrief;
  const paragraphs = draft.paragraphs
    .map((p) => p.trim())
    .filter(Boolean);

  const openPoints = draft.questions
    .map((q) => q.trim())
    .filter(Boolean)
    .slice(0, MAX_OPEN_POINTS);

  const parts: string[] = [...paragraphs];

  if (openPoints.length > 0) {
    parts.push(`${w.openPointsHeading}\n${openPoints.map((p, i) => `${i + 1}. ${p}`).join('\n')}`);
  }

  const rawContact = draft.contactLine.trim();
  const safeContact =
    !rawContact || hasInventedContactDetail(rawContact, about)
      ? localizedContactLine(about, lang)
      : rawContact;
  parts.push(safeContact);

  parts.push(formatSignOff(draft.signOff, about, lang));

  return {
    subject: draft.subject.trim() || w.defaultSubject,
    body: parts.join('\n\n'),
    source,
    ...(notice ? { notice } : {}),
  };
}

function cleanSentence(raw: string, lang: OutputLang): string {
  const trimmed = raw.trim().replace(/^[a-z]/, (c) => c.toUpperCase());
  if (/[.!?\u0964\u0965]$/.test(trimmed)) return trimmed;
  return `${trimmed}${lang === 'en' ? '.' : '।'}`;
}

const BRIEF_GREETING_RE =
  /^(hi+|hello+|hey+|dear(?:\s+\w+)?|namaste|good\s+(?:morning|afternoon|evening)|নমস্কার|হ্যালো|হাই|নমস্তে|नमस्ते|नमस्कार|हैलो|हेलो)[\s,!:.।\u0965-]+/iu;

function stripLeadingGreeting(raw: string): string {
  return raw.trim().replace(BRIEF_GREETING_RE, '').trim();
}

function formatBudgetStatement(raw: string, lang: OutputLang): string {
  const trimmed = raw.trim();
  if (lang !== 'en') return cleanSentence(trimmed, lang);
  const stripped = trimmed.replace(/^(?:(?:my|our|the)\s+)?budget\s*(?:is|of|:|=)\s*/i, '').trim();
  if (stripped && stripped !== trimmed) {
    return cleanSentence(`my budget is ${stripped}`, lang);
  }
  return cleanSentence(trimmed, lang);
}

function unclearToStatement(item: Item, lang: OutputLang): string {
  const quote = item.quote?.trim();
  const id = item.decisionId;
  const i18n = getI18n(lang);
  const w = i18n.writtenBrief;
  const statement = id ? i18n.decisions[id]?.statement : undefined;

  if (id === 'deadline') {
    return quote ? w.unclearDeadlineWithQuote(quote) : statement ?? w.unclearGenericClaim(item.claim);
  }
  if (id === 'budget') {
    return quote ? w.unclearBudgetWithQuote(quote) : statement ?? w.unclearGenericClaim(item.claim);
  }
  if (id === 'style') {
    return quote ? w.unclearStyleWithQuote(quote) : statement ?? w.unclearGenericClaim(item.claim);
  }
  if (id && statement) {
    return quote ? w.unclearWithQuote(statement, quote) : statement;
  }
  if (quote) {
    return w.unclearGenericQuote(quote);
  }
  return w.unclearGenericClaim(item.claim);
}

function collectFirstPersonOpenPoints(view: View, lang: OutputLang): string[] {
  const weightByItemId = new Map(
    view.questions
      .filter((q) => q.targetItemId)
      .map((q) => [q.targetItemId as string, q.weight]),
  );
  const i18n = getI18n(lang);

  type CandidatePoint = { key: string; decisionId?: string; weight: number; order: number; text: string };
  const candidates: CandidatePoint[] = [];
  let seq = 0;

  for (const u of view.unclear) {
    const text = unclearToStatement(u, lang);
    candidates.push({
      key: u.decisionId ? `d:${u.decisionId}` : `t:${text.toLowerCase()}`,
      decisionId: u.decisionId,
      weight: weightByItemId.get(u.id) ?? 2,
      order: seq++,
      text,
    });
  }

  for (const m of view.missing) {
    const text =
      i18n.decisions[m.decisionId]?.statement ??
      i18n.writtenBrief.missingFallback(i18n.decisions[m.decisionId]?.label ?? m.label);
    candidates.push({
      key: `d:${m.decisionId}`,
      decisionId: m.decisionId,
      weight: m.weight,
      order: seq++,
      text,
    });
  }

  candidates.sort((a, b) => b.weight - a.weight || a.order - b.order);

  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of candidates) {
    if (seen.has(c.key)) continue;
    seen.add(c.key);
    out.push(c.text);
    if (out.length >= MAX_OPEN_POINTS) break;
  }
  return out;
}

/**
 * Clean template-based written brief used when AI is unavailable, timed out, or offline.
 * Produces the same first-person structure from verified facts without inventing details.
 */
export function writeFallbackBrief(input: {
  state: AnalysisState;
  view: View;
  about?: Partial<AboutInfo> | null;
  chosen?: StyleChoiceSummary | null;
  notice?: string;
  outputLang?: OutputLang;
}): WrittenBrief {
  const { state, view, about, chosen } = input;
  const lang: OutputLang = input.outputLang ?? state.outputLang ?? dominantLanguage(state.original);
  const w = getI18n(lang).writtenBrief;
  const tone = about?.tone ?? 'friendly';
  const hasRealName = Boolean(about?.name?.trim());
  const clientName = displayClientName(about, w.namePlaceholder);
  const projectNoun = w.projectNouns[state.projectType] ?? w.projectNouns.generic;
  const subjectBase = w.subjectPrefixes[state.projectType] ?? w.subjectPrefixes.generic;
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
  const opener = w.opener(tone, hasRealName, clientName, projectNoun);
  const leadItem: Item | undefined =
    scopeItems.find((i) => i.category === 'deliverable' && i.source !== 'client_answer') ??
    scopeItems.find((i) => i.category === 'feature' && i.source !== 'client_answer') ??
    scopeItems[0];

  const whatWhySentences = [opener];
  if (leadItem) {
    const cleanLead = stripLeadingGreeting(leadItem.claim);
    if (cleanLead) {
      whatWhySentences.push(w.leadCore(tone, cleanSentence(cleanLead, lang)));
    }
  }
  paragraphs.push(whatWhySentences.join(' '));

  // 2. Look and feel
  const refs = state.designReferences ?? [];
  if (chosen) {
    paragraphs.push(w.chosenStyleLine(chosen.name, chosen.platform, chosen.palette, chosen.fonts, refs));
  } else if (styleItems.length > 0 || refs.length > 0) {
    const notes = [
      ...styleItems.map((i) => cleanSentence(i.claim, lang)),
      ...(refs.length > 0 ? [w.attachedRefsLine(refs)] : []),
    ];
    paragraphs.push(w.styleNotesLine(notes));
  }

  // 3. Budget and timeline
  const budgetText = budgetItems.map((i) => i.claim.trim()).join('; ');
  const deadlineText = deadlineItems.map((i) => i.claim.trim()).join('; ');
  const deadlineIsOpen =
    view.missing.some((m) => m.decisionId === 'deadline') ||
    view.unclear.some((u) => u.decisionId === 'deadline');
  const budgetIsOpen =
    view.missing.some((m) => m.decisionId === 'budget') ||
    view.unclear.some((u) => u.decisionId === 'budget');

  if (budgetText && deadlineText) {
    paragraphs.push(w.budgetAndDeadline(formatBudgetStatement(budgetText, lang), cleanSentence(deadlineText, lang)));
  } else if (budgetText) {
    const formattedBudget = formatBudgetStatement(budgetText, lang);
    paragraphs.push(
      deadlineIsOpen ? w.budgetOnly(formattedBudget) : cleanSentence(formattedBudget, lang),
    );
  } else if (deadlineText) {
    paragraphs.push(
      budgetIsOpen ? w.deadlineOnly(cleanSentence(deadlineText, lang)) : cleanSentence(deadlineText, lang),
    );
  } else if (budgetIsOpen || deadlineIsOpen) {
    paragraphs.push(w.budgetDeadlineOpen(tone));
  }

  // 4. Scope and deliverables
  const remainingScope = scopeItems.filter((i) => i !== leadItem);
  if (remainingScope.length > 0 || doneItem) {
    const scopeParts = remainingScope.map((i) => cleanSentence(i.claim, lang));
    if (doneItem) {
      scopeParts.push(w.donePrefix(cleanSentence(doneItem.claim, lang)));
    }
    paragraphs.push(w.scopeIntro(tone, scopeParts.join(' ')));
  }

  const notice = input.notice ?? w.fallbackNotice;

  return assembleWrittenBrief(
    {
      subject,
      paragraphs,
      questions: collectFirstPersonOpenPoints(view, lang),
      contactLine: localizedContactLine(about, lang),
      signOff: `${w.thanksLine}\n${clientName}`,
    },
    about,
    'fallback',
    notice,
    lang,
  );
}
