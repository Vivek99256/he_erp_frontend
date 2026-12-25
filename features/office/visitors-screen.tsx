'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CircleDot, LogOut, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Field } from '@/components/ui/field';
import { Input, SearchInput } from '@/components/ui/input';
import { DatePicker, TimePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import { checkOutVisitor, deleteVisitor, fetchVisitors, saveVisitor, type VisitorRow } from '@/services/office';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { FormDialog } from '@/features/exam/common';
import { day, HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { IMG_TYPES, OpenFile, UploadField, today, uploadOf, useDebounced, useOfficeLookups, type Pending } from './common';

const ALL = 'all';

/** Add Visitor: who is at the office today, whom they meet, check-in and check-out. */
export function VisitorsScreen() {
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const [date, setDate] = React.useState(today());
  const [status, setStatus] = React.useState(ALL);
  const [search, setSearch] = React.useState('');
  const term = useDebounced(search.trim());
  const [editing, setEditing] = React.useState<VisitorRow | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<VisitorRow | null>(null);
  const [busy, setBusy] = React.useState<number | null>(null);
  const q = useQuery({
    queryKey: ['live', 'visitors', institute_id, date, status, term],
    queryFn: () => fetchVisitors({ date, status: status === ALL ? undefined : status, q: term || undefined }), enabled: ready && !!date, staleTime: 0, retry: false,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'visitors'] });
  if (!ready) return <Loading />;
  const checkOut = async (r: VisitorRow) => {
    setBusy(r.id);
    try { toast.success('Checked out', `${r.name} left at ${(await checkOutVisitor(r.id)).data.out_time}.`); refresh(); } catch (err) { toast.error('Not checked out', (err as Error).message); } finally { setBusy(null); }
  };
  const rows = q.data?.data ?? [];
  const inside = rows.filter((r) => r.inside).length;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-44"><DatePicker aria-label="Day" value={date} onValueChange={(v) => v && setDate(v)} /></div>
          <div className="w-40"><Select aria-label="Status" value={status} onValueChange={setStatus} options={[{ value: ALL, label: 'All visitors' }, { value: 'inside', label: 'Still inside' }, { value: 'left', label: 'Left' }]} /></div>
          <div className="w-64 max-w-full"><SearchInput aria-label="Search visitors" placeholder="Search name, contact or purpose" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} /></div>
        </div>
        <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Add visitor</Button>
      </div>
      {q.isLoading ? <Loading /> : q.error || !q.data ? <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} /> : rows.length === 0 ? (
        <Card><EmptyState title={term || status !== ALL ? 'Nothing matches' : 'No visitors on this day'} description={term || status !== ALL ? 'Try a different search or status.' : `No visitor has been checked in on ${day(date)}.`} /></Card>
      ) : (
        <Card className="overflow-hidden">
          <p className="border-b border-border px-4 py-2 text-support text-text-secondary">{rows.length} {rows.length === 1 ? 'visitor' : 'visitors'} on {day(date)}, {inside} still inside</p>
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[58rem]`}>
              <thead className={HEAD}><tr><th className={TH}>In / out</th><th className={TH}>Visitor</th><th className={TH}>Type</th><th className={TH}>Meeting</th><th className={TH}>Coming from, purpose</th><th className={TH}>Status</th><th className={`${TH} text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className={TD}>{r.in_time ?? '-'}<span className="block text-support text-text-secondary">{r.out_time ?? 'not yet out'}</span></td>
                    <td className={TD}><span className="font-medium">{r.name}</span><span className="block text-support text-text-secondary">{r.contact}{r.email ? `, ${r.email}` : ''}</span></td>
                    <td className={TD}>{r.visitor_type || '-'}<span className="block text-support text-text-secondary">{r.appointment_type === 'Prior' ? 'Prior appointment' : 'Direct'}</span></td>
                    <td className={TD}>{r.to_meet || '-'}{r.relation && <span className="block text-support text-text-secondary">{r.relation}</span>}</td>
                    <td className={TD}>{r.coming_from || '-'}{r.purpose && <span className="block max-w-xs truncate text-support text-text-secondary">{r.purpose}</span>}</td>
                    <td className={TD}>{r.inside ? <Badge variant="warning"><CircleDot className="size-3" aria-hidden />Inside</Badge> : <Badge variant="success"><CheckCircle2 className="size-3" aria-hidden />Left</Badge>}</td>
                    <td className={`${TD} text-right`}><span className="inline-flex flex-wrap justify-end gap-1">
                      {r.has_photo && <OpenFile path={`office/visitors/${r.id}/photo`} label="Photo" />}
                      {r.inside && <Button size="sm" variant="secondary" disabled={busy === r.id} onClick={() => checkOut(r)}><LogOut className="size-3.5" />{busy === r.id ? 'Checking out' : 'Check out'}</Button>}
                      <Button size="sm" variant="ghost" aria-label="Edit visitor" onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label="Delete visitor" onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button>
                    </span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {editing && <VisitorDialog row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={(d) => { setEditing(null); if (d) setDate(d); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="visitor" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Visitor deleted', (await deleteVisitor(removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function VisitorDialog({ row, onClose, onSaved }: { row: VisitorRow | null; onClose: () => void; onSaved: (date?: string) => void }) {
  const lk = useOfficeLookups();
  const [v, setV] = React.useState({
    appointment_type: row?.appointment_type ?? 'Direct', meet_date: today(), in_time: '10:00', visitor_type: row ? String(row.visitor_type_id) : '', name: row?.name ?? '', contact: row?.contact ?? '', email: row?.email ?? '',
    coming_from: row?.coming_from ?? '', to_meet: row?.to_meet_id ? String(row.to_meet_id) : '', relation: row?.relation ?? '', purpose: row?.purpose ?? '', visitor_idcard: row?.visitor_idcard ?? '',
  });
  const [photo, setPhoto] = React.useState<Pending>(null);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const set = (k: keyof typeof v, x: string) => setV((s) => ({ ...s, [k]: x }));
  if (lk.isLoading) return <FormDialog open size="lg" title={row ? 'Edit visitor' : 'Add visitor'} onClose={onClose} onSubmit={(e) => e.preventDefault()} saving><Loading /></FormDialog>;
  const types = (lk.data?.visitor_types ?? []).map((t) => ({ value: String(t.id), label: t.title }));
  const staff = (lk.data?.staff ?? []).map((s) => ({ value: String(s.id), label: s.name || `Staff ${s.id}` }));
  const prior = v.appointment_type === 'Prior';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!v.visitor_type) bad.visitor_type = 'Choose the visitor type.';
    if (!v.name.trim()) bad.name = 'Visitor name is required.';
    if (!/^[0-9+\-\s]{6,15}$/.test(v.contact.trim())) bad.contact = 'Enter a valid contact number.';
    if (v.email.trim() && !/^\S+@\S+\.\S+$/.test(v.email.trim())) bad.email = 'Enter a valid email address.';
    if (!v.to_meet) bad.to_meet = 'Choose whom the visitor is meeting.';
    if (!row && prior && (!v.meet_date || !v.in_time)) bad.meet_date = 'Appointment date and time are required.';
    if (photo && photo !== 'remove' && !photo.content) bad.photo = 'The photo is still being read. Try again.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      const body = {
        visitor_type: Number(v.visitor_type), name: v.name.trim(), contact: v.contact.trim(), email: v.email.trim(), coming_from: v.coming_from.trim(), to_meet: Number(v.to_meet),
        relation: v.relation.trim(), purpose: v.purpose.trim(), visitor_idcard: v.visitor_idcard.trim(), ...uploadOf(photo, 'photo'),
        ...(row ? {} : { appointment_type: v.appointment_type, ...(prior ? { meet_date: v.meet_date, in_time: v.in_time } : {}) }),
      };
      toast.success('Saved', (await saveVisitor(row?.id ?? null, body)).message); onSaved(!row && prior ? v.meet_date : undefined);
    } catch (err) {
      if (err instanceof LiveError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, x]) => [k, x[0]])));
      toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };

  return (
    <FormDialog open size="lg" title={row ? 'Edit visitor' : 'Add visitor'} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Appointment" required error={errors.appointment_type} helper={row ? 'Cannot be changed after check-in.' : prior ? undefined : 'Checked in now, with today as the date.'}>
          {(a) => <Select {...a} disabled={!!row} value={v.appointment_type} options={[{ value: 'Direct', label: 'Direct visit' }, { value: 'Prior', label: 'Prior appointment' }]} onValueChange={(x) => set('appointment_type', x)} />}
        </Field>
        <Field label="Visitor type" required error={errors.visitor_type} helper={types.length === 0 ? 'No visitor types are set up for this institute.' : undefined}>{(a) => <Select {...a} value={v.visitor_type} placeholder="Choose type" options={types} onValueChange={(x) => set('visitor_type', x)} />}</Field>
        {!row && prior && (
          <>
            <Field label="Appointment date" required error={errors.meet_date}>{(a) => <DatePicker id={a.id} value={v.meet_date} min={today()} onValueChange={(x) => set('meet_date', x)} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />}</Field>
            <Field label="Appointment time" required error={errors.in_time}>{(a) => <TimePicker id={a.id} value={v.in_time} onValueChange={(x) => set('in_time', x)} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />}</Field>
          </>
        )}
        <Field label="Visitor name" required error={errors.name}>{(a) => <Input {...a} maxLength={255} value={v.name} onChange={(e) => set('name', e.target.value)} />}</Field>
        <Field label="Contact number" required error={errors.contact}>{(a) => <Input {...a} inputMode="tel" maxLength={15} value={v.contact} onChange={(e) => set('contact', e.target.value)} />}</Field>
        <Field label="Email" error={errors.email}>{(a) => <Input {...a} type="email" maxLength={255} value={v.email} onChange={(e) => set('email', e.target.value)} />}</Field>
        <Field label="Coming from" error={errors.coming_from}>{(a) => <Input {...a} maxLength={255} value={v.coming_from} onChange={(e) => set('coming_from', e.target.value)} />}</Field>
        <Field label="To meet" required error={errors.to_meet}>{(a) => <Combobox {...a} value={v.to_meet} placeholder="Choose staff member" options={staff} onValueChange={(x) => set('to_meet', x)} />}</Field>
        <Field label="Relation" error={errors.relation}>{(a) => <Input {...a} maxLength={255} value={v.relation} onChange={(e) => set('relation', e.target.value)} />}</Field>
        <Field label="Purpose" error={errors.purpose}>{(a) => <Input {...a} maxLength={255} value={v.purpose} onChange={(e) => set('purpose', e.target.value)} />}</Field>
        <Field label="ID card" error={errors.visitor_idcard} helper="Type and number of the ID shown.">{(a) => <Input {...a} maxLength={255} value={v.visitor_idcard} onChange={(e) => set('visitor_idcard', e.target.value)} />}</Field>
        <div className="sm:col-span-2">
          <UploadField label="Visitor photo" helper="JPG or PNG, up to 2 MB." types={IMG_TYPES} maxBytes={2 * 1048576} stored={!!row?.has_photo} value={photo} onChange={setPhoto} error={errors.photo} onError={(m) => setErrors((s) => { const n = { ...s }; if (m) n.photo = m; else delete n.photo; return n; })}
            storedOpen={row ? <OpenFile path={`office/visitors/${row.id}/photo`} label="View photo" /> : undefined} />
        </div>
      </div>
    </FormDialog>
  );
}
