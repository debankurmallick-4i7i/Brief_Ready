import type { AnalysisState, Brief, BriefSection, Decision, Item, MissingDecision, Question } from './types.js';
import { segment } from './segment.js';

const TYPE_NAMES: Record<string, string> = {
  website: 'Website',
  mobile_app: 'Mobile app',
  software_api: 'Software or API',
  design: 'Design',
  marketing: 'Marketing',
  generic: 'General project',
};
const TBC = 'To be confirmed';
const DETAIL_LABELS: Record<Item['category'], string> = {
  deliverable: 'Deliverable', feature: 'Feature', constraint: 'Constraint', deadline: 'Deadline',
  budget: 'Budget', responsibility: 'Responsibility', style: 'Requested look', other: 'Requirement',
};

/** Stage 7. A template builds the brief from verified items only. The AI writes nothing here. */
export function renderBrief(
  state: AnalysisState,
  confirmed: Item[],
  unclear: Item[],
  missing: MissingDecision[],
  questions: Question[],
  checklist: Decision[],
): Brief {
  const sections: BriefSection[] = [];
  const quoted = (i: Item) =>
    i.source === 'client_answer' ? 'client answer, entered by you' : i.quote ? `"${i.quote}"` : 'no direct quote';

  const details = confirmed.filter((item) => item.decisionId !== 'done');
  const main = details.find((item) => item.category === 'deliverable' && item.source !== 'client_answer')
    ?? details.find((item) => item.category === 'feature' && item.source !== 'client_answer');
  const originalLines = segment(state.original);
  const mainRequest = main?.claim ?? originalLines[0]?.text;
  const summary = new Set([`Project type: ${TYPE_NAMES[state.projectType] ?? 'General project'}`]);
  if (mainRequest) summary.add(`Main request: ${mainRequest}`);
  for (const item of details) {
    if (item === main || item.claim === mainRequest) continue;
    const label = checklist.find((decision) => decision.id === item.decisionId)?.label ?? DETAIL_LABELS[item.category];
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
    title: 'Project summary',
    lines: [...summary],
  });
  sections.push({ id: 'original', title: "Client's original request", lines: [state.original] });
  sections.push({
    id: 'confirmed',
    title: 'Confirmed requirements',
    lines: confirmed.length ? confirmed.map((i) => `${i.claim} (${quoted(i)})`) : [`None yet. ${TBC}.`],
  });
  sections.push({
    id: 'unclear',
    title: 'Unclear wording',
    lines: unclear.length
      ? unclear.map((i) => `${i.quote ? `"${i.quote}"` : i.claim}: ${i.question ?? 'needs a clearer answer'}`)
      : ['Nothing vague was found.'],
  });
  sections.push({
    id: 'missing',
    title: 'Decisions still missing',
    lines: missing.length ? missing.map((m) => m.label) : ['Every checklist decision is covered.'],
  });

  const deliverableIds = new Set(checklist.filter((d) => d.deliverable).map((d) => d.id));
  const checklistLines = [
    ...confirmed.filter((i) => i.category === 'deliverable' || i.category === 'feature').map((i) => `[ ] ${i.claim}`),
    ...missing.filter((m) => deliverableIds.has(m.decisionId)).map((m) => `[ ] ${m.label}: ${TBC}`),
  ];
  sections.push({
    id: 'checklist',
    title: 'Deliverables checklist',
    lines: checklistLines.length ? checklistLines : [`[ ] ${TBC}`],
  });

  const done = confirmed.find((i) => i.decisionId === 'done');
  sections.push({ id: 'done', title: 'Definition of done', lines: [done ? done.claim : TBC] });

  sections.push({
    id: 'questions',
    title: 'Questions for the client',
    lines: questions.length ? questions.map((q, n) => `${n + 1}. ${q.text}`) : ['No open questions.'],
  });

  const refs = state.designReferences ?? [];
  if (refs.length > 0) {
    sections.push({
      id: 'references',
      title: 'Visual references',
      lines: [
        ...refs.map((name) => `- ${name}`),
        'Reminder: attach these reference image files when sharing this brief.',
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
    selected.push({ ...summary, lines: summary.lines.filter((line) => line.trim()).map((line) =>
      /^\s*(?:[-*+]|\d+\.)\s/.test(line) ? line : `- ${line}`) });
  }
  if (style) selected.push(style);
  return briefToMarkdown({ sections: selected });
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
