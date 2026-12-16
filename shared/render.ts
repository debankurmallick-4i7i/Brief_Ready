import { getI18n, type OutputLang } from './i18n.js';
import type { AnalysisState, Brief, BriefSection, Decision, Item, MissingDecision, Question } from './types.js';
import { segment } from './segment.js';

/** Stage 7. A template builds the brief from verified items only. The AI writes nothing here. */
export function renderBrief(
  state: AnalysisState,
  confirmed: Item[],
  unclear: Item[],
  missing: MissingDecision[],
  questions: Question[],
  checklist: Decision[],
  lang: OutputLang = 'en',
): Brief {
  const { render: msg } = getI18n(lang);
  const sections: BriefSection[] = [];
  const quoted = (i: Item) =>
    i.source === 'client_answer' ? msg.clientAnswerLabel : i.quote ? `"${i.quote}"` : msg.noDirectQuote;

  const details = confirmed.filter((item) => item.decisionId !== 'done');
  const main =
    details.find((item) => item.category === 'deliverable' && item.source !== 'client_answer') ??
    details.find((item) => item.category === 'feature' && item.source !== 'client_answer');
  const originalLines = segment(state.original);
  const mainRequest = main?.claim ?? originalLines[0]?.text;
  const summary = new Set([
    `${msg.projectTypeLabel}: ${msg.projectTypeNames[state.projectType] ?? msg.projectTypeNames.generic}`,
  ]);
  if (mainRequest) summary.add(`${msg.mainRequestLabel}: ${mainRequest}`);
  for (const item of details) {
    if (item === main || item.claim === mainRequest) continue;
    const label = checklist.find((decision) => decision.id === item.decisionId)?.label ?? msg.detailLabels[item.category];
    summary.add(item.claim.toLowerCase().startsWith(label.toLowerCase() + ':') ? item.claim : `${label}: ${item.claim}`);
  }
  // Rules-only analysis can leave an explicitly labelled date outside the confirmed items.
  if (!details.some((item) => item.category === 'deadline' || item.decisionId === 'deadline')) {
    for (const { text } of originalLines) {
      if (/^(?:deadline|launch date|due date)\s*:\s*\S/i.test(text) && ![...summary].some((line) => line.includes(text))) {
        summary.add(text);
      }
    }
  }
  sections.push({
    id: 'summary',
    title: msg.sections.summary,
    lines: [...summary],
  });
  sections.push({ id: 'original', title: msg.sections.original, lines: [state.original] });
  sections.push({
    id: 'confirmed',
    title: msg.sections.confirmed,
    lines: confirmed.length ? confirmed.map((i) => `${i.claim} (${quoted(i)})`) : [msg.noneYet],
  });
  sections.push({
    id: 'unclear',
    title: msg.sections.unclear,
    lines: unclear.length
      ? unclear.map((i) => `${i.quote ? `"${i.quote}"` : i.claim}: ${i.question ?? msg.needsClearerAnswer}`)
      : [msg.nothingVague],
  });
  sections.push({
    id: 'missing',
    title: msg.sections.missing,
    lines: missing.length ? missing.map((m) => m.label) : [msg.everyDecisionCovered],
  });

  const deliverableIds = new Set(checklist.filter((d) => d.deliverable).map((d) => d.id));
  const checklistLines = [
    ...confirmed.filter((i) => i.category === 'deliverable' || i.category === 'feature').map((i) => `[ ] ${i.claim}`),
    ...missing.filter((m) => deliverableIds.has(m.decisionId)).map((m) => `[ ] ${m.label}: ${msg.tbc}`),
  ];
  sections.push({
    id: 'checklist',
    title: msg.sections.checklist,
    lines: checklistLines.length ? checklistLines : [`[ ] ${msg.tbc}`],
  });

  const done = confirmed.find((i) => i.decisionId === 'done');
  sections.push({ id: 'done', title: msg.sections.done, lines: [done ? done.claim : msg.tbc] });

  sections.push({
    id: 'questions',
    title: msg.sections.questions,
    lines: questions.length ? questions.map((q, n) => `${n + 1}. ${q.text}`) : [msg.noOpenQuestions],
  });

  const refs = state.designReferences ?? [];
  if (refs.length > 0) {
    sections.push({
      id: 'references',
      title: msg.sections.references,
      lines: [
        ...refs.map((name) => `- ${name}`),
        msg.refReminder,
      ],
    });
  }

  return { sections };
}

export function briefToMarkdown(brief: Brief): string {
  return brief.sections.map((s) => `## ${s.title}\n\n${s.lines.join('\n')}`).join('\n\n') + '\n';
}

export function projectSummaryToMarkdown(sections: BriefSection[]): string {
  const summary = sections.find((section) => section.id === 'summary');
  const style = sections.find((section) => section.id === 'style');
  const selected: BriefSection[] = [];
  if (summary) {
    selected.push({
      ...summary,
      lines: summary.lines
        .filter((line) => line.trim())
        .map((line) => (/^\s*(?:[-*+]|\d+\.)\s/.test(line) ? line : `- ${line}`)),
    });
  }
  if (style) selected.push(style);
  return briefToMarkdown({ sections: selected });
}

export type StructuredLineBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'bullet'; text: string }
  | { kind: 'numbered'; index: string; text: string }
  | { kind: 'text'; text: string };

/** Parse raw or markdown-prefixed lines into clean display blocks with no visible # or - symbols. */
export function parseStructuredLines(lines: readonly string[]): StructuredLineBlock[] {
  const out: StructuredLineBlock[] = [];
  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const headingMatch = trimmed.match(/^#{1,6}\s+(.+)$/);
    if (headingMatch) {
      out.push({ kind: 'heading', text: headingMatch[1].trim() });
      continue;
    }
    const bulletMatch = trimmed.match(/^(?:[-*+•]|\[\s?\])\s+(.+)$/);
    if (bulletMatch) {
      out.push({ kind: 'bullet', text: bulletMatch[1].trim() });
      continue;
    }
    const numMatch = trimmed.match(/^(\d+)\.\s+(.+)$/);
    if (numMatch) {
      out.push({ kind: 'numbered', index: numMatch[1], text: numMatch[2].trim() });
      continue;
    }
    out.push({ kind: 'text', text: trimmed });
  }
  return out;
}

/** Convert markdown headings/bullets/emphasis into clean plain text suitable for Gmail and WhatsApp. */
export function stripMarkdownForPlainText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => {
      const heading = line.match(/^\s*#{1,6}\s+(.+)$/);
      if (heading) return heading[1].trim();
      if (/^\s*(?:---|___|\*\*\*)\s*$/.test(line)) return '';
      const bullet = line.match(/^\s*(?:[-*+]\s+|\[\s?\]\s+)(.+)$/);
      if (bullet) return `• ${bullet[1].trim()}`;
      return line;
    })
    .join('\n')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/__([^_\n]+)__/g, '$1')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Clean plain-text summary for Gmail and WhatsApp without markdown # or - syntax. */
export function projectSummaryToPlainText(sections: BriefSection[]): string {
  const summary = sections.find((section) => section.id === 'summary');
  const style = sections.find((section) => section.id === 'style');
  const blocks: string[] = [];
  if (summary) {
    const items = parseStructuredLines(summary.lines).map((b) =>
      b.kind === 'heading' ? b.text : b.kind === 'numbered' ? `${b.index}. ${b.text}` : `• ${b.text}`,
    );
    if (items.length) blocks.push(`${summary.title}\n${items.join('\n')}`);
  }
  if (style) {
    const items = parseStructuredLines(style.lines).map((b) =>
      b.kind === 'heading' ? b.text : b.kind === 'numbered' ? `${b.index}. ${b.text}` : `• ${b.text}`,
    );
    if (items.length) blocks.push(`${style.title}\n${items.join('\n')}`);
  }
  return blocks.join('\n\n');
}

/** Keep user-edited sections when the brief is regenerated after answering questions. */
export function mergeBriefSections(
  generated: BriefSection[],
  manualEdits: Record<string, string[]>,
): BriefSection[] {
  return generated.map((section) =>
    Object.prototype.hasOwnProperty.call(manualEdits, section.id)
      ? { ...section, lines: manualEdits[section.id] }
      : section,
  );
}

/** Return IDs of edited sections whose underlying generated text changed after new answers arrived. */
export function findChangedEditedSections(
  prevGenerated: BriefSection[],
  nextGenerated: BriefSection[],
  editedIds: ReadonlySet<string>,
): string[] {
  const prevById = new Map(prevGenerated.map((s) => [s.id, s.lines.join('\n')]));
  const changed: string[] = [];
  for (const s of nextGenerated) {
    if (!editedIds.has(s.id)) continue;
    const prevText = prevById.get(s.id);
    if (prevText !== undefined && prevText !== s.lines.join('\n')) {
      changed.push(s.id);
    }
  }
  return changed;
}
