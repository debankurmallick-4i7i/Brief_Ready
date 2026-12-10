import { useState } from 'react';
import { briefToMarkdown } from '../../shared/render';
import type { BriefSection } from '../../shared/types';
import type { ImageAttachment } from '../lib/images';
import { CopyButton } from './CopyButton';
import { AlertIcon, PencilIcon } from './Icons';

export interface BriefEditorProps {
  sections: BriefSection[];
  editedIds: ReadonlySet<string>;
  staleEditedIds: ReadonlySet<string>;
  designReferenceImages: ImageAttachment[];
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
  onEditSection,
  onResetSection,
  onKeepManualEdit,
}: BriefEditorProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  const markdown = () => briefToMarkdown({ sections });
  const questions = sections.find((s) => s.id === 'questions');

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
          {questions && <CopyButton label="Copy questions" getText={() => questions.lines.join('\n')} />}
          <CopyButton label="Copy whole brief" variant="primary" getText={markdown} />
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
                  <CopyButton label="Copy" getText={() => s.lines.join('\n')} />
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
