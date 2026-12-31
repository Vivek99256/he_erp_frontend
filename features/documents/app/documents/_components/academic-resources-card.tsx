'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, RotateCcw } from 'lucide-react';
import { Button } from '@/features/documents/components/ui/button';
import { IdmsApi, type AcademicResource, type AcademicResourceEdit } from '../_lib/idms-api';

const ACCESS_LABEL: Record<AcademicResource['access'], string> = {
  metadata_only: 'Details only',
  link_only: 'Link only',
  unchecked: 'Licence not checked',
  institute_file: 'Institute copy',
  open_licence: 'Open licence',
};

const FIELDS = [
  ['title', 'Title'],
  ['authors', 'Authors'],
  ['publisher', 'Publisher'],
  ['year', 'Year'],
  ['isbn', 'ISBN'],
  ['url', 'Web address'],
] as const;

type Draft = Record<(typeof FIELDS)[number][0], string>;

const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

/** The books and web resources a college syllabus names. Listing them downloads nothing. */
export function AcademicResourcesCard({ documentId }: { documentId: number }) {
  const [items, setItems] = useState<AcademicResource[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<{ id: number; draft: Draft } | null>(null);
  const [attaching, setAttaching] = useState<{ id: number; file: File | null; url: string; rights: boolean } | null>(null);
  // Books searched for without success: only these ask for the institute's own copy.
  const [notFound, setNotFound] = useState<number[]>([]);

  useEffect(() => {
    IdmsApi.getAcademicResources(documentId)
      .then((res) => setItems(res.data))
      .catch((e) => setError(message(e, 'Could not load the resources.')));
  }, [documentId]);

  const run = useCallback(async (action: () => Promise<{ data: AcademicResource[] }>, done?: () => void) => {
    setBusy(true);
    setError(null);
    try {
      setItems((await action()).data);
      done?.();
    } catch (e) {
      setError(message(e, 'Could not save.'));
    } finally {
      setBusy(false);
    }
  }, []);

  const find = (r: AcademicResource) =>
    void run(async () => {
      const res = await IdmsApi.findAcademicResourceCopy(documentId, r.id);
      if (!res.found) setNotFound((ids) => [...ids, r.id]);
      return res;
    });

  const startEdit = (r: AcademicResource) => {
    setAttaching(null);
    setEditing({
      id: r.id,
      draft: {
        title: r.title ?? '',
        authors: r.authors ?? '',
        publisher: r.publisher ?? '',
        year: r.year ? String(r.year) : '',
        isbn: r.isbn ?? '',
        url: r.url ?? '',
      },
    });
  };

  const saveEdit = (r: AcademicResource) => {
    if (!editing) return;
    const changes: AcademicResourceEdit = {};
    for (const [field] of FIELDS) {
      const value = editing.draft[field].trim();
      if (value === String(r[field] ?? '')) continue;
      if (field === 'title') changes.title = value;
      else if (field === 'year') changes.year = value ? Number(value) : null;
      else changes[field] = value || null;
    }
    if (Object.keys(changes).length === 0) return setEditing(null);
    void run(() => IdmsApi.updateAcademicResource(documentId, r.id, changes), () => setEditing(null));
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-slate-800">Books and resources</span>
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          className="h-7 bg-white text-[11px]"
          onClick={() => void run(() => IdmsApi.rescanAcademicResources(documentId))}
        >
          <RotateCcw className="mr-1 size-3" />
          Read again
        </Button>
      </div>

      {error && <p className="rounded bg-red-50 p-2 text-[11px] text-red-700">{error}</p>}

      {items === null ? (
        !error && (
          <p className="flex items-center gap-1 text-[11px] text-slate-500">
            <Loader2 className="size-3 animate-spin" /> Loading…
          </p>
        )
      ) : items.length === 0 ? (
        <p className="text-[11px] text-slate-500">
          No resources found yet. They are read from the syllabus once its extraction has finished.
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((r) => (
            <li key={r.id} className="rounded-md border border-slate-200 bg-white p-2 space-y-1">
              <p className={`font-medium break-words ${r.status === 'rejected' ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
                {r.title ?? r.citation}
              </p>
              {(r.authors || r.publisher || r.year || r.isbn) && (
                <p className="text-[11px] text-slate-600 break-words">
                  {[r.authors, r.publisher, r.year, r.isbn && `ISBN ${r.isbn}`].filter(Boolean).join(' · ')}
                </p>
              )}
              {r.url && (
                <a href={r.url} target="_blank" rel="noopener noreferrer" className="block text-[11px] text-indigo-600 break-all hover:underline">
                  {r.url}
                </a>
              )}
              <div className="flex flex-wrap gap-1 text-[10px] font-medium">
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">{ACCESS_LABEL[r.access] ?? r.access}</span>
                {!!r.units?.length && <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-indigo-800">Unit {r.units.join(', ')}</span>}
                {r.status === 'review' && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">Needs review</span>}
                {r.status === 'rejected' && <span className="rounded-full bg-red-100 px-2 py-0.5 text-red-700">Removed</span>}
              </div>
              {r.status === 'review' && r.reason && <p className="text-[11px] text-amber-800">{r.reason}</p>}
              <details className="text-[11px] text-slate-500">
                <summary className="cursor-pointer">As printed in the syllabus</summary>
                <p className="break-words">{r.citation}</p>
              </details>

              {editing?.id === r.id ? (
                <div className="space-y-1.5 pt-1">
                  {FIELDS.map(([field, label]) => (
                    <label key={field} className="block text-[11px] text-slate-600">
                      {label}
                      <input
                        type={field === 'year' ? 'number' : 'text'}
                        value={editing.draft[field]}
                        onChange={(e) => setEditing({ id: r.id, draft: { ...editing.draft, [field]: e.target.value } })}
                        className="mt-0.5 w-full rounded border border-slate-300 px-2 py-1 text-xs text-slate-800"
                      />
                    </label>
                  ))}
                  <div className="flex gap-2">
                    <Button size="sm" className="h-7 text-[11px]" disabled={busy || !editing.draft.title.trim()} onClick={() => saveEdit(r)}>
                      Save
                    </Button>
                    <Button size="sm" variant="outline" className="h-7 bg-white text-[11px]" disabled={busy} onClick={() => setEditing(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : attaching?.id === r.id ? (
                <div className="space-y-1.5 pt-1 text-[11px] text-slate-600">
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    className="w-full text-[11px]"
                    onChange={(e) => setAttaching({ ...attaching, file: e.target.files?.[0] ?? null })}
                  />
                  <label className="block">
                    Or paste the PDF link
                    <input
                      type="url"
                      placeholder="https://…/book.pdf"
                      value={attaching.url}
                      onChange={(e) => setAttaching({ ...attaching, url: e.target.value })}
                      className="mt-0.5 w-full rounded border border-slate-300 px-2 py-1 text-xs text-slate-800"
                    />
                  </label>
                  <label className="flex items-start gap-1.5">
                    <input type="checkbox" checked={attaching.rights} onChange={(e) => setAttaching({ ...attaching, rights: e.target.checked })} />
                    I confirm that the institute may store and use this file.
                  </label>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      className="h-7 text-[11px]"
                      disabled={busy || (!attaching.file && !attaching.url.trim()) || !attaching.rights}
                      onClick={() => {
                        const { file, url } = attaching;
                        void run(
                          () => (file ? IdmsApi.attachAcademicResourceFile(documentId, r.id, file) : IdmsApi.linkAcademicResource(documentId, r.id, url.trim())),
                          () => setAttaching(null),
                        );
                      }}
                    >
                      Save copy
                    </Button>
                    <Button size="sm" variant="outline" className="h-7 bg-white text-[11px]" disabled={busy} onClick={() => setAttaching(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Button size="sm" variant="outline" className="h-7 bg-white text-[11px]" disabled={busy} onClick={() => startEdit(r)}>
                    Edit
                  </Button>
                  {r.status !== 'approved' && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 bg-white text-[11px]"
                      disabled={busy}
                      onClick={() => void run(() => IdmsApi.updateAcademicResource(documentId, r.id, { status: 'approved' }))}
                    >
                      {r.status === 'rejected' ? 'Restore' : 'Approve'}
                    </Button>
                  )}
                  {r.status !== 'rejected' && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 bg-white text-[11px] text-red-700 hover:bg-red-50"
                      disabled={busy}
                      onClick={() => void run(() => IdmsApi.updateAcademicResource(documentId, r.id, { status: 'rejected' }))}
                    >
                      Remove
                    </Button>
                  )}
                  {/* A book is searched for first; the institute's own copy is asked for only when that found nothing. */}
                  {!r.document_id && r.access !== 'open_licence' && r.kind === 'book' && !notFound.includes(r.id) && (
                    <Button size="sm" className="h-7 text-[11px]" disabled={busy} onClick={() => find(r)}>
                      Find free copy
                    </Button>
                  )}
                  {!r.document_id && notFound.includes(r.id) && r.access !== 'open_licence' && (
                    <>
                      <span className="w-full text-[11px] text-amber-800">No free copy was found.</span>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 bg-white text-[11px]"
                        disabled={busy}
                        onClick={() => {
                          setEditing(null);
                          setAttaching({ id: r.id, file: null, url: '', rights: false });
                        }}
                      >
                        Upload PDF or add link
                      </Button>
                    </>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
