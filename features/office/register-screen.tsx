'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, SearchInput } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import { deleteRegister, fetchRegister, saveRegister, type RegisterKind, type RegisterRow } from '@/services/office';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { FormDialog } from '@/features/exam/common';
import { day, HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { DOC_TYPES, OpenFile, UploadField, today, uploadOf, useDebounced, useOfficeLookups, type Pending } from './common';

const TEXT = {
  inward: { noun: 'inward', title: 'Inward register', add: 'Add inward', party: 'From place', numberLabel: 'Inward number', dateLabel: 'Inward date' },
  outward: { noun: 'outward', title: 'Outward register', add: 'Add outward', party: 'To place', numberLabel: 'Outward number', dateLabel: 'Outward date' },
} as const;

/** Add Inward / Add Outward: letters and documents received or sent, numbered per academic year. */
export function OfficeRegisterScreen({ kind }: { kind: RegisterKind }) {
  const T = TEXT[kind];
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const [search, setSearch] = React.useState('');
  const term = useDebounced(search.trim());
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState(25);
  const [editing, setEditing] = React.useState<RegisterRow | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<RegisterRow | null>(null);
  React.useEffect(() => { setPage(1); }, [term, from, to]);
  const q = useQuery({
    queryKey: ['live', 'office-register', kind, institute_id, term, from, to, page, size],
    queryFn: () => fetchRegister(kind, { q: term || undefined, from: from || undefined, to: to || undefined, page, per_page: size }), enabled: ready, staleTime: 0, retry: false,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'office-register', kind] });
  if (!ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  const { data: rows, meta } = q.data;
  const filtered = !!(term || from || to);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-72 max-w-full"><SearchInput aria-label={`Search ${T.noun} entries`} placeholder="Search subject, number or place" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} /></div>
          <div className="w-40"><DatePicker aria-label="From date" placeholder="From date" value={from} onValueChange={setFrom} /></div>
          <div className="w-40"><DatePicker aria-label="To date" placeholder="To date" value={to} min={from || undefined} onValueChange={setTo} /></div>
        </div>
        <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />{T.add}</Button>
      </div>
      {rows.length === 0 ? <Card><EmptyState title={filtered ? 'Nothing matches' : `No ${T.noun} entries yet`} description={filtered ? 'Try a different search or dates.' : `This academic year's ${T.noun} register is empty. Next number is ${meta.next_number}.`} /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[52rem]`}>
              <thead className={HEAD}><tr><th className={TH}>No.</th><th className={TH}>Date</th><th className={TH}>Subject</th><th className={TH}>{T.party}</th><th className={TH}>File</th><th className={TH}>Attachment</th><th className={`${TH} w-24 text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className={`${TD} font-medium`}>{r.number}</td>
                    <td className={TD}>{day(r.date)}</td>
                    <td className={TD}><span className="font-medium">{r.title}</span>{r.description && <span className="block max-w-xs truncate text-support text-text-secondary">{r.description}</span>}</td>
                    <td className={TD}>{r.place || '-'}</td>
                    <td className={TD}>{r.file_name || '-'}{r.file_location && <span className="block text-support text-text-secondary">{r.file_location}</span>}</td>
                    <td className={TD}>{r.has_file ? <OpenFile path={`office/${kind}/${r.id}/file`} type={r.file_type} /> : '-'}</td>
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
      {editing && <RegisterDialog kind={kind} row={editing === 'new' ? null : editing} nextNumber={meta.next_number} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun={`${T.noun} entry`} onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Entry deleted', (await deleteRegister(kind, removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function RegisterDialog({ kind, row, nextNumber, onClose, onSaved }: { kind: RegisterKind; row: RegisterRow | null; nextNumber: number; onClose: () => void; onSaved: () => void }) {
  const T = TEXT[kind];
  const lk = useOfficeLookups();
  const syear = Number((lk.data?.academic_year ?? '').slice(0, 4)) || new Date().getFullYear();
  const baseYears = Array.from({ length: 8 }, (_, i) => `${syear - 5 + i}-${syear - 4 + i}`);
  const [v, setV] = React.useState({ date: row?.date ?? today(), title: row?.title ?? '', description: row?.description ?? '', place_id: row ? String(row.place_id) : '', file_location_id: row ? String(row.file_location_id) : '', academic_year: row?.academic_year ?? '' });
  const [file, setFile] = React.useState<Pending>(null);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const set = (k: keyof typeof v, x: string) => setV((s) => ({ ...s, [k]: x }));
  const academicYear = v.academic_year || lk.data?.academic_year || '';
  const years = baseYears.includes(academicYear) || !academicYear ? baseYears : [academicYear, ...baseYears]; // an older entry keeps its own year
  if (lk.isLoading) return <FormDialog open size="md" title={row ? `Edit ${T.noun}` : T.add} onClose={onClose} onSubmit={(e) => e.preventDefault()} saving><Loading /></FormDialog>;
  const places = (lk.data?.places ?? []).map((p) => ({ value: String(p.id), label: p.title }));
  const files = (lk.data?.file_locations ?? []).map((f) => ({ value: String(f.id), label: f.file_location ? `${f.title} (${f.file_location})` : f.title }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!v.place_id) bad.place_id = 'Choose the place.';
    if (!v.file_location_id) bad.file_location_id = 'Choose the file.';
    if (!v.title.trim()) bad.title = 'Subject is required.';
    if (!v.date) bad.date = 'Date is required.';
    if (file && file !== 'remove' && !file.content) bad.file = 'The file is still being read. Try again.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      const body = { place_id: Number(v.place_id), file_location_id: Number(v.file_location_id), title: v.title.trim(), description: v.description.trim(), date: v.date, academic_year: academicYear, ...uploadOf(file) };
      toast.success('Saved', (await saveRegister(kind, row?.id ?? null, body)).message); onSaved();
    } catch (err) {
      if (err instanceof LiveError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, x]) => [k, x[0]])));
      toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };

  return (
    <FormDialog open size="lg" title={row ? `Edit ${T.noun} entry` : T.add} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={T.numberLabel} helper={row ? undefined : 'Given when you save.'}>{(a) => <Input {...a} readOnly value={row ? row.number : String(nextNumber)} />}</Field>
        <Field label={T.dateLabel} required error={errors.date}>{(a) => <DatePicker id={a.id} value={v.date} onValueChange={(x) => set('date', x)} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />}</Field>
        <Field label={T.party} required error={errors.place_id} helper={places.length === 0 ? 'Add places in Place master first.' : undefined}>{(a) => <Select {...a} value={v.place_id} placeholder="Choose place" options={places} onValueChange={(x) => set('place_id', x)} />}</Field>
        <Field label="Academic year" required error={errors.academic_year}>{(a) => <Select {...a} value={academicYear} options={years.map((y) => ({ value: y, label: y }))} onValueChange={(x) => set('academic_year', x)} />}</Field>
        <div className="sm:col-span-2"><Field label="Subject" required error={errors.title}>{(a) => <Input {...a} maxLength={50} value={v.title} onChange={(e) => set('title', e.target.value)} />}</Field></div>
        <div className="sm:col-span-2"><Field label="Description" error={errors.description}>{(a) => <Input {...a} maxLength={255} value={v.description} onChange={(e) => set('description', e.target.value)} />}</Field></div>
        <div className="sm:col-span-2"><Field label="File" required error={errors.file_location_id} helper={files.length === 0 ? 'Add files in Physical file location first.' : 'The folder or cupboard this paper is kept in.'}>{(a) => <Select {...a} value={v.file_location_id} placeholder="Choose file" options={files} onValueChange={(x) => set('file_location_id', x)} />}</Field></div>
        <div className="sm:col-span-2">
          <UploadField helper="PDF, JPG or PNG, up to 4 MB." types={DOC_TYPES} maxBytes={4 * 1048576} stored={!!row?.has_file} value={file} onChange={setFile} error={errors.file} onError={(m) => setErrors((s) => { const n = { ...s }; if (m) n.file = m; else delete n.file; return n; })}
            storedOpen={row ? <OpenFile path={`office/${kind}/${row.id}/file`} type={row.file_type} /> : undefined} />
        </div>
      </div>
    </FormDialog>
  );
}
