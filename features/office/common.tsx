'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Paperclip, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { useLive } from '@/hooks/use-live';
import { fetchOfficeFile, fetchOfficeLookups, type Upload } from '@/services/office';
import { toast } from '@/stores/toast-store';

export const DOC_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
export const IMG_TYPES = ['image/jpeg', 'image/png'];
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const hhmm = () => new Date().toTimeString().slice(0, 5);

const readBase64 = (file: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
  r.onerror = () => reject(new Error('The file could not be read'));
  r.readAsDataURL(file);
});

export function useOfficeLookups() {
  const { ready, institute_id } = useLive();
  return useQuery({ queryKey: ['live', 'office-lookups', institute_id], queryFn: fetchOfficeLookups, enabled: ready, staleTime: 0, retry: false });
}

export function useDebounced(value: string, ms = 350) {
  const [v, setV] = React.useState(value);
  React.useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/** Opens a stored file in a new tab (the server sends it as base64, so no public link is needed). */
export function OpenFile({ path, label, type }: { path: string; label?: string; type?: string | null }) {
  const [busy, setBusy] = React.useState(false);
  const open = async () => {
    setBusy(true);
    try {
      const d = await fetchOfficeFile(path);
      const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(d.content), (c) => c.charCodeAt(0))], { type: d.mime }));
      window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) { toast.error('Cannot open the file', (err as Error).message); } finally { setBusy(false); }
  };
  return <Button type="button" size="sm" variant="ghost" onClick={open} disabled={busy} aria-label={label ?? 'View file'}><Paperclip className="size-3.5" />{busy ? 'Opening' : label ?? (type || 'file').toUpperCase()}</Button>;
}

/** A file the user picked (name + base64), 'remove' to clear the stored one, null to leave it as it is. */
export type Pending = { name: string; content: string } | 'remove' | null;

/** The upload value to send with a save, under the API's key: absent keeps, null removes, an object replaces. */
export function uploadOf(p: Pending, key: 'file' | 'photo' = 'file'): Record<string, Upload> {
  if (p === null) return {};
  return { [key]: p === 'remove' ? null : { file_name: p.name, content: p.content } };
}

export function UploadField({ label = 'Attachment', helper, types, maxBytes, stored, storedOpen, value, onChange, error, onError }: {
  label?: string; helper: string; types: string[]; maxBytes: number; stored: boolean; storedOpen?: React.ReactNode; value: Pending;
  onChange: (p: Pending) => void; error?: string; onError: (msg: string | undefined) => void;
}) {
  const mb = Math.round(maxBytes / 1048576);
  return (
    <Field label={label} error={error} helper={helper}>
      {(a) => (
        <div className="space-y-2">
          <input {...a} type="file" accept={types.join(',')} className="block w-full text-sm file:mr-3 file:rounded-control file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-sm"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              if (!types.includes(f.type)) { onError(`Only ${types.map((t) => t.split('/')[1].replace('jpeg', 'JPG').toUpperCase()).join(', ')} files can be uploaded.`); e.target.value = ''; return; }
              if (f.size > maxBytes) { onError(`The file is larger than ${mb} MB.`); e.target.value = ''; return; }
              onError(undefined);
              onChange({ name: f.name, content: '' });
              try { onChange({ name: f.name, content: await readBase64(f) }); } catch (err) { toast.error('Not read', (err as Error).message); onChange(null); }
            }} />
          {value && value !== 'remove' && <p className="text-support text-text-secondary">New file: {value.name}{stored ? ' (replaces the stored one)' : ''}</p>}
          {stored && !value && storedOpen && <p className="flex items-center gap-2 text-support text-text-secondary">A file is stored. {storedOpen}</p>}
          {value === 'remove' && <p className="text-support text-danger-fg">The stored file will be removed when you save.</p>}
          {(stored || value) && <Button type="button" size="sm" variant="ghost" onClick={() => onChange(value ? null : 'remove')}><X className="size-3.5" />{value === 'remove' ? 'Keep the stored file' : value ? 'Clear the new file' : 'Remove the stored file'}</Button>}
        </div>
      )}
    </Field>
  );
}

export const kindLabel = (t?: string | null) => (t ? t.toUpperCase() : 'FILE');
