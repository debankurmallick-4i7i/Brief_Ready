import { useEffect, useRef, useState } from 'react';
import { AlertIcon, CheckCircleIcon, CopyIcon } from './Icons';

export interface ClipboardLike {
  writeText: (text: string) => Promise<void>;
}

function copyViaExecCommand(text: string): boolean {
  if (typeof document === 'undefined' || typeof document.execCommand !== 'function') {
    return false;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.left = '-9999px';
  textarea.style.opacity = '0';

  const active = document.activeElement as HTMLElement | null;
  document.body.appendChild(textarea);
  try {
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
    active?.focus?.();
  }
}

/** Returns true when clipboard write succeeds via Clipboard API or execCommand fallback. */
export async function copyToClipboard(
  text: string,
  clipboard: ClipboardLike | undefined = typeof navigator !== 'undefined' ? navigator.clipboard : undefined,
): Promise<boolean> {
  if (clipboard && typeof clipboard.writeText === 'function') {
    try {
      await clipboard.writeText(text);
      return true;
    } catch {
      /* fall back to execCommand below */
    }
  }
  return copyViaExecCommand(text);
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
      ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700 dark:hover:bg-indigo-500'
      : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-200 dark:border-zinc-700 dark:hover:bg-zinc-800';

  const statusStyle =
    status === 'copied'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800'
      : status === 'error'
        ? 'bg-red-50 text-red-800 border-red-300 dark:bg-red-950/70 dark:text-red-300 dark:border-red-800'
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
