'use client';
import * as React from 'react';
import { Download, Paperclip, X } from 'lucide-react';
import { toast } from '@/stores/toast-store';
import type { StoredFile } from '@/services/lms';

/** Attachments of LMS work: sent to the API as base64, fetched back through the API so they stay behind sign-in. */

export const ATTACHMENT_MAX_MB = 5;
export const ATTACHMENT_ACCEPT = '.jpg,.jpeg,.png,.gif,.webp,.pdf,.txt,.doc,.docx,.ppt,.pptx,.xls,.xlsx';

export const readAsDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(new Error('The file could not be read.'));
  reader.readAsDataURL(file);
});

export const toAttachment = async (file: File) => ({ name: file.name, content: await readAsDataUrl(file) });

/** Always saved to disk, never rendered: older files can be of any type. */
function saveStoredFile({ name, mime, content }: StoredFile) {
  const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(content), (c) => c.charCodeAt(0))], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function FileLink({ label, load }: { label: string; load: () => Promise<StoredFile> }) {
  const [busy, setBusy] = React.useState(false);
  return (
    <button
      type="button" disabled={busy}
      className="inline-flex items-center gap-1 text-support font-semibold text-primary hover:underline disabled:opacity-50"
      onClick={async () => {
        setBusy(true);
        try { saveStoredFile(await load()); } catch (e) { toast.error('File not downloaded', (e as Error).message); } finally { setBusy(false); }
      }}
    >
      <Download className="size-3.5" aria-hidden />{busy ? 'Downloading…' : label}
    </button>
  );
}

/** One-line file chooser for a table row. */
export function RowFile({ label, file, onChange }: { label: string; file: File | undefined; onChange: (f: File | undefined) => void }) {
  const ref = React.useRef<HTMLInputElement>(null);
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" aria-label={label} onClick={() => ref.current?.click()} className="inline-flex max-w-[12rem] items-center gap-1 text-support font-semibold text-primary hover:underline">
        <Paperclip className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{file ? file.name : 'Attach file'}</span>
      </button>
      {file && <button type="button" aria-label={`Remove ${file.name}`} onClick={() => onChange(undefined)} className="flex size-6 items-center justify-center rounded-control hover:bg-danger/10 hover:text-danger-fg"><X className="size-3.5" /></button>}
      <input
        ref={ref} type="file" className="sr-only" accept={ATTACHMENT_ACCEPT} tabIndex={-1}
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = '';
          if (!picked) return;
          if (picked.size > ATTACHMENT_MAX_MB * 1024 * 1024) { toast.error('File not added', `${picked.name} is larger than ${ATTACHMENT_MAX_MB} MB.`); return; }
          onChange(picked);
        }}
      />
    </div>
  );
}
