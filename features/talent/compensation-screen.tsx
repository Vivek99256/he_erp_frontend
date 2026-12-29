'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { decideComp, deleteComp, fetchCompensation, saveComp, type CompKind, type CompRow } from '@/services/compensation';
import { downloadCsv } from '@/features/competency/csv';
import { Loading, Table, Td } from '@/features/competency/shared';
import { nice } from './journey-dialog';
import { NONE } from './posting-form';
import { RecordForm, type FormField } from './record-form';
import { useRunAndReload } from './use-run';

const money = (value: unknown, currency: unknown) => (value === null || value === undefined ? '-' : `${currency} ${Number(value).toLocaleString('en-IN')}`);
const choices = (values: string[]) => values.map((value) => ({ value, label: nice(value) }));

/** People & Competency > Talent Management > Compensation. */
export function CompensationScreen() {
  const { ready } = useLive();
  const [kind, setKind] = React.useState<CompKind>('revisions');
  const [status, setStatus] = React.useState(NONE);
  const [picked, setPicked] = React.useState<number[]>([]);
  const [edit, setEdit] = React.useState<CompRow | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<CompRow | null>(null);
  const q = useQuery({ queryKey: ['live', 'compensation'], queryFn: fetchCompensation, enabled: ready });
  const run = useRunAndReload(['compensation']);
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;

  const revision = kind === 'revisions';
  const all = q.data[kind];
  const rows = all.filter((r) => status === NONE || r.status === status);
  const act = async (action: 'submit' | 'approve' | 'reject' | 'mark_paid') => { if (await run(() => decideComp(kind, picked, action))) setPicked([]); };
  const fields: FormField[] = [
    { key: 'user_id', label: 'Employee', type: 'select', required: true, options: q.data.staff.map((s) => ({ value: String(s.id), label: s.name })) },
    { key: 'cycle_id', label: 'Cycle', type: 'select', options: q.data.cycles.map((c) => ({ value: String(c.id), label: c.name })) },
    ...(revision ? [
      { key: 'current_ctc', label: 'Current CTC', type: 'number' as const }, { key: 'proposed_ctc', label: 'Proposed CTC', type: 'number' as const, required: true },
      { key: 'revision_type', label: 'Type', type: 'select' as const, options: choices(['merit', 'promotion', 'market_adjustment', 'correction']) }, { key: 'effective_date', label: 'Effective date', type: 'date' as const },
    ] : [
      { key: 'bonus_type', label: 'Bonus type', type: 'select' as const, options: choices(['performance', 'retention', 'joining', 'festival', 'spot']) }, { key: 'amount', label: 'Amount', type: 'number' as const, required: true },
      { key: 'pct_of_ctc', label: '% of CTC', type: 'number' as const }, { key: 'payout_month', label: 'Payout month (YYYY-MM)' }, { key: 'payout_date', label: 'Payout date', type: 'date' as const },
    ]),
    { key: 'currency', label: 'Currency' }, { key: 'remarks', label: 'Comments', type: 'area' },
  ];
  const cells = (r: CompRow) => (revision
    ? [money(r.current_ctc, r.currency), money(r.proposed_ctc, r.currency), r.increment_pct === null ? '-' : `${r.increment_pct}%`, r.effective_date ? fmtDate(String(r.effective_date)) : '-']
    : [nice(r.bonus_type), money(r.amount, r.currency), r.pct_of_ctc === null ? '-' : `${r.pct_of_ctc}%`, String(r.payout_month ?? '-')]);
  const head = revision ? ['Current CTC', 'Proposed CTC', 'Increment', 'Effective'] : ['Bonus type', 'Amount', '% of CTC', 'Payout'];
  const total = (s: string) => all.filter((r) => r.status === s).length;

  return (
    <div className="space-y-4">
      <Tabs value={kind} onValueChange={(t) => { setKind(t as CompKind); setPicked([]); setStatus(NONE); }}>
        <TabsList aria-label="Compensation sections">
          <TabsTrigger value="revisions">Salary revisions</TabsTrigger>
          <TabsTrigger value="bonuses">Bonus</TabsTrigger>
        </TabsList>
      </Tabs>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {(['draft', 'pending_approval', 'approved', revision ? 'rejected' : 'paid'] as const).map((s) => <Card key={s} className="p-3"><p className="text-support text-text-secondary">{nice(s)}</p><p className="text-lg font-semibold tabular text-navy">{total(s)}</p></Card>)}
      </div>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <Select className="w-48" aria-label="Status" value={status} onValueChange={(s) => { setStatus(s); setPicked([]); }} options={[{ value: NONE, label: 'Status: all' }, ...choices(['draft', 'pending_approval', 'approved', 'rejected', ...(revision ? [] : ['paid'])])]} />
          {picked.length > 0 && <>
            <Button size="sm" variant="outline" onClick={() => act('submit')}>Send for approval</Button>
            <Button size="sm" onClick={() => act('approve')}>Approve</Button>
            <Button size="sm" variant="outline" onClick={() => act('reject')}>Reject</Button>
            {!revision && <Button size="sm" variant="outline" onClick={() => act('mark_paid')}>Mark paid</Button>}
          </>}
          <Button className="ml-auto" variant="outline" disabled={!rows.length} onClick={() => downloadCsv(`${kind}.csv`, ['Employee', ...head, 'Status', 'Approver'], rows.map((r) => [r.employee, ...cells(r), nice(r.status), r.approver as string]))}><Download />Export</Button>
          <Button onClick={() => setEdit('new')}><Plus />{revision ? 'New revision' : 'New bonus'}</Button>
        </div>
        {rows.length === 0 ? <EmptyState title={revision ? 'No salary revisions' : 'No bonuses'} description="These record what was decided. Payroll is not changed from here." />
          : (
            <Table head={['', 'Employee', ...head, 'Status', 'Actions']}>
              {rows.map((r) => (
                <tr key={r.id}>
                  <Td><input type="checkbox" aria-label={`Select ${r.employee}`} checked={picked.includes(r.id)} onChange={(e) => setPicked((s) => (e.target.checked ? [...s, r.id] : s.filter((i) => i !== r.id)))} /></Td>
                  <Td className="font-medium text-navy">{r.employee}</Td>
                  {cells(r).map((c, i) => <Td key={i} className="tabular">{c}</Td>)}
                  <Td><Badge variant={['approved', 'paid'].includes(r.status) ? 'success' : r.status === 'rejected' ? 'danger' : 'neutral'}>{nice(r.status)}</Badge>{r.approver && <span className="block text-support text-text-secondary">{r.approver}</span>}</Td>
                  <Td className="whitespace-nowrap">
                    {['draft', 'rejected'].includes(r.status) && <Button variant="ghost" size="icon-sm" aria-label={`Edit ${r.employee}`} onClick={() => setEdit(r)}><Pencil /></Button>}
                    {!['approved', 'paid'].includes(r.status) && <Button variant="ghost" size="icon-sm" aria-label={`Delete ${r.employee}`} onClick={() => setRemoving(r)}><Trash2 /></Button>}
                  </Td>
                </tr>
              ))}
            </Table>
          )}
      </Card>
      {edit && <RecordForm title={`${edit === 'new' ? 'New' : 'Edit'} ${revision ? 'revision' : 'bonus'}`} fields={fields} initial={edit === 'new' ? { currency: 'INR' } : edit}
        onClose={() => setEdit(null)} onSave={(values) => run(async () => saveComp(kind, edit === 'new' ? null : edit.id, await values()))} />}
      <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} title={revision ? 'Delete this revision?' : 'Delete this bonus?'} description={removing?.employee ?? ''} confirmLabel="Delete" destructive
        onConfirm={async () => { if (removing && await run(() => deleteComp(kind, removing.id))) setRemoving(null); }} />
    </div>
  );
}
