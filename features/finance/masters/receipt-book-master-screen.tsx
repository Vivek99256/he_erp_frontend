'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useLive } from '@/hooks/use-live';
import {
  deleteReceiptBook,
  fetchReceiptBooks,
  storeReceiptBook,
  updateReceiptBook,
  type FeesReceiptBookRow,
} from '@/services/fees-masters';
import { toast } from '@/stores/toast-store';
import { DeleteButton, TableShell, useMasterLookups, type CustomProps } from './shared';

export function LiveFeesReceiptBookMasterScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const { data: mLookups } = useMasterLookups();
  const q = useQuery({ queryKey: ['live', 'fees-m-rb', institute_id, syear], queryFn: fetchReceiptBooks, enabled: ready });
  const rows = q.data ?? [];

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<FeesReceiptBookRow | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState({
    receipt_line_1: '', receipt_line_2: '', receipt_line_3: '', receipt_line_4: '',
    receipt_prefix: '', receipt_postfix: '', account_number: '', pan: '', branch: '',
    sort_order: '1', last_receipt_number: '0', grade_id: '', standard_id: '', fees_head_id: '',
  });

  const openModal = (row: FeesReceiptBookRow | null) => {
    setEditing(row);
    setForm({
      receipt_line_1: row?.receipt_line_1 ?? '',
      receipt_line_2: row?.receipt_line_2 ?? '',
      receipt_line_3: row?.receipt_line_3 ?? '',
      receipt_line_4: row?.receipt_line_4 ?? '',
      receipt_prefix: row?.receipt_prefix ?? '',
      receipt_postfix: row?.receipt_postfix ?? '',
      account_number: row?.account_number ?? '',
      pan: row?.pan ?? '',
      branch: row?.branch ?? '',
      sort_order: String(row?.sort_order ?? 1),
      last_receipt_number: String(row?.last_receipt_number ?? 0),
      grade_id: String(row?.grade_id || ''),
      standard_id: String(row?.standard_id || ''),
      fees_head_id: String(row?.fees_head_id || ''),
    });
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    // A new book belongs to one section, semester and fee head; the server refuses it otherwise.
    if (!editing && (!form.grade_id || !form.standard_id || !form.fees_head_id)) {
      toast.error('Not saved', 'Choose the section, semester and fee head this book is for.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        sort_order: Number(form.sort_order) || 1,
        last_receipt_number: Number(form.last_receipt_number) || 0,
        grade_id: Number(form.grade_id) || 0,
        standard_id: Number(form.standard_id) || 0,
        fees_head_id: Number(form.fees_head_id) || 0,
      };
      if (editing) {
        const res = await updateReceiptBook(editing.id, payload);
        toast.success('Updated', res.message);
      } else {
        const res = await storeReceiptBook(payload);
        toast.success('Created', res.message);
      }
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-rb'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    try {
      const res = await deleteReceiptBook(id);
      toast.success('Deleted', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-rb'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-text-secondary">Manage receipt headers, prefixes, bank account numbers and linked fee heads.</p>
        <Button size="sm" onClick={() => openModal(null)}><Plus className="size-3.5" />Add Receipt Book</Button>
      </div>
      <TableShell loading={!ready || q.isLoading} empty={rows.length === 0} emptyText="No receipt books configured.">
        <table className="w-full min-w-[51.25rem] text-left text-sm tabular">
          <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
            <tr>
              <th className="px-4 py-2.5">Receipt Line 1</th>
              <th className="px-4 py-2.5">Prefix / Postfix</th>
              <th className="px-4 py-2.5">Semester</th>
              <th className="px-4 py-2.5">Fee Head</th>
              <th className="px-4 py-2.5 text-right">Last No</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-background/60">
                <td className="px-4 py-2.5 font-medium text-navy">{r.receipt_line_1}</td>
                <td className="px-4 py-2.5 text-text-secondary">{[r.receipt_prefix, r.receipt_postfix].filter(Boolean).join(' / ') || '-'}</td>
                <td className="px-4 py-2.5">{r.standard_name || 'All'}</td>
                <td className="px-4 py-2.5">{r.fees_head_name || 'All'}</td>
                <td className="px-4 py-2.5 text-right">{r.last_receipt_number}</td>
                <td className="px-4 py-2.5 text-right">
                  <div className="inline-flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => openModal(r)}><Pencil className="size-3.5" /></Button>
                    <DeleteButton what="receipt book" onConfirm={() => remove(r.id)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={editing ? 'Edit Receipt Book' : 'Add Receipt Book'} size="md">
          <form onSubmit={save} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Receipt Line 1" required>
                {(a) => <Input {...a} required value={form.receipt_line_1} onChange={(e) => setForm({ ...form, receipt_line_1: e.target.value })} />}
              </Field>
              <Field label="Receipt Line 2">
                {(a) => <Input {...a} value={form.receipt_line_2} onChange={(e) => setForm({ ...form, receipt_line_2: e.target.value })} />}
              </Field>
              <Field label="Receipt Line 3">
                {(a) => <Input {...a} value={form.receipt_line_3} onChange={(e) => setForm({ ...form, receipt_line_3: e.target.value })} />}
              </Field>
              <Field label="Receipt Line 4">
                {(a) => <Input {...a} value={form.receipt_line_4} onChange={(e) => setForm({ ...form, receipt_line_4: e.target.value })} />}
              </Field>
              <Field label="Prefix">
                {(a) => <Input {...a} value={form.receipt_prefix} onChange={(e) => setForm({ ...form, receipt_prefix: e.target.value })} />}
              </Field>
              <Field label="Postfix">
                {(a) => <Input {...a} value={form.receipt_postfix} onChange={(e) => setForm({ ...form, receipt_postfix: e.target.value })} />}
              </Field>
              <AcademicScopeSelects
                value={{ gradeId: form.grade_id, standardId: form.standard_id, divisionId: '' }}
                onChange={(v) => setForm({ ...form, grade_id: v.gradeId, standard_id: v.standardId })}
                showDivision={false}
                required={{ grade: true, standard: true }}
              />
              <Field label="Fee Head" required>
                {(a) => (
                  <Select
                    id={a.id}
                    value={form.fees_head_id}
                    onValueChange={(v) => setForm({ ...form, fees_head_id: v })}
                    options={(mLookups?.titles ?? []).map((t) => ({ value: String(t.id), label: t.display_name }))}
                  />
                )}
              </Field>
              <Field label="Account Number">
                {(a) => <Input {...a} value={form.account_number} onChange={(e) => setForm({ ...form, account_number: e.target.value })} />}
              </Field>
              <Field label="Last Receipt Number">
                {(a) => <Input {...a} type="number" min={0} value={form.last_receipt_number} onChange={(e) => setForm({ ...form, last_receipt_number: e.target.value })} />}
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
