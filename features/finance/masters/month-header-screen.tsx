'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { useLive } from '@/hooks/use-live';
import { deleteMonthHeader, fetchMapYears, fetchMonthHeaders, saveMonthHeader } from '@/services/fees-masters';
import { toast } from '@/stores/toast-store';
import { monthLabel, DeleteButton, TableShell, useMasterLookups, type CustomProps } from './shared';

export function LiveFeesMonthHeaderScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const q = useQuery({ queryKey: ['live', 'fees-m-monthhdr', institute_id, syear], queryFn: fetchMonthHeaders, enabled: ready });
  const rows = q.data ?? [];

  const { data: mLookups } = useMasterLookups();
  const q2 = useQuery({ queryKey: ['live', 'fees-m-mapyear', institute_id, syear], queryFn: fetchMapYears, enabled: ready });
  // The fee year starts in the first mapped month; months before it belong to the next calendar year.
  const startMonth = q2.data?.[0]?.from_month ?? 6;
  const monthOptions = React.useMemo(() => {
    const year = Number(syear);
    return Array.from({ length: 12 }, (_, i) => {
      const m = ((startMonth - 1 + i) % 12) + 1;
      const y = m >= startMonth ? year : year + 1;
      return { value: `${m}${y}`, label: monthLabel(`${m}${y}`) };
    });
  }, [startMonth, syear]);
  const termOptions = (mLookups?.terms ?? []).map((t) => ({ value: t.title, label: t.title }));

  const [monthId, setMonthId] = React.useState('');
  const [header, setHeader] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!header.trim() || !monthId) return;
    setSaving(true);
    try {
      const res = await saveMonthHeader({ month_id: monthId, header: header.trim() });
      toast.success('Saved', res.message);
      setHeader('');
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-monthhdr'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    try {
      const res = await deleteMonthHeader(id);
      toast.success('Deleted', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-monthhdr'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={save} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Fee month" required>{(a) => <Select id={a.id} value={monthId} onValueChange={setMonthId} options={monthOptions} />}</Field>
          <Field label="Term title" required helper="Must be a term of this academic year.">
            {(a) => <Select id={a.id} value={header} onValueChange={setHeader} options={termOptions} />}
          </Field>
          <div className="flex items-end"><Button type="submit" size="sm" loading={saving}><Plus className="size-3.5" />Save Header</Button></div>
        </form>
      </Card>
      <TableShell loading={!ready || q.isLoading} empty={rows.length === 0} emptyText="No month headers configured.">
        <table className="w-full min-w-[28.75rem] text-left text-sm tabular">
          <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
            <tr>
              <th className="px-4 py-2.5">Month</th>
              <th className="px-4 py-2.5">Header Label</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-background/60">
                <td className="px-4 py-2.5 font-medium text-navy">{monthLabel(r.month_id)}</td>
                <td className="px-4 py-2.5 font-medium">{r.header}</td>
                <td className="px-4 py-2.5 text-right">
                  <DeleteButton what="month header" onConfirm={() => remove(r.id)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>
    </div>
  );
}
