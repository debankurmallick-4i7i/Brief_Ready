import { describe, expect, it } from 'vitest';
import { buildHighlightSegments } from '../shared/highlight.js';
import { analyze, applyAnswer, buildView } from '../shared/pipeline.js';
import { mergeBriefSections } from '../shared/render.js';

const EXAMPLE = 'Build a modern website for my business as soon as possible. I need customers to be able to contact me.';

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
