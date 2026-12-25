'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { HEAD, inr, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { useLive } from '@/hooks/use-live';
import { deleteBreakoffMonths, fetchBulkUpdate, inactivateStudents } from '@/services/admin-year';
import { toast } from '@/stores/toast-store';
import { ConfirmPhrase } from './common';

/** Update All Data: two year-wide changes, each confirmed by typing what the server asks for. */
export function BulkUpdateScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const q = useQuery({ queryKey: ['live', 'bulk-update', institute_id, syear], queryFn: fetchBulkUpdate, enabled: ready, staleTime: 0, retry: false });
  const [months, setMonths] = React.useState<string[]>([]);
  const [confirm, setConfirm] = React.useState<'inactivate' | 'delete' | null>(null);
  React.useEffect(() => { setMonths([]); setConfirm(null); }, [institute_id, syear]);
  if (!ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  const d = q.data;
  const year = `${d.year}-${String((d.year + 1) % 100).padStart(2, '0')}`;
  const chosen = d.months.filter((m) => months.includes(m.id));
  const rows = chosen.reduce((t, m) => t + m.rows, 0);
  const receipts = chosen.reduce((t, m) => t + m.receipts, 0);
  const done = () => { setConfirm(null); setMonths([]); qc.invalidateQueries({ queryKey: ['live', 'bulk-update'] }); };

  return (
    <div className="space-y-4">
      <Alert variant="danger" title={`These change the whole of ${year}`}>Neither action can be undone from this screen.</Alert>

      <Card className="space-y-3 p-4">
        <h3 className="text-sm font-semibold text-navy">Make all students inactive</h3>
        <p className="text-sm text-text-secondary">Sets today as the end date of every active enrollment of {year}. The students then drop out of class lists, attendance and fee collection.</p>
        {d.enrolments.terms.length > 0 && <ul className="text-sm">{d.enrolments.terms.map((t) => <li key={t.term_id}>{t.title ?? `Semester ${t.term_id}`}: {t.students} students</li>)}</ul>}
        <div className="flex justify-end"><Button variant="destructive" disabled={!d.enrolments.total} onClick={() => setConfirm('inactivate')}>{d.enrolments.total ? `Make ${d.enrolments.total} enrollments inactive` : 'No active enrollments'}</Button></div>
      </Card>

      <Card className="overflow-hidden">
        <div className="space-y-1 p-4">
          <h3 className="text-sm font-semibold text-navy">Delete fee breakoff of months</h3>
          <p className="text-sm text-text-secondary">Removes the breakoff rows of the chosen months. A copy of each row is kept in the breakoff log.</p>
        </div>
        {!d.months.length ? <EmptyState title="No fee breakoff" description={`There is no breakoff in ${year}.`} /> : (
          <div className="overflow-x-auto border-t border-border">
            <table className={`${TABLE} min-w-[36rem]`}>
              <thead className={HEAD}><tr><th className={`${TH} w-10`}><span className="sr-only">Select</span></th><th className={TH}>Month</th><th className={`${TH} text-right`}>Rows</th><th className={`${TH} text-right`}>Amount</th><th className={TH}>Receipts already collected</th></tr></thead>
              <tbody className="divide-y divide-border">
                {d.months.map((m) => (
                  <tr key={m.id}>
                    <td className={TD}><Checkbox id={`bk-${m.id}`} aria-label={m.label} checked={months.includes(m.id)} onCheckedChange={(v) => setMonths((s) => (v === true ? [...s, m.id] : s.filter((x) => x !== m.id)))} /></td>
                    <td className={TD}><label htmlFor={`bk-${m.id}`}>{m.label}</label></td>
                    <td className={`${TD} text-right`}>{m.rows}</td>
                    <td className={`${TD} text-right`}>{inr(m.amount)}</td>
                    <td className={TD}>{m.receipts ? <Badge variant="warning">{m.receipts} receipts</Badge> : 'None'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {d.months.length > 0 && <div className="flex justify-end border-t border-border p-3"><Button variant="destructive" disabled={!rows} onClick={() => setConfirm('delete')}>{rows ? `Delete ${rows} rows` : 'Choose months to delete'}</Button></div>}
      </Card>

      <ConfirmPhrase open={confirm === 'inactivate'} title="Make all students inactive?" phrase={d.enrolments.confirm} confirmLabel="Make inactive" onClose={() => setConfirm(null)}
        onConfirm={async (typed) => {
          try { toast.success('Done', (await inactivateStudents(typed)).message); done(); } catch (err) { toast.error('Not changed', (err as Error).message); setConfirm(null); q.refetch(); }
        }}>
        <p>{d.enrolments.total} active enrollments of {year} will get today as their end date.</p>
      </ConfirmPhrase>
      <ConfirmPhrase open={confirm === 'delete'} title="Delete fee breakoff?" phrase={`DELETE ${rows}`} confirmLabel="Delete breakoff" onClose={() => setConfirm(null)}
        onConfirm={async (typed) => {
          try { toast.success('Done', (await deleteBreakoffMonths(months, typed)).message); done(); } catch (err) { toast.error('Not deleted', (err as Error).message); setConfirm(null); q.refetch(); }
        }}>
        <p>{rows} breakoff rows of {chosen.map((m) => m.label).join(', ')} will be deleted.</p>
        {receipts > 0 && <p className="font-medium text-danger-fg">{receipts} fee receipts have already been collected for these months. Their balances will no longer match.</p>}
      </ConfirmPhrase>
    </div>
  );
}
