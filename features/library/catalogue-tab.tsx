'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Copy, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { fmtDate, fmtInt, fmtMoney } from '@/lib/mock/gen';
import {
  addCopies, deleteBook, deleteCopy, fetchBooks, fetchCopies, fetchLibraryLookups, saveBook, type LibraryBook, type LibraryLookups,
} from '@/services/library';
import { toast } from '@/stores/toast-store';

const ALL = 'all';
const blank = {
  title: '', sub_title: '', material_resource_type: 'book', author_name: '', isbn_issn: '', classification: '', call_number: '', publisher_name: '', publish_year: '',
  publish_place: '', edition: '', pages: '', language: '', subject: '', price: '', series_title: '', tags: '', notes: '', no_of_items: '1',
};
type Form = typeof blank;

const opts = (l: string[] | undefined, all: string) => [{ value: ALL, label: all }, ...(l ?? []).map((v) => ({ value: v, label: v }))];

/** Book catalogue: search, add and edit books, manage copies. A book cannot be deleted while a copy is on loan. */
export function CatalogueTab() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const lookups = useQuery({ queryKey: ['live', 'library-lookups'], queryFn: fetchLibraryLookups, enabled: ready });
  const [f, setF] = React.useState({ q: '', material: ALL, subject: ALL, status: ALL });
  const [applied, setApplied] = React.useState(f);
  const [page, setPage] = React.useState(1);
  const list = useQuery({
    queryKey: ['live', 'library-books', applied, page],
    queryFn: () => fetchBooks({
      q: applied.q.trim() || undefined, material: applied.material === ALL ? undefined : applied.material,
      subject: applied.subject === ALL ? undefined : applied.subject, status: applied.status === ALL ? undefined : applied.status, page,
    }),
    enabled: ready,
    placeholderData: (prev) => prev,
  });
  const rows = list.data?.data ?? [];
  const meta = list.data?.meta;

  const [editing, setEditing] = React.useState<LibraryBook | 'new' | null>(null);
  const [copiesOf, setCopiesOf] = React.useState<LibraryBook | null>(null);
  const [removing, setRemoving] = React.useState<LibraryBook | null>(null);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['live', 'library-books'] });
    qc.invalidateQueries({ queryKey: ['live', 'library-lookups'] });
    qc.invalidateQueries({ queryKey: ['live', 'library-report'] });
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); setApplied(f); }} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto_auto]">
          <Field label="Search">{(a) => <Input {...a} leading={<Search aria-hidden />} value={f.q} onChange={(e) => setF((s) => ({ ...s, q: e.target.value }))} placeholder="Title, author, ISBN, call no. or copy code" />}</Field>
          <Field label="Type">{(a) => <Select {...a} value={f.material} onValueChange={(v) => setF((s) => ({ ...s, material: v }))} options={opts(lookups.data?.materials, 'All types')} />}</Field>
          <Field label="Subject">{(a) => <Select {...a} value={f.subject} onValueChange={(v) => setF((s) => ({ ...s, subject: v }))} options={opts(lookups.data?.subjects, 'All subjects')} />}</Field>
          <Field label="Availability">{(a) => <Select {...a} value={f.status} onValueChange={(v) => setF((s) => ({ ...s, status: v }))} options={[{ value: ALL, label: 'All' }, { value: 'available', label: 'Copies available' }, { value: 'issued', label: 'On loan' }, { value: 'overdue', label: 'Overdue' }]} />}</Field>
          <Button type="submit" variant="outline"><Search className="size-3.5" />Show</Button>
          <Button type="button" onClick={() => setEditing('new')}><Plus className="size-3.5" />Add book</Button>
        </form>
      </Card>

      <Card className="overflow-hidden">
        {!ready || list.isLoading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : list.isError ? (
          <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title="No books" description={applied.q || applied.status !== ALL ? 'No book matches these filters.' : 'Add the first book to start the catalogue.'} />
        ) : (
          <>
            <p className="border-b border-border px-4 py-2.5 text-sm text-text-secondary">{meta ? `${fmtInt(meta.total)} book${meta.total === 1 ? '' : 's'}` : ''}</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[56rem] text-left text-sm tabular">
                <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                  <tr>
                    <th className="px-4 py-2.5">Book</th><th className="px-4 py-2.5">Type</th><th className="px-4 py-2.5">Call no.</th>
                    <th className="px-4 py-2.5 text-right">Copies</th><th className="px-4 py-2.5 text-right">Available</th><th className="px-4 py-2.5">On loan</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((b) => (
                    <tr key={b.id} className="hover:bg-background/60">
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-navy">{b.title}</p>
                        <p className="text-support text-text-secondary">{[b.author_name, b.publisher_name, b.isbn_issn].filter(Boolean).join(' · ')}</p>
                      </td>
                      <td className="px-4 py-2.5">{b.material_resource_type}</td>
                      <td className="px-4 py-2.5">{b.call_number || '-'}</td>
                      <td className="px-4 py-2.5 text-right">{b.copies}</td>
                      <td className="px-4 py-2.5 text-right">{b.available}</td>
                      <td className="px-4 py-2.5">
                        {b.issued === 0 ? '-' : (
                          <span className="inline-flex items-center gap-2">{b.issued}{b.overdue > 0 && <Badge variant="danger">{b.overdue} overdue</Badge>}</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex gap-1">
                          <Button size="sm" variant="ghost" aria-label={`Copies of ${b.title}`} onClick={() => setCopiesOf(b)}><Copy className="size-3.5" /></Button>
                          <Button size="sm" variant="ghost" aria-label={`Edit ${b.title}`} onClick={() => setEditing(b)}><Pencil className="size-3.5" /></Button>
                          <Button size="sm" variant="ghost" aria-label={`Delete ${b.title}`} onClick={() => setRemoving(b)}><Trash2 className="size-3.5 text-danger-fg" /></Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {meta && meta.last_page > 1 && (
              <div className="flex items-center justify-between border-t border-border p-3">
                <span className="text-support text-text-secondary">Page {meta.page} of {meta.last_page}</span>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((n) => n - 1)}><ChevronLeft className="size-3.5" />Previous</Button>
                  <Button size="sm" variant="outline" disabled={page >= meta.last_page} onClick={() => setPage((n) => n + 1)}>Next<ChevronRight className="size-3.5" /></Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {editing && <BookDialog book={editing === 'new' ? null : editing} lookups={lookups.data} onClose={() => setEditing(null)} onSaved={refresh} />}
      {copiesOf && <CopiesDialog book={copiesOf} onClose={() => setCopiesOf(null)} onChanged={refresh} />}
      <ConfirmDelete
        open={!!removing}
        noun={removing ? `"${removing.title}"` : 'book'}
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          try {
            const res = await deleteBook(removing.id);
            toast.success('Deleted', res.message);
            refresh();
          } catch (err) {
            toast.error('Not deleted', (err as Error).message);
          }
        }}
      />
    </div>
  );
}

function BookDialog({ book, lookups, onClose, onSaved }: { book: LibraryBook | null; lookups: LibraryLookups | undefined; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = React.useState<Form>(() => book ? {
    ...blank, title: book.title, sub_title: book.sub_title ?? '', material_resource_type: book.material_resource_type, author_name: book.author_name ?? '', isbn_issn: book.isbn_issn ?? '',
    classification: book.classification ?? '', call_number: book.call_number ?? '', publisher_name: book.publisher_name ?? '', publish_year: book.publish_year ? String(book.publish_year) : '',
    publish_place: book.publish_place ?? '', edition: book.edition ?? '', pages: book.pages ?? '', language: book.language ?? '', subject: book.subject ?? '',
    price: book.price ? String(book.price) : '', series_title: book.series_title ?? '', tags: book.tags ?? '', notes: book.notes ?? '', no_of_items: '0',
  } : blank);
  const [saving, setSaving] = React.useState(false);
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((s) => ({ ...s, [k]: e.target.value }));
  const text = (k: keyof Form, label: string, extra: { required?: boolean; list?: string; type?: string; helper?: string } = {}) => (
    <Field label={label} required={extra.required} helper={extra.helper}>{(a) => <Input {...a} type={extra.type ?? 'text'} list={extra.list} required={extra.required} value={form[k]} onChange={set(k)} />}</Field>
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body: Record<string, unknown> = { ...form };
      body.publish_year = form.publish_year ? Number(form.publish_year) : null;
      body.price = form.price ? Number(form.price) : null;
      if (book) delete body.no_of_items; else body.no_of_items = Number(form.no_of_items || 0);
      const res = await saveBook(book?.id ?? null, body);
      toast.success(book ? 'Updated' : 'Added', res.message);
      onSaved();
      onClose();
    } catch (err) {
      toast.error('Not saved', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={book ? 'Edit book' : 'Add book'} size="lg">
        <form onSubmit={submit} className="space-y-3">
          <datalist id="lib-materials">{(lookups?.materials ?? []).map((v) => <option key={v} value={v} />)}</datalist>
          <datalist id="lib-authors">{(lookups?.authors ?? []).map((v) => <option key={v} value={v} />)}</datalist>
          <datalist id="lib-publishers">{(lookups?.publishers ?? []).map((v) => <option key={v} value={v} />)}</datalist>
          <datalist id="lib-subjects">{(lookups?.subjects ?? []).map((v) => <option key={v} value={v} />)}</datalist>
          <datalist id="lib-languages">{(lookups?.languages ?? []).map((v) => <option key={v} value={v} />)}</datalist>
          <div className="grid gap-3 sm:grid-cols-2">
            {text('title', 'Title', { required: true })}
            {text('sub_title', 'Sub title')}
            {text('material_resource_type', 'Type', { required: true, list: 'lib-materials', helper: 'Book, journal, thesis...' })}
            {text('author_name', 'Author', { list: 'lib-authors' })}
            {text('isbn_issn', 'ISBN / ISSN', { helper: 'Each ISBN can be catalogued once; add copies instead of a second entry.' })}
            {text('classification', 'Classification no.')}
            {text('call_number', 'Call no.')}
            {text('publisher_name', 'Publisher', { list: 'lib-publishers' })}
            {text('publish_year', 'Publish year', { type: 'number' })}
            {text('publish_place', 'Publish place')}
            {text('edition', 'Edition')}
            {text('pages', 'Pages')}
            {text('language', 'Language', { list: 'lib-languages' })}
            {text('subject', 'Subject', { list: 'lib-subjects' })}
            {text('price', 'Price (₹)', { type: 'number' })}
            {text('series_title', 'Series title')}
            {text('tags', 'Tags')}
            {text('notes', 'Notes')}
            {!book && text('no_of_items', 'Number of copies', { type: 'number', helper: 'Copy codes (L00001...) are generated automatically.' })}
          </div>
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving}>Save</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CopiesDialog({ book, onClose, onChanged }: { book: LibraryBook; onClose: () => void; onChanged: () => void }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['live', 'library-copies', book.id], queryFn: () => fetchCopies(book.id) });
  const [count, setCount] = React.useState('1');
  const [busy, setBusy] = React.useState(false);
  const [removing, setRemoving] = React.useState<{ id: number; code: string } | null>(null);
  const reload = () => { qc.invalidateQueries({ queryKey: ['live', 'library-copies', book.id] }); onChanged(); };

  const add = async () => {
    setBusy(true);
    try {
      const res = await addCopies(book.id, Number(count));
      toast.success('Copies added', res.message);
      reload();
    } catch (err) {
      toast.error('Not added', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const rows = q.data?.data ?? [];
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Copies of ${book.title}`} size="lg">
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Add copies" className="w-32">{(a) => <Input {...a} type="number" min={1} max={200} value={count} onChange={(e) => setCount(e.target.value)} />}</Field>
            <Button type="button" onClick={add} loading={busy}><Plus className="size-3.5" />Add</Button>
          </div>
          {q.isLoading ? <Skeleton className="h-24 w-full" /> : q.isError ? <ErrorState onRetry={() => q.refetch()} /> : rows.length === 0 ? (
            <EmptyState title="No copies" description="Add copies so the book can be issued." />
          ) : (
            <div className="max-h-96 overflow-auto rounded-card border border-border">
              <table className="w-full text-left text-sm tabular">
                <thead className="sticky top-0 border-b border-border bg-background text-support font-semibold text-text-secondary">
                  <tr><th className="px-3 py-2">Copy code</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Held by</th><th className="px-3 py-2">Due</th><th className="px-3 py-2 text-right">Actions</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((c) => (
                    <tr key={c.id}>
                      <td className="px-3 py-2 font-medium text-navy">{c.item_code}</td>
                      <td className="px-3 py-2">{c.on_loan ? (c.overdue ? <Badge variant="danger">Overdue</Badge> : <Badge variant="info">On loan</Badge>) : <Badge variant="success">Available</Badge>}</td>
                      <td className="px-3 py-2">{c.on_loan ? `${c.holder} (${c.enrollment_no ?? '-'})` : '-'}</td>
                      <td className="px-3 py-2">{c.due_date ? fmtDate(c.due_date) : '-'}</td>
                      <td className="px-3 py-2 text-right"><Button size="sm" variant="ghost" aria-label={`Delete copy ${c.item_code}`} onClick={() => setRemoving({ id: c.id, code: c.item_code })}><Trash2 className="size-3.5 text-danger-fg" /></Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-support text-text-secondary">{fmtMoney(book.price)} per copy as catalogued. A copy on loan cannot be deleted.</p>
        </div>
      </DialogContent>
      <ConfirmDelete
        open={!!removing}
        noun={removing ? `copy ${removing.code}` : 'copy'}
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          try {
            const res = await deleteCopy(removing.id);
            toast.success('Deleted', res.message);
            reload();
          } catch (err) {
            toast.error('Not deleted', (err as Error).message);
          }
        }}
      />
    </Dialog>
  );
}
