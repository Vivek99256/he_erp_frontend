'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BedDouble, ChevronLeft, ChevronRight, Save, Search, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { fmtInt } from '@/lib/mock/gen';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { useScopeFilter } from '@/hooks/use-scope-filter';
import { fetchAllocation, fetchHostelLookups, saveAllocation, vacateRoom, type AllocationPerson } from '@/services/hostel';
import { toast } from '@/stores/toast-store';

interface Draft { hostel: string; room: string; bed: string; locker: string; table: string; sheet: string; cat: string }
interface Filters { profile: string; standard: string; division: string; gender: string; q: string; hostel: string; show: string }

const ALL = 'all';
const NONE = '0';
const draftOf = (p: AllocationPerson): Draft => ({
  hostel: p.allocation ? String(p.allocation.hostel_id) : '', room: p.allocation ? String(p.allocation.room_id) : '', bed: p.allocation?.bed_no ?? '',
  locker: p.allocation?.locker_no ?? '', table: p.allocation?.table_no ?? '', sheet: p.allocation?.bedsheet_no ?? '', cat: p.allocation?.category_id ? String(p.allocation.category_id) : NONE,
});
const same = (a: Draft, b: Draft) => (Object.keys(a) as (keyof Draft)[]).every((k) => a[k] === b[k]);

/** Give students and staff a hostel, room and bed for the academic year. Bed clashes and gender rules are enforced again on the server. */
export function HostelAllocationScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const lookups = useQuery({ queryKey: ['live', 'hostel-lookups'], queryFn: fetchHostelLookups, enabled: ready });
  const L = lookups.data;

  const studentProfile = L?.profiles.find((p) => p.is_student)?.id;
  const [form, setForm] = React.useState<Filters>({ profile: '', standard: ALL, division: ALL, gender: ALL, q: '', hostel: ALL, show: ALL });
  const [applied, setApplied] = React.useState<Filters | null>(null);
  const [page, setPage] = React.useState(1);
  const [edits, setEdits] = React.useState<Record<number, Draft>>({});
  const [saving, setSaving] = React.useState(false);
  const [skipped, setSkipped] = React.useState<{ id: number; name: string; reason: string }[]>([]);
  const [removing, setRemoving] = React.useState<AllocationPerson | null>(null);

  React.useEffect(() => {
    if (!form.profile && studentProfile) setForm((s) => ({ ...s, profile: String(studentProfile) }));
  }, [studentProfile, form.profile]);
  const isStudentForm = !!studentProfile && form.profile === String(studentProfile);
  const scope = useScopeFilter(form.standard === ALL ? '' : form.standard, form.division === ALL ? '' : form.division,
    (standard, division) => setForm((s) => ({ ...s, standard: standard || ALL, division: division || ALL })));

  const list = useQuery({
    queryKey: ['live', 'hostel-allocation', applied, page],
    queryFn: () => fetchAllocation({
      profile_id: applied!.profile,
      standard_id: applied!.standard === ALL ? undefined : applied!.standard,
      division_id: applied!.division === ALL ? undefined : applied!.division,
      gender: applied!.gender === ALL ? undefined : applied!.gender,
      q: applied!.q || undefined,
      hostel_id: applied!.hostel === ALL ? undefined : applied!.hostel,
      allocated: applied!.show === ALL ? undefined : applied!.show,
      page,
    }),
    enabled: ready && !!applied,
    placeholderData: (prev) => prev,
  });
  const rows = list.data?.data ?? [];
  const meta = list.data?.meta;

  const current = (p: AllocationPerson) => edits[p.id] ?? draftOf(p);
  const dirtyIds = rows.filter((p) => edits[p.id] && !same(edits[p.id], draftOf(p))).map((p) => p.id);
  const patch = (p: AllocationPerson, change: Partial<Draft>) => setEdits((s) => ({ ...s, [p.id]: { ...(s[p.id] ?? draftOf(p)), ...change } }));

  const load = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!form.profile) {
      toast.error('Choose a user type', 'Pick who you are allocating rooms to.');
      return;
    }
    if (isStudentForm && form.standard === ALL && !form.q.trim() && form.hostel === ALL && form.show !== 'yes') {
      toast.error('Choose who to show', 'Pick a semester, search by name, or show students who already have a room.');
      return;
    }
    setEdits({});
    setSkipped([]);
    setPage(1);
    setApplied({ ...form, q: form.q.trim() });
  };

  const hostelOptions = (gender: string | null) => (L?.hostels ?? []).map((h) => ({
    value: String(h.id), label: `${h.name}${h.type ? ` (${h.type})` : ''}`, disabled: !!(h.gender && gender && h.gender !== gender.toUpperCase()),
  }));
  const roomOptions = (hostel: string) => (L?.rooms ?? []).filter((r) => String(r.hostel_id) === hostel)
    .map((r) => ({ value: String(r.id), label: `${r.building_name} · ${r.floor_name} · ${r.room_name}${r.occupants ? ` (${r.occupants} living)` : ''}` }));

  const save = async () => {
    const payload = [];
    for (const p of rows.filter((x) => dirtyIds.includes(x.id))) {
      const d = current(p);
      if (!d.hostel || !d.room || !d.bed.trim()) {
        toast.error('Incomplete', `Choose a hostel, room and bed number for ${p.name}.`);
        return;
      }
      payload.push({
        user_id: p.id, hostel_id: Number(d.hostel), room_id: Number(d.room), bed_no: d.bed.trim(), locker_no: d.locker.trim() || undefined,
        table_no: d.table.trim() || undefined, bedsheet_no: d.sheet.trim() || undefined, category_id: d.cat !== NONE ? Number(d.cat) : undefined,
      });
    }
    if (payload.length === 0 || !applied) return;
    setSaving(true);
    try {
      const res = await saveAllocation(Number(applied.profile), payload);
      setSkipped(res.data.skipped);
      if (res.data.saved > 0) toast.success('Saved', `${res.data.saved} allocation${res.data.saved === 1 ? '' : 's'} saved.`);
      else toast.error('Nothing saved', res.data.skipped[0]?.reason ?? 'No allocation could be saved.');
      const skippedIds = new Set(res.data.skipped.map((s) => s.id));
      setEdits((s) => Object.fromEntries(Object.entries(s).filter(([id]) => skippedIds.has(Number(id)))));
      await Promise.all([qc.invalidateQueries({ queryKey: ['live', 'hostel-allocation'] }), qc.invalidateQueries({ queryKey: ['live', 'hostel-lookups'] })]);
    } catch (err) {
      toast.error('Not saved', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const showCats = (L?.categories.length ?? 0) > 0;
  const profileOptions = (L?.profiles ?? []).map((p) => ({ value: String(p.id), label: p.name }));
  const f = (k: keyof Filters) => (v: string) => setForm((s) => ({ ...s, [k]: v }));

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={load} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="User type" required>{(a) => <Select {...a} value={form.profile || undefined} onValueChange={f('profile')} options={profileOptions} placeholder="Choose..." />}</Field>
          {isStudentForm && <AcademicScopeSelects {...scope} allLabels={{ grade: 'All sections', standard: 'Any semester', division: 'All divisions' }} />}
          <Field label="Gender">{(a) => <Select {...a} value={form.gender} onValueChange={f('gender')} options={[{ value: ALL, label: 'All' }, { value: 'M', label: 'Male' }, { value: 'F', label: 'Female' }]} />}</Field>
          <Field label="Search">{(a) => <Input {...a} leading={<Search aria-hidden />} value={form.q} onChange={(e) => setForm((s) => ({ ...s, q: e.target.value }))} placeholder="Name, enrolment no. or mobile" />}</Field>
          <Field label="Hostel">{(a) => <Select {...a} value={form.hostel} onValueChange={f('hostel')} options={[{ value: ALL, label: 'All hostels' }, ...(L?.hostels ?? []).map((h) => ({ value: String(h.id), label: h.name }))]} />}</Field>
          <Field label="Room status">{(a) => <Select {...a} value={form.show} onValueChange={f('show')} options={[{ value: ALL, label: 'Everyone' }, { value: 'no', label: 'Without a room' }, { value: 'yes', label: 'With a room' }]} />}</Field>
          <Button type="submit"><Search className="size-3.5" />Show</Button>
        </form>
      </Card>

      {L && L.hostels.length === 0 && <Alert variant="warning" title="No hostels set up">Add a hostel, building, floor and rooms in the hostel masters before allocating.</Alert>}
      {skipped.length > 0 && (
        <Alert variant="warning" title={`${skipped.length} not saved`}>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">{skipped.map((s, i) => <li key={`${s.id}-${i}`}><span className="font-medium">{s.name}</span>: {s.reason}</li>)}</ul>
        </Alert>
      )}

      {!applied ? (
        <Card><EmptyState icon={<BedDouble className="size-8" aria-hidden />} title="Choose who to allocate" description="Pick a user type and filters, then give each person a hostel, room and bed." /></Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-3.5">
            <p className="text-sm text-text-secondary">
              {meta ? `${fmtInt(meta.total)} ${meta.total === 1 ? 'person' : 'people'}` : 'Loading...'}
              {dirtyIds.length > 0 && <span className="ml-2 font-medium text-navy">{dirtyIds.length} unsaved</span>}
            </p>
            <Button size="sm" onClick={save} loading={saving} disabled={dirtyIds.length === 0}><Save className="size-3.5" />Save {dirtyIds.length > 0 ? `${dirtyIds.length} change${dirtyIds.length === 1 ? '' : 's'}` : 'changes'}</Button>
          </div>
          {!ready || list.isLoading ? (
            <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
          ) : list.isError ? (
            <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyState title="No one found" description="Try other filters or a different search." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[68rem] text-left text-sm tabular">
                <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                  <tr>
                    <th className="px-3 py-2.5">Person</th><th className="px-3 py-2.5">Hostel</th><th className="px-3 py-2.5">Room</th><th className="px-3 py-2.5">Bed</th>
                    <th className="px-3 py-2.5">Locker</th><th className="px-3 py-2.5">Table</th><th className="px-3 py-2.5">Bedsheet</th>
                    {showCats && <th className="px-3 py-2.5">Category</th>}
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((p) => {
                    const d = current(p);
                    const dirty = dirtyIds.includes(p.id);
                    const small = 'h-9 px-2 text-sm';
                    return (
                      <tr key={p.id} className={dirty ? 'bg-primary-soft/40' : 'hover:bg-background/60'}>
                        <td className="px-3 py-2.5 align-top">
                          <p className="font-medium text-navy">{p.name}</p>
                          <p className="text-support text-text-secondary">{[p.code, p.detail, p.gender === 'F' ? 'Female' : p.gender === 'M' ? 'Male' : null].filter(Boolean).join(' · ')}</p>
                          {p.allocation ? <Badge variant="success" className="mt-1">Allocated</Badge> : <Badge variant="neutral" className="mt-1">No room</Badge>}
                        </td>
                        <td className="w-48 px-3 py-2.5 align-top"><Select aria-label={`Hostel for ${p.name}`} value={d.hostel || undefined} placeholder="Hostel" options={hostelOptions(p.gender)} onValueChange={(v) => patch(p, { hostel: v, room: '' })} /></td>
                        <td className="w-64 px-3 py-2.5 align-top"><Select aria-label={`Room for ${p.name}`} value={d.room || undefined} placeholder={d.hostel ? 'Room' : 'Choose hostel first'} disabled={!d.hostel} options={roomOptions(d.hostel)} onValueChange={(v) => patch(p, { room: v })} /></td>
                        <td className="w-24 px-3 py-2.5 align-top"><Input className={small} aria-label={`Bed for ${p.name}`} value={d.bed} onChange={(e) => patch(p, { bed: e.target.value })} /></td>
                        <td className="w-24 px-3 py-2.5 align-top"><Input className={small} aria-label={`Locker for ${p.name}`} value={d.locker} onChange={(e) => patch(p, { locker: e.target.value })} /></td>
                        <td className="w-24 px-3 py-2.5 align-top"><Input className={small} aria-label={`Table for ${p.name}`} value={d.table} onChange={(e) => patch(p, { table: e.target.value })} /></td>
                        <td className="w-24 px-3 py-2.5 align-top"><Input className={small} aria-label={`Bedsheet for ${p.name}`} value={d.sheet} onChange={(e) => patch(p, { sheet: e.target.value })} /></td>
                        {showCats && (
                          <td className="w-44 px-3 py-2.5 align-top">
                            <Select aria-label={`Category for ${p.name}`} value={d.cat} options={[{ value: NONE, label: 'None' }, ...(L?.categories ?? []).map((c) => ({ value: String(c.id), label: c.title }))]} onValueChange={(v) => patch(p, { cat: v })} />
                          </td>
                        )}
                        <td className="px-3 py-2.5 text-right align-top">
                          {p.allocation && <Button size="sm" variant="ghost" aria-label={`Vacate room for ${p.name}`} onClick={() => setRemoving(p)}><Trash2 className="size-3.5 text-danger-fg" /></Button>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {meta && meta.last_page > 1 && (
            <div className="flex items-center justify-between border-t border-border p-3">
              <span className="text-support text-text-secondary">Page {meta.page} of {meta.last_page}</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((n) => n - 1)}><ChevronLeft className="size-3.5" />Previous</Button>
                <Button size="sm" variant="outline" disabled={page >= meta.last_page} onClick={() => setPage((n) => n + 1)}>Next<ChevronRight className="size-3.5" /></Button>
              </div>
            </div>
          )}
        </Card>
      )}

      <ConfirmDelete
        open={!!removing}
        noun="room allocation"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing?.allocation) return;
          try {
            const res = await vacateRoom(removing.allocation.id);
            toast.success('Vacated', res.message);
            setEdits((s) => { const n = { ...s }; delete n[removing.id]; return n; });
            await Promise.all([qc.invalidateQueries({ queryKey: ['live', 'hostel-allocation'] }), qc.invalidateQueries({ queryKey: ['live', 'hostel-lookups'] })]);
          } catch (err) {
            toast.error('Not vacated', (err as Error).message);
          }
        }}
      />
    </div>
  );
}
