'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Search, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/states';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import { fmtInt, fmtMoney } from '@/lib/mock/gen';
import { deleteStructure, fetchHrmsLookups, fetchRollover, fetchStructure, runRollover, saveStructure, type StructureRow } from '@/services/hrms';
import { toast } from '@/stores/toast-store';
import { Loading, TableCard, THEAD, th } from './shared';

const ALL = 'all';

// ───────────── Salary structure ─────────────
export function SalaryStructureScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const lookups = useQuery({ queryKey: ['live', 'hrms-lookups'], queryFn: fetchHrmsLookups, enabled: ready });
  const [f, setF] = React.useState({ department: ALL, status: ALL, q: '' });
  const [applied, setApplied] = React.useState(f);
  const list = useQuery({
    queryKey: ['live', 'payroll-structure', applied],
    queryFn: () => fetchStructure({ department_id: applied.department === ALL ? undefined : applied.department, status: applied.status === ALL ? undefined : applied.status, q: applied.q.trim() || undefined }),
    enabled: ready,
  });
  const rows = list.data?.data ?? [];
  const types = list.data?.meta.types ?? [];
  const year = list.data?.meta.year;

  const [editing, setEditing] = React.useState<StructureRow | null>(null);
  const [vals, setVals] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<StructureRow | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'payroll-structure'] });

  const open = (r: StructureRow) => {
    setEditing(r);
    setVals(Object.fromEntries(types.filter((t) => t.amount_type === 1).map((t) => [String(t.id), r.amounts[String(t.id)] ? String(r.amounts[String(t.id)]) : ''])));
  };
  const money = (n: number | null | undefined) => (n === null || n === undefined ? '-' : fmtMoney(n));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await saveStructure(editing.id, Object.fromEntries(Object.entries(vals).map(([k, v]) => [k, v === '' ? 0 : Number(v)])));
      toast.success('Saved', `${res.message}. Gross ${fmtMoney(res.data.gross)}, net ${fmtMoney(res.data.net)}.`);
      setEditing(null);
      refresh();
    } catch (err) {
      toast.error('Not saved', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (ready && list.data && types.length === 0) {
    return <Card><EmptyState title="No pay components yet" description="Add pay components (Basic, allowances, deductions) in Payroll type first, then set each employee's salary." /></Card>;
  }

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={(e) => { e.preventDefault(); setApplied(f); }} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_11rem_1fr_auto]">
          <Field label="Department">{(a) => <Select {...a} value={f.department} onValueChange={(v) => setF((s) => ({ ...s, department: v }))} options={[{ value: ALL, label: 'All departments' }, ...(lookups.data?.departments ?? []).map((d) => ({ value: String(d.id), label: d.name }))]} />}</Field>
          <Field label="Salary set">{(a) => <Select {...a} value={f.status} onValueChange={(v) => setF((s) => ({ ...s, status: v }))} options={[{ value: ALL, label: 'All' }, { value: 'with', label: 'Set' }, { value: 'without', label: 'Not set' }]} />}</Field>
          <Field label="Search">{(a) => <Input {...a} leading={<Search aria-hidden />} value={f.q} onChange={(e) => setF((s) => ({ ...s, q: e.target.value }))} placeholder="Name or employee number" />}</Field>
          <Button type="submit"><Search className="size-3.5" />Show</Button>
        </form>
      </Card>
      {year && <p className="text-sm text-text-secondary">Salary structure for <span className="font-medium text-navy">{year}</span>. Percentage components are worked out by the server when you save.</p>}
      <TableCard loading={!ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle="No employees" emptyText="No employee matches these filters.">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular" style={{ minWidth: `${Math.max(48, 24 + types.length * 7)}rem` }}>
            <thead className={THEAD}>
              <tr>
                <th className={th}>Employee</th>
                {types.map((t) => <th key={t.id} className={`${th} text-right`}>{t.name}</th>)}
                <th className={`${th} text-right`}>Gross</th><th className={`${th} text-right`}>Net</th><th className={`${th} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5"><p className="font-medium text-navy">{r.name}</p><p className="text-support text-text-secondary">{[r.employee_no, r.department].filter(Boolean).join(' · ')}</p></td>
                  {types.map((t) => <td key={t.id} className="px-4 py-2.5 text-right">{r.has_structure ? money(r.amounts[String(t.id)] ?? 0) : '-'}</td>)}
                  <td className="px-4 py-2.5 text-right font-medium">{r.has_structure ? money(r.gross) : <Badge variant="neutral">Not set</Badge>}</td>
                  <td className="px-4 py-2.5 text-right">{money(r.net)}</td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" aria-label="Edit salary" onClick={() => open(r)}><Pencil className="size-3.5" /></Button>
                      {r.has_structure && <Button size="sm" variant="ghost" aria-label="Remove salary structure" onClick={() => setRemoving(r)}><Trash2 className="size-3.5 text-danger-fg" /></Button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent title="Salary structure" size="md">
          {editing && (
            <form onSubmit={submit} className="space-y-3">
              <p className="text-sm text-text-secondary"><span className="font-medium text-navy">{editing.name}</span> · {year}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {types.filter((t) => t.amount_type === 1).map((t) => (
                  <Field key={t.id} label={`${t.name} (${t.kind === 1 ? 'earning' : 'deduction'})`}>
                    {(a) => <Input {...a} type="number" min={0} max={10000000} step="0.01" inputMode="decimal" value={vals[String(t.id)] ?? ''} onChange={(e) => setVals((s) => ({ ...s, [String(t.id)]: e.target.value }))} placeholder="0" />}
                  </Field>
                ))}
              </div>
              {types.some((t) => t.amount_type === 2) && (
                <Alert variant="info" title="Calculated for you">{types.filter((t) => t.amount_type === 2).map((t) => `${t.name} ${t.percentage}%`).join(', ')} of Basic + D.A + Grade pay.</Alert>
              )}
              <div className="flex justify-end gap-2 border-t border-border pt-3">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
                <Button type="submit" loading={saving}>Save</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDelete
        open={!!removing} noun="salary structure" onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          try { const res = await deleteStructure(removing.id); toast.success('Removed', res.message); refresh(); } catch (err) { toast.error('Not removed', (err as Error).message); }
        }}
      />
    </div>
  );
}

// ───────────── Rollover ─────────────
export function RolloverScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const info = useQuery({ queryKey: ['live', 'payroll-rollover'], queryFn: fetchRollover, enabled: ready });
  const [from, setFrom] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const years = info.data?.years ?? [];
  const current = info.data?.current_year;
  const eligible = years.filter((y) => current !== undefined && y.year + 1 <= current + 1);
  const chosen = from || (eligible[0] ? String(eligible[0].year) : '');
  const sel = eligible.find((y) => String(y.year) === chosen);

  const go = async () => {
    setBusy(true);
    try {
      const res = await runRollover(Number(chosen));
      toast.success('Done', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'payroll-rollover'] });
      qc.invalidateQueries({ queryKey: ['live', 'payroll-structure'] });
    } catch (err) {
      toast.error('Not rolled over', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-4">
      {!ready || info.isLoading ? <Card><Loading /></Card> : (
        <Card className="space-y-4 p-5">
          <p className="text-sm text-text-secondary">Copy every active employee's salary structure to the next year. Structures that already exist in the next year are never changed.</p>
          {eligible.length === 0 ? (
            <Alert variant="info" title="Nothing to roll over">No salary structure exists for this year or the year before it.</Alert>
          ) : (
            <>
              <Field label="Roll over from year">{(a) => <Select {...a} value={chosen} onValueChange={setFrom} options={eligible.map((y) => ({ value: String(y.year), label: `${y.year} (${fmtInt(y.structures)} structure${y.structures === 1 ? '' : 's'})` }))} />}</Field>
              {sel && <p className="text-sm">Will copy to <span className="font-medium text-navy">{sel.year + 1}</span>.</p>}
              <Button type="button" loading={busy} onClick={go}>Roll over salary</Button>
            </>
          )}
        </Card>
      )}
    </div>
  );
}
