import { briefToMarkdown } from '../../shared/render';
import type { BriefSection } from '../../shared/types';
import { CopyButton } from './CopyButton';

/** Every section is a text box, one line per bullet. Edit freely, then copy. */
export function BriefEditor({ sections, onChange }: { sections: BriefSection[]; onChange: (s: BriefSection[]) => void }) {
  const markdown = () => briefToMarkdown({ sections });
  const update = (id: string, text: string) =>
    onChange(sections.map((s) => (s.id === id ? { ...s, lines: text.split('\n') } : s)));
  const questions = sections.find((s) => s.id === 'questions');
  return (
    <section aria-label="Draft brief" className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Draft brief</h2>
        <div className="flex gap-2">
          {questions && <CopyButton label="Copy questions" getText={() => questions.lines.join('\n')} />}
          <CopyButton label="Copy whole brief" getText={markdown} />
        </div>
      </div>
      <p className="mt-1 text-xs text-slate-500">Everything here is editable. It is built only from what the client said; the rest reads “To be confirmed”.</p>
      {sections.map((s) => (
        <div key={s.id} className="mt-4">
          <div className="flex items-center justify-between">
            <label htmlFor={`sec-${s.id}`} className="text-sm font-semibold">{s.title}</label>
            <CopyButton label="Copy" getText={() => s.lines.join('\n')} />
          </div>
          <textarea
            id={`sec-${s.id}`} name={`sec-${s.id}`} value={s.lines.join('\n')} onChange={(e) => update(s.id, e.target.value)}
            rows={Math.min(10, Math.max(2, s.lines.length + 1))}
            className="mt-1 w-full rounded border border-slate-300 p-2 text-sm focus:outline-2 focus:outline-indigo-500"
          />
        </div>
      ))}
    </section>
  );
}
