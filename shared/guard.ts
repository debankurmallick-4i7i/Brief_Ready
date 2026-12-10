export const MAX_CHARS = 4000;

export const PERSONAL_DATA_WARNING =
  'This request looks like it contains an email address or phone number. Remove personal details if you can.';

export function hasPersonalData(text: string): boolean {
  return /[\w.+-]+@[\w-]+\.[\w.-]+/.test(text) || /(\+?\d[\d\s-]{8,}\d)/.test(text);
}

export interface Guarded { text: string; warnings: string[] }

/** Stage 0. Cap length, strip control characters, warn about personal data. */
export function guard(input: string): Guarded {
  const warnings: string[] = [];
  let text = input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (text.length > MAX_CHARS) {
    text = text.slice(0, MAX_CHARS);
    warnings.push(`The request was longer than ${MAX_CHARS} characters, so only the first ${MAX_CHARS} were analysed.`);
  }
  if (hasPersonalData(text)) {
    warnings.push(PERSONAL_DATA_WARNING);
  }
  return { text, warnings };
}
