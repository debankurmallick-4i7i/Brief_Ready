import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { computeTiltDegrees } from '../src/lib/tileTilt.js';
import { BriefEditor } from '../src/components/BriefEditor.js';
import { ReviewPanel } from '../src/components/ReviewPanel.js';

describe('UI feel, tilt bounds, and empty-state guidance', () => {
  it('clamps clickable tile tilt to at most 4 degrees toward the cursor', () => {
    const rect = { left: 100, top: 100, width: 200, height: 100 };

    // Center -> 0 deg
    expect(computeTiltDegrees(200, 150, rect)).toEqual({ rx: 0, ry: 0 });

    // Top-right corner -> tilts upward (+rx) and right (+ry), max 4 deg
    expect(computeTiltDegrees(300, 100, rect)).toEqual({ rx: 4, ry: 4 });

    // Far outside bounds -> still strictly clamped at +-4 deg
    expect(computeTiltDegrees(999, 999, rect)).toEqual({ rx: -4, ry: 4 });
    expect(computeTiltDegrees(0, 0, rect)).toEqual({ rx: 4, ry: -4 });
  });

  it('shows clear next-step guidance on empty Review and Brief screens', () => {
    const reviewHtml = renderToStaticMarkup(
      createElement(ReviewPanel, {
        view: { confirmed: [], unclear: [], missing: [], questions: [], brief: { sections: [] } },
        activeId: null,
        canUndo: false,
        onUndo: () => {},
        onSelect: () => {},
        onAnswerItem: () => {},
        onAnswerDecision: () => {},
        onFinish: () => {},
      }),
    );
    expect(reviewHtml).toContain('Nothing to review yet');
    expect(reviewHtml).toContain('Go back to Request to add details');

    const briefHtml = renderToStaticMarkup(
      createElement(BriefEditor, {
        writtenBrief: null,
        writtenBriefText: '',
        writtenBriefBusy: false,
        writtenBriefEdited: false,
        unresolvedQuestionCount: 0,
        onChangeWrittenBrief: () => {},
        onRegenerate: () => {},
        sections: [],
        editedIds: new Set<string>(),
        staleEditedIds: new Set<string>(),
        designReferenceImages: [],
        chosen: null,
        onEditSection: () => {},
        onResetSection: () => {},
        onKeepManualEdit: () => {},
      }),
    );
    expect(briefHtml).toContain('No written brief drafted yet');
    expect(briefHtml).toContain('Regenerate');
  });
});
