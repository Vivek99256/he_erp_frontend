'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import { fmtInt } from '@/lib/mock/gen';
import {
  deleteJobTitle, deleteLeaveType, deletePayType, fetchJobTitles, fetchLeaveTypes, fetchPayTypes, saveJobTitle, saveLeaveType, savePayType,
  type JobTitle, type LeaveType, type PayType,
} from '@/services/hrms';
import { toast } from '@/stores/toast-store';
import { TableCard, THEAD, th } from './shared';

function Header({ note, label, onAdd }: { note: string; label: string; onAdd: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-text-secondary">{note}</p>
      <Button type="button" onClick={onAdd}><Plus className="size-3.5" />{label}</Button>
    </div>
  );
}

function RowActions({ noun, onEdit, onDelete }: { noun: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="inline-flex gap-1">
      <Button size="sm" variant="ghost" aria-label={`Edit ${noun}`} onClick={onEdit}><Pencil className="size-3.5" /></Button>
      <Button size="sm" variant="ghost" aria-label={`Delete ${noun}`} onClick={onDelete}><Trash2 className="size-3.5 text-danger-fg" /></Button>
    </div>
  );
}

/** Small save-or-cancel dialog shell. */
function FormDialog({ open, title, onClose, onSubmit, saving, children }: {
  open: boolean; title: string; onClose: () => void; onSubmit: (e: React.FormEvent) => void; saving: boolean; children: React.ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={title} size="sm">
        <form onSubmit={onSubmit} className="space-y-3">
          {children}
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving}>Save</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Runs a save and reports it; returns true when it worked. */
async function run(fn: () => Promise<{ message: string }>, qc: ReturnType<typeof useQueryClient>, key: string, ok: string) {
  try {
    const res = await fn();
    toast.success(ok, res.message);
    qc.invalidateQueries({ queryKey: ['live', key] });
    return true;
  } catch (err) {
    toast.error('Not saved', (err as Error).message);
    return false;
  }
}

// ───────────── leave types ─────────────
export function LeaveTypesScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const list = useQuery({ queryKey: ['live', 'hrms-leave-types'], queryFn: fetchLeaveTypes, enabled: ready });
  const [editing, setEditing] = React.useState<LeaveType | 'new' | null>(null);
  const [name, setName] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<LeaveType | null>(null);
  const rows = list.data ?? [];
  const open = (t: LeaveType | 'new') => { setEditing(t); setName(t === 'new' ? '' : t.name); };

  return (
    <div className="space-y-4">
      <Header note="Leave types are shared by every institute in this ERP." label="Add leave type" onAdd={() => open('new')} />
      <TableCard loading={!ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle="No leave types" emptyText="Add the kinds of leave your staff can apply for.">
        <table className="w-full text-left text-sm tabular">
          <thead className={THEAD}><tr><th className={th}>Code</th><th className={th}>Leave type</th><th className={`${th} text-right`}>Times used</th><th className={`${th} text-right`}>Actions</th></tr></thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-background/60">
                <td className="px-4 py-2.5 text-text-secondary">{r.code}</td>
                <td className="px-4 py-2.5 font-medium text-navy">{r.name}</td>
                <td className="px-4 py-2.5 text-right">{fmtInt(r.used)}</td>
                <td className="px-4 py-2.5 text-right"><RowActions noun="leave type" onEdit={() => open(r)} onDelete={() => setRemoving(r)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
      <FormDialog
        open={!!editing} title={editing === 'new' ? 'Add leave type' : 'Edit leave type'} onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); setSaving(true);
          const ok = await run(() => saveLeaveType(editing && editing !== 'new' ? editing.id : null, name.trim()), qc, 'hrms-leave-types', 'Saved');
          setSaving(false); if (ok) setEditing(null);
        }}
      >
        <Field label="Leave type" required>{(a) => <Input {...a} required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder="Casual leave" />}</Field>
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="leave type" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteLeaveType(removing.id), qc, 'hrms-leave-types', 'Deleted'); }} />
    </div>
  );
}

// ───────────── designations ─────────────
export function DesignationsScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const list = useQuery({ queryKey: ['live', 'hrms-titles'], queryFn: fetchJobTitles, enabled: ready });
  const [editing, setEditing] = React.useState<JobTitle | 'new' | null>(null);
  const [form, setForm] = React.useState({ title: '', description: '', is_active: true });
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<JobTitle | null>(null);
  const rows = list.data ?? [];
  const open = (t: JobTitle | 'new') => { setEditing(t); setForm(t === 'new' ? { title: '', description: '', is_active: true } : { title: t.title, description: t.description ?? '', is_active: !!t.is_active }); };

  return (
    <div className="space-y-4">
      <Header note="Designations you can give to staff, such as Professor or Lab assistant." label="Add designation" onAdd={() => open('new')} />
      <TableCard loading={!ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle="No designations" emptyText="Add the first designation for this institute.">
        <table className="w-full text-left text-sm tabular">
          <thead className={THEAD}><tr><th className={th}>Designation</th><th className={th}>Description</th><th className={`${th} text-right`}>Employees</th><th className={th}>Status</th><th className={`${th} text-right`}>Actions</th></tr></thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-background/60">
                <td className="px-4 py-2.5 font-medium text-navy">{r.title}</td>
                <td className="px-4 py-2.5 text-text-secondary">{r.description || '-'}</td>
                <td className="px-4 py-2.5 text-right">{fmtInt(r.employees)}</td>
                <td className="px-4 py-2.5"><StatusBadge status={r.is_active ? 'Active' : 'Inactive'} /></td>
                <td className="px-4 py-2.5 text-right"><RowActions noun="designation" onEdit={() => open(r)} onDelete={() => setRemoving(r)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
      <FormDialog
        open={!!editing} title={editing === 'new' ? 'Add designation' : 'Edit designation'} onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); setSaving(true);
          const ok = await run(() => saveJobTitle(editing && editing !== 'new' ? editing.id : null, { title: form.title.trim(), description: form.description.trim(), is_active: form.is_active }), qc, 'hrms-titles', 'Saved');
          setSaving(false); if (ok) setEditing(null);
        }}
      >
        <Field label="Designation" required>{(a) => <Input {...a} required maxLength={100} value={form.title} onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))} />}</Field>
        <Field label="Description">{(a) => <Input {...a} maxLength={500} value={form.description} onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))} />}</Field>
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.is_active} onCheckedChange={(v) => setForm((s) => ({ ...s, is_active: v === true }))} />Active</label>
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="designation" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteJobTitle(removing.id), qc, 'hrms-titles', 'Deleted'); }} />
    </div>
  );
}

// ───────────── payroll types ─────────────
const KIND = [{ value: '1', label: 'Earning' }, { value: '2', label: 'Deduction' }];
const AMOUNT = [{ value: '1', label: 'Fixed amount' }, { value: '2', label: 'Percentage of basic pay' }];
const blankType = { kind: '1', name: '', amount_type: '1', percentage: '', sort_order: '1', status: true };

export function PayrollTypesScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const list = useQuery({ queryKey: ['live', 'payroll-types'], queryFn: fetchPayTypes, enabled: ready });
  const [editing, setEditing] = React.useState<PayType | 'new' | null>(null);
  const [form, setForm] = React.useState(blankType);
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<PayType | null>(null);
  const rows = list.data ?? [];
  const open = (t: PayType | 'new') => {
    setEditing(t);
    setForm(t === 'new' ? blankType : { kind: String(t.kind), name: t.name, amount_type: String(t.amount_type), percentage: t.percentage ? String(t.percentage) : '', sort_order: String(t.sort_order), status: !!t.status });
  };

  return (
    <div className="space-y-4">
      <Header note="Pay components used in salary structures: earnings such as Basic and HRA, and deductions such as PF." label="Add pay component" onAdd={() => open('new')} />
      <TableCard loading={!ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle="No pay components" emptyText="Add Basic, allowances and deductions before building salary structures.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>Component</th><th className={th}>Type</th><th className={th}>Amount</th><th className={`${th} text-right`}>In structures</th><th className={th}>Status</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5 font-medium text-navy">{r.name}</td>
                  <td className="px-4 py-2.5">{r.kind === 1 ? 'Earning' : 'Deduction'}</td>
                  <td className="px-4 py-2.5">{r.amount_type === 2 ? `${r.percentage}% of basic pay` : 'Fixed amount'}</td>
                  <td className="px-4 py-2.5 text-right">{fmtInt(r.in_use)}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={r.status ? 'Active' : 'Inactive'} /></td>
                  <td className="px-4 py-2.5 text-right"><RowActions noun="pay component" onEdit={() => open(r)} onDelete={() => setRemoving(r)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      <FormDialog
        open={!!editing} title={editing === 'new' ? 'Add pay component' : 'Edit pay component'} onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); setSaving(true);
          const ok = await run(() => savePayType(editing && editing !== 'new' ? editing.id : null, {
            kind: Number(form.kind), name: form.name.trim(), amount_type: Number(form.amount_type), percentage: form.amount_type === '2' ? Number(form.percentage) : null,
            sort_order: Number(form.sort_order) || 1, status: form.status,
          }), qc, 'payroll-types', 'Saved');
          setSaving(false); if (ok) setEditing(null);
        }}
      >
        <Field label="Name" required>{(a) => <Input {...a} required maxLength={100} value={form.name} onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))} placeholder="Basic" />}</Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Type">{(a) => <Select {...a} value={form.kind} onValueChange={(v) => setForm((s) => ({ ...s, kind: v }))} options={KIND} />}</Field>
          <Field label="Amount">{(a) => <Select {...a} value={form.amount_type} onValueChange={(v) => setForm((s) => ({ ...s, amount_type: v }))} options={AMOUNT} />}</Field>
          {form.amount_type === '2' && <Field label="Percentage" required helper="Worked out from Basic + D.A + Grade pay">{(a) => <Input {...a} required type="number" min={0.01} max={100} step="0.01" value={form.percentage} onChange={(e) => setForm((s) => ({ ...s, percentage: e.target.value }))} />}</Field>}
          <Field label="Order">{(a) => <Input {...a} type="number" min={0} max={999} value={form.sort_order} onChange={(e) => setForm((s) => ({ ...s, sort_order: e.target.value }))} />}</Field>
        </div>
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.status} onCheckedChange={(v) => setForm((s) => ({ ...s, status: v === true }))} />Active</label>
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="pay component" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deletePayType(removing.id), qc, 'payroll-types', 'Deleted'); }} />
    </div>
  );
}
