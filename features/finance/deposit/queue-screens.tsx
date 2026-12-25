'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CornerUpLeft, Eye, FileText, RotateCcw, Wallet, XCircle } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import {
  cancelRefund, decideRefunds, fetchRefundQueue, fetchRefundRequests, payRefund, resubmitRefund, type RefundRequest, type Stage, type Voucher,
} from '@/services/deposit-refund';
import { toast } from '@/stores/toast-store';
import { ALL, HEAD, inr, day, meta, Loading, ReasonDialog, RequestDetailDialog, TABLE, TD, TH, VoucherDialog, StatusPill, statusLabel } from './common';

const KEY = ['live', 'deposit-requests'];

// ───────────────────────────── My requests (menu 506) ─────────────────────────────

export function MyRequestsScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const [status, setStatus] = React.useState(ALL);
  const [mine, setMine] = React.useState(false);
  const q = useQuery({ queryKey: [...KEY, 'list', institute_id, syear, status, mine], queryFn: () => fetchRefundRequests({ status: status === ALL ? '' : status, mine: mine ? 1 : '' }), enabled: ready });
  const [detail, setDetail] = React.useState<number | null>(null);
  const [voucher, setVoucher] = React.useState<number | null>(null);
  const [act, setAct] = React.useState<{ kind: 'resubmit' | 'cancel'; row: RefundRequest } | null>(null);
  const [saving, setSaving] = React.useState(false);

  const rows = q.data?.data ?? [];
  const counts = q.data?.counts ?? {};
  const total = Object.values(counts).reduce((s, n) => s + Number(n), 0);

  const confirm = async (text: string) => {
    if (!act) return;
    setSaving(true);
    try {
      const res = act.kind === 'resubmit' ? await resubmitRefund(act.row.id, text) : await cancelRefund(act.row.id, text);
      toast.success(act.kind === 'resubmit' ? 'Request resubmitted' : 'Request cancelled', res.message);
      setAct(null);
      qc.invalidateQueries({ queryKey: KEY });
    } catch (e) { toast.error('Could not update the request', (e as Error).message); } finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Track deposit refund requests of this academic year. A returned request can be resubmitted; a request that is not yet paid can be cancelled with a reason.</p>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Status" className="w-64">{(a) => <Select {...a} value={status} onValueChange={setStatus} options={[{ value: ALL, label: `All requests (${total})` }, ...[1, 2, 3, 4, 5, 6, 7].map((i) => ({ value: String(i), label: `${statusLabel(i)} (${counts[String(i)] ?? 0})` }))]} />}</Field>
        <label className="flex items-center gap-2 pb-2.5 text-sm"><Checkbox checked={mine} onCheckedChange={(v) => setMine(v === true)} />Only requests I raised</label>
      </div>
      <Card className="overflow-hidden">
        {q.isLoading ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : rows.length === 0 ? (
          <EmptyState title="No requests" description="No deposit refund requests match this view." />
        ) : (
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[58rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Request</th><th className={TH}>Student</th><th className={TH}>Status</th><th className={`${TH} text-right`}>Refund</th><th className={TH}>Requested</th><th className={TH}><span className="sr-only">Actions</span></th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className={`${TD} font-medium`}>{r.request_no}{r.voucher_no && <p className="text-support font-normal text-text-secondary">Voucher {r.voucher_no}</p>}</td>
                    <td className={TD}>{r.student_name}<p className="text-support text-text-secondary">{meta(r.enrollment_no, r.stddiv)}</p></td>
                    <td className={TD}><StatusPill id={r.status} />{(r.status === 2 && r.accounts_head_remarks) || (r.status === 4 && r.principal_remarks) ? <p className="mt-1 max-w-[16rem] text-support text-text-secondary">"{r.status === 2 ? r.accounts_head_remarks : r.principal_remarks}"</p> : null}</td>
                    <td className={`${TD} text-right`}>{inr(r.final_refund_amount)}</td>
                    <td className={TD}>{day(r.requested_date)}<p className="text-support text-text-secondary">{r.requested_by_name}</p></td>
                    <td className={`${TD} text-right`}>
                      <div className="inline-flex flex-wrap justify-end gap-1">
                        <Button size="sm" variant="ghost" aria-label={`View ${r.request_no}`} onClick={() => setDetail(r.id)}><Eye className="size-3.5" />View</Button>
                        {(r.status === 2 || r.status === 4) && <Button size="sm" variant="outline" onClick={() => setAct({ kind: 'resubmit', row: r })}><RotateCcw className="size-3.5" />Resubmit</Button>}
                        {r.status === 6 && <Button size="sm" variant="outline" onClick={() => setVoucher(r.id)}><FileText className="size-3.5" />Voucher</Button>}
                        {r.status !== 6 && r.status !== 7 && <Button size="sm" variant="ghost" onClick={() => setAct({ kind: 'cancel', row: r })}><XCircle className="size-3.5 text-danger-fg" />Cancel</Button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <RequestDetailDialog id={detail} onClose={() => setDetail(null)} />
      <VoucherDialog id={voucher} onClose={() => setVoucher(null)} />
      <ReasonDialog open={!!act} saving={saving} onClose={() => setAct(null)} onConfirm={confirm}
        title={act?.kind === 'cancel' ? `Cancel ${act.row.request_no}` : `Resubmit ${act?.row.request_no ?? ''}`}
        description={act?.kind === 'cancel' ? 'A cancelled request is kept on record and cannot be reopened.' : 'It goes back to the Accounts Head for approval.'}
        label={act?.kind === 'cancel' ? 'Cancellation reason' : 'Remarks'} required={act?.kind === 'cancel'} destructive={act?.kind === 'cancel'}
        confirmLabel={act?.kind === 'cancel' ? 'Cancel request' : 'Resubmit'} />
    </div>
  );
}

// ───────────────────────────── Approval queues (menus 507 and 508) ─────────────────────────────

const STAGE_COPY: Record<Stage, { note: string; approve: string; done: string }> = {
  'accounts-head': { note: 'Requests waiting for your approval. Approved requests go to the Principal; returned ones go back to the clerk.', approve: 'Approve and send to Principal', done: 'Nothing is waiting for Accounts Head approval.' },
  principal: { note: 'Requests the Accounts Head has approved. Approved requests go to the cashier for payment; returned ones go back to the clerk.', approve: 'Approve for payment', done: 'Nothing is waiting for Principal approval.' },
};

export function ApprovalScreen({ stage }: { stage: Stage }) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const copy = STAGE_COPY[stage];
  const q = useQuery({ queryKey: [...KEY, stage, institute_id, syear], queryFn: () => fetchRefundQueue(stage), enabled: ready });
  const rows = q.data ?? [];
  const [sel, setSel] = React.useState<number[]>([]);
  const [detail, setDetail] = React.useState<number | null>(null);
  const [ask, setAsk] = React.useState<{ decision: 'approve' | 'return'; ids: number[] } | null>(null);
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => { setSel((s) => s.filter((id) => rows.some((r) => r.id === id))); }, [q.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const all = rows.length > 0 && sel.length === rows.length;
  const selTotal = rows.filter((r) => sel.includes(r.id)).reduce((s, r) => s + r.final_refund_amount, 0);

  const go = async (remarks: string) => {
    if (!ask) return;
    setSaving(true);
    try {
      const res = await decideRefunds(stage, { ids: ask.ids, decision: ask.decision, remarks });
      toast.success(ask.decision === 'approve' ? 'Approved' : 'Returned', res.message);
      setAsk(null); setSel([]);
      qc.invalidateQueries({ queryKey: KEY });
    } catch (e) { toast.error('Could not save', (e as Error).message); qc.invalidateQueries({ queryKey: KEY }); } finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">{copy.note}</p>
      {sel.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-primary/30 bg-primary-soft px-4 py-3">
          <p className="text-sm"><b className="tabular">{sel.length}</b> selected · <span className="tabular">{inr(selTotal)}</span></p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setAsk({ decision: 'return', ids: sel })}><CornerUpLeft className="size-3.5" />Return selected</Button>
            <Button onClick={() => setAsk({ decision: 'approve', ids: sel })}><Check className="size-3.5" />{copy.approve}</Button>
          </div>
        </div>
      )}
      <Card className="overflow-hidden">
        {q.isLoading ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : rows.length === 0 ? (
          <EmptyState title="All clear" description={copy.done} />
        ) : (
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[60rem]`}>
              <thead className={HEAD}><tr>
                <th className={`${TH} w-10`}><Checkbox aria-label="Select all requests" checked={all} onCheckedChange={(v) => setSel(v === true ? rows.map((r) => r.id) : [])} /></th>
                <th className={TH}>Request</th><th className={TH}>Student</th><th className={TH}>Reason</th><th className={`${TH} text-right`}>Balance</th><th className={`${TH} text-right`}>Deductions</th><th className={`${TH} text-right`}>Refund</th><th className={TH}>Waiting</th><th className={TH}><span className="sr-only">Actions</span></th>
              </tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className={TD}><Checkbox aria-label={`Select ${r.request_no}`} checked={sel.includes(r.id)} onCheckedChange={(v) => setSel((s) => (v === true ? [...s, r.id] : s.filter((x) => x !== r.id)))} /></td>
                    <td className={`${TD} font-medium`}>{r.request_no}<p className="text-support font-normal text-text-secondary">{day(r.requested_date)}</p></td>
                    <td className={TD}>{r.student_name}<p className="text-support text-text-secondary">{meta(r.enrollment_no, r.stddiv)}</p></td>
                    <td className={`${TD} max-w-[14rem]`}>{r.reason}{stage === 'principal' && r.accounts_head_remarks && <p className="text-support text-text-secondary">Accounts Head: "{r.accounts_head_remarks}"</p>}</td>
                    <td className={`${TD} text-right`}>{inr(r.deposit_balance)}</td>
                    <td className={`${TD} text-right`}>{r.deduction_total > 0 ? inr(r.deduction_total) : '-'}</td>
                    <td className={`${TD} text-right font-semibold`}>{inr(r.final_refund_amount)}{r.unpaid_fees > 0 && <p className="text-support font-normal text-danger-fg">{inr(r.unpaid_fees)} fees unpaid</p>}</td>
                    <td className={TD}>{r.days_pending ?? 0} {r.days_pending === 1 ? 'day' : 'days'}</td>
                    <td className={`${TD} text-right`}>
                      <div className="inline-flex gap-1">
                        <Button size="sm" variant="ghost" aria-label={`View ${r.request_no}`} onClick={() => setDetail(r.id)}><Eye className="size-3.5" /></Button>
                        <Button size="sm" variant="outline" onClick={() => setAsk({ decision: 'return', ids: [r.id] })}>Return</Button>
                        <Button size="sm" onClick={() => setAsk({ decision: 'approve', ids: [r.id] })}>Approve</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <RequestDetailDialog id={detail} onClose={() => setDetail(null)} />
      <ReasonDialog open={!!ask} saving={saving} onClose={() => setAsk(null)} onConfirm={go}
        title={ask?.decision === 'return' ? `Return ${ask.ids.length} request${ask.ids.length === 1 ? '' : 's'} to the clerk` : `Approve ${ask?.ids.length ?? 0} request${ask?.ids.length === 1 ? '' : 's'}`}
        description={ask?.decision === 'approve' ? copy.approve : 'The clerk will see your remark and can resubmit.'}
        label={ask?.decision === 'return' ? 'Reason for returning' : 'Remarks (optional)'} required={ask?.decision === 'return'}
        confirmLabel={ask?.decision === 'return' ? 'Return' : 'Approve'} />
    </div>
  );
}

// ───────────────────────────── Payment (menu 509) ─────────────────────────────

export function PaymentScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const q = useQuery({ queryKey: [...KEY, 'payment', institute_id, syear], queryFn: () => fetchRefundQueue('payment'), enabled: ready });
  const rows = q.data ?? [];
  const [pay, setPay] = React.useState<RefundRequest | null>(null);
  const [ref, setRef] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [detail, setDetail] = React.useState<number | null>(null);
  const [issued, setIssued] = React.useState<Voucher | null>(null);
  React.useEffect(() => { if (pay) setRef(''); }, [pay]);

  const confirm = async () => {
    if (!pay) return;
    setSaving(true);
    try {
      const res = await payRefund(pay.id, ref.trim());
      toast.success('Payment recorded', res.message);
      setPay(null); setIssued(res.data);
      qc.invalidateQueries({ queryKey: KEY });
    } catch (e) { toast.error('Could not record the payment', (e as Error).message); qc.invalidateQueries({ queryKey: KEY }); } finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Refunds approved by the Principal. Pay the family, then record the payment to issue the voucher. This cannot be undone.</p>
      <Card className="overflow-hidden">
        {q.isLoading ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : rows.length === 0 ? (
          <EmptyState title="No payments waiting" description="Refunds appear here once the Principal approves them." />
        ) : (
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[52rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Request</th><th className={TH}>Student</th><th className={TH}>Pay to</th><th className={TH}>Mode</th><th className={`${TH} text-right`}>Amount</th><th className={TH}><span className="sr-only">Actions</span></th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className={`${TD} font-medium`}>{r.request_no}</td>
                    <td className={TD}>{r.student_name}<p className="text-support text-text-secondary">{meta(r.enrollment_no, r.stddiv)}</p></td>
                    <td className={TD}>{r.receiver_name}{r.receiver_relation ? <span className="text-text-secondary"> ({r.receiver_relation})</span> : null}</td>
                    <td className={TD}>{r.payment_mode}</td>
                    <td className={`${TD} text-right font-semibold`}>{inr(r.final_refund_amount)}</td>
                    <td className={`${TD} text-right`}>
                      <div className="inline-flex gap-1">
                        <Button size="sm" variant="ghost" aria-label={`View ${r.request_no}`} onClick={() => setDetail(r.id)}><Eye className="size-3.5" /></Button>
                        <Button size="sm" onClick={() => setPay(r)}><Wallet className="size-3.5" />Record payment</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <RequestDetailDialog id={detail} onClose={() => setDetail(null)} />
      <Dialog open={!!pay} onOpenChange={(o) => !o && setPay(null)}>
        <DialogContent size="sm" title="Record refund payment" description={pay ? meta(pay.request_no, pay.student_name) : undefined}
          footer={<><Button variant="outline" onClick={() => setPay(null)}>Back</Button><Button loading={saving} onClick={confirm}>Pay and issue voucher</Button></>}>
          {pay && (
            <div className="space-y-3">
              <Alert variant="warning" title={`Pay ${inr(pay.final_refund_amount)} by ${pay.payment_mode}`}>Pay {pay.receiver_name} first. Recording the payment issues the voucher number and closes the request.</Alert>
              <Field label="Payment reference" helper="Cheque, UTR or transaction number, if any.">{(a) => <Input {...a} maxLength={150} value={ref} onChange={(e) => setRef(e.target.value)} />}</Field>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <VoucherDialog data={issued} onClose={() => setIssued(null)} />
    </div>
  );
}

