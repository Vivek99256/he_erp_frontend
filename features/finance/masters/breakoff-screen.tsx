'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search } from 'lucide-react';
import {
  AcademicScopeSelects,
  EMPTY_ACADEMIC_SCOPE,
  type AcademicScopeValue,
} from '@/components/filters/academic-scope-selects';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import {
  deleteFeesBreakoff,
  fetchFeesBreakoff,
  storeFeesBreakoff,
  updateFeesBreakoff,
  type FeesBreakoffRow,
} from '@/services/fees-masters';
import { toast } from '@/stores/toast-store';
import { monthLabel, DeleteButton, TableShell, useMasterLookups, type CustomProps } from './shared';

export function LiveFeesBreakoffScreen({ updateMode = false }: CustomProps & { updateMode?: boolean }) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const { data: lookups } = useAcademicLookups();
  const { data: mLookups } = useMasterLookups();

  const [scope, setScope] = React.useState<AcademicScopeValue>(EMPTY_ACADEMIC_SCOPE);
  const [appliedStd, setAppliedStd] = React.useState<number | undefined>();
  const [appliedGrade, setAppliedGrade] = React.useState<number | undefined>();

  const q = useQuery({
    queryKey: ['live', 'fees-m-breakoff', institute_id, syear, appliedGrade, appliedStd],
    queryFn: () => fetchFeesBreakoff({ grade_id: appliedGrade, standard_id: appliedStd }),
    enabled: ready,
  });
  const rows = q.data ?? [];

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<FeesBreakoffRow | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState({
    standard_id: '', fee_type_id: '', quota: '', month_id: '', amount: '0', admission_year: String(syear),
  });

  const openModal = (row: FeesBreakoffRow | null) => {
    setEditing(row);
    setForm({
      standard_id: String(row?.standard_id ?? appliedStd ?? lookups?.standards[0]?.id ?? ''),
      fee_type_id: String(row?.fee_type_id ?? mLookups?.titles[0]?.id ?? ''),
      quota: String(row?.quota ?? ''),
      month_id: String(row?.month_id ?? mLookups?.months[0]?.id ?? ''),
      amount: String(row?.amount ?? 0),
      admission_year: String(row?.admission_year ?? syear),
    });
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const std = lookups?.standards.find((s) => String(s.id) === form.standard_id);
      const payload = {
        standard_id: Number(form.standard_id),
        grade_id: std?.grade_id,
        fee_type_id: Number(form.fee_type_id),
        quota: Number(form.quota) || 0,
        month_id: form.month_id,
        admission_year: Number(form.admission_year) || Number(syear),
        amount: Number(form.amount) || 0,
      };
      if (editing) {
        const res = await updateFeesBreakoff(editing.id, payload);
        toast.success('Updated', res.message);
      } else {
        const res = await storeFeesBreakoff(payload);
        toast.success('Added', res.message);
      }
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-breakoff'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    try {
      const res = await deleteFeesBreakoff(id);
      toast.success('Deleted', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-breakoff'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-end justify-between gap-3 p-4">
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
          <AcademicScopeSelects value={scope} onChange={setScope} lookups={lookups} showDivision={false} />
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setAppliedGrade(Number(scope.gradeId) || undefined);
              setAppliedStd(Number(scope.standardId) || undefined);
            }}
          >
            <Search className="size-3.5" />
            Filter
          </Button>
          {!updateMode && (
            <Button size="sm" onClick={() => openModal(null)}>
              <Plus className="size-3.5" />
              Add BreakOff
            </Button>
          )}
        </div>
      </Card>

      <TableShell loading={!ready || q.isLoading} empty={rows.length === 0} emptyText="No fee breakoff rows found.">
        <table className="w-full min-w-[45rem] text-left text-sm tabular">
          <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
            <tr>
              <th className="px-4 py-2.5">Semester</th>
              <th className="px-4 py-2.5">Fee Head</th>
              <th className="px-4 py-2.5">Quota</th>
              <th className="px-4 py-2.5">Month</th>
              <th className="px-4 py-2.5 text-right">Amount (₹)</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-background/60">
                <td className="px-4 py-2.5 font-medium text-navy">{r.standard_name || `#${r.standard_id}`}</td>
                <td className="px-4 py-2.5 font-medium">{r.fee_head_name || r.fee_head_code || `#${r.fee_type_id}`}</td>
                <td className="px-4 py-2.5 text-text-secondary">{r.quota_name || 'All'}</td>
                <td className="px-4 py-2.5">{monthLabel(r.month_id)}</td>
                <td className="px-4 py-2.5 text-right font-semibold">₹{Number(r.amount).toLocaleString()}</td>
                <td className="px-4 py-2.5 text-right">
                  <div className="inline-flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => openModal(r)}><Pencil className="size-3.5" /></Button>
                    <DeleteButton what="fee breakoff entry" onConfirm={() => remove(r.id)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={editing ? 'Update Fees BreakOff' : 'Add Fees BreakOff'} size="sm">
          <form onSubmit={save} className="space-y-3">
            <Field label="Semester" required>
              {(a) => (
                <Select
                  id={a.id}
                  value={form.standard_id}
                  onValueChange={(v) => setForm({ ...form, standard_id: v })}
                  options={(lookups?.standards ?? []).map((s) => ({ value: String(s.id), label: s.name }))}
                />
              )}
            </Field>
            <Field label="Fee Head" required>
              {(a) => (
                <Select
                  id={a.id}
                  value={form.fee_type_id}
                  onValueChange={(v) => setForm({ ...form, fee_type_id: v })}
                  options={(mLookups?.titles ?? []).map((t) => ({ value: String(t.id), label: t.display_name || t.fees_title }))}
                />
              )}
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Quota" required>
                {(a) => (
                  <Select
                    id={a.id}
                    value={form.quota}
                    onValueChange={(v) => setForm({ ...form, quota: v })}
                    options={(mLookups?.quotas ?? []).map((x) => ({ value: String(x.id), label: x.title }))}
                  />
                )}
              </Field>
              <Field label="Month">
                {(a) => <Select id={a.id} value={form.month_id} onValueChange={(v) => setForm({ ...form, month_id: v })} options={(mLookups?.months ?? []).map((m) => ({ value: m.id, label: m.label }))} />}
              </Field>
            </div>
            <Field label="Admission year" required helper="Students admitted in this year pay this structure.">
              {(a) => <Input {...a} type="number" min={2000} required value={form.admission_year} onChange={(e) => setForm({ ...form, admission_year: e.target.value })} disabled={editing !== null} />}
            </Field>
            <Field label="Amount (₹)" required>
              {(a) => <Input {...a} type="number" min={0} required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />}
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
