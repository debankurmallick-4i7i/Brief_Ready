import { useEffect, useRef, useState } from 'react';
import { buildExportMarkdown } from '../../shared/exportBrief';
import {
  parseStructuredLines,
  projectSummaryToPlainText,
  stripMarkdownForPlainText,
} from '../../shared/render';
import type { BriefSection } from '../../shared/types';
import {
  buildGmailCompose,
  buildMailtoHref,
  buildWhatsAppShare,
  formatUnresolvedStatusNotice,
  parseWrittenBriefText,
  type WrittenBrief,
} from '../../shared/writtenBrief';
import { downloadMarkdownFile, triggerPrintPdf } from '../lib/exportClient';
import type { ImageAttachment } from '../lib/images';
import type { StylePick } from '../lib/styleCatalog';
import { CopyButton, copyToClipboard } from './CopyButton';
import { AlertIcon, CheckCircleIcon, MinusCircleIcon, PencilIcon, QuestionCircleIcon } from './Icons';
import { MicButton } from './MicButton';
import { StyleMock } from './StyleMock';
import type { StylePlatform } from './StyleCatalog';

export interface BriefEditorProps {
  writtenBrief: WrittenBrief | null;
  writtenBriefText: string;
  writtenBriefBusy: boolean;
  writtenBriefEdited: boolean;
  unresolvedQuestionCount: number;
  missingDecisionCount?: number;
  onChangeWrittenBrief: (nextText: string) => void;
  onRegenerate: () => void;
  onReviewQuestions?: () => void;
  sections: BriefSection[];
  editedIds: ReadonlySet<string>;
  staleEditedIds: ReadonlySet<string>;
  designReferenceImages: ImageAttachment[];
  chosen: { style: StylePick; platform: StylePlatform } | null;
  onEditSection: (id: string, text: string) => void;
  onResetSection: (id: string) => void;
  onKeepManualEdit: (id: string) => void;
  realityCheckAppendix?: string;
  includeRealityCheck?: boolean;
  onToggleIncludeRealityCheck?: (next: boolean) => void;
}

/** Result view: editable first-person written brief on top, structured evidence summary underneath. */
export function BriefEditor({
  writtenBrief,
  writtenBriefText,
  writtenBriefBusy,
  writtenBriefEdited,
  unresolvedQuestionCount,
  missingDecisionCount = 0,
  onChangeWrittenBrief,
  onRegenerate,
  onReviewQuestions,
  sections,
  editedIds,
  staleEditedIds,
  designReferenceImages,
  chosen,
  onEditSection,
  onResetSection,
  onKeepManualEdit,
  realityCheckAppendix,
  includeRealityCheck = false,
  onToggleIncludeRealityCheck,
}: BriefEditorProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [writtenDictated, setWrittenDictated] = useState(false);
  const [sectionDictated, setSectionDictated] = useState(false);
  const [shareError, setShareError] = useState('');
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [downloadedNotice, setDownloadedNotice] = useState(false);
  const writtenRef = useRef<HTMLTextAreaElement>(null);
  const sectionRef = useRef<HTMLTextAreaElement>(null);
  const savedTimer = useRef<number | undefined>(undefined);
  const downloadTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => {
    window.clearTimeout(savedTimer.current);
    window.clearTimeout(downloadTimer.current);
  }, []);

  // Ensure Bengali/Devanagari print fonts are available whenever the brief uses Indic scripts.
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const sample = `${writtenBriefText}\n${sections.map((s) => s.lines.join(' ')).join(' ')}`;
    if (!/[\u0900-\u09FF]/.test(sample)) return;
    if (document.getElementById('briefready-indic-fonts')) return;
    const link = document.createElement('link');
    link.id = 'briefready-indic-fonts';
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;600;700&family=Noto+Sans+Devanagari:wght@400;600;700&display=swap';
    document.head.appendChild(link);
  }, [writtenBriefText, sections]);

  const summaryText = projectSummaryToPlainText(sections);

  const summaryLines = sections.find((s) => s.id === 'summary')?.lines ?? [];
  const confirmedLines = (sections.find((s) => s.id === 'confirmed')?.lines ?? []).filter(
    (line) => !line.startsWith('None yet'),
  );
  const openQuestions = (sections.find((s) => s.id === 'questions')?.lines ?? []).filter(
    (line) => line !== 'No open questions.',
  );
  const missingDecisionLines = (sections.find((s) => s.id === 'missing')?.lines ?? []).filter(
    (line) => line !== 'Every checklist decision is covered.',
  );
  const unresolvedBanner = formatUnresolvedStatusNotice(unresolvedQuestionCount, missingDecisionCount);

  const rawShareText =
    includeRealityCheck && realityCheckAppendix
      ? `${writtenBriefText.trimEnd()}\n\n${realityCheckAppendix}`
      : writtenBriefText;
  const shareBriefText = stripMarkdownForPlainText(rawShareText);

  const mailtoHref = buildMailtoHref(shareBriefText, writtenBrief?.subject ?? 'Project brief');

  function handleWhatsApp() {
    setShareNotice(null);
    const { url, truncated } = buildWhatsAppShare(shareBriefText);
    if (truncated) {
      setShareNotice('This brief is long for a WhatsApp link, so a shortened version was opened. Use Copy for the full text.');
    }
    const opened = window.open(url, '_blank', 'noopener,noreferrer');
    if (!opened) {
      setShareNotice('Pop-up was blocked by your browser. Allow pop-ups or use Copy.');
    }
  }

  async function handleOpenGmail() {
    setShareNotice(null);
    const { url, truncated } = buildGmailCompose(shareBriefText, writtenBrief?.subject ?? 'Project brief');
    if (truncated) {
      const copied = await copyToClipboard(shareBriefText);
      setShareNotice(
        copied
          ? 'Brief is long for a Gmail link — full text was copied to your clipboard so you can paste it in Gmail.'
          : 'Brief is long for a Gmail link — use Copy to paste the full text into Gmail.',
      );
    }
    const opened = window.open(url, '_blank', 'noopener,noreferrer');
    if (!opened) {
      setShareNotice('Pop-up was blocked by your browser. Allow pop-ups or use Copy.');
    }
  }

  function startEdit(s: BriefSection) {
    setEditingId(s.id);
    setDraft(s.lines.join('\n'));
    setSectionDictated(false);
  }

  function saveEdit(id: string) {
    onEditSection(id, draft);
    setEditingId(null);
    setSectionDictated(false);
    setSavedNotice(true);
    window.clearTimeout(savedTimer.current);
    savedTimer.current = window.setTimeout(() => setSavedNotice(false), 2000);
  }

  function handleDownloadMarkdown() {
    const { filename, content } = buildExportMarkdown({
      writtenBriefText,
      fallbackSubject: writtenBrief?.subject ?? 'Project brief',
      sections,
      includeRealityCheck,
      realityCheckAppendix,
    });
    if (downloadMarkdownFile(filename, content)) {
      setDownloadedNotice(true);
      window.clearTimeout(downloadTimer.current);
      downloadTimer.current = window.setTimeout(() => setDownloadedNotice(false), 2000);
    } else {
      setShareNotice('Could not download the Markdown file in this browser.');
    }
  }

  function handlePrintPdf() {
    if (!triggerPrintPdf()) {
      setShareNotice('Print / PDF export is unavailable here. Use Download .md instead.');
    }
  }

  const parsedPrint = parseWrittenBriefText(writtenBriefText, writtenBrief?.subject ?? 'Project brief');

  return (
    <div className="space-y-4">
      <section aria-label="Written brief" className="ui-card rounded-lg p-4 sm:p-6 print:hidden">
        <div className="ui-header-divider flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 sm:text-lg">Written brief</h2>
              {writtenBrief?.source === 'ai' && !writtenBriefBusy && (
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <CheckCircleIcon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>AI-written from verified facts</span>
                </span>
              )}
              {writtenBriefEdited && (
                <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
                  Edited
                </span>
              )}
              {savedNotice && (
                <span role="status" className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <CheckCircleIcon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Saved</span>
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              First-person brief ready to send to a developer. Edit anything below before copying or emailing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CopyButton label="Copy" variant="primary" getText={() => shareBriefText} />
            <button
              type="button"
              onClick={handleWhatsApp}
              className="inline-flex items-center rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              WhatsApp
            </button>
            <button
              type="button"
              onClick={() => void handleOpenGmail()}
              className="inline-flex items-center rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Open in Gmail
            </button>
            <a
              href={mailtoHref}
              className="inline-flex items-center rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Open in my email app
            </a>
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="inline-flex items-center rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              {downloadedNotice ? 'Downloaded .md' : 'Download .md'}
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="inline-flex items-center rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Print / PDF
            </button>
            <button
              type="button"
              disabled={writtenBriefBusy}
              onClick={onRegenerate}
              className="inline-flex items-center rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-45 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              {writtenBriefBusy ? 'Regenerating…' : 'Regenerate'}
            </button>
          </div>
        </div>

        {shareNotice && (
          <p role="status" className="mt-3 flex items-start gap-2 rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-950 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200">
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <span>{shareNotice}</span>
          </p>
        )}

        {writtenBrief?.source === 'fallback' && writtenBrief.notice && (
          <p role="status" className="mt-3 flex items-start gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-300">
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" />
            <span>{writtenBrief.notice}</span>
          </p>
        )}

        {unresolvedBanner && (
          <div role="status" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs text-indigo-950 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200">
            <span className="flex items-center gap-1.5">
              <QuestionCircleIcon className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <span>{unresolvedBanner}</span>
            </span>
            {onReviewQuestions && (
              <button
                type="button"
                onClick={onReviewQuestions}
                className="font-medium text-indigo-700 underline underline-offset-2 hover:text-indigo-900 dark:text-indigo-300 dark:hover:text-indigo-200"
              >
                Answer questions
              </button>
            )}
          </div>
        )}

        <div className="mt-3">
          <label htmlFor="written-brief-textarea" className="sr-only">
            Editable written brief
          </label>
          {writtenBriefBusy && !writtenBriefText ? (
            <div role="status" className="ui-tile space-y-2 rounded-lg p-4 text-sm text-zinc-600 dark:text-zinc-400">
              <p className="font-medium text-zinc-700 dark:text-zinc-300">Writing your brief…</p>
              <div className="h-4 w-3/4 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
              <div className="h-4 w-full animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
              <div className="h-4 w-5/6 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
            </div>
          ) : !writtenBriefText && !writtenBriefBusy ? (
            <div className="ui-tile space-y-2 rounded-lg p-4 text-sm text-zinc-700 dark:text-zinc-300">
              <p>No written brief drafted yet. Click Regenerate above to generate one, or review your questions first.</p>
            </div>
          ) : (
            <>
              {writtenBriefBusy && (
                <p role="status" className="mb-2 text-xs font-medium text-indigo-700 dark:text-indigo-300">
                  Updating your brief…
                </p>
              )}
              <div className="ui-tile overflow-hidden rounded-lg bg-white focus-within:ring-1 focus-within:ring-indigo-600 dark:bg-[#151518] dark:focus-within:ring-indigo-400">
                <textarea
                  ref={writtenRef}
                  id="written-brief-textarea"
                  name="writtenBrief"
                  value={writtenBriefText}
                  disabled={writtenBriefBusy}
                  onChange={(e) => {
                    setWrittenDictated(false);
                    onChangeWrittenBrief(e.target.value);
                  }}
                  rows={Math.min(20, Math.max(10, writtenBriefText.split('\n').length + 1))}
                  className="block w-full resize-y bg-transparent p-3.5 pb-2 text-sm leading-6 text-zinc-900 focus:outline-none disabled:bg-zinc-50 disabled:text-zinc-500 dark:text-zinc-100 dark:disabled:bg-zinc-900 dark:disabled:text-zinc-400"
                />
                <div className="border-t border-zinc-100 bg-zinc-50 px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/80">
                  <MicButton
                    targetRef={writtenRef}
                    value={writtenBriefText}
                    onChange={onChangeWrittenBrief}
                    dictated={writtenDictated}
                    onDictatedChange={setWrittenDictated}
                    disabled={writtenBriefBusy}
                    fieldLabel="written brief"
                  />
                </div>
              </div>
              {onToggleIncludeRealityCheck && (
                <div className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-300">
                  <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={includeRealityCheck}
                      onChange={(e) => onToggleIncludeRealityCheck(e.target.checked)}
                      className="h-4 w-4 rounded border-zinc-300 text-indigo-600 focus:ring-indigo-600 dark:border-zinc-700 dark:bg-zinc-950"
                    />
                    <span>Include reality check in exported brief (Estimate, not a requirement)</span>
                  </label>
                  {includeRealityCheck && realityCheckAppendix && (
                    <pre className="mt-2 whitespace-pre-wrap rounded-md border border-zinc-200 bg-white p-2 font-sans text-[11px] leading-5 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                      {realityCheckAppendix}
                    </pre>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <details className="ui-card group rounded-lg print:hidden">
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 rounded-lg px-4 py-3 text-sm font-medium text-zinc-900 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-zinc-100 dark:hover:bg-[#1C1C21] dark:focus-visible:outline-indigo-400 sm:px-6">
          <span>Structured summary (verified requirements &amp; evidence)</span>
          <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
            {confirmedLines.length} confirmed · {openQuestions.length} follow-up{openQuestions.length === 1 ? '' : 's'}
            {missingDecisionLines.length > 0 ? ` · ${missingDecisionLines.length} missing` : ''}
            <span className="ml-2 text-indigo-600 group-open:hidden dark:text-indigo-400">Show</span>
            <span className="ml-2 hidden text-indigo-600 group-open:inline dark:text-indigo-400">Hide</span>
          </span>
        </summary>

        <section aria-label="Draft brief" className="border-t border-[#D4D4D8] p-4 dark:border-[#3A3A44] sm:p-6">
          <div className="ui-header-divider flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">Structured breakdown</h3>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                Built only from verified client statements; unconfirmed items read &ldquo;To be confirmed&rdquo;.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <CopyButton label="Copy summary" variant="secondary" getText={() => summaryText} />
              {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                <button
                  type="button"
                  className="flow-secondary"
                  onClick={async () => {
                    setShareError('');
                    try {
                      await navigator.share({ title: 'Project summary', text: summaryText });
                    } catch (error) {
                      if (!(error instanceof Error && error.name === 'AbortError')) {
                        setShareError('Sharing is unavailable here. Use Copy summary.');
                      }
                    }
                  }}
                >
                  Share…
                </button>
              )}
              {shareError && <p role="status">{shareError}</p>}
            </div>
          </div>

          <div className="ui-tile mt-4 rounded-lg p-4">
            <h4 className="ui-header-divider text-sm font-semibold text-zinc-900 dark:text-zinc-100">Brief at a glance</h4>
            <div className="mt-2 grid gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
              <div>
                <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-800 dark:text-zinc-200">
                  {parseStructuredLines(summaryLines).map((block, i) => (
                    <li key={i} className={block.kind === 'heading' ? 'list-none -ml-5 font-semibold text-zinc-900 dark:text-zinc-100' : undefined}>
                      {block.text}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  {confirmedLines.length} detail{confirmedLines.length === 1 ? '' : 's'} confirmed · {openQuestions.length} open
                  question{openQuestions.length === 1 ? '' : 's'}
                </p>
                {confirmedLines.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-zinc-700 dark:text-zinc-300">
                    {parseStructuredLines(confirmedLines.slice(0, 6)).map((block, i) => (
                      <li key={i}>{block.text}</li>
                    ))}
                    {confirmedLines.length > 6 && (
                      <li className="list-none -ml-5 text-zinc-500 dark:text-zinc-400">
                        and {confirmedLines.length - 6} more in the sections below
                      </li>
                    )}
                  </ul>
                )}
              </div>
              <div className="rounded-lg border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-900">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-600 dark:text-zinc-400">Style chosen</p>
                {chosen ? (
                  <>
                    <div className="mt-1 aspect-video w-full overflow-hidden rounded-md">
                      <StyleMock style={chosen.style} />
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">{chosen.style.name}</p>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      {chosen.platform === 'apk' ? 'Android app (APK)' : 'Website'}
                    </p>
                    <span className="mt-1.5 flex gap-1">
                      {chosen.style.palette.map((color) => (
                        <span
                          key={color}
                          title={color}
                          className="h-4 w-4 rounded-full ring-1 ring-zinc-300 dark:ring-zinc-700"
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </span>
                  </>
                ) : (
                  <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                    {designReferenceImages.length ? 'See the attached design references below.' : 'Style skipped.'}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {sections.map((s) => {
              const isEdited = editedIds.has(s.id);
              const isStale = staleEditedIds.has(s.id);
              const isEditing = editingId === s.id;
              const textareaId = `sec-${s.id}`;
              const edgeClass =
                s.id === 'confirmed'
                  ? 'edge-confirmed'
                  : s.id === 'unclear'
                    ? 'edge-unclear'
                    : s.id === 'missing'
                      ? 'edge-missing'
                      : '';

              return (
                <article key={s.id} className={`ui-tile rounded-lg p-4 ${edgeClass}`}>
                  <div className="ui-header-divider flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {s.id === 'confirmed' && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <CheckCircleIcon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>Confirmed</span>
                        </span>
                      )}
                      {s.id === 'unclear' && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300">
                          <QuestionCircleIcon className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                          <span>Unclear</span>
                        </span>
                      )}
                      {s.id === 'missing' && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          <MinusCircleIcon className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
                          <span>Missing</span>
                        </span>
                      )}
                      <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{s.title}</h4>
                      {isEdited && (
                        <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
                          Edited
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {isEdited && (
                        <button
                          type="button"
                          onClick={() => { onResetSection(s.id); if (isEditing) setEditingId(null); }}
                          className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                        >
                          Reset section
                        </button>
                      )}
                      {!isEditing && (
                        <button
                          type="button"
                          onClick={() => startEdit(s)}
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                        >
                          <PencilIcon className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isStale && (
                    <div role="status" className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-200">
                      <span className="flex items-center gap-1.5 font-medium">
                        <AlertIcon className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
                        <span>New answers arrived — your manual edits were kept.</span>
                      </span>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => { onResetSection(s.id); if (isEditing) setEditingId(null); }}
                          className="rounded-md bg-indigo-600 px-2.5 py-1 font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:hover:bg-indigo-500"
                        >
                          Update with new answers
                        </button>
                        <button
                          type="button"
                          onClick={() => onKeepManualEdit(s.id)}
                          className="rounded-md border border-amber-300 bg-white px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-amber-700 dark:bg-zinc-900 dark:text-amber-200 dark:hover:bg-zinc-800"
                        >
                          Keep my edits
                        </button>
                      </div>
                    </div>
                  )}

                  {isEditing ? (
                    <div className="mt-2 space-y-2">
                      <label htmlFor={textareaId} className="sr-only">
                        Edit {s.title}
                      </label>
                      <div className="ui-tile overflow-hidden rounded-lg bg-white focus-within:ring-1 focus-within:ring-indigo-600 dark:bg-[#151518] dark:focus-within:ring-indigo-400">
                        <textarea
                          ref={sectionRef}
                          id={textareaId}
                          name={textareaId}
                          autoFocus
                          value={draft}
                          onChange={(e) => {
                            setDraft(e.target.value);
                            setSectionDictated(false);
                          }}
                          rows={Math.min(10, Math.max(3, draft.split('\n').length + 1))}
                          className="block w-full resize-y bg-transparent p-2.5 pb-1.5 text-sm text-zinc-900 focus:outline-none dark:text-zinc-100"
                        />
                        <div className="border-t border-zinc-100 bg-zinc-50 px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/80">
                          <MicButton
                            targetRef={sectionRef}
                            value={draft}
                            onChange={setDraft}
                            dictated={sectionDictated}
                            onDictatedChange={setSectionDictated}
                            fieldLabel={s.title}
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => saveEdit(s.id)}
                          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:hover:bg-indigo-500"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : s.id === 'original' ? (
                    <div className="mt-3 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
                      <p className="whitespace-pre-wrap rounded-lg border border-[#D4D4D8] bg-white p-3 font-mono text-xs dark:border-[#3A3A44] dark:bg-[#151518] dark:text-zinc-200">
                        {s.lines.join('\n')}
                      </p>
                    </div>
                  ) : (
                    <div className="mt-3 space-y-2 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
                      {(() => {
                        const blocks = parseStructuredLines(s.lines);
                        const nodes: React.ReactNode[] = [];
                        let idx = 0;
                        while (idx < blocks.length) {
                          const cur = blocks[idx];
                          if (cur.kind === 'heading') {
                            nodes.push(
                              <h5 key={`h-${idx}`} className="pt-1 text-xs font-semibold uppercase tracking-wide text-zinc-800 dark:text-zinc-200">
                                {cur.text}
                              </h5>,
                            );
                            idx++;
                          } else if (cur.kind === 'bullet') {
                            const listItems: string[] = [];
                            const startIdx = idx;
                            while (idx < blocks.length && blocks[idx].kind === 'bullet') {
                              listItems.push(blocks[idx].text);
                              idx++;
                            }
                            nodes.push(
                              <ul key={`ul-${startIdx}`} className="list-disc space-y-1 pl-5">
                                {listItems.map((txt, li) => (
                                  <li key={li}>{txt}</li>
                                ))}
                              </ul>,
                            );
                          } else if (cur.kind === 'numbered') {
                            const listItems: string[] = [];
                            const startIdx = idx;
                            while (idx < blocks.length && blocks[idx].kind === 'numbered') {
                              listItems.push(blocks[idx].text);
                              idx++;
                            }
                            nodes.push(
                              <ol key={`ol-${startIdx}`} className="list-decimal space-y-1 pl-5">
                                {listItems.map((txt, li) => (
                                  <li key={li}>{txt}</li>
                                ))}
                              </ol>,
                            );
                          } else {
                            const textItems: string[] = [];
                            const startIdx = idx;
                            while (idx < blocks.length && blocks[idx].kind === 'text') {
                              textItems.push(blocks[idx].text);
                              idx++;
                            }
                            if (textItems.length > 1 || ['summary', 'confirmed', 'unclear', 'missing', 'style'].includes(s.id)) {
                              nodes.push(
                                <ul key={`tl-${startIdx}`} className="list-disc space-y-1 pl-5">
                                  {textItems.map((txt, li) => (
                                    <li key={li}>{txt}</li>
                                  ))}
                                </ul>,
                              );
                            } else {
                              nodes.push(<p key={`p-${startIdx}`}>{textItems[0]}</p>);
                            }
                          }
                        }
                        return nodes;
                      })()}
                      {s.id === 'references' && designReferenceImages.length > 0 && (
                        <ul className="mt-3 grid gap-2 sm:grid-cols-3">
                          {designReferenceImages.map((img) => (
                            <li key={img.id} className="rounded-lg border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-950/60">
                              <img src={img.dataUrl} alt={img.name} className="h-24 w-full rounded bg-white object-contain" />
                              <p className="mt-1 truncate text-xs font-medium text-zinc-700 dark:text-zinc-300">{img.name}</p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </details>

      {/* Dedicated clean white-paper view for browser Print / Save as PDF */}
      <article
        aria-label="Printable project brief"
        className="print-only-brief hidden bg-white text-zinc-900 print:block"
      >
        <header className="border-b border-zinc-300 pb-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-600">Project Brief · BriefReady</p>
          <h1 dir="auto" className="mt-1 text-xl font-bold text-zinc-900">{parsedPrint.subject}</h1>
        </header>

        {parsedPrint.body && (
          <section className="mt-4 space-y-3 border-b border-zinc-200 pb-4">
            <div dir="auto" className="whitespace-pre-wrap text-sm leading-6 text-zinc-900">
              {parsedPrint.body}
            </div>
          </section>
        )}

        {includeRealityCheck && realityCheckAppendix && (
          <section className="print-break-avoid mt-4 rounded border border-zinc-300 bg-zinc-50 p-3">
            <h2 className="text-xs font-bold uppercase tracking-wide text-zinc-800">
              Planning Reality Check (Estimate, not a requirement)
            </h2>
            <p dir="auto" className="mt-1.5 whitespace-pre-wrap text-xs leading-5 text-zinc-800">
              {realityCheckAppendix}
            </p>
          </section>
        )}

        <section className="mt-5 space-y-3">
          <h2 className="border-b border-zinc-300 pb-1 text-sm font-bold text-zinc-900">
            Verified Scope &amp; Evidence Summary
          </h2>
          {sections
            .filter((s) => s.id !== 'original')
            .map((s) => (
              <div key={s.id} className="print-break-avoid space-y-1">
                <h3 className="text-xs font-bold uppercase tracking-wide text-zinc-800">{s.title}</h3>
                <ul className="list-disc space-y-0.5 pl-5 text-xs leading-5 text-zinc-800">
                  {parseStructuredLines(s.lines).map((b, i) => (
                    <li key={i} dir="auto">
                      {b.text}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
        </section>
      </article>
    </div>
  );
}
