/** Client-only file download & browser print helpers (zero server calls, zero dependencies). */
export function downloadMarkdownFile(filename: string, markdown: string): boolean {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return false;
  }
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  try {
    link.click();
    return true;
  } finally {
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function triggerPrintPdf(): boolean {
  if (typeof window === 'undefined' || typeof window.print !== 'function') {
    return false;
  }
  window.print();
  return true;
}
