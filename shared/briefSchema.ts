import { z } from 'zod';

export const aboutSchema = z.object({
  name: z.string().max(120),
  email: z.string().max(200),
  contactMethod: z.enum(['email', 'phone', 'either']),
  phone: z.string().max(60),
  tone: z.enum(['friendly', 'formal']),
});

export const chosenStyleSchema = z
  .object({
    name: z.string().min(1).max(80),
    platform: z.enum(['website', 'apk']),
    palette: z.array(z.string().max(24)).max(8),
    fonts: z.string().max(100).optional(),
  })
  .nullish();

export const analysisItemSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.enum(['confirmed', 'unclear']),
  category: z.enum([
    'deliverable',
    'feature',
    'constraint',
    'deadline',
    'budget',
    'responsibility',
    'style',
    'other',
  ]),
  claim: z.string().min(1).max(400),
  quote: z.string().max(400).nullable(),
  start: z.number().int().nullable(),
  end: z.number().int().nullable(),
  question: z.string().max(400).optional(),
  decisionId: z.string().max(60).optional(),
  source: z.enum(['ai', 'rules', 'fallback', 'client_answer']),
  demotedReason: z.string().max(200).optional(),
});

export const writeBriefRequestSchema = z.object({
  state: z.object({
    original: z.string().max(8000),
    projectType: z.enum(['website', 'mobile_app', 'software_api', 'design', 'marketing', 'generic']),
    outputLang: z.enum(['en', 'bn', 'hi']).optional(),
    mode: z.enum(['ai', 'fallback']),
    notice: z.string().max(400).optional(),
    warnings: z.array(z.string().max(400)).max(20),
    items: z.array(analysisItemSchema).max(60),
    designReferences: z.array(z.string().max(200)).max(10).optional(),
  }),
  about: aboutSchema,
  chosen: chosenStyleSchema,
});

export const writtenBriefDraftSchema = z.object({
  subject: z.string().min(1).max(200),
  paragraphs: z.array(z.string().min(1).max(2000)).min(1).max(8),
  questions: z.array(z.string().min(1).max(400)).max(20),
  contactLine: z.string().min(1).max(400),
  signOff: z.string().min(1).max(200),
});
