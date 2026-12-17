import { useRef, useState } from 'react';
import {
  formatBytes,
  MAX_ATTACHMENT_COUNT,
  prepareImageAttachment,
  type AttachmentRole,
  type ImageAttachment,
} from '../lib/images';
import { transcribeImages } from '../lib/api';
import { AlertIcon, CloseIcon, ImageUploadIcon } from './Icons';
import { MicButton } from './MicButton';

export function StyleAttachments({
  text,
  onTextChange,
  images,
  onImagesChange,
  styleNotes = '',
  onStyleNotesChange,
  busy,
  onWorking,
}: {
  text: string;
  onTextChange: (text: string) => void;
  images: ImageAttachment[];
  onImagesChange: (images: ImageAttachment[]) => void;
  styleNotes?: string;
  onStyleNotesChange?: (notes: string) => void;
  busy: boolean;
  onWorking: (value: boolean) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [transcribeNote, setTranscribeNote] = useState<string | null>(null);
  const [notesDictated, setNotesDictated] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const styleNotesRef = useRef<HTMLTextAreaElement>(null);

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

    if (busy) return;
    onWorking(true);
    const accepted = files.slice(0, remaining);
    const next: ImageAttachment[] = [...images];
    const errors: string[] = [];

    for (const f of accepted) {
      try {
        next.push(await prepareImageAttachment(f, 'design_reference'));
      } catch (e) {
        errors.push(e instanceof Error ? e.message : `Could not attach "${f.name}".`);
      }
    }

    if (files.length > remaining) {
      errors.push(`Only ${MAX_ATTACHMENT_COUNT} images can be attached at once.`);
    }

    onImagesChange(next);
    onWorking(false);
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
    if (!pendingTranscribe.length || transcribing || busy) return;
    setTranscribing(true);
    onWorking(true);
    setAttachError(null);
    setTranscribeNote(null);
    try {
      const transcript = await transcribeImages(
        pendingTranscribe.map((img) => ({ mimeType: img.mimeType, dataUrl: img.dataUrl })),
      );
      const combined = text.trim() ? `${text.trim()}\n\n${transcript}` : transcript;
      onTextChange(combined);
      onImagesChange(
        images.map((img) => (img.role === 'client_message' ? { ...img, transcribed: true } : img)),
      );
      setTranscribeNote('Transcription added. Use Back to request to review the text.');
    } catch (e) {
      // Preserve both the user's text and all attached images on failure.
      setAttachError(e instanceof Error ? e.message : 'Could not transcribe image(s).');
    } finally {
      setTranscribing(false);
      onWorking(false);
    }
  }

  return (
    <fieldset disabled={busy} className="space-y-3 pt-2">
          <div className="ui-header-divider">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Reference images &amp; notes</h3>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              Optional screenshots, mockups, or extra styling notes.
            </p>
          </div>
          {/* Image attachments dropzone */}
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer?.files?.length) void addFiles(e.dataTransfer.files);
            }}
            className={`mt-3 rounded-lg border border-dashed p-3 transition-colors ${
              dragging ? 'border-indigo-600 bg-indigo-50 dark:border-indigo-400 dark:bg-indigo-950/60' : 'border-[#D4D4D8] bg-[#FAFAFA] dark:border-[#3A3A44] dark:bg-[#1C1C21]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                <ImageUploadIcon className="h-5 w-5 shrink-0 text-zinc-500 dark:text-zinc-400" />
                <span>
                  Attach up to {MAX_ATTACHMENT_COUNT} images <span className="text-xs text-zinc-600 dark:text-zinc-400">(JPG, PNG, WEBP)</span>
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
                  aria-label="Attach up to 3 images (JPG, PNG, WEBP)"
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
                  className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Add images ({images.length}/{MAX_ATTACHMENT_COUNT})
                </button>
              </div>
            </div>

            {images.length > 0 && (
              <ul className="mt-3 grid gap-3 sm:grid-cols-3">
                {images.map((img) => (
                  <li key={img.id} className="ui-tile flex flex-col justify-between rounded-lg p-2">
                    <div className="relative flex h-24 items-center justify-center overflow-hidden rounded-md bg-zinc-100 dark:bg-zinc-950">
                      <img src={img.dataUrl} alt={img.name} className="h-full w-full object-contain" />
                      <button
                        type="button"
                        aria-label={`Remove ${img.name}`}
                        onClick={() => removeImage(img.id)}
                        className="absolute top-1 right-1 rounded-md border border-zinc-200 bg-white p-1 text-zinc-700 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        <CloseIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-2 space-y-1.5">
                      <p className="truncate text-xs font-medium text-zinc-800 dark:text-zinc-200" title={img.name}>
                        {img.name} <span className="font-normal text-zinc-600 dark:text-zinc-400">({formatBytes(img.sizeBytes)})</span>
                      </p>
                      <label htmlFor={`role-${img.id}`} className="sr-only">
                        Image type for {img.name}
                      </label>
                      <select
                        id={`role-${img.id}`}
                        name={`role-${img.id}`}
                        value={img.role}
                        onChange={(e) => updateRole(img.id, e.target.value as AttachmentRole)}
                        className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-800 focus:outline-2 focus:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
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
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  {pendingTranscribe.length > 0
                    ? 'Transcribe "Client message" image(s) so you can review and edit the text before analysis.'
                    : 'Transcription added to your request.'}
                </p>
                <button
                  type="button"
                  disabled={transcribing || busy || !pendingTranscribe.length}
                  onClick={handleTranscribe}
                  className="rounded-lg border border-indigo-600 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50 dark:border-indigo-400 dark:bg-zinc-900 dark:text-indigo-300 dark:hover:bg-indigo-950/60"
                >
                  {transcribing ? 'Transcribing…' : 'Transcribe message image(s)'}
                </button>
              </div>
            )}

            {attachError && (
              <p role="alert" className="mt-2 flex items-start gap-1.5 text-xs font-medium text-red-700 dark:text-red-400">
                <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{attachError}</span>
              </p>
            )}
            {transcribeNote && (
              <p role="status" className="mt-2 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                {transcribeNote}
              </p>
            )}
          </div>

      {onStyleNotesChange && (
        <div className="mt-4 space-y-1.5">
          <label htmlFor="style-notes" className="block text-xs font-medium text-zinc-800 dark:text-zinc-200">
            Style notes (optional)
          </label>
          <div className="ui-tile overflow-hidden rounded-lg focus-within:ring-1 focus-within:ring-indigo-600 dark:focus-within:ring-indigo-400">
            <textarea
              ref={styleNotesRef}
              id="style-notes"
              name="styleNotes"
              rows={2}
              value={styleNotes}
              onChange={(e) => {
                setNotesDictated(false);
                onStyleNotesChange(e.target.value);
              }}
              placeholder="Describe any look, colours, or visual notes in your own words…"
              className="block w-full resize-y bg-transparent px-3 pt-2 pb-1.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
            <div className="border-t border-zinc-100 bg-zinc-50 px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/80">
              <MicButton
                targetRef={styleNotesRef}
                value={styleNotes}
                onChange={onStyleNotesChange}
                dictated={notesDictated}
                onDictatedChange={setNotesDictated}
                disabled={busy}
                fieldLabel="style notes"
              />
            </div>
          </div>
        </div>
      )}

    </fieldset>
  );
}
