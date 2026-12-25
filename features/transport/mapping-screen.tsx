'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bus, ChevronLeft, ChevronRight, Save, Search, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtInt } from '@/lib/mock/gen';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { useScopeFilter } from '@/hooks/use-scope-filter';
import { fetchMapping, saveMapping, unmapStudent, type BusOption, type MappingStudent } from '@/services/transport';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from './master-screen';

interface Draft { fb: string; fs: string; same: boolean; tb: string; ts: string }
interface Filters { standard: string; division: string; q: string; mapped: string }

const ALL = 'all';
const str = (n: number | null) => (n ? String(n) : '');

const draftOf = (r: MappingStudent): Draft => ({
  fb: str(r.from_bus_id), fs: str(r.from_stop),
  same: !r.mapped || (r.from_bus_id === r.to_bus_id && r.from_stop === r.to_stop),
  tb: str(r.to_bus_id), ts: str(r.to_stop),
});
const sameDraft = (a: Draft, b: Draft) => a.fb === b.fb && a.fs === b.fs && a.same === b.same && (a.same || (a.tb === b.tb && a.ts === b.ts));

/** Assign each student a pickup and drop vehicle and stop for the year. Seats and reachable stops are enforced again on the server. */
export function TransportMappingScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();

  const [form, setForm] = React.useState<Filters>({ standard: ALL, division: ALL, q: '', mapped: ALL });
  const [applied, setApplied] = React.useState<Filters | null>(null);
  const [page, setPage] = React.useState(1);
  const [edits, setEdits] = React.useState<Record<number, Draft>>({});
  const [saving, setSaving] = React.useState(false);
  const [skipped, setSkipped] = React.useState<{ id: number; name: string; reason: string }[]>([]);
  const [removing, setRemoving] = React.useState<MappingStudent | null>(null);
  const scope = useScopeFilter(form.standard === ALL ? '' : form.standard, form.division === ALL ? '' : form.division,
    (standard, division) => setForm((s) => ({ ...s, standard: standard || ALL, division: division || ALL })));

  const list = useQuery({
    queryKey: ['live', 'transport-mapping', applied, page],
    queryFn: () => fetchMapping({
      standard_id: applied!.standard === ALL ? undefined : applied!.standard,
      division_id: applied!.division === ALL ? undefined : applied!.division,
      q: applied!.q || undefined,
      mapped: applied!.mapped === ALL ? undefined : applied!.mapped,
      page,
    }),
    enabled: ready && !!applied,
    placeholderData: (prev) => prev,
  });

  const rows = list.data?.data ?? [];
  const buses = list.data?.meta.buses ?? [];
  const stopsByBus = list.data?.meta.stops_by_bus ?? {};
  const busById = React.useMemo(() => new Map(buses.map((b) => [String(b.id), b])), [buses]);

  const current = (r: MappingStudent): Draft => edits[r.id] ?? draftOf(r);
  const dirtyIds = rows.filter((r) => edits[r.id] && !sameDraft(edits[r.id], draftOf(r))).map((r) => r.id);

  const patch = (r: MappingStudent, change: Partial<Draft>) => setEdits((s) => ({ ...s, [r.id]: { ...(s[r.id] ?? draftOf(r)), ...change } }));

  const load = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (form.standard === ALL && !form.q.trim()) {
      toast.error('Choose who to show', 'Pick a semester, or search by name or enrolment number.');
      return;
    }
    setEdits({});
    setSkipped([]);
    setPage(1);
    setApplied({ ...form, q: form.q.trim() });
  };

  const busLabel = (b: BusOption, dir: 'pickup' | 'drop') => {
    const left = dir === 'pickup' ? b.seats_left_pickup : b.seats_left_drop;
    return `${b.title}${b.shift_title ? ` · ${b.shift_title}` : ''} · ${left > 0 ? `${left} seat${left === 1 ? '' : 's'} left` : 'full'}`;
  };
  const busOptions = (dir: 'pickup' | 'drop', keep: string) =>
    buses.map((b) => ({ value: String(b.id), label: busLabel(b, dir), disabled: (dir === 'pickup' ? b.seats_left_pickup : b.seats_left_drop) <= 0 && String(b.id) !== keep }));
  const stopOptions = (bus: string) => (stopsByBus[bus] ?? []).map((s) => ({ value: String(s.id), label: s.stop_name }));

  const save = async () => {
    const payload = [];
    for (const r of rows.filter((x) => dirtyIds.includes(x.id))) {
      const d = current(r);
      if (!d.fb || !d.fs) {
        toast.error('Incomplete', `Choose a pickup vehicle and stop for ${r.name}.`);
        return;
      }
      if (!d.same && (!d.tb || !d.ts)) {
        toast.error('Incomplete', `Choose a drop vehicle and stop for ${r.name}, or tick "Same as pickup".`);
        return;
      }
      payload.push({ student_id: r.id, from_bus_id: Number(d.fb), from_stop: Number(d.fs), to_bus_id: Number(d.same ? d.fb : d.tb), to_stop: Number(d.same ? d.fs : d.ts) });
    }
    if (payload.length === 0) return;
    setSaving(true);
    try {
      const res = await saveMapping(payload);
      const names = new Map(rows.map((r) => [r.id, r.name]));
      setSkipped(res.data.skipped.map((s) => ({ ...s, name: names.get(s.id) ?? `Student ${s.id}` })));
      if (res.data.saved > 0) toast.success('Saved', `${res.data.saved} student${res.data.saved === 1 ? '' : 's'} mapped.`);
      else toast.error('Nothing saved', res.data.skipped[0]?.reason ?? 'No student could be mapped.');
      // keep the edits of skipped students so the officer can correct them
      const skippedIds = new Set(res.data.skipped.map((s) => s.id));
      setEdits((s) => Object.fromEntries(Object.entries(s).filter(([id]) => skippedIds.has(Number(id)))));
      await qc.invalidateQueries({ queryKey: ['live', 'transport-mapping'] });
    } catch (err) {
      toast.error('Not saved', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const meta = list.data?.meta;

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={load} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1.2fr_9rem_auto]">
          <AcademicScopeSelects {...scope} allLabels={{ grade: 'All sections', standard: 'Any semester', division: 'All divisions' }} />
          <Field label="Search">
            {(a) => <Input {...a} leading={<Search aria-hidden />} value={form.q} onChange={(e) => setForm((s) => ({ ...s, q: e.target.value }))} placeholder="Name, enrolment no. or mobile" />}
          </Field>
          <Field label="Transport">
            {(a) => <Select {...a} value={form.mapped} onValueChange={(v) => setForm((s) => ({ ...s, mapped: v }))} options={[{ value: ALL, label: 'All students' }, { value: 'no', label: 'Not mapped' }, { value: 'yes', label: 'Mapped' }]} />}
          </Field>
          <Button type="submit"><Search className="size-3.5" />Show students</Button>
        </form>
      </Card>

      {meta && buses.length === 0 && (
        <Alert variant="warning" title="No vehicles set up">Add vehicles, then map them to routes and stops before assigning students.</Alert>
      )}

      {skipped.length > 0 && (
        <Alert variant="warning" title={`${skipped.length} student${skipped.length === 1 ? ' was' : 's were'} not saved`}>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">{skipped.map((s) => <li key={s.id}><span className="font-medium">{s.name}</span>: {s.reason}</li>)}</ul>
        </Alert>
      )}

      {!applied ? (
        <Card><EmptyState icon={<Bus className="size-8" aria-hidden />} title="Choose students" description="Pick a semester or search for a student, then assign each one a vehicle and stop." /></Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-3.5">
            <p className="text-sm text-text-secondary">
              {meta ? `${fmtInt(meta.total)} student${meta.total === 1 ? '' : 's'}` : 'Loading...'}
              {dirtyIds.length > 0 && <span className="ml-2 font-medium text-navy">{dirtyIds.length} unsaved</span>}
            </p>
            <Button size="sm" onClick={save} loading={saving} disabled={dirtyIds.length === 0}><Save className="size-3.5" />Save {dirtyIds.length > 0 ? `${dirtyIds.length} change${dirtyIds.length === 1 ? '' : 's'}` : 'changes'}</Button>
          </div>
          {!ready || list.isLoading ? (
            <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
          ) : list.isError ? (
            <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyState title="No students found" description="Try another semester, division or search." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[60rem] text-left text-sm tabular">
                <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                  <tr>
                    <th className="px-4 py-2.5">Student</th>
                    <th className="px-4 py-2.5">Pickup vehicle and stop</th>
                    <th className="px-4 py-2.5">Drop vehicle and stop</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r) => {
                    const d = current(r);
                    const dirty = dirtyIds.includes(r.id);
                    return (
                      <tr key={r.id} className={dirty ? 'bg-primary-soft/40' : 'hover:bg-background/60'}>
                        <td className="px-4 py-2.5 align-top">
                          <p className="font-medium text-navy">{r.name}</p>
                          <p className="text-support text-text-secondary">{[r.enrollment_no, [r.standard, r.division].filter(Boolean).join(' / ')].filter(Boolean).join(' · ')}</p>
                          {r.mapped ? <Badge variant="success" className="mt-1">Mapped</Badge> : <Badge variant="neutral" className="mt-1">Not mapped</Badge>}
                        </td>
                        <td className="px-4 py-2.5 align-top">
                          <div className="grid max-w-md gap-1.5 sm:grid-cols-2">
                            <Select aria-label={`Pickup vehicle for ${r.name}`} value={d.fb || undefined} placeholder="Vehicle" options={busOptions('pickup', str(r.from_bus_id))} onValueChange={(v) => patch(r, { fb: v, fs: '' })} />
                            <Select aria-label={`Pickup stop for ${r.name}`} value={d.fs || undefined} placeholder={d.fb ? 'Stop' : 'Choose vehicle first'} disabled={!d.fb} options={stopOptions(d.fb)} onValueChange={(v) => patch(r, { fs: v })} />
                          </div>
                        </td>
                        <td className="px-4 py-2.5 align-top">
                          <label className="mb-1.5 flex items-center gap-2 text-support text-text-secondary">
                            <Checkbox checked={d.same} onCheckedChange={(c) => patch(r, { same: c === true })} aria-label={`Drop same as pickup for ${r.name}`} />
                            Same as pickup
                          </label>
                          {!d.same && (
                            <div className="grid max-w-md gap-1.5 sm:grid-cols-2">
                              <Select aria-label={`Drop vehicle for ${r.name}`} value={d.tb || undefined} placeholder="Vehicle" options={busOptions('drop', str(r.to_bus_id))} onValueChange={(v) => patch(r, { tb: v, ts: '' })} />
                              <Select aria-label={`Drop stop for ${r.name}`} value={d.ts || undefined} placeholder={d.tb ? 'Stop' : 'Choose vehicle first'} disabled={!d.tb} options={stopOptions(d.tb)} onValueChange={(v) => patch(r, { ts: v })} />
                            </div>
                          )}
                          {d.same && d.fb && <p className="text-support text-text-secondary">{busById.get(d.fb)?.title}</p>}
                        </td>
                        <td className="px-4 py-2.5 text-right align-top">
                          {r.mapped && <Button size="sm" variant="ghost" aria-label={`Remove transport for ${r.name}`} onClick={() => setRemoving(r)}><Trash2 className="size-3.5 text-danger-fg" /></Button>}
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
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="size-3.5" />Previous</Button>
                <Button size="sm" variant="outline" disabled={page >= meta.last_page} onClick={() => setPage((p) => p + 1)}>Next<ChevronRight className="size-3.5" /></Button>
              </div>
            </div>
          )}
        </Card>
      )}

      <ConfirmDelete
        open={!!removing}
        noun="student's transport"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          try {
            const res = await unmapStudent(removing.id);
            toast.success('Removed', res.message);
            setEdits((s) => { const n = { ...s }; delete n[removing.id]; return n; });
            await qc.invalidateQueries({ queryKey: ['live', 'transport-mapping'] });
          } catch (err) {
            toast.error('Not removed', (err as Error).message);
          }
        }}
      />
    </div>
  );
}
