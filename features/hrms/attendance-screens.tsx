'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LogIn, LogOut, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import { fmtDate, fmtInt } from '@/lib/mock/gen';
import {
  addAttendance, deleteAttendance, fetchAttendance, fetchHrmsLookups, fetchPunch, punchIn, punchOut, updateAttendance,
  type AttendanceEmployee, type PunchSession,
} from '@/services/hrms';
import { toast } from '@/stores/toast-store';
import { hhmm, TableCard, THEAD, th, today } from './shared';

const ALL = 'all';
const hours = (h: string | null) => (h ? h.slice(0, 5) : '');

// ───────────── My in-out time (punch card) ─────────────
export function PunchScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const state = useQuery({ queryKey: ['live', 'hrms-punch'], queryFn: fetchPunch, enabled: ready, refetchInterval: 60_000 });
  const [busy, setBusy] = React.useState(false);
  const [clock, setClock] = React.useState(() => new Date());
  React.useEffect(() => { const t = setInterval(() => setClock(new Date()), 1000); return () => clearInterval(t); }, []);
  const s = state.data;

  const act = async (fn: () => Promise<{ message: string }>) => {
    setBusy(true);
    try {
      const res = await fn();
      toast.success('Done', res.message);
      await qc.invalidateQueries({ queryKey: ['live', 'hrms-punch'] });
    } catch (err) {
      toast.error('Not saved', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Card className="p-6 text-center">
        <p className="text-support text-text-secondary">{fmtDate(s?.date ?? today())}</p>
        <p className="mt-1 text-4xl font-semibold text-navy tabular" aria-live="off">{clock.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })}</p>
        <p className="mt-1 text-support text-text-secondary">The time is taken from the server when you punch.</p>
        <div className="mt-5 flex justify-center gap-3">
          <Button type="button" size="lg" disabled={!s?.can_in} loading={busy && !!s?.can_in} onClick={() => act(punchIn)}><LogIn className="size-4" />Punch in</Button>
          <Button type="button" size="lg" variant="outline" disabled={!s?.can_out} loading={busy && !!s?.can_out} onClick={() => act(punchOut)}><LogOut className="size-4" />Punch out</Button>
        </div>
      </Card>
      <TableCard loading={!ready || state.isLoading} error={state.error as Error | null} onRetry={() => state.refetch()} empty={(s?.sessions.length ?? 0) === 0} emptyTitle="Not punched in yet" emptyText="Your punches for today will be listed here.">
        <table className="w-full text-left text-sm tabular">
          <thead className={THEAD}><tr><th className={th}>In</th><th className={th}>Out</th><th className={`${th} text-right`}>Hours</th></tr></thead>
          <tbody className="divide-y divide-border">
            {(s?.sessions ?? []).map((r) => (
              <tr key={r.id}><td className="px-4 py-2.5">{hhmm(r.in_time)}</td><td className="px-4 py-2.5">{r.out_time ? hhmm(r.out_time) : <Badge variant="info">Still in</Badge>}</td><td className="px-4 py-2.5 text-right">{hours(r.hours) || '-'}</td></tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}

// ───────────── Attendance day sheet ─────────────
interface PunchForm { id: number | null; employee: AttendanceEmployee; in_time: string; out_time: string }

export function AttendanceScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const lookups = useQuery({ queryKey: ['live', 'hrms-lookups'], queryFn: fetchHrmsLookups, enabled: ready });
  const [f, setF] = React.useState({ date: today(), department: ALL, q: '' });
  const [applied, setApplied] = React.useState(f);
  const list = useQuery({
    queryKey: ['live', 'hrms-attendance', applied.date, applied.department],
    queryFn: () => fetchAttendance({ date: applied.date, department_id: applied.department === ALL ? undefined : applied.department }),
    enabled: ready,
  });
  const q = applied.q.trim().toLowerCase();
  const rows = (list.data?.data ?? []).filter((e) => !q || e.name.toLowerCase().includes(q) || (e.employee_no ?? '').toLowerCase().includes(q));
  const meta = list.data?.meta;

  const [form, setForm] = React.useState<PunchForm | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<PunchSession | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'hrms-attendance'] });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const body = { in_time: form.in_time, out_time: form.out_time || null };
      const res = form.id ? await updateAttendance(form.id, body) : await addAttendance({ ...body, employee_id: form.employee.id, date: applied.date });
      toast.success('Saved', res.message);
      setForm(null);
      refresh();
    } catch (err) {
      toast.error('Not saved', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={(e) => { e.preventDefault(); setApplied(f); }} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[10rem_1fr_1fr_auto]">
          <Field label="Date">{(a) => <Input {...a} type="date" max={today()} required value={f.date} onChange={(e) => setF((s) => ({ ...s, date: e.target.value }))} />}</Field>
          <Field label="Department">{(a) => <Select {...a} value={f.department} onValueChange={(v) => setF((s) => ({ ...s, department: v }))} options={[{ value: ALL, label: 'All departments' }, ...(lookups.data?.departments ?? []).map((d) => ({ value: String(d.id), label: d.name }))]} />}</Field>
          <Field label="Search">{(a) => <Input {...a} leading={<Search aria-hidden />} value={f.q} onChange={(e) => setF((s) => ({ ...s, q: e.target.value }))} placeholder="Name or employee number" />}</Field>
          <Button type="submit"><Search className="size-3.5" />Show</Button>
        </form>
      </Card>
      {meta && <p className="text-sm text-text-secondary">{fmtDate(meta.date)}: <span className="font-medium text-navy">{fmtInt(meta.present)}</span> of {fmtInt(meta.total)} employees punched in.</p>}
      <TableCard loading={!ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle="No employees" emptyText="No employee matches these filters.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[46rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>Employee</th><th className={th}>Punches</th><th className={`${th} text-right`}>Add</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((e) => (
                <tr key={e.id} className="align-top hover:bg-background/60">
                  <td className="px-4 py-2.5"><p className="font-medium text-navy">{e.name}</p><p className="text-support text-text-secondary">{[e.employee_no, e.department].filter(Boolean).join(' · ')}</p></td>
                  <td className="px-4 py-2.5">
                    {e.on_leave && <Badge variant="info" className="mb-1">On leave</Badge>}
                    {e.sessions.length === 0 ? (e.on_leave ? null : <span className="text-text-secondary">No punch</span>) : (
                      <ul className="space-y-1">
                        {e.sessions.map((s) => (
                          <li key={s.id} className="flex items-center gap-2">
                            <span>{hhmm(s.in_time)} to {s.out_time ? hhmm(s.out_time) : <Badge variant="info">Still in</Badge>}</span>
                            {s.hours && <span className="text-support text-text-secondary">{hours(s.hours)} h</span>}
                            {s.in_note === 1 && <span className="text-support text-text-secondary">(entered by hand)</span>}
                            <Button size="sm" variant="ghost" aria-label="Edit punch" onClick={() => setForm({ id: s.id, employee: e, in_time: hhmm(s.in_time), out_time: s.out_time ? hhmm(s.out_time) : '' })}><Pencil className="size-3.5" /></Button>
                            <Button size="sm" variant="ghost" aria-label="Delete punch" onClick={() => setRemoving(s)}><Trash2 className="size-3.5 text-danger-fg" /></Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right"><Button size="sm" variant="outline" onClick={() => setForm({ id: null, employee: e, in_time: '', out_time: '' })}><Plus className="size-3.5" />Punch</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>

      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent title={form?.id ? 'Edit punch' : 'Add punch'} size="sm">
          {form && (
            <form onSubmit={submit} className="space-y-3">
              <p className="text-sm text-text-secondary"><span className="font-medium text-navy">{form.employee.name}</span> · {fmtDate(applied.date)}</p>
              <div className="grid grid-cols-2 gap-3">
                <Field label="In time" required>{(a) => <Input {...a} type="time" required value={form.in_time} onChange={(e) => setForm((s) => s && { ...s, in_time: e.target.value })} />}</Field>
                <Field label="Out time">{(a) => <Input {...a} type="time" value={form.out_time} onChange={(e) => setForm((s) => s && { ...s, out_time: e.target.value })} />}</Field>
              </div>
              <div className="flex justify-end gap-2 border-t border-border pt-3">
                <Button type="button" variant="outline" onClick={() => setForm(null)}>Cancel</Button>
                <Button type="submit" loading={saving}>Save</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDelete
        open={!!removing} noun="punch" onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          try { const res = await deleteAttendance(removing.id); toast.success('Deleted', res.message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
        }}
      />
    </div>
  );
}
