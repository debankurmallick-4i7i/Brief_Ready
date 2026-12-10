import { briefToMarkdown } from '../../shared/render';
import type { BriefSection } from '../../shared/types';
import { CopyButton } from './CopyButton';

export interface BriefEditorProps {
  sections: BriefSection[];
  editedIds: ReadonlySet<string>;
  onEditSection: (id: string, text: string) => void;
  onResetSection: (id: string) => void;
}

/** Every section is a text box, one line per bullet. Edit freely, then copy. */
export function BriefEditor({ sections, editedIds, onEditSection, onResetSection }: BriefEditorProps) {
  const markdown = () => briefToMarkdown({ sections });
  const questions = sections.find((s) => s.id === 'questions');
  return (
    <section aria-label="Draft brief" className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Draft brief</h2>
        <div className="flex flex-wrap gap-2">
          {questions && <CopyButton label="Copy questions" getText={() => questions.lines.join('\n')} />}
          <CopyButton label="Copy whole brief" getText={markdown} />
        </div>
      </div>
      <p className="mt-1 text-xs text-slate-500">Everything here is editable. It is built only from what the client said; the rest reads “To be confirmed”.</p>
      {sections.map((s) => {
        const isEdited = editedIds.has(s.id);
        return (
          <div key={s.id} className="mt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label htmlFor={`sec-${s.id}`} className="text-sm font-semibold">{s.title}</label>
                {isEdited && (
                  <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-xs font-medium text-indigo-800">
                    Edited
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {isEdited && (
                  <button
                    type="button"
                    onClick={() => onResetSection(s.id)}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                  >
                    Reset section
                  </button>
                )}
                <CopyButton label="Copy" getText={() => s.lines.join('\n')} />
              </div>
            </div>
            <textarea
              id={`sec-${s.id}`} name={`sec-${s.id}`} value={s.lines.join('\n')}
              onChange={(e) => onEditSection(s.id, e.target.value)}
              rows={Math.min(10, Math.max(2, s.lines.length + 1))}
              className="mt-1 w-full rounded border border-slate-300 p-2 text-sm focus:outline-2 focus:outline-indigo-500"
            />
          </div>
        );
      })}
    </section>
  );
}
