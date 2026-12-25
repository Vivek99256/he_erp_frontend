'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import {
  deleteFeesLate,
  fetchFeesLate,
  storeFeesLate,
  updateFeesLate,
  type FeesLateRow,
} from '@/services/fees-masters';
import { toast } from '@/stores/toast-store';
import { DeleteButton, TableShell, useMasterLookups, type CustomProps } from './shared';

export function LiveFeesLateMasterScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const { data: lookups } = useAcademicLookups();
  const { data: mLookups } = useMasterLookups();
  const q = useQuery({ queryKey: ['live', 'fees-m-late', institute_id, syear], queryFn: fetchFeesLate, enabled: ready });
  const rows = q.data ?? [];

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<FeesLateRow | null>(null);
  const [standardId, setStandardId] = React.useState('');
  const [termId, setTermId] = React.useState('');
  const [lateDate, setLateDate] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  const openModal = (row: FeesLateRow | null) => {
    setEditing(row);
    setStandardId(row ? String(row.standard_id) : String(lookups?.standards[0]?.id ?? ''));
    setTermId(row ? String(row.term_id) : String(mLookups?.terms[0]?.id ?? '1'));
    setLateDate(row?.late_date && !row.late_date.startsWith('0000') ? row.late_date : '');
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { standard_id: Number(standardId), term_id: Number(termId), late_date: lateDate };
      if (editing) {
        const res = await updateFeesLate(editing.id, payload);
        toast.success('Updated', res.message);
      } else {
        const res = await storeFeesLate(payload);
        toast.success('Added', res.message);
      }
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-late'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    try {
      const res = await deleteFeesLate(id);
      toast.success('Deleted', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-late'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-text-secondary">Define late fee due dates per semester and term.</p>
        <Button size="sm" onClick={() => openModal(null)}><Plus className="size-3.5" />Add Late Date</Button>
      </div>
      <TableShell loading={!ready || q.isLoading} empty={rows.length === 0} emptyText="No late fee dates configured.">
        <table className="w-full min-w-[37.5rem] text-left text-sm tabular">
          <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
            <tr>
              <th className="px-4 py-2.5">Semester</th>
              <th className="px-4 py-2.5">Term ID</th>
              <th className="px-4 py-2.5">Late Fee Date</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-background/60">
                <td className="px-4 py-2.5 font-medium text-navy">{r.standard_name || `#${r.standard_id}`}</td>
                <td className="px-4 py-2.5">Term {r.term_id}</td>
                <td className="px-4 py-2.5">{r.late_date && !r.late_date.startsWith('0000') ? <Badge variant="warning">{r.late_date}</Badge> : <span className="text-text-secondary">Not set</span>}</td>
                <td className="px-4 py-2.5 text-right">
                  <div className="inline-flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => openModal(r)}><Pencil className="size-3.5" /></Button>
                    <DeleteButton what="late fee date" onConfirm={() => remove(r.id)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={editing ? 'Edit Late Fee Date' : 'Add Late Fee Date'} size="sm">
          <form onSubmit={save} className="space-y-3">
            <Field label="Semester" required>
              {(a) => (
                <Select
                  id={a.id}
                  value={standardId}
                  onValueChange={setStandardId}
                  options={(lookups?.standards ?? []).map((s) => ({ value: String(s.id), label: s.name }))}
                />
              )}
            </Field>
            <Field label="Term" required>
              {(a) => (
                <Select
                  id={a.id}
                  value={termId}
                  onValueChange={setTermId}
                  options={(mLookups?.terms.length ? mLookups.terms : [{ id: 1, title: 'Term 1' }, { id: 2, title: 'Term 2' }]).map((t) => ({ value: String(t.id), label: t.title }))}
                />
              )}
            </Field>
            <Field label="Late Fee Date" required>
              {(a) => <DatePicker id={a.id} value={lateDate} onValueChange={setLateDate} />}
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
