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

function formatSignOff(rawSignOff: string, about?: Partial<AboutInfo> | null): string {
  const clientName = displayClientName(about);
  const hasRealName = Boolean(about?.name?.trim());
  const trimmed = rawSignOff.trim();
  if (!trimmed) {
    return `Thanks,\n${clientName}`;
  }

  // If the model put "Thanks, Priya" on one line, split onto two lines.
  const oneLine = trimmed.replace(/\s*\r?\n\s*/g, '\n');
  if (oneLine.includes('\n')) {
    const [closingLine, ...rest] = oneLine.split('\n');
    const nameLine = rest.join(' ').trim();
    if (!hasRealName && !nameLine.includes(clientName)) {
      return `Thanks,\n${clientName}`;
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
      return `Thanks,\n${clientName}`;
    }
    if (hasRealName && !maybeName.toLowerCase().includes(clientName.toLowerCase())) {
      return `${closing}\n${clientName}`;
    }
    return `${closing}\n${maybeName}`;
  }

  return `Thanks,\n${clientName}`;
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
  const paragraphs = draft.paragraphs
    .map((p) => p.trim())
    .filter(Boolean);

  const openPoints = draft.questions
    .map((q) => q.trim())
    .filter(Boolean)
    .slice(0, MAX_OPEN_POINTS);

  const parts: string[] = [...paragraphs];

  if (openPoints.length > 0) {
    parts.push(`Things I haven't decided yet:\n${openPoints.map((p, i) => `${i + 1}. ${p}`).join('\n')}`);
  }

  const rawContact = draft.contactLine.trim();
  const safeContact =
    !rawContact || hasInventedContactDetail(rawContact, about)
      ? formatContactLine(about)
      : rawContact;
  parts.push(safeContact);

  parts.push(formatSignOff(draft.signOff, about));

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

const DECISION_STATEMENTS: Record<string, string> = {
  deadline: "I haven't fixed the exact target date yet and would like to agree on a realistic schedule together.",
  done: "I haven't defined the exact acceptance criteria for when the work will be considered finished yet.",
  budget: "I haven't set a specific budget range yet and would appreciate your pricing guidance.",
  content_owner: "I haven't finalised who will write and provide the text, images, and logo yet.",
  pages: "I'm not sure how many pages I need or what should go on each, and would welcome your advice.",
  contact_method: "I haven't decided yet how customers should contact me on the site (form, phone, WhatsApp, or email).",
  ordering_method: "I haven't decided yet how customers should place or pay for orders (phone, WhatsApp, form, or online payment).",
  style: "I don't have visual style examples picked out yet and would welcome your suggestions.",
  domain_hosting: "I haven't sorted out a domain or hosting yet and may need advice on setting them up.",
  platforms: "I haven't decided yet whether to build for Android, iPhone, or both.",
  screens: "I haven't mapped out all the screens and user flows yet and would welcome your advice.",
  accounts: "I haven't decided yet whether users need login accounts or how they should sign in.",
  inputs_outputs: "I haven't finalised the exact input and output formats yet.",
  integrations: "I haven't finalised which external tools or services this needs to connect with yet.",
  deploy: "I haven't decided yet where this should be hosted or who will maintain it afterwards.",
  formats: "I haven't finalised the exact file formats and dimensions needed yet.",
  brand_assets: "I haven't confirmed which brand assets (logo, colours, or fonts) are ready to share yet.",
  revisions: "I haven't discussed how many revision rounds we should plan for yet.",
  channels: "I haven't decided yet which marketing channels this should run on.",
  audience: "I haven't narrowed down the exact target audience yet.",
  kpi: "I haven't set a concrete numerical goal for measuring success yet.",
  platform: "I haven't decided yet whether this should live on web, mobile, print, or another format.",
};

function unclearToStatement(item: Item): string {
  const quote = item.quote?.trim();
  const id = item.decisionId;

  if (id === 'deadline') {
    return quote
      ? `I haven't fixed the exact deadline yet; I only noted "${quote}".`
      : DECISION_STATEMENTS.deadline;
  }
  if (id === 'budget') {
    return quote
      ? `I haven't set a fixed budget number yet (just "${quote}") and would appreciate an estimate.`
      : DECISION_STATEMENTS.budget;
  }
  if (id === 'style') {
    return quote
      ? `I'm not sure yet which visual direction fits the "${quote}" look I mentioned, and would welcome your advice.`
      : DECISION_STATEMENTS.style;
  }
  if (id && DECISION_STATEMENTS[id]) {
    return quote
      ? `${DECISION_STATEMENTS[id].replace(/\.$/, '')} (currently noted as "${quote}").`
      : DECISION_STATEMENTS[id];
  }
  if (quote) {
    return `I'm not sure yet what "${quote}" should cover and would welcome your advice.`;
  }
  return `I'm not sure yet about "${item.claim}" and would welcome your advice.`;
}

function collectFirstPersonOpenPoints(view: View): string[] {
  const weightByItemId = new Map(
    view.questions
      .filter((q) => q.targetItemId)
      .map((q) => [q.targetItemId as string, q.weight]),
  );

  type CandidatePoint = { key: string; decisionId?: string; weight: number; order: number; text: string };
  const candidates: CandidatePoint[] = [];
  let seq = 0;

  for (const u of view.unclear) {
    const text = unclearToStatement(u);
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
      DECISION_STATEMENTS[m.decisionId] ??
      `I haven't finalised ${m.label.toLowerCase()} yet and would welcome your advice.`;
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
        : `Specifically, I am looking for: ${cleanSentence(leadItem.claim)}`,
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
      questions: collectFirstPersonOpenPoints(view),
      contactLine: formatContactLine(about),
      signOff: `Thanks,\n${clientName}`,
    },
    about,
    'fallback',
    notice,
  );
}
