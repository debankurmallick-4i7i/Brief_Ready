import type { AnalysisState, Brief, BriefSection, Decision, Item, MissingDecision, Question } from './types.js';

const TYPE_NAMES: Record<string, string> = {
  website: 'Website', mobile_app: 'Mobile app', software_api: 'Software or API',
  design: 'Design', marketing: 'Marketing', generic: 'General project',
};
const TBC = 'To be confirmed';

/** Stage 7. A template builds the brief from verified items only. The AI writes nothing here. */
export function renderBrief(
  state: AnalysisState,
  confirmed: Item[], unclear: Item[], missing: MissingDecision[], questions: Question[], checklist: Decision[],
): Brief {
  const sections: BriefSection[] = [];
  const quoted = (i: Item) => (i.source === 'client_answer' ? 'client answer, entered by you' : i.quote ? `"${i.quote}"` : 'no direct quote');

  sections.push({ id: 'summary', title: 'Project summary', lines: [
    `Type: ${TYPE_NAMES[state.projectType] ?? 'General project'}`,
    confirmed[0] ? `Main request: ${confirmed[0].claim}` : `Main request: ${TBC}`,
  ]});
  sections.push({ id: 'original', title: "Client's original request", lines: [state.original] });
  sections.push({ id: 'confirmed', title: 'Confirmed requirements',
    lines: confirmed.length ? confirmed.map((i) => `${i.claim} (${quoted(i)})`) : [`None yet. ${TBC}.`] });
  sections.push({ id: 'unclear', title: 'Unclear wording',
    lines: unclear.length ? unclear.map((i) => `${i.quote ? `"${i.quote}"` : i.claim}: ${i.question ?? 'needs a clearer answer'}`) : ['Nothing vague was found.'] });
  sections.push({ id: 'missing', title: 'Decisions still missing',
    lines: missing.length ? missing.map((m) => m.label) : ['Every checklist decision is covered.'] });

  const deliverableIds = new Set(checklist.filter((d) => d.deliverable).map((d) => d.id));
  const checklistLines = [
    ...confirmed.filter((i) => i.category === 'deliverable' || i.category === 'feature').map((i) => `[ ] ${i.claim}`),
    ...missing.filter((m) => deliverableIds.has(m.decisionId)).map((m) => `[ ] ${m.label}: ${TBC}`),
  ];
  sections.push({ id: 'checklist', title: 'Deliverables checklist',
    lines: checklistLines.length ? checklistLines : [`[ ] ${TBC}`] });

  const done = confirmed.find((i) => i.decisionId === 'done');
  sections.push({ id: 'done', title: 'Definition of done', lines: [done ? done.claim : TBC] });

  sections.push({ id: 'questions', title: 'Questions for the client',
    lines: questions.length ? questions.map((q, n) => `${n + 1}. ${q.text}${q.tier === 'ask_first' ? '' : ' (can wait)'}`) : ['No open questions.'] });

  return { sections };
}

export function briefToMarkdown(brief: Brief): string {
  return brief.sections.map((s) => `## ${s.title}\n\n${s.lines.join('\n')}`).join('\n\n') + '\n';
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
