import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { buildExportMarkdown, slugifyFilename } from '../shared/exportBrief.js';
import { BriefEditor } from '../src/components/BriefEditor.js';

describe('Markdown and print-ready PDF export', () => {
  it('builds valid Markdown preserving Bengali, Hindi, and Rupee characters cleanly', () => {
    const md = buildExportMarkdown({
      writtenBriefText: 'Subject: বেকারি ওয়েবসাইট — Bakery Brief\n\nহ্যালো, আমি প্রিয়া। बजट ₹25,000 है।',
      sections: [
        { id: 'summary', title: 'প্রজেক্টের সারসংক্ষেপ', lines: ['প্রজেক্টের ধরন: ওয়েবসাইট', '- বাজেট: ₹25,000'] },
        { id: 'original', title: 'Original request', lines: ['Should be excluded from concise summary'] },
      ],
      includeRealityCheck: false,
      realityCheckAppendix: 'Planning reality check (Estimate, not a requirement)\nEstimated effort: 12–28 hrs',
    });

    expect(md.filename).toBe('briefready-bakery-brief.md');
    expect(md.content).toContain('# বেকারি ওয়েবসাইট — Bakery Brief');
    expect(md.content).toContain('হ্যালো, আমি প্রিয়া। बजट ₹25,000 है।');
    expect(md.content).toContain('### প্রজেক্টের সারসংক্ষেপ');
    expect(md.content).toContain('- প্রজেক্টের ধরন: ওয়েবসাইট');
    // Reality check estimates MUST NOT be included when unticked
    expect(md.content).not.toContain('Planning Reality Check');
    expect(md.content).not.toContain('Estimated effort');
  });

  it('includes clearly labelled reality-check estimates only when ticked', () => {
    const md = buildExportMarkdown({
      writtenBriefText: 'Subject: Clinic App\n\nNeed a clinic booking app.',
      sections: [{ id: 'summary', title: 'Project summary', lines: ['Project type: Mobile app'] }],
      includeRealityCheck: true,
      realityCheckAppendix: 'Estimated effort: 30–62 hrs (Estimate, not a requirement)',
    });

    expect(md.content).toContain('## Planning Reality Check (Estimate, not a requirement)');
    expect(md.content).toContain('Estimated effort: 30–62 hrs (Estimate, not a requirement)');
  });

  it('renders Download .md, Print / PDF buttons, and the print-only multilingual brief view safely', () => {
    expect(slugifyFilename('   ')).toBe('briefready-project-brief.md');

    const baseProps = {
      writtenBrief: { subject: 'बेकरि ब्रीफ', body: 'नमस्ते, আমাকে কেক অর্ডার সাইট দরকার।', source: 'fallback' as const },
      writtenBriefText: 'Subject: बेकरि ब्रीफ\n\nनमस्ते, আমাকে কেক অর্ডার সাইট দরকার।',
      writtenBriefBusy: false,
      writtenBriefEdited: false,
      unresolvedQuestionCount: 0,
      onChangeWrittenBrief: () => {},
      onRegenerate: () => {},
      sections: [{ id: 'summary', title: 'Project summary', lines: ['Project type: Website'] }],
      editedIds: new Set<string>(),
      staleEditedIds: new Set<string>(),
      designReferenceImages: [],
      chosen: null,
      onEditSection: () => {},
      onResetSection: () => {},
      onKeepManualEdit: () => {},
      realityCheckAppendix: 'Estimated effort: 10–23 hrs (Estimate, not a requirement)',
    };

    const htmlNoEstimate = renderToStaticMarkup(
      createElement(BriefEditor, { ...baseProps, includeRealityCheck: false }),
    );
    expect(htmlNoEstimate).toContain('Download .md');
    expect(htmlNoEstimate).toContain('Print / PDF');
    expect(htmlNoEstimate).toContain('print-only-brief');
    expect(htmlNoEstimate).toContain('नमस्ते, আমাকে কেক অর্ডার সাইট দরকার।');
    expect(htmlNoEstimate).not.toContain('Estimate, not a requirement');

    const htmlWithEstimate = renderToStaticMarkup(
      createElement(BriefEditor, { ...baseProps, includeRealityCheck: true }),
    );
    expect(htmlWithEstimate).toContain('Planning Reality Check (Estimate, not a requirement)');
    expect(htmlWithEstimate).toContain('Estimated effort: 10–23 hrs');
  });
});
