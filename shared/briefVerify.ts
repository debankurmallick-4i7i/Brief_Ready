import type { AboutInfo } from './about.js';
import type { View } from './types.js';
import type { StyleChoiceSummary, WrittenBriefDraft } from './writtenBrief.js';

export interface BriefVerifyContext {
  original: string;
  view: View;
  about?: Partial<AboutInfo> | null;
  chosen?: StyleChoiceSummary | null;
  designReferences?: string[];
}

export type BriefVerifyResult = { ok: true } | { ok: false; reason: string };

const MONTH_RE =
  /(?:\b(?:January|February|March|April|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\b|(?:by|before|in|on|until|from|since|around)\s+May\b)/gi;

const WEEKDAY_RE = /\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/gi;

const SAFE_ADDRESSEES = new Set([
  'developer',
  'team',
  'there',
  'friend',
  'partner',
  'sir',
  'madam',
  'all',
  'everyone',
]);

const SAFE_SIGN_OFF_WORDS = new Set([
  'best',
  'regards',
  'warm',
  'warmly',
  'kind',
  'sincerely',
  'thanks',
  'thank',
  'you',
  'cheers',
  'yours',
  'truly',
  'faithfully',
  'your',
  'name',
]);

function normalizeDigits(token: string): string {
  // Convert Bengali/Devanagari digits to ASCII and strip grouping commas.
  return token
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/[०-९]/g, (d) => String('०१२३४५৬৭৮৯'.indexOf(d)))
    .replace(/,/g, '');
}

function buildAllowedCorpus(ctx: BriefVerifyContext): string {
  const parts: string[] = [
    ctx.original,
    ctx.about?.name ?? '',
    ctx.about?.email ?? '',
    ctx.about?.phone ?? '',
    ctx.chosen?.name ?? '',
    ctx.chosen?.fonts ?? '',
    ...(ctx.chosen?.palette ?? []),
    ...(ctx.designReferences ?? []),
    ...ctx.view.confirmed.flatMap((i) => [i.claim, i.quote ?? '']),
    ...ctx.view.unclear.flatMap((i) => [i.claim, i.quote ?? '', i.question ?? '']),
    ...ctx.view.missing.flatMap((m) => [m.label, m.question]),
    ...ctx.view.questions.map((q) => q.text),
  ];
  return parts.join('\n');
}

function extractNumericTokens(text: string): string[] {
  // Ignore hex colour codes like #fff8f0 and #7c2d12.
  const withoutHex = text.replace(/#[0-9a-f]{3,8}\b/gi, ' ');
  const matches = withoutHex.match(/(?<![A-Za-z_])[\d০-৯०-९]+(?:[.,][\d০-৯०-९]+)*/g) ?? [];
  return matches.map((m) => normalizeDigits(m));
}

/**
 * Post-check on AI-generated written briefs: rejects outputs that introduce
 * emails, phone/numeric values, dates/months/weekdays, or person names not
 * present in the client's request or the About You form.
 */
export function verifyWrittenBriefDraft(
  draft: WrittenBriefDraft,
  ctx: BriefVerifyContext,
): BriefVerifyResult {
  const corpus = buildAllowedCorpus(ctx);
  const corpusLower = corpus.toLowerCase();
  const corpusDigits = new Set(extractNumericTokens(corpus));
  const corpusCompactDigits = normalizeDigits(corpus).replace(/\D/g, '');

  const fullText = [
    draft.subject,
    ...draft.paragraphs,
    ...draft.questions,
    draft.contactLine,
    draft.signOff,
  ].join('\n');

  // 1. No invented email addresses.
  const emails = fullText.match(/\b[\w.+-]+@[\w-]+\.[\w.-]{2,}\b/gi) ?? [];
  const allowedEmail = ctx.about?.email?.trim().toLowerCase() ?? '';
  for (const email of emails) {
    const low = email.toLowerCase();
    if (low !== allowedEmail && !corpusLower.includes(low)) {
      return { ok: false, reason: `invented email (${email})` };
    }
  }

  // 2. No invented numbers, budgets, or phone numbers.
  for (const num of extractNumericTokens(fullText)) {
    if (corpusDigits.has(num)) continue;
    const digitsOnly = num.replace(/\D/g, '');
    if (digitsOnly && corpusCompactDigits.includes(digitsOnly)) continue;
    return { ok: false, reason: `invented number (${num})` };
  }

  // 3. No invented months or weekdays.
  for (const month of fullText.match(MONTH_RE) ?? []) {
    const clean = month.replace(/^(?:by|before|in|on|until|from|since|around)\s+/i, '').trim();
    if (!new RegExp(`\\b${clean}\\b`, 'i').test(corpus)) {
      return { ok: false, reason: `invented date/month (${clean})` };
    }
  }
  for (const day of fullText.match(WEEKDAY_RE) ?? []) {
    if (!new RegExp(`\\b${day}\\b`, 'i').test(corpus)) {
      return { ok: false, reason: `invented weekday (${day})` };
    }
  }

  // 4. No invented person/addressee names in greetings, self-intros, or sign-off.
  const clientName = ctx.about?.name?.trim() ?? '';
  const introNameMatches = [
    ...fullText.matchAll(/\b(?:I'm|I am|my name is)\s+([A-Z][a-z]{1,24}(?:\s+[A-Z][a-z]{1,24})?)\b/g),
  ];
  for (const m of introNameMatches) {
    const candidate = m[1].trim();
    if (!corpusLower.includes(candidate.toLowerCase())) {
      return { ok: false, reason: `invented client name (${candidate})` };
    }
  }

  const greetingMatches = [
    ...fullText.matchAll(/^(?:Hi|Hello|Dear)\s+([A-Z][a-z]{1,24})\b/gm),
  ];
  for (const m of greetingMatches) {
    const addressee = m[1].trim();
    if (!SAFE_ADDRESSEES.has(addressee.toLowerCase()) && !corpusLower.includes(addressee.toLowerCase())) {
      return { ok: false, reason: `invented addressee name (${addressee})` };
    }
  }

  if (!clientName) {
    const cleanSignOff = draft.signOff.replace(/\[Your name\]/gi, '').trim();
    const signOffWords = cleanSignOff.match(/\b[A-Z][a-z]{1,24}\b/g) ?? [];
    for (const word of signOffWords) {
      if (!SAFE_SIGN_OFF_WORDS.has(word.toLowerCase()) && !corpusLower.includes(word.toLowerCase())) {
        return { ok: false, reason: `invented sign-off name (${word})` };
      }
    }
  }

  return { ok: true };
}
