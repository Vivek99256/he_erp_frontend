'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fetchOverview, type Overview } from '@/services/sales';
import { Loading, Table, Td } from '@/features/competency/shared';

const money = (v: unknown) => Number(v ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
const closed = (s: string | null) => s === 'Closed Won' || s === 'Closed Lost';

function Loaded({ children }: { children: (d: Overview) => React.ReactNode }) {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'sales', 'overview'], queryFn: fetchOverview, enabled: ready });
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  return <>{children(q.data)}</>;
}

/** Sales & Marketing > Command Center: counts from what has been recorded. */
export function CommandCenterScreen() {
  return (
    <Loaded>{(d) => {
      const open = d.stages.filter((s) => !closed(s.label));
      const tiles: [string, React.ReactNode][] = [
        ['Organisations', d.organizations], ['People', d.contacts], ['Organisations with no contact', d.without_contact], ['Open deals', open.reduce((n, s) => n + Number(s.n), 0)],
        ['Open value', money(open.reduce((n, s) => n + Number(s.amount ?? 0), 0))], ['Won in last 30 days', d.won_30_days], ['Signals to review', Number(d.signals.find((s) => s.label === 'New')?.n ?? 0)],
        ['Invoices outstanding', money(d.invoices.total - d.invoices.paid)],
      ];
      return (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {tiles.map(([label, value]) => <Card key={label} className="p-3"><p className="text-support text-text-secondary">{label}</p><p className="text-lg font-semibold tabular text-navy">{value}</p></Card>)}
        </div>
      );
    }}</Loaded>
  );
}

/** Sales & Marketing > Sales Reports. */
export function SalesReportsScreen() {
  return (
    <Loaded>{(d) => {
      const block = (title: string, column: string, rows: Overview['stages'], amounts: boolean) => (
        <Card className="overflow-hidden">
          <h2 className="border-b border-border p-3 font-semibold text-navy">{title}</h2>
          {!rows.length ? <p className="p-4 text-support text-text-secondary">Nothing recorded yet.</p> : (
            <Table head={[column, 'Count', ...(amounts ? ['Amount'] : [])]}>
              {rows.map((r) => <tr key={r.label ?? ''}><Td>{r.label ?? 'Not set'}</Td><Td className="tabular">{r.n}</Td>{amounts && <Td className="tabular">{money(r.amount)}</Td>}</tr>)}
            </Table>
          )}
        </Card>
      );
      return (
        <div className="space-y-4">
          {block('Pipeline by stage', 'Stage', d.stages, true)}
          {block('Leads by status', 'Status', d.leads, false)}
          <Card className="p-4"><h2 className="font-semibold text-navy">Invoices</h2><p>Raised {money(d.invoices.total)} · received {money(d.invoices.paid)} · outstanding {money(d.invoices.total - d.invoices.paid)}</p></Card>
        </div>
      );
    }}</Loaded>
  );
}
