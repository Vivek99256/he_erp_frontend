'use client';
import * as React from 'react';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { fetchStrength, saveStrength, type Strength } from '@/services/setup-screens';
import { toast } from '@/stores/toast-store';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { useRefresh, useSave, useSetupQuery } from './common';

const num = (v: string) => (/^\d+$/.test(v.trim()) ? Number(v) : 0);
const TOTALS = [['total_boys', 'Total boys'], ['total_girls', 'Total girls'], ['total_male', 'Total male staff'], ['total_female', 'Total female staff']] as const;

/** Implementation management: declared strength of the institute and of each standard. */
export function ImplementationStrengthScreen() {
  const q = useSetupQuery(['implementation'], fetchStrength);
  if (!q.ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  if (!q.data.standards.length) return <Card><EmptyState title="No standards yet" description="Add standards to this institute first, then record their strength here." /></Card>;
  return <StrengthForm key={q.dataUpdatedAt} data={q.data} />;
}

function StrengthForm({ data }: { data: Strength }) {
  const refresh = useRefresh();
  const [totals, setTotals] = React.useState({ total_boys: data.total_boys, total_girls: data.total_girls, total_male: data.total_male, total_female: data.total_female });
  const [rows, setRows] = React.useState(data.standards);
  const { saving, errors, setErrors, submit } = useSave();
  const change = (id: number, k: 'boys' | 'girls', x: string) => setRows((s) => s.map((r) => (r.standard_id === id ? { ...r, [k]: x } : r)));
  const sumBoys = rows.reduce((n, r) => n + num(r.boys), 0);
  const sumGirls = rows.reduce((n, r) => n + num(r.girls), 0);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad = Object.fromEntries(TOTALS.filter(([k]) => !/^\d{1,6}$/.test(totals[k].trim())).map(([k]) => [k, 'Enter a whole number.']));
    setErrors(bad);
    // the button is below a long table: say where the problem is, or nothing seems to happen
    if (Object.keys(bad).length) { toast.error('Not saved', 'Enter the four totals at the top of the page.'); return; }
    if (await submit(() => saveStrength({ ...totals, standards: rows.map(({ standard_id, boys, girls }) => ({ standard_id, boys, girls })) }))) refresh('implementation');
  };
  const cell = (r: Strength['standards'][number], k: 'boys' | 'girls') => (
    <>
      <Input aria-label={`${k === 'boys' ? 'Boys' : 'Girls'} in ${r.name}`} aria-invalid={errors[`standards.${r.standard_id}.${k}`] ? true : undefined} inputMode="numeric" maxLength={6} className="w-28" value={r[k]} onChange={(e) => change(r.standard_id, k, e.target.value)} />
      {errors[`standards.${r.standard_id}.${k}`] && <p role="alert" className="text-support text-danger-fg">{errors[`standards.${r.standard_id}.${k}`]}</p>}
    </>
  );
  return (
    <form onSubmit={send} className="space-y-4">
      <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        {TOTALS.map(([k, label]) => (
          <Field key={k} label={label} required error={errors[k]}>{(a) => <Input {...a} inputMode="numeric" maxLength={6} value={totals[k]} onChange={(e) => setTotals((s) => ({ ...s, [k]: e.target.value }))} />}</Field>
        ))}
        <Field label="Total strength" helper="Boys plus girls">{(a) => <Input {...a} readOnly value={String(num(totals.total_boys) + num(totals.total_girls))} />}</Field>
      </Card>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className={`${TABLE} min-w-[40rem]`}>
            <thead className={HEAD}><tr><th className={TH}>Section</th><th className={TH}>Standard</th><th className={TH}>Boys</th><th className={TH}>Girls</th><th className={`${TH} text-right`}>Total</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.standard_id}>
                  <td className={`${TD} text-text-secondary`}>{r.section ?? '-'}</td>
                  <td className={`${TD} font-medium`}>{r.name}</td>
                  <td className={TD}>{cell(r, 'boys')}</td>
                  <td className={TD}>{cell(r, 'girls')}</td>
                  <td className={`${TD} text-right`}>{num(r.boys) + num(r.girls)}</td>
                </tr>
              ))}
              <tr className="font-semibold"><td className={TD} colSpan={2}>Total of all standards</td><td className={TD}>{sumBoys}</td><td className={TD}>{sumGirls}</td><td className={`${TD} text-right`}>{sumBoys + sumGirls}</td></tr>
            </tbody>
          </table>
        </div>
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-support text-text-secondary">{data.saved ? 'Saving replaces the figures recorded before.' : 'Nothing has been recorded for this institute yet.'}</p>
        <Button type="submit" loading={saving}><Save className="size-3.5" />Save strength</Button>
      </div>
    </form>
  );
}
