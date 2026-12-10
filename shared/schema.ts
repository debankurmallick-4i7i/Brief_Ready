import { z } from 'zod';

const category = z.enum([
  'deliverable', 'feature', 'constraint', 'deadline', 'budget', 'responsibility', 'style', 'other',
]);

export const rawItemSchema = z.object({
  kind: z.enum(['confirmed', 'unclear']),
  category,
  quote: z.string().min(1).max(300),
  claim: z.string().min(1).max(300),
  question: z.string().max(300).nullish().transform((v) => v ?? undefined),
});

export const proposalSchema = z.object({
  projectType: z.enum(['website', 'mobile_app', 'software_api', 'design', 'marketing', 'generic']),
  confidence: z.number().min(0).max(1),
  items: z.array(rawItemSchema).max(40),
});
