import { JSDOM } from 'jsdom';
import axe from 'axe-core';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createInitialAboutInfo } from '../shared/about.js';
import { analyze, buildView } from '../shared/pipeline.js';
import { RequestInput } from '../src/components/RequestInput.js';
import { StyleCatalog } from '../src/components/StyleCatalog.js';
import { StyleAttachments } from '../src/components/StyleAttachments.js';
import { AboutYou } from '../src/components/AboutYou.js';
import { QuestionsPanel } from '../src/components/QuestionsPanel.js';
import { ReviewPanel } from '../src/components/ReviewPanel.js';
import { OriginalPanel } from '../src/components/OriginalPanel.js';
import { RealityCheckPanel } from '../src/components/RealityCheckPanel.js';
import { TrustReportPanel } from '../src/components/TrustReportPanel.js';
import { BriefEditor } from '../src/components/BriefEditor.js';
import { ClarifyClientPage } from '../src/components/ClarifyClientPage.js';
import { HowToUse } from '../src/components/HowToUse.js';
import { encodeAskLink } from '../shared/clarifyLink.js';

export interface ScreenAxeResult {
  screen: string;
  theme: 'light' | 'dark';
  violations: {
    id: string;
    impact: string | null | undefined;
    description: string;
    nodes: number;
    targets: string[];
  }[];
}

export async function runAxeAcrossScreens(): Promise<ScreenAxeResult[]> {
  const sampleReq = 'Build a modern bakery website. Cakes at Rs 500 each, budget is Rs 20,000. Need it before Diwali.';
  const state = await analyze(sampleReq);
  const view = buildView(state);
  const about = { ...createInitialAboutInfo(sampleReq), name: 'Priya', email: 'priya@example.com' };
  const ask = await encodeAskLink({
    askId: 'audit1',
    projectType: state.projectType,
    projectTitle: 'Bakery website questions',
    lang: 'en',
    questions: view.questions,
    optionsByQuestion: {},
    original: sampleReq,
    includeOriginal: true,
  });

  const screens: { name: string; element: React.ReactElement }[] = [
    {
      name: 'RequestInput',
      element: createElement(RequestInput, { text: sampleReq, onTextChange: () => {}, onContinue: () => {} }),
    },
    {
      name: 'StyleCatalog+Attachments',
      element: createElement('div', null, [
        createElement(StyleCatalog, { key: 'sc', text: sampleReq, onUseStyle: () => {} }),
        createElement(StyleAttachments, {
          key: 'sa',
          text: sampleReq,
          onTextChange: () => {},
          images: [],
          onImagesChange: () => {},
          busy: false,
          onWorking: () => {},
        }),
      ]),
    },
    {
      name: 'AboutYou',
      element: createElement(AboutYou, {
        value: about,
        onChange: () => {},
        onBack: () => {},
        onContinue: () => {},
        onSkip: () => {},
      }),
    },
    {
      name: 'QuestionsPanel',
      element: createElement(QuestionsPanel, {
        questionRound: view.questions,
        questions: view.questions,
        canUndo: false,
        onUndo: () => {},
        onAnswerItem: () => {},
        onAnswerDecision: () => {},
        optionsFor: () => ['Under ₹25,000', '₹25,000 – ₹75,000', 'Not sure yet'],
        onFinish: () => {},
        askId: 'audit1',
        onMergeReplyLink: () => {},
      }),
    },
    {
      name: 'Review+Original+Reality+Trust',
      element: createElement('div', null, [
        createElement(OriginalPanel, { key: 'op', original: state.original, items: state.items, activeId: null }),
        createElement(ReviewPanel, {
          key: 'rp',
          view,
          activeId: null,
          canUndo: false,
          onUndo: () => {},
          onSelect: () => {},
          onAnswerItem: () => {},
          onAnswerDecision: () => {},
          onFinish: () => {},
        }),
        createElement(RealityCheckPanel, {
          key: 'rc',
          state,
          view,
          hourlyRate: '',
          hoursPerWeek: '',
          onChangeHourlyRate: () => {},
          onChangeHoursPerWeek: () => {},
          onJumpToDecision: () => {},
        }),
        createElement(TrustReportPanel, { key: 'tr', state }),
      ]),
    },
    {
      name: 'BriefEditor+Trust',
      element: createElement('div', null, [
        createElement(BriefEditor, {
          key: 'be',
          writtenBrief: { subject: 'Bakery website brief', body: 'Hi, I would like a bakery website.', source: 'fallback' },
          writtenBriefText: 'Subject: Bakery website brief\n\nHi, I would like a bakery website.',
          writtenBriefBusy: false,
          writtenBriefEdited: false,
          unresolvedQuestionCount: view.unclear.length + view.missing.length,
          onChangeWrittenBrief: () => {},
          onRegenerate: () => {},
          sections: view.brief.sections,
          editedIds: new Set<string>(),
          staleEditedIds: new Set<string>(),
          designReferenceImages: [],
          chosen: null,
          onEditSection: () => {},
          onResetSection: () => {},
          onKeepManualEdit: () => {},
        }),
        createElement(TrustReportPanel, { key: 'tr', state }),
      ]),
    },
    {
      name: 'ClarifyClientPage',
      element: createElement(ClarifyClientPage, { hash: ask.hash, onExitToApp: () => {} }),
    },
    {
      name: 'HowToUse',
      element: createElement(HowToUse, { open: true, onClose: () => {} }),
    },
  ];

  const results: ScreenAxeResult[] = [];
  for (const theme of ['light', 'dark'] as const) {
    for (const scr of screens) {
      const markup = renderToStaticMarkup(scr.element);
      const html = `<!doctype html><html lang="en" class="${theme === 'dark' ? 'dark' : ''}"><head><title>BriefReady - ${scr.name}</title></head><body><main>${markup}</main></body></html>`;
      const dom = new JSDOM(html, { pretendToBeVisual: true });
      const prevWindow = globalThis.window;
      const prevDocument = globalThis.document;
      try {
        (globalThis as Record<string, unknown>).window = dom.window;
        (globalThis as Record<string, unknown>).document = dom.window.document;
        const report = await axe.run(dom.window.document.documentElement, {
          rules: {
            // jsdom has no CSS layout engine for pixel contrast; checked separately with hex contrast math.
            'color-contrast': { enabled: false },
          },
        });
        results.push({
          screen: scr.name,
          theme,
          violations: report.violations.map((v) => ({
            id: v.id,
            impact: v.impact,
            description: v.description,
            nodes: v.nodes.length,
            targets: v.nodes.slice(0, 3).map((n) => n.target.join(' ')),
          })),
        });
      } finally {
        (globalThis as Record<string, unknown>).window = prevWindow;
        (globalThis as Record<string, unknown>).document = prevDocument;
        dom.window.close();
      }
    }
  }
  return results;
}

const isEntry = process.argv[1]?.endsWith('run-axe.ts');
if (isEntry) {
  runAxeAcrossScreens().then((res) => {
    for (const r of res) {
      console.log(`[${r.theme}] ${r.screen}: ${r.violations.length} violations`);
      for (const v of r.violations) {
        console.log(`  - (${v.impact}) ${v.id}: ${v.description} [${v.targets.join('; ')}]`);
      }
    }
  });
}
