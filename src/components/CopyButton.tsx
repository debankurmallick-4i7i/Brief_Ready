import { useEffect, useRef, useState } from 'react';
import { AlertIcon, CheckCircleIcon, CopyIcon } from './Icons';

export interface ClipboardLike {
  writeText: (text: string) => Promise<void>;
}

/** Returns true only when clipboard write succeeds, false otherwise. */
export async function copyToClipboard(text: string, clipboard: ClipboardLike | undefined = navigator.clipboard): Promise<boolean> {
  if (!clipboard || typeof clipboard.writeText !== 'function') return false;
  try {
    await clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function CopyButton({
  getText,
  label = 'Copy',
  variant = 'secondary',
}: {
  getText: () => string;
  label?: string;
  variant?: 'primary' | 'secondary';
}) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  const base =
    variant === 'primary'
      ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700'
      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50';

  const statusStyle =
    status === 'copied'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
      : status === 'error'
        ? 'bg-red-50 text-red-800 border-red-300'
        : base;

  return (
    <button
      type="button"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${statusStyle}`}
      onClick={async () => {
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
        const ok = await copyToClipboard(getText());
        setStatus(ok ? 'copied' : 'error');
        timerRef.current = window.setTimeout(() => setStatus('idle'), 2000);
      }}
    >
      {status === 'copied' ? (
        <>
          <CheckCircleIcon className="h-4 w-4 text-emerald-700" />
          <span>Copied</span>
        </>
      ) : status === 'error' ? (
        <>
          <AlertIcon className="h-4 w-4 text-red-700" />
          <span>Copy failed</span>
        </>
      ) : (
        <>
          <CopyIcon className="h-4 w-4" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
