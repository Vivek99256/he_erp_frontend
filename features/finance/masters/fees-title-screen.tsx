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
  deleteFeesTitle,
  fetchFeesTitles,
  storeFeesTitle,
  updateFeesTitle,
  type FeesTitleRow,
} from '@/services/fees-masters';
import { toast } from '@/stores/toast-store';
import { DeleteButton, TableShell, useMasterLookups, type CustomProps } from './shared';

export function LiveFeesTitleScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const q = useQuery({ queryKey: ['live', 'fees-m-titles', institute_id, syear], queryFn: fetchFeesTitles, enabled: ready });
  const rows = q.data ?? [];
  const { data: mLookups } = useMasterLookups();
  // A regular title can be added once per year; title 1 (additional fee) can repeat.
  const usedMasters = new Set(rows.filter((r) => r.fees_title_id !== 1).map((r) => r.fees_title_id));
  const masterOptions = (mLookups?.title_masters ?? [])
    .filter((m) => m.id === 1 || !usedMasters.has(m.id))
    .map((m) => ({ value: String(m.id), label: m.id === 1 ? 'Additional fee' : m.title }));

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<FeesTitleRow | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState({
    fees_title_id: '', display_name: '', cumulative_name: '', append_name: '', mandatory: '1', sort_order: '1',
  });

  const openModal = (row: FeesTitleRow | null) => {
    setEditing(row);
    setForm({
      fees_title_id: String(row?.fees_title_id ?? ''),
      display_name: row?.display_name ?? '',
      cumulative_name: row?.cumulative_name ?? '',
      append_name: row?.append_name ?? '',
      mandatory: String(row?.mandatory ?? 1),
      sort_order: String(row?.sort_order ?? 1),
    });
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, fees_title_id: Number(form.fees_title_id), mandatory: Number(form.mandatory), sort_order: Number(form.sort_order) || 1 };
      if (editing) {
        const res = await updateFeesTitle(editing.id, payload);
        toast.success('Updated', res.message);
      } else {
        const res = await storeFeesTitle(payload);
        toast.success('Added', res.message);
      }
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-titles'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    try {
      const res = await deleteFeesTitle(id);
      toast.success('Deleted', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-titles'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-text-secondary">Manage fee heads (Tuition, Exam, Library, Lab, etc.) and display order.</p>
        <Button size="sm" onClick={() => openModal(null)}><Plus className="size-3.5" />Add Fees Title</Button>
      </div>
      <TableShell loading={!ready || q.isLoading} empty={rows.length === 0} emptyText="No fee titles found.">
        <table className="w-full min-w-[42.5rem] text-left text-sm tabular">
          <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
            <tr>
              <th className="px-4 py-2.5">Fees Title</th>
              <th className="px-4 py-2.5">Display Name</th>
              <th className="px-4 py-2.5">Cumulative Name</th>
              <th className="px-4 py-2.5">Mandatory</th>
              <th className="px-4 py-2.5 text-right">Order</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-background/60">
                <td className="px-4 py-2.5 font-medium text-navy">{r.fees_title}</td>
                <td className="px-4 py-2.5 font-medium">{r.display_name}</td>
                <td className="px-4 py-2.5 text-text-secondary">{r.cumulative_name || '-'}</td>
                <td className="px-4 py-2.5"><Badge variant={r.mandatory ? 'success' : 'neutral'}>{r.mandatory ? 'Mandatory' : 'Optional'}</Badge></td>
                <td className="px-4 py-2.5 text-right">{r.sort_order}</td>
                <td className="px-4 py-2.5 text-right">
                  <div className="inline-flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => openModal(r)}><Pencil className="size-3.5" /></Button>
                    <DeleteButton what="fee title" onConfirm={() => remove(r.id)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={editing ? 'Edit Fees Title' : 'Add Fees Title'} size="sm">
          <form onSubmit={save} className="space-y-3">
            <Field label="Fee title" required helper={editing ? 'The title cannot change once receipts use it.' : 'Pick from the standard fee titles.'}>
              {(a) => (
                <Select
                  id={a.id}
                  value={form.fees_title_id}
                  onValueChange={(v) => setForm({ ...form, fees_title_id: v })}
                  disabled={editing !== null}
                  options={editing ? [{ value: String(editing.fees_title_id), label: editing.fees_title }] : masterOptions}
                />
              )}
            </Field>
            <Field label="Display Name" required>
              {(a) => <Input {...a} required value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} />}
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Mandatory">
                {(a) => <Select id={a.id} value={form.mandatory} onValueChange={(v) => setForm({ ...form, mandatory: v })} options={[{ value: '1', label: 'Yes' }, { value: '0', label: 'No' }]} />}
              </Field>
              <Field label="Sort Order">
                {(a) => <Input {...a} type="number" min={1} value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} />}
              </Field>
            </div>
            <Field label="Cumulative Name">
              {(a) => <Input {...a} value={form.cumulative_name} onChange={(e) => setForm({ ...form, cumulative_name: e.target.value })} />}
            </Field>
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
