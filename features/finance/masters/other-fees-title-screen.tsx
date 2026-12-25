'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useLive } from '@/hooks/use-live';
import {
  deleteOtherFeesTitle,
  fetchOtherFeesTitles,
  storeOtherFeesTitle,
  updateOtherFeesTitle,
  type OtherFeesTitleRow,
} from '@/services/fees-masters';
import { toast } from '@/stores/toast-store';
import { DeleteButton, TableShell, type CustomProps } from './shared';

export function LiveOtherFeesTitleScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const q = useQuery({ queryKey: ['live', 'fees-m-other-titles', institute_id, syear], queryFn: fetchOtherFeesTitles, enabled: ready });
  const rows = q.data ?? [];

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<OtherFeesTitleRow | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState({ display_name: '', amount: '0', include_imprest: 'N', status: '1', sort_order: '1' });

  const openModal = (row: OtherFeesTitleRow | null) => {
    setEditing(row);
    setForm({
      display_name: row?.display_name ?? '',
      amount: String(row?.amount ?? 0),
      include_imprest: row?.include_imprest ?? 'N',
      status: String(row?.status ?? 1),
      sort_order: String(row?.sort_order ?? 1),
    });
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        display_name: form.display_name,
        amount: Number(form.amount) || 0,
        include_imprest: form.include_imprest,
        status: Number(form.status),
        sort_order: Number(form.sort_order) || 1,
      };
      if (editing) {
        const res = await updateOtherFeesTitle(editing.id, payload);
        toast.success('Updated', res.message);
      } else {
        const res = await storeOtherFeesTitle(payload);
        toast.success('Added', res.message);
      }
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-other-titles'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    try {
      const res = await deleteOtherFeesTitle(id);
      toast.success('Deleted', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-other-titles'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-text-secondary">Configure additional/other fee heads and default amounts.</p>
        <Button size="sm" onClick={() => openModal(null)}><Plus className="size-3.5" />Add Other Fee Title</Button>
      </div>
      <TableShell loading={!ready || q.isLoading} empty={rows.length === 0} emptyText="No other fee titles found.">
        <table className="w-full min-w-[38.75rem] text-left text-sm tabular">
          <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
            <tr>
              <th className="px-4 py-2.5">Display Name</th>
              <th className="px-4 py-2.5 text-right">Amount (₹)</th>
              <th className="px-4 py-2.5">Imprest</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Order</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-background/60">
                <td className="px-4 py-2.5 font-medium text-navy">{r.display_name}</td>
                <td className="px-4 py-2.5 text-right font-semibold">₹{Number(r.amount).toLocaleString()}</td>
                <td className="px-4 py-2.5">{r.include_imprest === 'Y' ? 'Yes' : 'No'}</td>
                <td className="px-4 py-2.5"><Badge variant={r.status ? 'success' : 'neutral'}>{r.status ? 'Active' : 'Inactive'}</Badge></td>
                <td className="px-4 py-2.5 text-right">{r.sort_order}</td>
                <td className="px-4 py-2.5 text-right">
                  <div className="inline-flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => openModal(r)}><Pencil className="size-3.5" /></Button>
                    <DeleteButton what="other fee title" onConfirm={() => remove(r.id)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={editing ? 'Edit Other Fee Title' : 'Add Other Fee Title'} size="sm">
          <form onSubmit={save} className="space-y-3">
            <Field label="Display Name" required>
              {(a) => <Input {...a} required value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} />}
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Amount (₹)" required>
                {(a) => <Input {...a} type="number" min={0} required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />}
              </Field>
              <Field label="Sort Order">
                {(a) => <Input {...a} type="number" min={1} value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} />}
              </Field>
              <Field label="Include Imprest">
                {(a) => <Select id={a.id} value={form.include_imprest} onValueChange={(v) => setForm({ ...form, include_imprest: v })} options={[{ value: 'N', label: 'No' }, { value: 'Y', label: 'Yes' }]} />}
              </Field>
              <Field label="Status">
                {(a) => <Select id={a.id} value={form.status} onValueChange={(v) => setForm({ ...form, status: v })} options={[{ value: '1', label: 'Active' }, { value: '0', label: 'Inactive' }]} />}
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
