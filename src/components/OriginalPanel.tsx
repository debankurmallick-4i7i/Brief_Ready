import type { Item } from '../../shared/types';

/** The client's message, unchanged, with each evidence phrase highlighted. */
export function OriginalPanel({ original, items, activeId }: { original: string; items: Item[]; activeId: string | null }) {
  const spans = items
    .filter((i) => i.start !== null && i.end !== null)
    .sort((a, b) => a.start! - b.start!);
  const parts: React.ReactNode[] = [];
  let pos = 0;
  for (const it of spans) {
    if (it.start! < pos) continue; // skip overlaps
    if (it.start! > pos) parts.push(original.slice(pos, it.start!));
    parts.push(
      <mark key={it.id} className={`hl ${it.id === activeId ? 'hl-active' : ''}`}>{original.slice(it.start!, it.end!)}</mark>,
    );
    pos = it.end!;
  }
  parts.push(original.slice(pos));
  return (
    <section aria-label="Original request" className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">The client's message</h2>
        <span className="text-xs text-slate-500">unchanged</span>
      </div>
      <p className="mt-2 whitespace-pre-wrap font-mono text-sm leading-7">{parts}</p>
    </section>
  );
}
