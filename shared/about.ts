export type ContactMethod = 'email' | 'phone' | 'either';
export type ToneChoice = 'friendly' | 'formal';

export interface AboutInfo {
  name: string;
  email: string;
  contactMethod: ContactMethod;
  phone: string;
  tone: ToneChoice;
}

export const NAME_PLACEHOLDER = '[Your name]';

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

/** Detect preferred contact method and details already mentioned in the client's request. */
export function inferContactFromRequest(text: string): Partial<AboutInfo> {
  const emailMatch = text.match(/\b[\w.+-]+@[\w-]+\.[\w.-]{2,}\b/i);
  const phoneMatch = text.match(/(\+?\d[\d\s-]{8,}\d)/);

  const mentionsPhone = /\b(whatsapp|what's app|wa\.me|phone|call me|ring me|mobile|tel)\b/i.test(text) || Boolean(phoneMatch);
  const mentionsEmail = /\b(e-?mail|mail me)\b/i.test(text) || Boolean(emailMatch);

  let contactMethod: ContactMethod | undefined;
  if (mentionsPhone && mentionsEmail) {
    contactMethod = 'either';
  } else if (mentionsPhone) {
    contactMethod = 'phone';
  } else if (mentionsEmail) {
    contactMethod = 'email';
  }

  return {
    ...(contactMethod ? { contactMethod } : {}),
    ...(emailMatch ? { email: emailMatch[0] } : {}),
    ...(phoneMatch ? { phone: phoneMatch[1].trim() } : {}),
  };
}

export function createInitialAboutInfo(requestText = ''): AboutInfo {
  const inferred = inferContactFromRequest(requestText);
  return {
    name: '',
    email: inferred.email ?? '',
    contactMethod: inferred.contactMethod ?? 'email',
    phone: inferred.phone ?? '',
    tone: 'friendly',
  };
}

export function displayClientName(about?: Partial<AboutInfo> | null, placeholder = NAME_PLACEHOLDER): string {
  const trimmed = about?.name?.trim();
  return trimmed ? trimmed : placeholder;
}

export function formatContactLine(about?: Partial<AboutInfo> | null): string {
  const method = about?.contactMethod ?? 'email';
  const email = about?.email?.trim();
  const phone = about?.phone?.trim();

  if (method === 'phone') {
    return phone
      ? `You can reach me by phone or WhatsApp at ${phone}.`
      : 'You can reach me by phone or WhatsApp.';
  }
  if (method === 'either') {
    if (email && phone) {
      return `You can reach me by email at ${email} or by phone / WhatsApp at ${phone}.`;
    }
    if (email) {
      return `You can reach me by email at ${email}, or by phone / WhatsApp.`;
    }
    if (phone) {
      return `You can reach me by phone or WhatsApp at ${phone}, or by email.`;
    }
    return 'You can reach me by email, phone, or WhatsApp.';
  }
  return email ? `You can reach me by email at ${email}.` : 'You can reach me by email.';
}
