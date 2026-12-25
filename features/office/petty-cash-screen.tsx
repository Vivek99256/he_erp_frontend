'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import { deletePetty, fetchPetty, savePetty, type PettyRow } from '@/services/office';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { FormDialog } from '@/features/exam/common';
import { day, HEAD, inr, Loading, Stat, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { DOC_TYPES, OpenFile, UploadField, today, uploadOf, useOfficeLookups, type Pending } from './common';

const ALL = 'all';

/** Petty Cash: small cash spent, by title, with the bill. */
export function PettyCashScreen() {
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const lk = useOfficeLookups();
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [title, setTitle] = React.useState(ALL);
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState(25);
  const [editing, setEditing] = React.useState<PettyRow | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<PettyRow | null>(null);
  React.useEffect(() => { setPage(1); }, [from, to, title]);
  const q = useQuery({
    queryKey: ['live', 'petty-cash', institute_id, from, to, title, page, size],
    queryFn: () => fetchPetty({ from: from || undefined, to: to || undefined, title_id: title === ALL ? undefined : title, page, per_page: size }), enabled: ready, staleTime: 0, retry: false,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'petty-cash'] });
  if (!ready || q.isLoading || lk.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  const { data: rows, meta } = q.data;
  const titles = lk.data?.petty_titles ?? [];
  const filtered = !!(from || to || title !== ALL);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-40"><DatePicker aria-label="From date" placeholder="From date" value={from} onValueChange={setFrom} /></div>
          <div className="w-40"><DatePicker aria-label="To date" placeholder="To date" value={to} min={from || undefined} onValueChange={setTo} /></div>
          <div className="w-52"><Select aria-label="Title" value={title} onValueChange={setTitle} options={[{ value: ALL, label: 'All titles' }, ...titles.map((t) => ({ value: String(t.id), label: t.title }))]} /></div>
        </div>
        <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Add petty cash</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Stat label={filtered ? 'Spent in this selection' : 'Total spent'} value={inr(meta.amount_total)} hint={`${meta.total} ${meta.total === 1 ? 'entry' : 'entries'}`} /></div>
      {rows.length === 0 ? <Card><EmptyState title={filtered ? 'Nothing matches' : 'No petty cash entries yet'} description={filtered ? 'Try different dates or title.' : titles.length === 0 ? 'Add titles in Petty cash master first, then record spending here.' : 'Add the first entry.'} /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[46rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Date</th><th className={TH}>Title</th><th className={`${TH} text-right`}>Amount</th><th className={TH}>Description</th><th className={TH}>Entered by</th><th className={TH}>Bill</th><th className={`${TH} w-24 text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className={TD}>{day(r.date)}</td>
                    <td className={`${TD} font-medium`}>{r.title}</td>
                    <td className={`${TD} text-right`}>{inr(r.amount)}</td>
                    <td className={TD}>{r.description || '-'}</td>
                    <td className={TD}>{r.entered_by || '-'}</td>
                    <td className={TD}>{r.has_file ? <OpenFile path={`office/petty-cash/${r.id}/file`} type={r.file_type} label="View bill" /> : '-'}</td>
                    <td className={`${TD} text-right`}><span className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" aria-label="Edit entry" onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label="Delete entry" onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button>
                    </span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page - 1} pageCount={meta.last_page} pageSize={size} total={meta.total} onPageChange={(p) => setPage(p + 1)} onPageSizeChange={(n) => { setSize(n); setPage(1); }} sizes={[25, 50, 100]} />
        </Card>
      )}
      {editing && <PettyDialog row={editing === 'new' ? null : editing} titles={titles} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="petty cash entry" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Entry deleted', (await deletePetty(removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function PettyDialog({ row, titles, onClose, onSaved }: { row: PettyRow | null; titles: { id: number; title: string }[]; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = React.useState({ date: row?.date ?? today(), title_id: row ? String(row.title_id) : '', amount: row ? String(row.amount) : '', description: row?.description ?? '' });
  const [file, setFile] = React.useState<Pending>(null);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const set = (k: keyof typeof v, x: string) => setV((s) => ({ ...s, [k]: x }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!v.title_id) bad.title_id = 'Choose the title.';
    if (!/^[1-9][0-9]{0,7}$/.test(v.amount)) bad.amount = 'Enter the amount in whole rupees, at least 1.';
    if (!v.date) bad.date = 'Date is required.';
    if (file && file !== 'remove' && !file.content) bad.file = 'The file is still being read. Try again.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      toast.success('Saved', (await savePetty(row?.id ?? null, { title_id: Number(v.title_id), date: v.date, amount: Number(v.amount), description: v.description.trim(), ...uploadOf(file) })).message); onSaved();
    } catch (err) {
      if (err instanceof LiveError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, x]) => [k, x[0]])));
      toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="md" title={row ? 'Edit petty cash entry' : 'Add petty cash'} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Date" required error={errors.date}>{(a) => <DatePicker id={a.id} value={v.date} onValueChange={(x) => set('date', x)} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />}</Field>
        <Field label="Title" required error={errors.title_id} helper={titles.length === 0 ? 'Add titles in Petty cash master first.' : undefined}>{(a) => <Select {...a} value={v.title_id} placeholder="Choose title" options={titles.map((t) => ({ value: String(t.id), label: t.title }))} onValueChange={(x) => set('title_id', x)} />}</Field>
        <Field label="Amount (₹)" required error={errors.amount}>{(a) => <Input {...a} inputMode="numeric" maxLength={8} value={v.amount} onChange={(e) => set('amount', e.target.value.replace(/\D/g, ''))} />}</Field>
        <div className="sm:col-span-2"><Field label="Description" error={errors.description}>{(a) => <Input {...a} maxLength={255} value={v.description} onChange={(e) => set('description', e.target.value)} />}</Field></div>
        <div className="sm:col-span-2">
          <UploadField label="Bill" helper="PDF, JPG or PNG, up to 4 MB." types={DOC_TYPES} maxBytes={4 * 1048576} stored={!!row?.has_file} value={file} onChange={setFile} error={errors.file} onError={(m) => setErrors((s) => { const n = { ...s }; if (m) n.file = m; else delete n.file; return n; })}
            storedOpen={row ? <OpenFile path={`office/petty-cash/${row.id}/file`} type={row.file_type} label="View bill" /> : undefined} />
        </div>
      </div>
    </FormDialog>
  );
}
