'use client';

import { useState } from 'react';
import { Button } from '@/features/documents/components/ui/button';
import type { ChapterSource } from '../_lib/idms-api';

const LICENCES = [
  { value: 'cc-by', label: 'CC BY' },
  { value: 'cc-by-sa', label: 'CC BY-SA' },
  { value: 'cc0', label: 'CC0' },
  { value: 'public-domain', label: 'Public domain' },
];

const field = 'mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800';

/** An optional extra source for a chapter whose topics the automatic search could not fill. */
export function ChapterSourceForm({ busy, onAdd }: { busy: boolean; onAdd: (source: ChapterSource) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  const [license, setLicense] = useState('cc-by');
  const [rights, setRights] = useState(false);

  if (!open)
    return (
      <Button size="sm" variant="outline" className="ml-5 mt-1 h-7 bg-white text-[11px]" disabled={busy} onClick={() => setOpen(true)}>
        Add a source (optional)
      </Button>
    );

  return (
    <div className="ml-5 mt-1 space-y-1.5 rounded border border-slate-200 bg-white p-2 text-[11px] text-slate-600">
      <label className="block">
        Title
        <input value={title} onChange={(e) => setTitle(e.target.value)} className={field} />
      </label>
      <label className="block">
        PDF file
        <input type="file" accept="application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className={field} />
      </label>
      {!file && (
        <>
          <label className="block">
            Or the address of an openly licensed page
            <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" className={field} />
          </label>
          <label className="block">
            Its licence
            <select value={license} onChange={(e) => setLicense(e.target.value)} className={field}>
              {LICENCES.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      <label className="flex items-start gap-1.5">
        <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} />
        The institute may legally store and use this material.
      </label>
      <div className="flex gap-2">
        <Button
          size="sm"
          className="h-7 text-[11px]"
          disabled={busy || !rights || !title.trim() || (!file && !url.trim())}
          onClick={() =>
            void onAdd(file ? { title: title.trim(), file } : { title: title.trim(), url: url.trim(), license }).then(() => setRights(false))
          }
        >
          Add source
        </Button>
        <Button size="sm" variant="outline" className="h-7 bg-white text-[11px]" disabled={busy} onClick={() => setOpen(false)}>
          Close
        </Button>
      </div>
    </div>
  );
}
