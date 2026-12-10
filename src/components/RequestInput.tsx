import { useRef, useState } from 'react';
import { hasPersonalData, MAX_CHARS, PERSONAL_DATA_WARNING } from '../../shared/guard';
import {
  formatBytes,
  MAX_ATTACHMENT_COUNT,
  prepareImageAttachment,
  type AttachmentRole,
  type ImageAttachment,
} from '../lib/images';
import { transcribeImages } from '../lib/api';
import { AlertIcon, CloseIcon, ImageUploadIcon } from './Icons';

const EXAMPLES: { id: string; label: string; text: string }[] = [
  {
    id: 'website',
    label: 'Website',
    text: 'Hi, I need a website for my bakery. Should look modern, people can order cakes online. Budget is not too high. Need it before Diwali. Also maybe an app later.',
  },
  {
    id: 'app',
    label: 'Mobile app',
    text: 'Make me a mobile app for my gym with a loyalty program, Android and iOS, ready in 6 weeks.',
  },
  {
    id: 'hinglish',
    label: 'Hinglish',
    text: 'mujhe ek website chahiye jo modern ho, sasta aur jaldi chahiye, customers WhatsApp par order kar sakein',
  },
];

export interface RequestInputProps {
  text: string;
  onTextChange: (t: string) => void;
  images: ImageAttachment[];
  onImagesChange: (imgs: ImageAttachment[]) => void;
  busy: boolean;
  error: string | null;
  onAnalyse: () => void;
}

export function RequestInput({
  text,
  onTextChange,
  images,
  onImagesChange,
  busy,
  error,
  onAnalyse,
}: RequestInputProps) {
  const [dragging, setDragging] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [transcribeNote, setTranscribeNote] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const overLimit = text.length > MAX_CHARS;
  const personalData = hasPersonalData(text);
  const clientMsgImages = images.filter((i) => i.role === 'client_message');
  const pendingTranscribe = clientMsgImages.filter((i) => !i.transcribed);

  async function addFiles(fileList: FileList | File[]) {
    setAttachError(null);
    setTranscribeNote(null);
    const files = Array.from(fileList);
    if (!files.length) return;

    const remaining = MAX_ATTACHMENT_COUNT - images.length;
    if (remaining <= 0) {
      setAttachError(`You can attach up to ${MAX_ATTACHMENT_COUNT} images.`);
      return;
    }

    const accepted = files.slice(0, remaining);
    const next: ImageAttachment[] = [...images];
    const errors: string[] = [];

    for (const f of accepted) {
      try {
        next.push(await prepareImageAttachment(f, 'client_message'));
      } catch (e) {
        errors.push(e instanceof Error ? e.message : `Could not attach "${f.name}".`);
      }
    }

    if (files.length > remaining) {
      errors.push(`Only ${MAX_ATTACHMENT_COUNT} images can be attached at once.`);
    }

    onImagesChange(next);
    if (errors.length) setAttachError(errors.join(' '));
  }

  function updateRole(id: string, role: AttachmentRole) {
    setTranscribeNote(null);
    onImagesChange(
      images.map((img) => (img.id === id ? { ...img, role, transcribed: false } : img)),
    );
  }

  function removeImage(id: string) {
    setAttachError(null);
    onImagesChange(images.filter((img) => img.id !== id));
  }

  async function handleTranscribe() {
    if (!clientMsgImages.length || transcribing) return;
    setTranscribing(true);
    setAttachError(null);
    setTranscribeNote(null);
    try {
      const transcript = await transcribeImages(
        clientMsgImages.map((img) => ({ mimeType: img.mimeType, dataUrl: img.dataUrl })),
      );
      const combined = text.trim() ? `${text.trim()}\n\n${transcript}` : transcript;
      onTextChange(combined);
      onImagesChange(
        images.map((img) => (img.role === 'client_message' ? { ...img, transcribed: true } : img)),
      );
      setTranscribeNote('Transcribed into the box above. Review and edit the text before clicking Create a brief.');
    } catch (e) {
      // Preserve both the user's text and all attached images on failure.
      setAttachError(e instanceof Error ? e.message : 'Could not transcribe image(s).');
    } finally {
      setTranscribing(false);
    }
  }

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      {/* Short hero + 3-step how-it-works line */}
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Clear requirements, before the first line of code.
        </h1>
        <p className="text-base text-slate-600">
          Turn a messy client message into verified requirements, open gaps, and ranked questions.
        </p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs font-medium text-slate-600">
          <span><span className="text-indigo-700">1.</span> Paste or attach message</span>
          <span aria-hidden="true" className="text-slate-400">·</span>
          <span><span className="text-indigo-700">2.</span> Review confirmed vs. unclear</span>
          <span aria-hidden="true" className="text-slate-400">·</span>
          <span><span className="text-indigo-700">3.</span> Copy a verified brief</span>
        </p>
      </div>

      {/* Main input card */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="req" className="text-sm font-semibold text-slate-900">
            Client request
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">Examples:</span>
            {EXAMPLES.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => { onTextChange(ex.text); setTranscribeNote(null); }}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                {ex.label}
              </button>
            ))}
          </div>
        </div>

        <textarea
          id="req"
          name="request"
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          onPaste={(e) => {
            const pastedImages = Array.from(e.clipboardData?.items ?? [])
              .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
              .map((item) => item.getAsFile())
              .filter((f): f is File => Boolean(f));
            if (pastedImages.length > 0) {
              e.preventDefault();
              void addFiles(pastedImages);
            }
          }}
          rows={6}
          className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
          placeholder="Paste the client's WhatsApp message, email, or screenshot text here…"
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-500">
            Tip: you can also paste screenshots (<kbd className="rounded border border-slate-200 bg-slate-100 px-1 py-0.5 font-mono text-[11px]">Ctrl+V</kbd>).
          </span>
          <span className={overLimit ? 'font-semibold text-amber-800' : 'text-slate-500'}>
            {text.length} / {MAX_CHARS}
          </span>
        </div>

        {overLimit && (
          <p role="status" className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>This message is over {MAX_CHARS} characters, so only the first {MAX_CHARS} will be analysed.</span>
          </p>
        )}

        {personalData && (
          <p role="status" className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>{PERSONAL_DATA_WARNING}</span>
          </p>
        )}

        {/* Image attachments dropzone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer?.files?.length) void addFiles(e.dataTransfer.files);
          }}
          className={`mt-4 rounded-lg border border-dashed p-3 transition-colors ${
            dragging ? 'border-indigo-500 bg-indigo-50' : 'border-slate-300 bg-slate-50'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm text-slate-700">
              <ImageUploadIcon className="h-5 w-5 shrink-0 text-slate-500" />
              <span>
                Attach up to {MAX_ATTACHMENT_COUNT} images <span className="text-xs text-slate-500">(JPG, PNG, WEBP)</span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                id="image-upload"
                name="image-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="sr-only"
                onChange={(e) => {
                  if (e.target.files?.length) void addFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                disabled={images.length >= MAX_ATTACHMENT_COUNT || transcribing}
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50"
              >
                Add images ({images.length}/{MAX_ATTACHMENT_COUNT})
              </button>
            </div>
          </div>

          {images.length > 0 && (
            <ul className="mt-3 grid gap-3 sm:grid-cols-3">
              {images.map((img) => (
                <li key={img.id} className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-2">
                  <div className="relative flex h-24 items-center justify-center overflow-hidden rounded bg-slate-100">
                    <img src={img.dataUrl} alt={img.name} className="h-full w-full object-contain" />
                    <button
                      type="button"
                      aria-label={`Remove ${img.name}`}
                      onClick={() => removeImage(img.id)}
                      className="absolute top-1 right-1 rounded-md border border-slate-200 bg-white p-1 text-slate-700 shadow-xs hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    >
                      <CloseIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    <p className="truncate text-xs font-medium text-slate-800" title={img.name}>
                      {img.name} <span className="font-normal text-slate-500">({formatBytes(img.sizeBytes)})</span>
                    </p>
                    <label htmlFor={`role-${img.id}`} className="sr-only">
                      Image type for {img.name}
                    </label>
                    <select
                      id={`role-${img.id}`}
                      name={`role-${img.id}`}
                      value={img.role}
                      onChange={(e) => updateRole(img.id, e.target.value as AttachmentRole)}
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 focus:outline-2 focus:outline-indigo-500"
                    >
                      <option value="client_message">Client message (transcribe)</option>
                      <option value="design_reference">Design reference (browser only)</option>
                    </select>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {clientMsgImages.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
              <p className="text-xs text-slate-600">
                {pendingTranscribe.length > 0
                  ? 'Transcribe "Client message" image(s) so you can review and edit the text before analysis.'
                  : 'Message image(s) transcribed. Review the text above, then click Create a brief.'}
              </p>
              <button
                type="button"
                disabled={transcribing || busy}
                onClick={handleTranscribe}
                className="rounded-lg border border-indigo-600 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50"
              >
                {transcribing ? 'Transcribing…' : 'Transcribe message image(s)'}
              </button>
            </div>
          )}

          {attachError && (
            <p role="alert" className="mt-2 flex items-start gap-1.5 text-xs font-medium text-red-700">
              <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{attachError}</span>
            </p>
          )}
          {transcribeNote && (
            <p role="status" className="mt-2 text-xs font-medium text-emerald-800">
              {transcribeNote}
            </p>
          )}
        </div>

        {/* Primary action + loading/error feedback */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busy || transcribing || !text.trim()}
            onClick={onAnalyse}
            className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Analysing…' : 'Create a brief'}
          </button>
          {!text.trim() && (
            <span className="text-xs text-slate-500">
              {clientMsgImages.length > 0
                ? 'Transcribe your message image or type text to continue.'
                : 'Paste a message or pick an example above to start.'}
            </span>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
            <span>{error}</span>
          </p>
        )}
      </div>

      {/* Accurate privacy statement */}
      <p className="rounded-lg border border-slate-200 bg-slate-100 p-3 text-xs leading-5 text-slate-700">
        <strong>Privacy:</strong> Your request text and any &ldquo;Client message&rdquo; images are sent to Google Gemini for
        analysis or transcription, and are never logged or stored by this server. Remove names, emails, and phone numbers if
        you can. &ldquo;Design reference&rdquo; images stay in your browser only. Your draft text is saved only for this browser
        session.
      </p>
    </section>
  );
}
