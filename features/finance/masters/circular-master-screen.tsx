'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import {
  deleteFeesCircular,
  fetchFeesCirculars,
  storeFeesCircular,
  updateFeesCircular,
  type FeesCircularRow,
} from '@/services/fees-masters';
import { toast } from '@/stores/toast-store';
import { DeleteButton, TableShell, type CustomProps } from './shared';

export function LiveFeesCircularMasterScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const { data: lookups } = useAcademicLookups();
  const q = useQuery({ queryKey: ['live', 'fees-m-circulars', institute_id, syear], queryFn: fetchFeesCirculars, enabled: ready });
  const rows = q.data ?? [];

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<FeesCircularRow | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState({
    standard_id: '0', bank_name: '', account_no: '', branch: '', address_line1: '', address_line2: '', shift: '', form_no: '',
  });

  const openModal = (row: FeesCircularRow | null) => {
    setEditing(row);
    setForm({
      standard_id: String(row?.standard_id ?? 0),
      bank_name: row?.bank_name ?? '',
      account_no: row?.account_no ?? '',
      branch: row?.branch ?? '',
      address_line1: row?.address_line1 ?? '',
      address_line2: row?.address_line2 ?? '',
      shift: row?.shift ?? '',
      form_no: row?.form_no ?? '',
    });
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, standard_id: Number(form.standard_id) || 0 };
      if (editing) {
        const res = await updateFeesCircular(editing.id, payload);
        toast.success('Updated', res.message);
      } else {
        const res = await storeFeesCircular(payload);
        toast.success('Created', res.message);
      }
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-circulars'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    try {
      const res = await deleteFeesCircular(id);
      toast.success('Deleted', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-circulars'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-text-secondary">Configure bank challan & fees circular details per semester.</p>
        <Button size="sm" onClick={() => openModal(null)}><Plus className="size-3.5" />Add Circular</Button>
      </div>
      <TableShell loading={!ready || q.isLoading} empty={rows.length === 0} emptyText="No fees circular entries found.">
        <table className="w-full min-w-[46.25rem] text-left text-sm tabular">
          <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
            <tr>
              <th className="px-4 py-2.5">Semester</th>
              <th className="px-4 py-2.5">Bank Name</th>
              <th className="px-4 py-2.5">Account No</th>
              <th className="px-4 py-2.5">Branch</th>
              <th className="px-4 py-2.5">Form No</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-background/60">
                <td className="px-4 py-2.5 font-medium text-navy">{r.standard_name || 'All'}</td>
                <td className="px-4 py-2.5 font-medium">{r.bank_name}</td>
                <td className="px-4 py-2.5">{r.account_no}</td>
                <td className="px-4 py-2.5 text-text-secondary">{r.branch || '-'}</td>
                <td className="px-4 py-2.5">{r.form_no || '-'}</td>
                <td className="px-4 py-2.5 text-right">
                  <div className="inline-flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => openModal(r)}><Pencil className="size-3.5" /></Button>
                    <DeleteButton what="fee circular" onConfirm={() => remove(r.id)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={editing ? 'Edit Fees Circular' : 'Add Fees Circular'} size="md">
          <form onSubmit={save} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Semester">
                {(a) => (
                  <Select
                    id={a.id}
                    value={form.standard_id}
                    onValueChange={(v) => setForm({ ...form, standard_id: v })}
                    options={[{ value: '0', label: 'All Semesters' }, ...(lookups?.standards ?? []).map((s) => ({ value: String(s.id), label: s.name }))]}
                  />
                )}
              </Field>
              <Field label="Bank Name" required>
                {(a) => <Input {...a} required value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} />}
              </Field>
              <Field label="Account No" required>
                {(a) => <Input {...a} required value={form.account_no} onChange={(e) => setForm({ ...form, account_no: e.target.value })} />}
              </Field>
              <Field label="Branch">
                {(a) => <Input {...a} value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })} />}
              </Field>
              <Field label="Address Line 1">
                {(a) => <Input {...a} value={form.address_line1} onChange={(e) => setForm({ ...form, address_line1: e.target.value })} />}
              </Field>
              <Field label="Address Line 2">
                {(a) => <Input {...a} value={form.address_line2} onChange={(e) => setForm({ ...form, address_line2: e.target.value })} />}
              </Field>
              <Field label="Shift">
                {(a) => <Input {...a} value={form.shift} onChange={(e) => setForm({ ...form, shift: e.target.value })} />}
              </Field>
              <Field label="Form No">
                {(a) => <Input {...a} value={form.form_no} onChange={(e) => setForm({ ...form, form_no: e.target.value })} />}
              </Field>
            </div>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Save</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
