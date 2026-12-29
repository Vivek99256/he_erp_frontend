'use client';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/states';
import { fmtDate } from '@/lib/mock/gen';
import { expenseDelete, expenseSave, type Expenses } from '@/services/expenses';
import { downloadCsv } from '@/features/competency/csv';
import { Table, Td } from '@/features/competency/shared';
import { nice } from '@/features/talent/journey-dialog';
import { RecordsCard } from '@/features/talent/records-card';
import { Loaded, money, unclaimed, useExpenseRun } from './shared';

const Tile = ({ label, value }: { label: string; value: string | number }) => <Card className="p-3"><p className="text-support text-text-secondary">{label}</p><p className="text-lg font-semibold tabular text-navy">{value}</p></Card>;
const sum = <T,>(rows: T[], of: (r: T) => number) => rows.reduce((n, r) => n + of(r), 0);
function group<T>(rows: T[], key: (r: T) => string, amount: (r: T) => number): [string, number][] {
  const out = new Map<string, number>();
  rows.forEach((r) => out.set(key(r), (out.get(key(r)) ?? 0) + amount(r)));
  return [...out].sort((a, b) => b[1] - a[1]);
}

/** HRIT Management > Expense Dashboard. */
export function ExpenseDashboardScreen() {
  return <Loaded>{(d) => <Dashboard data={d} />}</Loaded>;
}

function Dashboard({ data }: { data: Expenses }) {
  const live = data.claims.filter((c) => !['rejected', 'cancelled'].includes(c.status));
  const name = new Map(data.categories.map((c) => [c.id, c.name]));
  const bars = (title: string, rows: [string, number][]) => {
    const top = Math.max(1, ...rows.map((r) => r[1]));
    return (
      <Card className="space-y-2 p-4">
        <h2 className="font-semibold text-navy">{title}</h2>
        {!rows.length && <p className="text-support text-text-secondary">Nothing yet.</p>}
        {rows.map(([label, value]) => (
          <div key={label} className="space-y-1">
            <div className="flex justify-between text-support"><span>{label}</span><span className="tabular">{money(value)}</span></div>
            <div className="h-2 rounded-full bg-border"><div className="h-2 rounded-full bg-primary" style={{ width: `${(value / top) * 100}%` }} /></div>
          </div>
        ))}
      </Card>
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Pending claims" value={data.claims.filter((c) => c.status === 'submitted').length} />
        <Tile label="Approved, not paid" value={money(sum(data.claims.filter((c) => c.status === 'approved'), (c) => Number(c.total_amount) - Number(c.advance_adjusted)))} />
        <Tile label="Paid" value={money(sum(data.claims.filter((c) => c.status === 'paid'), (c) => Number(c.total_amount)))} />
        <Tile label="Unclaimed advances" value={money(sum(data.advances, unclaimed))} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {bars('By month', group(live, (c) => c.created_at.slice(0, 7), (c) => Number(c.total_amount)).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12))}
        {bars('By category', group(live.flatMap((c) => c.items), (i) => name.get(i.category_id) ?? '-', (i) => Number(i.amount)))}
        {bars('By status', group(data.claims, (c) => nice(c.status), (c) => Number(c.total_amount)))}
      </div>
    </div>
  );
}

/** HRIT Management > Expense Categories. */
export function ExpenseCategoriesScreen() {
  return <Loaded>{(d) => <Categories data={d} />}</Loaded>;
}

function Categories({ data }: { data: Expenses }) {
  const run = useExpenseRun();
  const used = (id: number) => data.claims.reduce((n, c) => n + c.items.filter((i) => i.category_id === id).length, 0);
  const col = (head: string, value: (r: Record<string, unknown>) => string): [string, (r: Record<string, unknown>) => string, (r: Record<string, unknown>) => string] => [head, value, value];
  return (
    <RecordsCard one="category" rows={data.categories as never} run={run} initial={{ requires_receipt: 0, status: 1 }}
      save={(id, body) => expenseSave('categories', id, body)} remove={(id) => expenseDelete(`categories/${id}`)}
      columns={[col('Category', (r) => String(r.name)), col('Limit per expense', (r) => (r.max_amount === null ? '-' : money(r.max_amount))), col('Bill reference', (r) => (Number(r.requires_receipt) ? 'Required' : 'Optional')),
        col('Used on', (r) => `${used(Number(r.id))} line(s)`), col('Status', (r) => (Number(r.status) ? 'Active' : 'Inactive'))]}
      fields={[{ key: 'name', label: 'Name', required: true }, { key: 'code', label: 'Code' }, { key: 'max_amount', label: 'Limit per expense', type: 'number' },
        { key: 'requires_receipt', label: 'Bill reference required', type: 'select', options: [{ value: '1', label: 'Yes' }, { value: '0', label: 'No' }] },
        { key: 'status', label: 'Status', type: 'select', options: [{ value: '1', label: 'Active' }, { value: '0', label: 'Inactive' }] }, { key: 'description', label: 'Description', type: 'area' }]} />
  );
}

function Report({ file, head, rows, empty }: { file: string; head: string[]; rows: string[][]; empty: string }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex justify-end border-b border-border p-3"><Button variant="outline" disabled={!rows.length} onClick={() => downloadCsv(file, head, rows)}><Download />Export</Button></div>
      {!rows.length ? <EmptyState title={empty} description="" /> : (
        <Table head={head}>{rows.map((r, i) => <tr key={i}>{r.map((v, n) => <Td key={n} className={n === 0 ? 'font-medium text-navy' : 'tabular'}>{v}</Td>)}</tr>)}</Table>
      )}
    </Card>
  );
}

/** HRIT Management > Advance Summary. */
export function AdvanceSummaryScreen() {
  return (
    <Loaded>{(d) => {
      const people = group(d.advances, (a) => String(a.employee_id), () => 1).map(([id]) => {
        const mine = d.advances.filter((a) => String(a.employee_id) === id);
        const out = mine.filter((a) => a.status === 'paid' || a.status === 'claimed');
        return [mine[0].employee ?? '-', String(mine.length), money(sum(out, (a) => Number(a.advance_amount))), money(sum(out, (a) => Number(a.claimed_amount))), money(sum(mine, unclaimed)),
          money(sum(mine.filter((a) => a.status === 'requested' || a.status === 'approved'), (a) => Number(a.advance_amount)))];
      });
      return <Report file="advance-summary.csv" head={['Employee', 'Advances', 'Paid out', 'Claimed', 'Unclaimed', 'Not yet paid']} rows={people} empty="No advances" />;
    }}</Loaded>
  );
}

/** HRIT Management > Unpaid Expense Claims: approved and waiting to be paid, oldest first. */
export function UnpaidClaimsScreen() {
  return (
    <Loaded>{(d) => {
      const waiting = d.claims.filter((c) => c.status === 'approved').map((c) => ({ c, days: Math.floor((Date.now() - new Date(c.decided_at ?? c.created_at).getTime()) / 86400000) })).sort((a, b) => b.days - a.days);
      const due = (c: Expenses['claims'][number]) => Number(c.total_amount) - Number(c.advance_adjusted);
      const buckets: [string, number, number][] = [['0–7 days', 0, 7], ['8–30 days', 8, 30], ['31–60 days', 31, 60], ['Over 60 days', 61, Infinity]];
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{buckets.map(([label, low, high]) => <Tile key={label} label={label} value={money(sum(waiting.filter((w) => w.days >= low && w.days <= high), (w) => due(w.c)))} />)}</div>
          <Report file="unpaid-claims.csv" head={['Employee', 'Claim', 'Approved', 'Waiting', 'Claim total', 'To be paid']} empty="Nothing is waiting to be paid"
            rows={waiting.map(({ c, days }) => [c.employee ?? '-', c.title, c.decided_at ? fmtDate(c.decided_at) : '-', `${days} day(s)`, money(c.total_amount), money(due(c))])} />
        </div>
      );
    }}</Loaded>
  );
}
