'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE } from '@/components/filters/academic-scope-selects';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { DatePicker, TimePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { FormDialog, SCOPE_CHOOSE, useExamScope } from '@/features/exam/common';
import { day } from '@/features/finance/deposit/common';
import { today } from '@/features/office/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import { addSlots, deleteSlot, fetchAttendance, fetchSlots, saveAttendance, updateSlot, type AttendanceData, type PtmSlot } from '@/services/comm-consent';
import { toast } from '@/stores/toast-store';
import { HEAD, ListCard, ListFilters, Loading, saveError, TABLE, TD, TH, useListState } from './common';

const time = (t: string) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`; };

/** Parent meeting time slots per class (legacy: add_ptm_time_slot_master). */
export function PtmSlotsScreen() {
  const list = useListState();
  const qc = useQueryClient();
  const [editing, setEditing] = React.useState<PtmSlot | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<PtmSlot | null>(null);
  const params = { ...list.params, q: undefined };
  const q = useQuery({ queryKey: ['live', 'comm-ptm-slots', list.institute_id, list.syear, list.term_id, params], queryFn: () => fetchSlots(params), enabled: list.ready, staleTime: 0, retry: false });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'comm-ptm-slots'] });
  return (
    <div className="space-y-4">
      <ListFilters scope={list.scope} onScope={list.setScope} action={<Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Add time slots</Button>} />
      <ListCard<PtmSlot> query={q} list={list} rows={q.data?.data} meta={q.data?.meta} filtered={list.filtered}
        empty={{ title: 'No time slots yet', description: 'Add the times parents can book for a meeting.' }}
        head={<><th className={TH}>Meeting date</th><th className={TH}>Time</th><th className={TH}>Title</th><th className={TH}>Semester</th><th className={TH}>Division</th><th className={TH}>Bookings</th><th className={`${TH} w-24 text-right`}>Actions</th></>}
        row={(r) => (
          <tr key={r.id} className="hover:bg-background/60">
            <td className={`${TD} whitespace-nowrap`}>{day(r.date)}</td>
            <td className={`${TD} whitespace-nowrap`}>{time(r.from)} - {time(r.to)}</td>
            <td className={`${TD} font-medium`}>{r.title}</td>
            <td className={TD}>{r.standard}</td>
            <td className={TD}>{r.division ?? '-'}</td>
            <td className={TD}>{r.bookings}</td>
            <td className={`${TD} text-right`}><span className="inline-flex gap-1">
              <Button size="sm" variant="ghost" aria-label="Edit time slot" onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>
              <Button size="sm" variant="ghost" aria-label="Delete time slot" onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button>
            </span></td>
          </tr>
        )} />
      {editing && <SlotDialog slot={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="time slot" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Deleted', (await deleteSlot(removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function SlotDialog({ slot, onClose, onSaved }: { slot: PtmSlot | null; onClose: () => void; onSaved: () => void }) {
  const [scope, setScope] = React.useState(slot ? { gradeId: String(slot.grade_id), standardId: String(slot.standard_id), divisionId: String(slot.division_id) } : EMPTY_ACADEMIC_SCOPE);
  const [title, setTitle] = React.useState(slot?.title ?? '');
  const [date, setDate] = React.useState(slot?.date ?? today());
  const [times, setTimes] = React.useState(slot ? [{ from: slot.from, to: slot.to }] : [{ from: '', to: '' }]);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const set = (i: number, k: 'from' | 'to', x: string) => setTimes((s) => s.map((t, j) => (j === i ? { ...t, [k]: x } : t)));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!scope.standardId) bad.standard_id = 'Choose a semester.';
    if (!scope.divisionId) bad.division_ids = 'Choose a division.';
    if (!title.trim()) bad.title = 'Meeting title is required.';
    times.forEach((t, i) => { if (!t.from || !t.to) bad[`slots.${i}`] = 'Choose both times.'; else if (t.from >= t.to) bad[`slots.${i}`] = 'To time must be after from time.'; });
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      const head = { standard_id: Number(scope.standardId), division_id: Number(scope.divisionId), title: title.trim(), date };
      toast.success('Saved', (await (slot ? updateSlot(slot.id, { ...head, ...times[0] }) : addSlots({ ...head, slots: times }))).message);
      onSaved();
    } catch (err) { saveError(err, setErrors); } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="lg" title={slot ? 'Edit time slot' : 'Add parent meeting time slots'} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-3"><AcademicScopeSelects value={scope} onChange={setScope} allLabels={SCOPE_CHOOSE} required={{ standard: true, division: true }} /></div>
      {(errors.standard_id || errors.division_ids) && <p role="alert" className="text-support text-danger-fg">{errors.standard_id ?? errors.division_ids}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Meeting title" required error={errors.title}>{(a) => <Input {...a} maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
        <Field label="Meeting date" required error={errors.date}>{(a) => <DatePicker id={a.id} value={date} onValueChange={setDate} />}</Field>
      </div>
      {times.map((t, i) => (
        <div key={i} className="flex flex-wrap items-start gap-3">
          <Field label="From time" required className="w-40" error={errors[`slots.${i}`] ?? (slot ? errors.to : undefined)}>{(a) => <TimePicker id={a.id} value={t.from} onValueChange={(x) => set(i, 'from', x)} />}</Field>
          <Field label="To time" required className="w-40">{(a) => <TimePicker id={a.id} value={t.to} onValueChange={(x) => set(i, 'to', x)} />}</Field>
          {!slot && times.length > 1 && <Button type="button" variant="ghost" size="icon-sm" className="mt-7" aria-label="Remove this time" onClick={() => setTimes((s) => s.filter((_, j) => j !== i))}><X /></Button>}
        </div>
      ))}
      {!slot && <Button type="button" variant="outline" size="sm" disabled={times.length >= 40} onClick={() => setTimes((s) => [...s, { from: s[s.length - 1].to, to: '' }])}><Plus className="size-3.5" />Add another time</Button>}
      {errors.slots && <p role="alert" className="text-support text-danger-fg">{errors.slots}</p>}
    </FormDialog>
  );
}

/** Who came to the parent meeting (legacy: add_ptm_attened_status). */
export function PtmAttendanceScreen() {
  const { ready, institute_id, syear } = useLive();
  const { scope, setScope } = useExamScope();
  const [date, setDate] = React.useState('');
  const chosen = !!scope.standardId && !!scope.divisionId;
  const cls = { standard_id: Number(scope.standardId), division_id: Number(scope.divisionId) };
  React.useEffect(() => { setDate(''); }, [scope.standardId, scope.divisionId]);
  const dates = useQuery({ queryKey: ['live', 'comm-ptm-dates', institute_id, syear, cls], queryFn: () => fetchAttendance(cls), enabled: ready && chosen, staleTime: 0, retry: false });
  const sheet = useQuery({ queryKey: ['live', 'comm-ptm-sheet', institute_id, syear, cls, date], queryFn: () => fetchAttendance({ ...cls, date }), enabled: ready && chosen && !!date, staleTime: 0, retry: false, refetchOnWindowFocus: false });
  const options = dates.data?.meta.dates ?? [];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <AcademicScopeSelects value={scope} onChange={setScope} allLabels={SCOPE_CHOOSE} required={{ standard: true, division: true }} fieldClassName="w-52 max-w-full" />
        {chosen && options.length > 0 && <Field label="Meeting date" required className="w-48">{(a) => <Select {...a} value={date} placeholder="Choose date" onValueChange={setDate} options={options.map((d) => ({ value: d, label: day(d) }))} />}</Field>}
      </div>
      {!chosen ? <Card><EmptyState title="Choose a class" description="Pick the semester and division, then the meeting date." /></Card>
        : dates.error || sheet.error ? <ErrorState description={((dates.error ?? sheet.error) as Error).message} onRetry={() => { dates.refetch(); if (date) sheet.refetch(); }} />
          : !dates.data ? <Loading />
            : options.length === 0 ? <Card><EmptyState title="No parent meeting for this class" description="Add time slots under Parent Meeting Time Slot first." /></Card>
              : !date ? <Card><EmptyState title="Choose the meeting date" /></Card>
                : !sheet.data ? <Loading />
                  : <Sheet key={`${scope.standardId}-${scope.divisionId}-${date}-${sheet.dataUpdatedAt}`} data={sheet.data} cls={cls} date={date} onSaved={() => sheet.refetch()} />}
    </div>
  );
}

type Mark = { slot_id: string; status: string; remarks: string };

function Sheet({ data, cls, date, onSaved }: { data: AttendanceData; cls: { standard_id: number; division_id: number }; date: string; onSaved: () => void }) {
  const qc = useQueryClient();
  const slots = data.meta.slots;
  const [marks, setMarks] = React.useState<Mark[]>(() => data.data.map((r) => ({ slot_id: String(r.slot_id ?? slots[0]?.id ?? ''), status: r.status ?? '', remarks: r.remarks ?? '' })));
  const [saving, setSaving] = React.useState(false);
  const set = (i: number, patch: Partial<Mark>) => setMarks((s) => s.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  const slotOptions = slots.map((s) => ({ value: String(s.id), label: `${time(s.from)} - ${time(s.to)}` }));
  const marked = marks.filter((m) => m.status).length;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const rows = data.data.flatMap((r, i) => (marks[i].status ? [{ student_id: r.student_id, booking_id: r.booking_id, slot_id: Number(marks[i].slot_id), status: marks[i].status, remarks: marks[i].remarks.trim() }] : []));
    if (!rows.length) { toast.error('Nothing to save', 'Mark Yes or No for at least one student.'); return; }
    setSaving(true);
    try {
      toast.success('Saved', (await saveAttendance({ ...cls, date, rows })).message);
      qc.invalidateQueries({ queryKey: ['live', 'comm-ptm-slots'] });
      onSaved();
    } catch (err) { saveError(err, () => undefined); } finally { setSaving(false); }
  };
  if (data.data.length === 0) return <Card><EmptyState title="No students in this class" /></Card>;
  return (
    <form onSubmit={submit} className="space-y-4">
      <Card className="overflow-hidden">
        <p className="px-4 py-3 text-sm text-text-secondary">{slots[0]?.title} · {marked} of {data.data.length} marked</p>
        <div className="max-h-[34rem] overflow-auto">
          <table className={`${TABLE} min-w-[54rem]`}>
            <thead className={`${HEAD} sticky top-0 z-10`}><tr><th className={TH}>Student</th><th className={TH}>Mobile</th><th className={TH}>Booking</th><th className={TH}>Time slot</th><th className={TH}>Attended</th><th className={TH}>Remarks</th></tr></thead>
            <tbody className="divide-y divide-border">
              {data.data.map((r, i) => (
                <tr key={`${r.student_id}-${r.booking_id ?? 0}`}>
                  <td className={TD}><span className="font-medium">{r.name}</span><span className="block text-support text-text-secondary">{r.enrollment_no}</span></td>
                  <td className={TD}>{r.mobile ?? '-'}</td>
                  <td className={TD}>{r.confirm_status ?? 'Not booked'}</td>
                  <td className={TD}><Select aria-label={`Time slot of ${r.name}`} className="w-44" value={marks[i].slot_id} onValueChange={(x) => set(i, { slot_id: x })} options={slotOptions} /></td>
                  <td className={TD}><Select aria-label={`Attended: ${r.name}`} className="w-32" value={marks[i].status || 'none'} onValueChange={(x) => set(i, { status: x === 'none' ? '' : x })}
                    options={[...(r.status ? [] : [{ value: 'none', label: 'Not marked' }]), { value: 'Yes', label: 'Yes' }, { value: 'No', label: 'No' }]} /></td>
                  <td className={TD}><Input aria-label={`Remarks for ${r.name}`} className="w-56" maxLength={1000} value={marks[i].remarks} onChange={(e) => set(i, { remarks: e.target.value })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="flex justify-end"><Button type="submit" loading={saving} disabled={!marked}>Save attendance</Button></div>
    </form>
  );
}
