import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { buildHighlightSegments } from '../shared/highlight.js';
import { analyze, applyAnswer, buildView } from '../shared/pipeline.js';
import { questionNumberInRound } from '../shared/prioritise.js';
import { mergeBriefSections, projectSummaryToMarkdown } from '../shared/render.js';
import { localQuestionOptions, normaliseQuestionOptions } from '../shared/questionIdeas.js';
import { QuestionsPanel } from '../src/components/QuestionsPanel.js';

it('associates suggestions with their own question, even in a reordered multilingual response', () => {
  const questions = ['बजट कितना है?', 'समय कितना है?'];
  const response = { questions: [
    { question: questions[1], options: ['दो हफ्ते', 'तीन महीने'] },
    { question: 'Different question', options: ['Unrelated A', 'Unrelated B'] },
  ] };
  expect(normaliseQuestionOptions(response, questions)).toEqual([response.questions[0]]);
  expect(localQuestionOptions(['How will we both know the work is finished and accepted?'])[0].options)
    .toContain('When I approve the design');
});

it('omits user details from the shareable brief', () => {
  const summary = projectSummaryToMarkdown([
    { id: 'summary', title: 'Project summary', lines: ['Main request: Website'] },
    { id: 'contact', title: 'User details', lines: ['Email: studio@example.com', 'Project: Exhibition'] },
    { id: 'questions', title: 'Questions', lines: ['Who will supply the text?'] },
  ]);
  expect(summary).not.toContain('## User details');
  expect(summary).not.toContain('Who will supply');
});

const EXAMPLE = 'Build a modern website for my business as soon as possible. I need customers to be able to contact me.';

it('copies project facts and the edited style without the review sections', async () => {
  const state = await analyze('Build a website for my bakery. Deadline: June 12.');
  const answered = applyAnswer(state, { decisionId: 'pages' }, 'Menu and ordering');
  const { sections } = buildView(answered).brief;
  const style = { id: 'style', title: 'Visual style chosen', lines: ['Style: Editorial'] };
  const exported = projectSummaryToMarkdown(mergeBriefSections([...sections, style], {
    style: ['Style: Editorial', 'Build as: Website', 'Colours: cream and brown'],
  }));
  expect(exported.match(/^## .+$/gm)).toEqual(['## Project summary', '## Visual style chosen']);
  expect(exported).toContain('- Main request: Build a website for my bakery');
  expect(exported).toContain('- Deadline: June 12');
  expect(exported).toContain('- Page count and names: Menu and ordering');
  expect(exported).toContain('Style: Editorial\nBuild as: Website\nColours: cream and brown');
  expect(projectSummaryToMarkdown(mergeBriefSections(sections, { summary: ['- Custom summary'] })))
    .toBe('## Project summary\n\n- Custom summary\n');
});

describe('overlapping highlights (OriginalPanel helper)', () => {
  it('keeps unclear phrases visible inside a confirmed sentence without altering text', async () => {
    const state = await analyze(EXAMPLE);
    const segments = buildHighlightSegments(state.original, state.items, null);

    expect(segments.map((s) => s.text).join('')).toBe(EXAMPLE);

    const modern = segments.find((s) => s.text === 'modern');
    expect(modern).toEqual({ text: 'modern', confirmed: true, unclear: true, active: false });

    const asap = segments.find((s) => s.text === 'as soon as possible');
    expect(asap).toEqual({ text: 'as soon as possible', confirmed: true, unclear: true, active: false });

    const middle = segments.find((s) => s.text === ' website for my business ');
    expect(middle).toEqual({ text: ' website for my business ', confirmed: true, unclear: false, active: false });
  });

  it('activates only the clicked unclear phrase inside a confirmed sentence', async () => {
    const state = await analyze(EXAMPLE);
    const modernItem = state.items.find((i) => i.quote?.toLowerCase() === 'modern')!;
    const segments = buildHighlightSegments(state.original, state.items, modernItem.id);

    expect(segments.find((s) => s.text === 'modern')?.active).toBe(true);
    expect(segments.find((s) => s.text === 'as soon as possible')?.active).toBe(false);
    expect(segments.find((s) => s.text === ' website for my business ')?.active).toBe(false);
  });
});

describe('preserving manual brief edits across answers', () => {
  it('keeps edited sections and updates unedited sections when an answer is applied', async () => {
    const state = await analyze(EXAMPLE);
    const firstView = buildView(state);

    const manualEdits: Record<string, string[]> = {
      summary: ['Type: Website', 'Main request: Custom edited summary'],
    };

    const nextState = applyAnswer(state, { decisionId: 'pages' }, '5 pages');
    const nextView = buildView(nextState);
    const merged = mergeBriefSections(nextView.brief.sections, manualEdits);

    expect(merged.find((s) => s.id === 'summary')?.lines).toEqual([
      'Type: Website',
      'Main request: Custom edited summary',
    ]);
    expect(merged.find((s) => s.id === 'confirmed')?.lines.join('\n')).toContain('5 pages');
    expect(merged.find((s) => s.id === 'missing')?.lines).not.toEqual(
      firstView.brief.sections.find((s) => s.id === 'missing')?.lines,
    );

    // Resetting the edited section restores the freshly generated summary
    const resetMerged = mergeBriefSections(nextView.brief.sections, {});
    expect(resetMerged.find((s) => s.id === 'summary')).toEqual(
      nextView.brief.sections.find((s) => s.id === 'summary'),
    );
  });
});

describe('QuestionsPanel question matching by id (not object identity)', () => {
  it('displays Question 1 of 2 and Q1 when questions are cloned objects with matching ids', async () => {
    const state = await analyze(EXAMPLE);
    const round = buildView(state).questions;
    const secondViewQuestions = buildView({ ...state }).questions;
    expect(round.length).toBe(2);
    expect(secondViewQuestions[0]).not.toBe(round[0]);

    expect(questionNumberInRound(secondViewQuestions[0], round)).toBe(1);
    expect(questionNumberInRound(secondViewQuestions[1], round)).toBe(2);

    const html = renderToStaticMarkup(
      createElement(QuestionsPanel, {
        questionRound: round,
        questions: secondViewQuestions,
        canUndo: false,
        onUndo: () => {},
        onAnswerItem: () => {},
        onAnswerDecision: () => {},
        optionsFor: () => [],
        onFinish: () => {},
      }),
    );
    expect(html).toContain('Question 1 of 2');
    expect(html).toContain('>Q1<');
    expect(html).not.toContain('Question 0 of');
    expect(html).not.toContain('>Q0<');
  });
});
