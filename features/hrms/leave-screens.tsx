'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Plus, Search, Trash2, X } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import { fmtDate, fmtInt } from '@/lib/mock/gen';
import {
  addHoliday, applyLeave, cancelLeave, decideLeave, deleteHoliday, fetchHolidays, fetchHrmsLookups, fetchLeaves, fetchMyLeaves,
  type LeaveRow, type LeaveStatus,
} from '@/services/hrms';
import { toast } from '@/stores/toast-store';
import { TableCard, THEAD, th, today } from './shared';

const ALL = 'all';
const textarea = 'w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';
const STATUS_LABEL: Record<LeaveStatus, string> = { pending: 'Pending', approved: 'Approved', approved_lwp: 'Approved', rejected: 'Rejected', cancelled: 'Cancelled' };
const STATUS_OPTIONS = [{ value: ALL, label: 'All' }, { value: 'pending', label: 'Pending' }, { value: 'approved', label: 'Approved' }, { value: 'approved_lwp', label: 'Approved without pay' }, { value: 'rejected', label: 'Rejected' }, { value: 'cancelled', label: 'Cancelled' }];
const days = (d: string) => `${Number(d)} day${Number(d) === 1 ? '' : 's'}`;

function LeaveStatusBadge({ r }: { r: LeaveRow }) {
  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <StatusBadge status={STATUS_LABEL[r.status]} />
      {r.status === 'approved_lwp' && <span className="text-support text-text-secondary">Without pay</span>}
    </span>
  );
}

function LeaveDates({ r }: { r: LeaveRow }) {
  const half = r.day_type === 'half';
  return (
    <>
      <p>{fmtDate(r.from_date)}{!half && r.to_date && r.to_date !== r.from_date ? ` to ${fmtDate(r.to_date)}` : ''}</p>
      <p className="text-support text-text-secondary">{days(r.days)}{half && r.slot ? ` · ${r.slot === 'first_half' ? 'First half' : 'Second half'}` : ''}</p>
    </>
  );
}

// ───────────── Apply leave (also where leave is decided) ─────────────
export function ApplyLeaveScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const lookups = useQuery({ queryKey: ['live', 'hrms-lookups'], queryFn: fetchHrmsLookups, enabled: ready });
  const [f, setF] = React.useState({ status: 'pending', employee: ALL, from: '', to: '' });
  const [applied, setApplied] = React.useState(f);
  const list = useQuery({
    queryKey: ['live', 'hrms-leaves', applied],
    queryFn: () => fetchLeaves({ status: applied.status === ALL ? undefined : applied.status, employee_id: applied.employee === ALL ? undefined : applied.employee, from: applied.from || undefined, to: applied.to || undefined }),
    enabled: ready,
  });
  const rows = list.data ?? [];
  const L = lookups.data;

  const [open, setOpen] = React.useState(false);
  const blank = { employee: '', leave_type: '', day_type: 'full', from_date: today(), to_date: '', slot: 'first_half', comment: '' };
  const [form, setForm] = React.useState(blank);
  const [saving, setSaving] = React.useState(false);
  const [deciding, setDeciding] = React.useState<{ row: LeaveRow; status: 'approved' | 'approved_lwp' | 'rejected' } | null>(null);
  const [remarks, setRemarks] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const refresh = () => { qc.invalidateQueries({ queryKey: ['live', 'hrms-leaves'] }); qc.invalidateQueries({ queryKey: ['live', 'hrms-my-leaves'] }); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await applyLeave({
        employee_id: form.employee ? Number(form.employee) : undefined, leave_type_id: Number(form.leave_type), day_type: form.day_type, from_date: form.from_date,
        to_date: form.day_type === 'full' ? form.to_date || form.from_date : undefined, slot: form.day_type === 'half' ? form.slot : undefined, comment: form.comment.trim(),
      });
      toast.success('Leave applied', res.message);
      setOpen(false);
      refresh();
    } catch (err) {
      toast.error('Not applied', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const decide = async () => {
    if (!deciding) return;
    setBusy(true);
    try {
      const res = await decideLeave(deciding.row.id, deciding.status, remarks.trim());
      toast.success('Done', res.message);
      setDeciding(null);
      refresh();
    } catch (err) {
      toast.error('Not saved', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={(e) => { e.preventDefault(); setApplied(f); }} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[10rem_1fr_9rem_9rem_auto_auto]">
          <Field label="Status">{(a) => <Select {...a} value={f.status} onValueChange={(v) => setF((s) => ({ ...s, status: v }))} options={STATUS_OPTIONS} />}</Field>
          <Field label="Employee">{(a) => <Select {...a} value={f.employee} onValueChange={(v) => setF((s) => ({ ...s, employee: v }))} options={[{ value: ALL, label: 'All employees' }, ...(L?.employees ?? []).map((x) => ({ value: String(x.id), label: x.name }))]} />}</Field>
          <Field label="From">{(a) => <Input {...a} type="date" value={f.from} onChange={(e) => setF((s) => ({ ...s, from: e.target.value }))} />}</Field>
          <Field label="To">{(a) => <Input {...a} type="date" value={f.to} onChange={(e) => setF((s) => ({ ...s, to: e.target.value }))} />}</Field>
          <Button type="submit" variant="outline"><Search className="size-3.5" />Show</Button>
          <Button type="button" onClick={() => { setForm(blank); setOpen(true); }}><Plus className="size-3.5" />Apply leave</Button>
        </form>
      </Card>

      <TableCard loading={!ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle="No leave" emptyText="No leave matches these filters.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>Employee</th><th className={th}>Leave</th><th className={th}>Dates</th><th className={th}>Reason</th><th className={th}>Status</th><th className={`${th} text-right`}>Decision</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="align-top hover:bg-background/60">
                  <td className="px-4 py-2.5"><p className="font-medium text-navy">{r.employee}</p><p className="text-support text-text-secondary">{[r.employee_no, r.department].filter(Boolean).join(' · ')}</p></td>
                  <td className="px-4 py-2.5">{r.leave_type ?? '-'}</td>
                  <td className="px-4 py-2.5"><LeaveDates r={r} /></td>
                  <td className="max-w-[18rem] px-4 py-2.5"><p className="line-clamp-2 break-words">{r.comment || '-'}</p>{r.hr_remarks && <p className="text-support text-text-secondary">Remark: {r.hr_remarks}</p>}</td>
                  <td className="px-4 py-2.5"><LeaveStatusBadge r={r} />{r.decided_by && <p className="mt-0.5 text-support text-text-secondary">by {r.decided_by}</p>}</td>
                  <td className="px-4 py-2.5 text-right">
                    {r.status === 'pending' ? (
                      <div className="inline-flex flex-wrap justify-end gap-1">
                        <Button size="sm" variant="outline" onClick={() => { setRemarks(''); setDeciding({ row: r, status: 'approved' }); }}><Check className="size-3.5" />Approve</Button>
                        <Button size="sm" variant="ghost" onClick={() => { setRemarks(''); setDeciding({ row: r, status: 'approved_lwp' }); }}>Without pay</Button>
                        <Button size="sm" variant="ghost" onClick={() => { setRemarks(''); setDeciding({ row: r, status: 'rejected' }); }}><X className="size-3.5 text-danger-fg" />Reject</Button>
                      </div>
                    ) : <span className="text-text-secondary">-</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Apply leave" size="md">
          <form onSubmit={submit} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Employee" helper="Leave it empty to apply for yourself">{(a) => <Select {...a} value={form.employee || ALL} onValueChange={(v) => setForm((s) => ({ ...s, employee: v === ALL ? '' : v }))} options={[{ value: ALL, label: 'Myself' }, ...(L?.employees ?? []).map((x) => ({ value: String(x.id), label: x.name }))]} />}</Field>
              <Field label="Leave type" required>{(a) => <Select {...a} value={form.leave_type} onValueChange={(v) => setForm((s) => ({ ...s, leave_type: v }))} options={(L?.leave_types ?? []).map((x) => ({ value: String(x.id), label: x.name }))} placeholder="Choose" />}</Field>
              <Field label="Duration">{(a) => <Select {...a} value={form.day_type} onValueChange={(v) => setForm((s) => ({ ...s, day_type: v }))} options={[{ value: 'full', label: 'Full day(s)' }, { value: 'half', label: 'Half day' }]} />}</Field>
              {form.day_type === 'half' ? (
                <Field label="Which half">{(a) => <Select {...a} value={form.slot} onValueChange={(v) => setForm((s) => ({ ...s, slot: v }))} options={[{ value: 'first_half', label: 'First half' }, { value: 'second_half', label: 'Second half' }]} />}</Field>
              ) : <span />}
              <Field label={form.day_type === 'half' ? 'Date' : 'From'} required>{(a) => <Input {...a} type="date" required value={form.from_date} onChange={(e) => setForm((s) => ({ ...s, from_date: e.target.value }))} />}</Field>
              {form.day_type === 'full' && <Field label="To">{(a) => <Input {...a} type="date" min={form.from_date} value={form.to_date} onChange={(e) => setForm((s) => ({ ...s, to_date: e.target.value }))} />}</Field>}
            </div>
            <Field label="Reason" required>{(a) => <textarea {...a} required rows={3} maxLength={1000} className={textarea} value={form.comment} onChange={(e) => setForm((s) => ({ ...s, comment: e.target.value }))} />}</Field>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving} disabled={!form.leave_type}>Apply</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deciding} onOpenChange={(o) => !o && setDeciding(null)}>
        <DialogContent title={deciding?.status === 'rejected' ? 'Reject leave' : deciding?.status === 'approved_lwp' ? 'Approve leave without pay' : 'Approve leave'} size="sm">
          {deciding && (
            <div className="space-y-3">
              <p className="text-sm text-text-secondary"><span className="font-medium text-navy">{deciding.row.employee}</span> · {deciding.row.leave_type} · {fmtDate(deciding.row.from_date)}{deciding.row.to_date && deciding.row.to_date !== deciding.row.from_date ? ` to ${fmtDate(deciding.row.to_date)}` : ''} ({days(deciding.row.days)})</p>
              <Field label={deciding.status === 'rejected' ? 'Reason for rejecting' : 'Remarks'} required={deciding.status === 'rejected'}>{(a) => <textarea {...a} rows={3} maxLength={500} className={textarea} value={remarks} onChange={(e) => setRemarks(e.target.value)} />}</Field>
              <div className="flex justify-end gap-2 border-t border-border pt-3">
                <Button type="button" variant="outline" onClick={() => setDeciding(null)}>Cancel</Button>
                <Button type="button" variant={deciding.status === 'rejected' ? 'destructive' : 'primary'} loading={busy} disabled={deciding.status === 'rejected' && !remarks.trim()} onClick={decide}>{deciding.status === 'rejected' ? 'Reject' : 'Approve'}</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ───────────── My leave ─────────────
export function MyLeaveScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const list = useQuery({ queryKey: ['live', 'hrms-my-leaves'], queryFn: fetchMyLeaves, enabled: ready });
  const rows = list.data?.data ?? [];
  const m = list.data?.meta;
  const [cancelling, setCancelling] = React.useState<LeaveRow | null>(null);

  return (
    <div className="space-y-4">
      {m && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Card className="p-4"><p className="text-support text-text-secondary">Approved leave this year</p><p className="mt-1 text-2xl font-semibold text-navy tabular">{m.approved_this_year} <span className="text-sm font-normal text-text-secondary">days</span></p></Card>
          <Card className="p-4"><p className="text-support text-text-secondary">Waiting for approval</p><p className="mt-1 text-2xl font-semibold text-navy tabular">{m.pending_days} <span className="text-sm font-normal text-text-secondary">days</span></p></Card>
        </div>
      )}
      <TableCard loading={!ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle="No leave yet" emptyText="Leave you apply for will be listed here.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>Leave</th><th className={th}>Dates</th><th className={th}>Reason</th><th className={th}>Status</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => {
                const canCancel = r.status === 'pending' || ((r.status === 'approved' || r.status === 'approved_lwp') && r.from_date > today());
                return (
                  <tr key={r.id} className="align-top hover:bg-background/60">
                    <td className="px-4 py-2.5 font-medium text-navy">{r.leave_type ?? '-'}</td>
                    <td className="px-4 py-2.5"><LeaveDates r={r} /></td>
                    <td className="max-w-[18rem] px-4 py-2.5"><p className="line-clamp-2 break-words">{r.comment || '-'}</p>{r.hr_remarks && <p className="text-support text-text-secondary">Remark: {r.hr_remarks}</p>}</td>
                    <td className="px-4 py-2.5"><LeaveStatusBadge r={r} /></td>
                    <td className="px-4 py-2.5 text-right">{canCancel ? <Button size="sm" variant="ghost" onClick={() => setCancelling(r)}>Cancel leave</Button> : <span className="text-text-secondary">-</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </TableCard>
      <Dialog open={!!cancelling} onOpenChange={(o) => !o && setCancelling(null)}>
        <DialogContent title="Cancel this leave?" size="sm">
          <p className="text-sm text-text-secondary">{cancelling && `${cancelling.leave_type} on ${fmtDate(cancelling.from_date)} will be cancelled.`}</p>
          <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={() => setCancelling(null)}>Keep leave</Button>
            <Button type="button" variant="destructive" onClick={async () => {
              if (!cancelling) return;
              try { const res = await cancelLeave(cancelling.id); toast.success('Cancelled', res.message); qc.invalidateQueries({ queryKey: ['live', 'hrms-my-leaves'] }); qc.invalidateQueries({ queryKey: ['live', 'hrms-leaves'] }); } catch (err) { toast.error('Not cancelled', (err as Error).message); }
              setCancelling(null);
            }}>Cancel leave</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ───────────── Holidays ─────────────
export function HolidaysScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = React.useState(String(thisYear));
  const lookups = useQuery({ queryKey: ['live', 'hrms-lookups'], queryFn: fetchHrmsLookups, enabled: ready });
  const list = useQuery({ queryKey: ['live', 'hrms-holidays', year], queryFn: () => fetchHolidays(year === ALL ? undefined : Number(year)), enabled: ready });
  const rows = list.data ?? [];
  const deps = lookups.data?.departments ?? [];

  const blank = { holiday_name: '', from_date: today(), to_date: '', day_type: 'full', all: true, selected: [] as number[] };
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState(blank);
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<number[] | null>(null);
  const years = [ALL, ...[thisYear + 1, thisYear, thisYear - 1, thisYear - 2].map(String)];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await addHoliday({ holiday_name: form.holiday_name.trim(), from_date: form.from_date, to_date: form.to_date || form.from_date, day_type: form.day_type, department_ids: form.all ? [] : form.selected });
      toast.success('Holiday saved', res.data.skipped ? `${res.message}. ${res.data.skipped} department(s) already had a holiday on these days.` : res.message);
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['live', 'hrms-holidays'] });
    } catch (err) {
      toast.error('Not saved', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-40"><Field label="Year">{(a) => <Select {...a} value={year} onValueChange={setYear} options={years.map((y) => ({ value: y, label: y === ALL ? 'All years' : y }))} />}</Field></div>
        <Button type="button" onClick={() => { setForm(blank); setOpen(true); }}><Plus className="size-3.5" />Add holiday</Button>
      </div>
      <TableCard loading={!ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle="No holidays" emptyText="No holiday is set for this year.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>Holiday</th><th className={th}>Dates</th><th className={th}>Duration</th><th className={th}>Departments</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.ids.join(',')} className="align-top hover:bg-background/60">
                  <td className="px-4 py-2.5 font-medium text-navy">{r.holiday_name}</td>
                  <td className="px-4 py-2.5">{fmtDate(r.from_date)}{r.to_date !== r.from_date ? ` to ${fmtDate(r.to_date)}` : ''}</td>
                  <td className="px-4 py-2.5">{r.day_type === 'half' ? 'Half day' : 'Full day'}</td>
                  <td className="px-4 py-2.5">{deps.length > 0 && r.departments.length >= deps.length ? <Badge variant="info">All departments</Badge> : <span title={r.departments.join(', ')}>{r.departments.length <= 2 ? r.departments.join(', ') : `${r.departments.slice(0, 2).join(', ')} +${fmtInt(r.departments.length - 2)} more`}</span>}</td>
                  <td className="px-4 py-2.5 text-right"><Button size="sm" variant="ghost" aria-label="Delete holiday" onClick={() => setRemoving(r.ids)}><Trash2 className="size-3.5 text-danger-fg" /></Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Add holiday" size="md">
          <form onSubmit={submit} className="space-y-3">
            <Field label="Holiday name" required>{(a) => <Input {...a} required maxLength={150} value={form.holiday_name} onChange={(e) => setForm((s) => ({ ...s, holiday_name: e.target.value }))} placeholder="Diwali" />}</Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="From" required>{(a) => <Input {...a} type="date" required value={form.from_date} onChange={(e) => setForm((s) => ({ ...s, from_date: e.target.value }))} />}</Field>
              <Field label="To">{(a) => <Input {...a} type="date" min={form.from_date} value={form.to_date} onChange={(e) => setForm((s) => ({ ...s, to_date: e.target.value }))} />}</Field>
              <Field label="Duration">{(a) => <Select {...a} value={form.day_type} onValueChange={(v) => setForm((s) => ({ ...s, day_type: v }))} options={[{ value: 'full', label: 'Full day' }, { value: 'half', label: 'Half day' }]} />}</Field>
            </div>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-foreground">Applies to</legend>
              <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.all} onCheckedChange={(v) => setForm((s) => ({ ...s, all: v === true }))} />All departments</label>
              {!form.all && (
                <div className="grid max-h-48 gap-1.5 overflow-y-auto rounded-control border border-border p-3 sm:grid-cols-2">
                  {deps.map((d) => (
                    <label key={d.id} className="flex items-center gap-2 text-sm">
                      <Checkbox checked={form.selected.includes(d.id)} onCheckedChange={(v) => setForm((s) => ({ ...s, selected: v === true ? [...s.selected, d.id] : s.selected.filter((x) => x !== d.id) }))} />{d.name}
                    </label>
                  ))}
                </div>
              )}
            </fieldset>
            {!form.all && form.selected.length === 0 && <Alert variant="warning" title="Choose at least one department">Or tick All departments.</Alert>}
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving} disabled={!form.all && form.selected.length === 0}>Save</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDelete
        open={!!removing} noun="holiday" onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          try { const res = await deleteHoliday(removing); toast.success('Deleted', res.message); qc.invalidateQueries({ queryKey: ['live', 'hrms-holidays'] }); } catch (err) { toast.error('Not deleted', (err as Error).message); }
        }}
      />
    </div>
  );
}
