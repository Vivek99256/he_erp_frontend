'use client';
import * as React from 'react';
import { FileText, UploadCloud, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export function FileUpload({ id, files, onFilesChange, accept, maxSizeMB = 5, multiple, disabled, onError, 'aria-describedby': ad, 'aria-invalid': inv }: {
  id?: string; files: File[]; onFilesChange: (f: File[]) => void; accept?: string; maxSizeMB?: number; multiple?: boolean; disabled?: boolean; onError?: (m: string) => void; 'aria-describedby'?: string; 'aria-invalid'?: boolean;
}) {
  const [drag, setDrag] = React.useState(false);
  const ref = React.useRef<HTMLInputElement>(null);
  const take = (list: FileList | null) => {
    if (!list) return;
    const ok: File[] = [];
    for (const f of Array.from(list)) {
      if (f.size > maxSizeMB * 1024 * 1024) { onError?.(`${f.name} exceeds ${maxSizeMB} MB`); continue; }
      ok.push(f);
    }
    onFilesChange(multiple ? [...files, ...ok] : ok.slice(0, 1));
  };
  return (
    <div>
      <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); if (!disabled) take(e.dataTransfer.files); }}
        className={cn('flex flex-col items-center gap-1 rounded-card border-2 border-dashed border-border bg-background/60 px-4 py-6 text-center transition-colors', drag && 'border-primary bg-primary-soft', inv && 'border-danger', disabled && 'opacity-50')}>
        <UploadCloud className="size-6 text-primary" aria-hidden />
        <p className="text-sm"><button type="button" disabled={disabled} onClick={() => ref.current?.click()} className="font-semibold text-primary hover:underline">Choose {multiple ? 'files' : 'a file'}</button> or drag and drop</p>
        <p className="text-support text-text-secondary">Max {maxSizeMB} MB{accept ? ` - ${accept}` : ''}</p>
        <input ref={ref} id={id} type="file" className="sr-only" accept={accept} multiple={multiple} disabled={disabled} aria-describedby={ad} onChange={(e) => { take(e.target.files); e.target.value = ''; }} />
      </div>
      {files.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {files.map((f, i) => (
            <li key={`${f.name}${i}`} className="flex items-center gap-2 rounded-control border border-border bg-surface px-3 py-2 text-sm">
              <FileText className="size-4 text-primary" aria-hidden /><span className="min-w-0 flex-1 truncate">{f.name}</span><span className="text-support text-text-secondary tabular">{(f.size / 1024).toFixed(0)} KB</span>
              <button type="button" aria-label={`Remove ${f.name}`} onClick={() => onFilesChange(files.filter((_, j) => j !== i))} className="flex size-6 items-center justify-center rounded-control hover:bg-danger/10 hover:text-danger-fg"><X className="size-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
