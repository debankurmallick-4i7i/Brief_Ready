import { parseStructuredLines } from './render.js';
import type { BriefSection } from './types.js';
import { parseWrittenBriefText } from './writtenBrief.js';

export interface ExportMarkdownInput {
  writtenBriefText: string;
  fallbackSubject?: string;
  sections: BriefSection[];
  includeRealityCheck: boolean;
  realityCheckAppendix?: string;
}

export function slugifyFilename(title: string): string {
  const ascii = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `briefready-${ascii || 'project-brief'}.md`;
}

/** Build a clean, standalone UTF-8 Markdown document (preserving Bengali, Hindi, and ₹ verbatim). */
export function buildExportMarkdown(input: ExportMarkdownInput): { filename: string; content: string } {
  const { subject, body } = parseWrittenBriefText(
    input.writtenBriefText,
    input.fallbackSubject?.trim() || 'Project brief',
  );

  const parts: string[] = [`# ${subject}`];
  if (body) {
    parts.push('', body);
  }

  if (input.includeRealityCheck && input.realityCheckAppendix?.trim()) {
    parts.push(
      '',
      '---',
      '',
      '## Planning Reality Check (Estimate, not a requirement)',
      '',
      input.realityCheckAppendix.trim(),
    );
  }

  const structuredSections = input.sections.filter((s) => s.id !== 'original');
  if (structuredSections.length > 0) {
    parts.push('', '---', '', '## Verified Scope & Evidence Summary');
    for (const sec of structuredSections) {
      parts.push('', `### ${sec.title}`, '');
      const blocks = parseStructuredLines(sec.lines);
      for (const b of blocks) {
        if (b.kind === 'heading') {
          parts.push(`#### ${b.text}`);
        } else if (b.kind === 'numbered') {
          parts.push(`${b.index}. ${b.text}`);
        } else {
          parts.push(`- ${b.text}`);
        }
      }
    }
  }

  parts.push('');
  return {
    filename: slugifyFilename(subject),
    content: parts.join('\n'),
  };
}
