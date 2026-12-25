'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useLive } from '@/hooks/use-live';
import { fetchFeeStudents } from '@/services/fees';
import { deleteOtherFeeMap, fetchOtherFeeMaps, storeOtherFeeMap } from '@/services/fees-masters';
import { toast } from '@/stores/toast-store';
import { monthLabel, DeleteButton, TableShell, useMasterLookups, type CustomProps } from './shared';

export function LiveOtherFeeMapScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const { data: mLookups } = useMasterLookups();
  const q = useQuery({ queryKey: ['live', 'fees-m-othermap', institute_id, syear], queryFn: fetchOtherFeeMaps, enabled: ready });
  const stuQ = useQuery({
    queryKey: ['live', 'fees-students-map', institute_id, syear],
    queryFn: () => fetchFeeStudents({}),
    enabled: ready,
    staleTime: 60_000,
  });
  const rows = q.data ?? [];
  const studentOptions = React.useMemo(
    () =>
      Array.from(new Map((stuQ.data ?? []).map((s) => [s.id, s])).values()).map((s) => ({
        value: String(s.id),
        label: `${s.name} (${s.enrollment_no ?? s.id})`,
      })),
    [stuQ.data],
  );

  const [studentId, setStudentId] = React.useState('');
  const [feeTypeId, setFeeTypeId] = React.useState('');
  const [monthId, setMonthId] = React.useState('');
  const [amount, setAmount] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId || !feeTypeId || !monthId) return;
    setSaving(true);
    try {
      const res = await storeOtherFeeMap({
        student_id: Number(studentId),
        fee_type_id: Number(feeTypeId),
        month_id: monthId,
        amount: Number(amount) || 0,
      });
      toast.success('Mapped', res.message);
      setAmount('');
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-othermap'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    try {
      const res = await deleteOtherFeeMap(id);
      toast.success('Removed', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-othermap'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={save} className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          <Field label="Student" required>
            {(a) => (
              <Select
                id={a.id}
                value={studentId}
                onValueChange={setStudentId}
                options={studentOptions}
              />
            )}
          </Field>
          <Field label="Other Fee Head" required>
            {(a) => (
              <Select
                id={a.id}
                value={feeTypeId}
                onValueChange={(v) => {
                  setFeeTypeId(v);
                  const found = mLookups?.other_heads.find((h) => h.display_name === mLookups?.titles.find((t) => String(t.id) === v)?.display_name);
                  if (found) setAmount(String(found.amount));
                }}
                options={(mLookups?.titles ?? []).filter((t) => t.fees_title_id === 1).map((t) => ({ value: String(t.id), label: t.display_name }))}
              />
            )}
          </Field>
          <Field label="Fee month" required>
            {(a) => <Select id={a.id} value={monthId} onValueChange={setMonthId} options={(mLookups?.months ?? []).map((m) => ({ value: m.id, label: m.label }))} />}
          </Field>
          <Field label="Amount (₹)" required>
            {(a) => <Input {...a} type="number" min={0} required value={amount} onChange={(e) => setAmount(e.target.value)} />}
          </Field>
          <div className="flex items-end"><Button type="submit" size="sm" loading={saving}><Plus className="size-3.5" />Map Fee</Button></div>
        </form>
      </Card>
      <TableShell loading={!ready || q.isLoading} empty={rows.length === 0} emptyText="No additional fee mappings found.">
        <table className="w-full min-w-[40rem] text-left text-sm tabular">
          <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
            <tr>
              <th className="px-4 py-2.5">Enrolment</th>
              <th className="px-4 py-2.5">Student</th>
              <th className="px-4 py-2.5">Other Fee Head</th>
              <th className="px-4 py-2.5">Month</th>
              <th className="px-4 py-2.5 text-right">Amount (₹)</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-background/60">
                <td className="px-4 py-2.5 font-medium text-navy">{r.enrollment_no}</td>
                <td className="px-4 py-2.5 font-medium">{`${r.first_name} ${r.last_name ?? ''}`.trim()}</td>
                <td className="px-4 py-2.5">{r.fee_head_name || `#${r.fee_type_id}`}</td>
                <td className="px-4 py-2.5">{monthLabel(r.month_id)}</td>
                <td className="px-4 py-2.5 text-right font-semibold">₹{Number(r.amount).toLocaleString()}</td>
                <td className="px-4 py-2.5 text-right">
                  <DeleteButton what="additional fee mapping" onConfirm={() => remove(r.id)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>
    </div>
  );
}
