import { useState } from 'react';
import { projectSummaryToMarkdown } from '../../shared/render';
import type { BriefSection } from '../../shared/types';
import type { ImageAttachment } from '../lib/images';
import type { StylePick } from '../lib/styleCatalog';
import { CopyButton } from './CopyButton';
import { AlertIcon, PencilIcon } from './Icons';
import { StyleMock } from './StyleMock';
import type { StylePlatform } from './StyleCatalog';

export interface BriefEditorProps {
  sections: BriefSection[];
  editedIds: ReadonlySet<string>;
  staleEditedIds: ReadonlySet<string>;
  designReferenceImages: ImageAttachment[];
  chosen: { style: StylePick; platform: StylePlatform } | null;
  onEditSection: (id: string, text: string) => void;
  onResetSection: (id: string) => void;
  onKeepManualEdit: (id: string) => void;
}

/** Readable brief document view with per-section Edit, Copy, Reset, and stale-edit prompts. */
export function BriefEditor({
  sections,
  editedIds,
  staleEditedIds,
  designReferenceImages,
  chosen,
  onEditSection,
  onResetSection,
  onKeepManualEdit,
}: BriefEditorProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [shareError, setShareError] = useState('');

  const summaryText = projectSummaryToMarkdown(sections);
  const gmailDraft = new URL('https://mail.google.com/mail/');
  gmailDraft.search = new URLSearchParams({
    view: 'cm',
    fs: '1',
    su: 'Project summary',
    body: summaryText,
  }).toString();

  // A short summary of everything the client gave, for the last page of the flow.
  const summaryLines = sections.find((s) => s.id === 'summary')?.lines ?? [];
  const confirmedLines = (sections.find((s) => s.id === 'confirmed')?.lines ?? []).filter(
    (line) => !line.startsWith('None yet'),
  );
  const openQuestions = (sections.find((s) => s.id === 'questions')?.lines ?? []).filter(
    (line) => line !== 'No open questions.',
  );

  function startEdit(s: BriefSection) {
    setEditingId(s.id);
    setDraft(s.lines.join('\n'));
  }

  function saveEdit(id: string) {
    onEditSection(id, draft);
    setEditingId(null);
  }

  return (
    <section aria-label="Draft brief" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Project brief</h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Built only from verified client statements; unconfirmed items read &ldquo;To be confirmed&rdquo;.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <CopyButton label="Copy project summary" variant="primary" getText={() => summaryText} />
          <a
            href={gmailDraft.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            Open in Gmail<span className="sr-only"> (opens in a new tab)</span>
          </a>
          <a className="flow-secondary" href={'https://wa.me/?text=' + encodeURIComponent(summaryText)}
            target="_blank" rel="noopener noreferrer">WhatsApp</a>
          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
            <button type="button" className="flow-secondary" onClick={async () => {
              setShareError('');
              try { await navigator.share({ title: 'Project summary', text: summaryText }); }
              catch (error) {
                if (!(error instanceof Error && error.name === 'AbortError')) setShareError('Sharing is unavailable here. Use Copy project summary.');
              }
            }}>Share…</button>
          )}
          {shareError && <p role="status">{shareError}</p>}
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
        <h3 className="text-sm font-semibold text-indigo-950">Brief at a glance</h3>
        <div className="mt-2 grid gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
          <div>
            <ul className="space-y-1 text-sm text-indigo-950/90">
              {summaryLines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
            <p className="mt-2 text-xs font-medium text-indigo-900/80">
              {confirmedLines.length} detail{confirmedLines.length === 1 ? '' : 's'} confirmed · {openQuestions.length} open
              question{openQuestions.length === 1 ? '' : 's'}
            </p>
            {confirmedLines.length > 0 && (
              <ul className="mt-2 space-y-1 text-xs leading-5 text-indigo-950/80">
                {confirmedLines.slice(0, 6).map((line, i) => (
                  <li key={i}>• {line}</li>
                ))}
                {confirmedLines.length > 6 && <li>• and {confirmedLines.length - 6} more in the sections below</li>}
              </ul>
            )}
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Style chosen</p>
            {chosen ? (
              <>
                <div className="mt-1 aspect-video w-full overflow-hidden rounded">
                  <StyleMock style={chosen.style} />
                </div>
                <p className="mt-1.5 text-sm font-semibold text-slate-900">{chosen.style.name}</p>
                <p className="text-xs text-slate-600">
                  {chosen.platform === 'apk' ? 'Android app (APK)' : 'Website'}
                </p>
                <span className="mt-1.5 flex gap-1">
                  {chosen.style.palette.map((color) => (
                    <span
                      key={color}
                      title={color}
                      className="h-4 w-4 rounded-full ring-1 ring-slate-300"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </span>
              </>
            ) : (
              <p className="mt-1 text-xs text-slate-600">{designReferenceImages.length ? 'See the attached design references below.' : 'Style skipped.'}</p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-4 divide-y divide-slate-200">
        {sections.map((s) => {
          const isEdited = editedIds.has(s.id);
          const isStale = staleEditedIds.has(s.id);
          const isEditing = editingId === s.id;
          const textareaId = `sec-${s.id}`;

          return (
            <article key={s.id} className="py-4 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{s.title}</h3>
                  {isEdited && (
                    <span className="rounded bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-800">
                      Edited
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {isEdited && (
                    <button
                      type="button"
                      onClick={() => { onResetSection(s.id); if (isEditing) setEditingId(null); }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    >
                      Reset section
                    </button>
                  )}
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => startEdit(s)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    >
                      <PencilIcon className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                  )}
                </div>
              </div>

              {isStale && (
                <div role="status" className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <span className="flex items-center gap-1.5 font-medium">
                    <AlertIcon className="h-4 w-4 shrink-0 text-amber-700" />
                    <span>New answers arrived — your manual edits were kept.</span>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => { onResetSection(s.id); if (isEditing) setEditingId(null); }}
                      className="rounded-md bg-indigo-600 px-2.5 py-1 font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    >
                      Update with new answers
                    </button>
                    <button
                      type="button"
                      onClick={() => onKeepManualEdit(s.id)}
                      className="rounded-md border border-amber-300 bg-white px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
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
                  <textarea
                    id={textareaId}
                    name={textareaId}
                    autoFocus
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    rows={Math.min(10, Math.max(3, draft.split('\n').length + 1))}
                    className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900 focus:outline-2 focus:outline-indigo-500"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => saveEdit(s.id)}
                      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-2 space-y-1 text-sm leading-6 text-slate-700">
                  {s.lines.map((line, i) => (
                    <p key={i} className={s.id === 'original' ? 'whitespace-pre-wrap font-mono text-xs bg-slate-50 p-3 rounded-lg border border-slate-200' : ''}>
                      {line}
                    </p>
                  ))}
                  {s.id === 'references' && designReferenceImages.length > 0 && (
                    <ul className="mt-3 grid gap-2 sm:grid-cols-3">
                      {designReferenceImages.map((img) => (
                        <li key={img.id} className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                          <img src={img.dataUrl} alt={img.name} className="h-24 w-full rounded object-contain bg-white" />
                          <p className="mt-1 truncate text-xs font-medium text-slate-700">{img.name}</p>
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
  );
}
