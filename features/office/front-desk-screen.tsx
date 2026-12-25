'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Field } from '@/components/ui/field';
import { Input, SearchInput } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { DatePicker, TimePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import { deleteDesk, fetchDesk, saveDesk, type DeskRow } from '@/services/office';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { FormDialog } from '@/features/exam/common';
import { day, HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { StudentSearchField, type PickedStudent } from '@/features/students/student-search-field';
import { IMG_TYPES, OpenFile, UploadField, hhmm, today, uploadOf, useDebounced, useOfficeLookups, type Pending } from './common';

const TYPES = [{ value: 'parents', label: 'Parent' }, { value: 'other', label: 'Other' }];

/** Front Desk: a visitor who came about a student, whom they met and when. Only an administrator sees every visit; others see the visits they were met in. */
export function FrontDeskScreen() {
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const [search, setSearch] = React.useState('');
  const term = useDebounced(search.trim());
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState(25);
  const [editing, setEditing] = React.useState<DeskRow | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<DeskRow | null>(null);
  React.useEffect(() => { setPage(1); }, [term, from, to]);
  const q = useQuery({
    queryKey: ['live', 'front-desk', institute_id, term, from, to, page, size],
    queryFn: () => fetchDesk({ q: term || undefined, from: from || undefined, to: to || undefined, page, per_page: size }), enabled: ready, staleTime: 0, retry: false,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'front-desk'] });
  if (!ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  const { data: rows, meta } = q.data;
  const filtered = !!(term || from || to);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-64 max-w-full"><SearchInput aria-label="Search visits" placeholder="Search title, description or student" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} /></div>
          <div className="w-40"><DatePicker aria-label="From date" placeholder="From date" value={from} onValueChange={setFrom} /></div>
          <div className="w-40"><DatePicker aria-label="To date" placeholder="To date" value={to} min={from || undefined} onValueChange={setTo} /></div>
        </div>
        <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Add visit</Button>
      </div>
      {rows.length === 0 ? <Card><EmptyState title={filtered ? 'Nothing matches' : 'No front desk visits yet'} description={filtered ? 'Try a different search or dates.' : 'Add the first visit.'} /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[54rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Title</th><th className={TH}>Student</th><th className={TH}>Visitor</th><th className={TH}>Met</th><th className={TH}>Date and time</th><th className={`${TH} text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className={TD}><span className="font-medium">{r.title || '-'}</span>{r.description && <span className="block max-w-xs truncate text-support text-text-secondary">{r.description}</span>}</td>
                    <td className={TD}>{r.student || '-'}{r.enrollment_no && <span className="block text-support text-text-secondary">{r.enrollment_no}</span>}</td>
                    <td className={TD}>{r.visitor_type_label || '-'}</td>
                    <td className={TD}>{r.to_whom_meet || '-'}</td>
                    <td className={TD}>{r.date ? day(r.date) : '-'}<span className="block text-support text-text-secondary">{r.in_time ?? ''}{r.out_time ? ` to ${r.out_time}` : ''}</span></td>
                    <td className={`${TD} text-right`}><span className="inline-flex flex-wrap justify-end gap-1">
                      {r.has_photo && <OpenFile path={`office/front-desk/${r.id}/photo`} label="Photo" />}
                      <Button size="sm" variant="ghost" aria-label="Edit visit" onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label="Delete visit" onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button>
                    </span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page - 1} pageCount={meta.last_page} pageSize={size} total={meta.total} onPageChange={(p) => setPage(p + 1)} onPageSizeChange={(n) => { setSize(n); setPage(1); }} sizes={[25, 50, 100]} />
        </Card>
      )}
      {editing && <DeskDialog row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="visit" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Visit deleted', (await deleteDesk(removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function DeskDialog({ row, onClose, onSaved }: { row: DeskRow | null; onClose: () => void; onSaved: () => void }) {
  const lk = useOfficeLookups();
  const [v, setV] = React.useState({
    visitor_type: row?.visitor_type ?? '', title: row?.title ?? '', description: row?.description ?? '', to_whom_meet: row?.to_whom_meet_id ? String(row.to_whom_meet_id) : '',
    date: row?.date ?? today(), in_time: row?.in_time ?? hhmm(), out_time: row?.out_time ?? '',
  });
  const [student, setStudent] = React.useState<PickedStudent | null>(row?.student_id ? { id: row.student_id, label: row.student ?? `Student ${row.student_id}` } : null);
  const [photo, setPhoto] = React.useState<Pending>(null);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const set = (k: keyof typeof v, x: string) => setV((s) => ({ ...s, [k]: x }));
  if (lk.isLoading) return <FormDialog open size="lg" title={row ? 'Edit visit' : 'Add visit'} onClose={onClose} onSubmit={(e) => e.preventDefault()} saving><Loading /></FormDialog>;
  const staff = (lk.data?.staff ?? []).map((s) => ({ value: String(s.id), label: s.name || `Staff ${s.id}` }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!v.visitor_type) bad.visitor_type = 'Choose parent or other.';
    if (!v.title.trim()) bad.title = 'Title is required.';
    if (!v.description.trim()) bad.description = 'Description is required.';
    if (!student) bad.student_id = 'Choose a student.';
    if (!v.to_whom_meet) bad.to_whom_meet = 'Choose whom the visitor met.';
    if (!v.date) bad.date = 'Date is required.';
    if (!v.in_time) bad.in_time = 'Check-in time is required.';
    if (v.out_time && v.in_time && v.out_time < v.in_time) bad.out_time = 'Check-out cannot be before check-in.';
    if (photo && photo !== 'remove' && !photo.content) bad.photo = 'The photo is still being read. Try again.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      const body = {
        visitor_type: v.visitor_type, title: v.title.trim(), description: v.description.trim(), student_id: student!.id, to_whom_meet: Number(v.to_whom_meet), date: v.date, in_time: v.in_time,
        ...(row || v.out_time ? { out_time: v.out_time || null } : {}), ...uploadOf(photo, 'photo'),
      };
      toast.success('Saved', (await saveDesk(row?.id ?? null, body)).message); onSaved();
    } catch (err) {
      if (err instanceof LiveError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, x]) => [k, x[0]])));
      toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };

  return (
    <FormDialog open size="lg" title={row ? 'Edit visit' : 'Add visit'} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Visitor type" required error={errors.visitor_type}>{(a) => <Select {...a} value={v.visitor_type} placeholder="Choose type" options={TYPES} onValueChange={(x) => set('visitor_type', x)} />}</Field>
        <Field label="To whom met" required error={errors.to_whom_meet}>{(a) => <Combobox {...a} value={v.to_whom_meet} placeholder="Choose staff member" options={staff} onValueChange={(x) => set('to_whom_meet', x)} />}</Field>
        <div className="sm:col-span-2"><StudentSearchField label="Student" path="office/front-desk/students" value={student} onChange={setStudent} error={errors.student_id} /></div>
        <div className="sm:col-span-2"><Field label="Title" required error={errors.title}>{(a) => <Input {...a} maxLength={250} value={v.title} onChange={(e) => set('title', e.target.value)} />}</Field></div>
        <div className="sm:col-span-2"><Field label="Description" required error={errors.description}>{(a) => <Input {...a} maxLength={5000} value={v.description} onChange={(e) => set('description', e.target.value)} />}</Field></div>
        <Field label="Date" required error={errors.date}>{(a) => <DatePicker id={a.id} value={v.date} onValueChange={(x) => set('date', x)} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />}</Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Check-in" required error={errors.in_time}>{(a) => <TimePicker id={a.id} value={v.in_time} onValueChange={(x) => set('in_time', x)} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />}</Field>
          <Field label="Check-out" error={errors.out_time}>{(a) => <TimePicker id={a.id} value={v.out_time} onValueChange={(x) => set('out_time', x)} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />}</Field>
        </div>
        <div className="sm:col-span-2">
          <UploadField label="Visitor photo" helper="JPG or PNG, up to 2 MB." types={IMG_TYPES} maxBytes={2 * 1048576} stored={!!row?.has_photo} value={photo} onChange={setPhoto} error={errors.photo} onError={(m) => setErrors((s) => { const n = { ...s }; if (m) n.photo = m; else delete n.photo; return n; })}
            storedOpen={row ? <OpenFile path={`office/front-desk/${row.id}/photo`} label="View photo" /> : undefined} />
        </div>
      </div>
    </FormDialog>
  );
}
