'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { useLive } from '@/hooks/use-live';
import { deleteMapYear, fetchMapYears, storeMapYear } from '@/services/fees-masters';
import { toast } from '@/stores/toast-store';
import { MONTHS, monthLabel, DeleteButton, TableShell, type CustomProps } from './shared';

const TYPE_LABEL: Record<string, string> = {
  yearly_fees: 'Yearly fees',
  half_year_fees: 'Half-year fees',
  quarterly_fees: 'Quarterly fees',
  monthly_fees: 'Monthly fees',
};

export function LiveMapYearScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const q = useQuery({ queryKey: ['live', 'fees-m-mapyear', institute_id, syear], queryFn: fetchMapYears, enabled: ready });
  const rows = q.data ?? [];

  const [fromMonth, setFromMonth] = React.useState('4');
  const [toMonth, setToMonth] = React.useState('3');
  const [type, setType] = React.useState('yearly_fees');
  const [saving, setSaving] = React.useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await storeMapYear({ from_month: Number(fromMonth), to_month: Number(toMonth), type });
      toast.success('Saved', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-mapyear'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    try {
      const res = await deleteMapYear(id);
      toast.success('Deleted', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-mapyear'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={save} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <Field label="From Month">{(a) => <Select id={a.id} value={fromMonth} onValueChange={setFromMonth} options={MONTHS} />}</Field>
          <Field label="To Month">{(a) => <Select id={a.id} value={toMonth} onValueChange={setToMonth} options={MONTHS} />}</Field>
          <Field label="Type">
            {(a) => <Select id={a.id} value={type} onValueChange={setType} options={[{ value: 'yearly_fees', label: 'Yearly fees' }, { value: 'half_year_fees', label: 'Half-year fees' }, { value: 'quarterly_fees', label: 'Quarterly fees' }, { value: 'monthly_fees', label: 'Monthly fees' }]} />}
          </Field>
          <div className="flex items-end"><Button type="submit" size="sm" loading={saving}><Plus className="size-3.5" />Add Map Year</Button></div>
        </form>
      </Card>
      <TableShell loading={!ready || q.isLoading} empty={rows.length === 0} emptyText="No map year entries found.">
        <table className="w-full min-w-[32.5rem] text-left text-sm tabular">
          <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
            <tr>
              <th className="px-4 py-2.5">From Month</th>
              <th className="px-4 py-2.5">To Month</th>
              <th className="px-4 py-2.5">Type</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-background/60">
                <td className="px-4 py-2.5 font-medium text-navy">{monthLabel(r.from_month)}</td>
                <td className="px-4 py-2.5 font-medium">{monthLabel(r.to_month)}</td>
                <td className="px-4 py-2.5"><Badge variant="info">{TYPE_LABEL[r.type ?? ''] ?? r.type ?? '-'}</Badge></td>
                <td className="px-4 py-2.5 text-right">
                  <DeleteButton what="year mapping" onConfirm={() => remove(r.id)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>
    </div>
  );
}
