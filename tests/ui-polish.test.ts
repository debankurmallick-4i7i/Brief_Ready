import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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

  it('keeps header and step bar compact on phones and hides duplicate step navigation once results open', () => {
    const appSrc = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    // Results hide top step bar below lg so only the Questions/Review/Brief tablist renders on phones.
    expect(appSrc).toContain("className={state ? 'mb-4 hidden w-full lg:block print:hidden'");
    // Intake renders a single-row 3-step strip on < sm rather than 2 rows of 6 buttons.
    expect(appSrc).toContain('<ol className="grid grid-cols-3 gap-1 sm:hidden">');
    // Compact single-row mobile labels in header
    expect(appSrc).toContain('<span className="sm:hidden">New</span>');
  });
});
