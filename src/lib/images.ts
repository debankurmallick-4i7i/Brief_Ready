import type { AllowedImageMime } from '../../shared/gemini';

export type AttachmentRole = 'client_message' | 'design_reference';

export interface ImageAttachment {
  id: string;
  name: string;
  mimeType: AllowedImageMime;
  role: AttachmentRole;
  dataUrl: string;
  sizeBytes: number;
  transcribed?: boolean;
}

export const MAX_ATTACHMENT_COUNT = 3;
export const MAX_COMPRESSED_IMAGE_BYTES = 950_000; // <= 3 images stays safely under Vercel's 4.5 MB limit
const SKIP_COMPRESSION_THRESHOLD = 450_000;
const MAX_DIMENSION = 1600;

const ALLOWED_TYPES = new Set<string>(['image/jpeg', 'image/png', 'image/webp']);

export function isAllowedImageType(mime: string): mime is AllowedImageMime {
  return ALLOWED_TYPES.has(mime);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function dataUrlByteSize(dataUrl: string): number {
  const b64 = dataUrl.split(',')[1] ?? '';
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.floor((b64.length * 3) / 4) - padding;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Could not read "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image file.'));
    img.src = src;
  });
}

/**
 * Validate and compress an image in the browser so uploads stay well under Vercel's 4.5 MB limit.
 */
export async function prepareImageAttachment(
  file: File,
  role: AttachmentRole = 'client_message',
): Promise<ImageAttachment> {
  if (!isAllowedImageType(file.type)) {
    throw new Error(`"${file.name}" is not supported. Use JPG, PNG, or WEBP.`);
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const rawBytes = dataUrlByteSize(rawDataUrl);

  if (rawBytes <= SKIP_COMPRESSION_THRESHOLD) {
    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: file.name || 'pasted-image.png',
      mimeType: file.type,
      role,
      dataUrl: rawDataUrl,
      sizeBytes: rawBytes,
    };
  }

  const img = await loadHtmlImage(rawDataUrl);
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  const longest = Math.max(width, height);
  if (longest > MAX_DIMENSION) {
    const scale = MAX_DIMENSION / longest;
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas is unavailable for image compression.');
  }
  ctx.drawImage(img, 0, 0, width, height);

  // Compress as JPEG (or WEBP if original was WEBP) stepping quality down until under budget.
  const outMime: AllowedImageMime = file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
  let bestUrl = '';
  let bestBytes = Infinity;

  for (const quality of [0.84, 0.7, 0.55, 0.42]) {
    const candidate = canvas.toDataURL(outMime, quality);
    const bytes = dataUrlByteSize(candidate);
    if (bytes < bestBytes) {
      bestUrl = candidate;
      bestBytes = bytes;
    }
    if (bytes <= MAX_COMPRESSED_IMAGE_BYTES) break;
  }

  if (bestBytes > MAX_COMPRESSED_IMAGE_BYTES) {
    throw new Error(`"${file.name}" is still too large after compression. Try a smaller screenshot.`);
  }

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: file.name || 'pasted-image.jpg',
    mimeType: outMime,
    role,
    dataUrl: bestUrl,
    sizeBytes: bestBytes,
  };
}
