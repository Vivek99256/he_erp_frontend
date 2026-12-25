'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, SearchInput, Textarea } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { fmtInt } from '@/lib/mock/gen';
import { bounceCheques, clearCheques, fetchCheques, type ChequeRow, type ChequeStatus } from '@/services/cheque-reconciliation';
import { toast } from '@/stores/toast-store';
import { day, HEAD, inr, Loading, Stat, TABLE, TD, TH } from './deposit/common';

const today = () => new Date().toLocaleDateString('en-CA');

function StatusPill({ row }: { row: ChequeRow }) {
  if (row.status === 'Cleared') return <Badge variant="success"><CheckCircle2 className="size-3" aria-hidden />Cleared</Badge>;
  if (row.status === 'Bounced') return <Badge variant="danger"><XCircle className="size-3" aria-hidden />Bounced</Badge>;
  return <Badge variant={row.post_dated ? 'info' : 'warning'}><Clock className="size-3" aria-hidden />{row.post_dated ? 'Post-dated' : 'Pending'}</Badge>;
}

export function ChequeReconciliationScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const [tab, setTab] = React.useState<ChequeStatus>('pending');
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [term, setTerm] = React.useState('');
  const [picked, setPicked] = React.useState<number[]>([]);
  const [dialog, setDialog] = React.useState<null | 'clear' | 'bounce'>(null);
  const [date, setDate] = React.useState(today());
  const [text, setText] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => { const t = setTimeout(() => setTerm(search.trim()), 350); return () => clearTimeout(t); }, [search]);
  React.useEffect(() => { setPicked([]); }, [tab, from, to, term]);

  const q = useQuery({
    queryKey: ['live', 'cheque-reconciliation', institute_id, syear, tab, from, to, term],
    queryFn: () => fetchCheques({ status: tab, from_date: from || undefined, to_date: to || undefined, search: term || undefined }),
    enabled: ready, staleTime: 0,
  });
  const rows = q.data?.data ?? [];
  const sm = q.data?.summary;
  const selectable = rows.filter((r) => r.status !== 'Bounced' && !r.receipt_cancelled);
  const chosen = rows.filter((r) => picked.includes(r.id));
  const chosenTotal = chosen.reduce((a, r) => a + r.amount, 0);
  const allOn = selectable.length > 0 && selectable.every((r) => picked.includes(r.id));
  const dateLabel = tab === 'pending' ? 'Cheque date' : tab === 'cleared' ? 'Cleared on' : 'Bounced on';

  const open = (kind: 'clear' | 'bounce') => { setDialog(kind); setDate(today()); setText(''); };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dialog) return;
    setSaving(true);
    try {
      const ids = chosen.map((r) => r.id);
      const res = dialog === 'clear' ? await clearCheques({ ids, date, remarks: text.trim() || undefined }) : await bounceCheques({ ids, date, reason: text.trim() });
      toast.success(dialog === 'clear' ? 'Cheques cleared' : 'Cheques marked as bounced', res.message);
      setDialog(null); setPicked([]);
      qc.invalidateQueries({ queryKey: ['live', 'cheque-reconciliation'] });
    } catch (err) { toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Record what the bank did with each cheque receipt. Clearing a cheque keeps the receipt as it is. A bounced cheque cancels its receipt, so the fee shows as due again.</p>
      {sm && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Stat label="Waiting for the bank" value={fmtInt(sm.pending_count)} hint={inr(sm.pending_amount)} />
          <Stat label="Post-dated" value={fmtInt(sm.post_dated_count)} hint="Cheque date not reached" />
          <Stat label="Cleared" value={fmtInt(sm.cleared_count)} hint={inr(sm.cleared_amount)} tone="success" />
          <Stat label="Bounced" value={fmtInt(sm.bounced_count)} hint={inr(sm.bounced_amount)} tone={sm.bounced_count ? 'danger' : undefined} />
        </div>
      )}
      <Tabs value={tab} onValueChange={(v) => setTab(v as ChequeStatus)}>
        <TabsList><TabsTrigger value="pending">Pending</TabsTrigger><TabsTrigger value="cleared">Cleared</TabsTrigger><TabsTrigger value="bounced">Bounced</TabsTrigger></TabsList>
      </Tabs>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={`${dateLabel} from`}>{(a) => <DatePicker id={a.id} value={from} onValueChange={setFrom} />}</Field>
        <Field label={`${dateLabel} to`}>{(a) => <DatePicker id={a.id} value={to} min={from || undefined} onValueChange={setTo} />}</Field>
        <Field label="Search" className="lg:col-span-2">{(a) => <SearchInput {...a} value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} placeholder="Student, enrolment, cheque or receipt number" />}</Field>
      </div>

      {picked.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-primary/30 bg-primary-soft px-4 py-3">
          <p className="text-sm font-medium text-navy">{fmtInt(picked.length)} selected - {inr(chosenTotal)}</p>
          <div className="flex gap-2">
            {tab === 'pending' && <Button type="button" onClick={() => open('clear')}><CheckCircle2 className="size-3.5" />Mark cleared</Button>}
            <Button type="button" variant="destructive" onClick={() => open('bounce')}><XCircle className="size-3.5" />Mark bounced</Button>
          </div>
        </div>
      )}

      <Card className="overflow-hidden">
        {q.isLoading || !ready ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : rows.length === 0 ? (
          <EmptyState title={tab === 'pending' ? 'No cheques waiting' : tab === 'cleared' ? 'No cleared cheques' : 'No bounced cheques'} description={term || from || to ? 'Nothing matches these filters.' : tab === 'pending' ? 'Every cheque receipt of this year has been reconciled.' : 'Cheques you mark here will be listed.'} />
        ) : (
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[58rem]`}>
              <thead className={HEAD}><tr>
                <th className={`${TH} w-10`}>{tab !== 'bounced' && <Checkbox aria-label="Select all cheques" checked={allOn ? true : picked.length ? 'indeterminate' : false} onCheckedChange={(v) => setPicked(v === true ? selectable.map((r) => r.id) : [])} />}</th>
                <th className={TH}>Receipt</th><th className={TH}>Student</th><th className={TH}>Cheque</th><th className={TH}>{dateLabel}</th>
                <th className={`${TH} text-right`}>Amount</th><th className={TH}>Status</th>
              </tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => {
                  const can = r.status !== 'Bounced' && !r.receipt_cancelled;
                  return (
                    <tr key={r.id} className="align-top hover:bg-background/60">
                      <td className={TD}>{can ? <Checkbox aria-label={`Select receipt ${r.receipt_no}`} checked={picked.includes(r.id)} onCheckedChange={(v) => setPicked((p) => (v === true ? [...p, r.id] : p.filter((x) => x !== r.id)))} /> : null}</td>
                      <td className={TD}><span className="font-medium text-navy">{r.receipt_no}</span><span className="block text-support text-text-secondary">{day(r.receipt_date)}</span></td>
                      <td className={TD}><span className="font-medium text-navy">{r.name}</span><span className="block text-support text-text-secondary">{[r.enrollment_no, r.standard].filter(Boolean).join(' · ')}</span></td>
                      <td className={TD}>{r.cheque_no ?? '-'}<span className="block text-support text-text-secondary">{[r.bank, r.branch].filter(Boolean).join(', ') || '-'}</span></td>
                      <td className={TD}>
                        {tab === 'pending' ? day(r.cheque_date) : day(r.status_date)}
                        {tab === 'pending' && r.days_late > 0 && <span className="block text-support text-warning-fg">{fmtInt(r.days_late)} days since cheque date</span>}
                        {tab !== 'pending' && r.cheque_date && <span className="block text-support text-text-secondary">Cheque dated {day(r.cheque_date)}</span>}
                      </td>
                      <td className={`${TD} text-right`}>{inr(r.amount)}</td>
                      <td className={TD}>
                        <StatusPill row={r} />
                        {r.remarks && <span className="mt-1 block max-w-[14rem] text-support text-text-secondary">{r.remarks}</span>}
                        {r.receipt_cancelled && <span className="mt-1 block text-support text-text-secondary">Receipt cancelled later</span>}
                        {r.status === 'Bounced' && r.cleared_date && <span className="mt-1 block text-support text-text-secondary">Was cleared on {day(r.cleared_date)}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {q.data?.truncated && <p className="text-support text-text-secondary">Showing the latest 300 cheques. Narrow the dates or search to see others.</p>}

      <Dialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent title={dialog === 'clear' ? `Mark ${fmtInt(chosen.length)} cheque${chosen.length === 1 ? '' : 's'} as cleared` : `Mark ${fmtInt(chosen.length)} cheque${chosen.length === 1 ? '' : 's'} as bounced`}
          description={`${inr(chosenTotal)} in total`} size="sm">
          <form onSubmit={submit} className="space-y-3">
            {dialog === 'bounce' && (
              <Alert variant="warning" title="The receipts will be cancelled">
                Each receipt is cancelled and the amount becomes due on the student&apos;s fees again. To record a fresh payment, collect the fee again. This cannot be undone here.
              </Alert>
            )}
            <Field label={dialog === 'clear' ? 'Cleared on' : 'Returned by the bank on'} required helper="Not before the cheque date, and not in the future">{(a) => <DatePicker id={a.id} value={date} max={today()} onValueChange={setDate} />}</Field>
            {dialog === 'clear' ? (
              <Field label="Remarks">{(a) => <Textarea {...a} rows={2} maxLength={255} value={text} onChange={(e) => setText(e.target.value)} className="w-full rounded-control border border-border bg-surface px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" />}</Field>
            ) : (
              <Field label="Reason" required helper="For example Funds insufficient or Signature mismatch">{(a) => <Input {...a} required maxLength={80} value={text} onChange={(e) => setText(e.target.value)} />}</Field>
            )}
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
              <Button type="submit" variant={dialog === 'bounce' ? 'destructive' : 'primary'} loading={saving} disabled={!date || (dialog === 'bounce' && !text.trim())}>{dialog === 'clear' ? 'Mark cleared' : 'Mark bounced'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
