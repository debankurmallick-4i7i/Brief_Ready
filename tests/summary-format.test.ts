import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  parseStructuredLines,
  projectSummaryToPlainText,
  stripMarkdownForPlainText,
} from '../shared/render.js';
import { BriefEditor } from '../src/components/BriefEditor.js';

describe('Structured summary formatting & clean plain-text Copy', () => {
  it('strips visible # and - markdown markers in parseStructuredLines', () => {
    const blocks = parseStructuredLines([
      '## Key deliverables',
      '- Home page with cake catalogue',
      '* WhatsApp order button',
      '[ ] Mobile responsive layout',
      '1. Confirm deadline',
      '2. Share logo file',
      'Plain paragraph note',
    ]);

    expect(blocks).toEqual([
      { kind: 'heading', text: 'Key deliverables' },
      { kind: 'bullet', text: 'Home page with cake catalogue' },
      { kind: 'bullet', text: 'WhatsApp order button' },
      { kind: 'bullet', text: 'Mobile responsive layout' },
      { kind: 'numbered', index: '1', text: 'Confirm deadline' },
      { kind: 'numbered', index: '2', text: 'Share logo file' },
      { kind: 'text', text: 'Plain paragraph note' },
    ]);
  });

  it('produces clean plain text without # or - markers for Copy, Gmail, and WhatsApp', () => {
    const plain = projectSummaryToPlainText([
      { id: 'summary', title: 'Project summary', lines: ['Project type: Website', '- Budget: ₹20,000'] },
      { id: 'style', title: 'Visual style chosen', lines: ['Style: Warm Editorial', 'Colours: #FAF7F2, #B45309'] },
    ]);

    expect(plain).not.toMatch(/^#/m);
    expect(plain).not.toMatch(/^- /m);
    expect(plain).toContain('Project summary\n• Project type: Website\n• Budget: ₹20,000');
    expect(plain).toContain('Visual style chosen\n• Style: Warm Editorial');

    const cleanedShare = stripMarkdownForPlainText(
      'Subject: Bakery site\n\n## Things I haven\'t decided yet\n- Delivery radius\n**Deadline:** ₹20,000 budget\n\n---\nPlanning reality check',
    );
    expect(cleanedShare).not.toContain('##');
    expect(cleanedShare).not.toContain('**');
    expect(cleanedShare).not.toContain('---');
    expect(cleanedShare).toContain('• Delivery radius');
  });

  it('keeps Written brief open as main view and Structured summary collapsed underneath with proper headings & bullets', () => {
    const html = renderToStaticMarkup(
      createElement(BriefEditor, {
        writtenBrief: { subject: 'Bakery site', body: 'Hi, I want a bakery website.', source: 'fallback' },
        writtenBriefText: 'Subject: Bakery site\n\nHi, I want a bakery website.',
        writtenBriefBusy: false,
        writtenBriefEdited: false,
        unresolvedQuestionCount: 1,
        onChangeWrittenBrief: () => {},
        onRegenerate: () => {},
        sections: [
          { id: 'summary', title: 'Project summary', lines: ['## Scope', '- Cake ordering site', 'Budget: ₹20,000'] },
          { id: 'confirmed', title: 'Confirmed', lines: ['Website for bakery'] },
          { id: 'checklist', title: 'Checklist', lines: ['[ ] Ordering system'] },
          { id: 'references', title: 'References', lines: ['- mockup.png'] },
        ],
        editedIds: new Set<string>(),
        staleEditedIds: new Set<string>(),
        designReferenceImages: [],
        chosen: null,
        onEditSection: () => {},
        onResetSection: () => {},
        onKeepManualEdit: () => {},
      }),
    );

    // Main textarea & collapsed details underneath (no open attribute on <details>)
    expect(html).toContain('id="written-brief-textarea"');
    expect(html).toMatch(/<details\b[^>]*>/);
    expect(html).not.toMatch(/<details\b[^>]*\bopen\b/);

    // Headings & bullets rendered properly without visible # or - symbols
    expect(html).toContain('<h5');
    expect(html).toContain('>Scope</h5>');
    expect(html).toContain('<ul class="list-disc');
    expect(html).toContain('<li>Cake ordering site</li>');
    expect(html).toContain('<li>Ordering system</li>');
    expect(html).toContain('<li>mockup.png</li>');
    expect(html).not.toContain('## Scope');
    expect(html).not.toContain('- mockup.png');
    expect(html).not.toContain('[ ] Ordering system');
  });
});
