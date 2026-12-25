'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Clock, ExternalLink, Info, Printer, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Skeleton } from '@/components/ui/skeleton';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useScopeFilter } from '@/hooks/use-scope-filter';
import { fetchRefundRequest, fetchStatement, fetchVoucher, type Voucher } from '@/services/deposit-refund';

export const ALL = 'all';

/** ₹ with Indian grouping; paise are shown only when there are any. */
export const inr = (n: number | string | null | undefined) => `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(Number(n ?? 0))}`;
/** "2026-11-27 14:41:37" -> "27 Nov 2026" */
export const day = (s?: string | null) => (s ? fmtDate(String(s).slice(0, 10)) : '-');
/** Joins the parts that exist: "255910694057 · MCA SEM - 1 / A". */
export const meta = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' · ');

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';
const STATUS: Record<number, { v: Tone; Icon: typeof Clock; label: string }> = {
  1: { v: 'warning', Icon: Clock, label: 'Awaiting Accounts Head' },
  2: { v: 'warning', Icon: AlertCircle, label: 'Returned by Accounts Head' },
  3: { v: 'warning', Icon: Clock, label: 'Awaiting Principal' },
  4: { v: 'warning', Icon: AlertCircle, label: 'Returned by Principal' },
  5: { v: 'info', Icon: Info, label: 'Approved, to be paid' },
  6: { v: 'success', Icon: CheckCircle2, label: 'Paid' },
  7: { v: 'danger', Icon: XCircle, label: 'Cancelled' },
};
export const statusLabel = (id: number) => STATUS[id]?.label ?? 'Unknown';
/** Status is always an icon plus the word, never colour alone. */
export function StatusPill({ id }: { id: number }) {
  const m = STATUS[id] ?? { v: 'neutral' as Tone, Icon: Info, label: 'Unknown' };
  return <Badge variant={m.v}><m.Icon className="size-3" aria-hidden />{m.label}</Badge>;
}

export const TABLE = 'w-full text-left text-sm tabular';
export const HEAD = 'border-b border-border bg-background text-support font-semibold text-text-secondary';
export const TH = 'px-4 py-2.5';
export const TD = 'px-4 py-2.5';

export const Loading = () => <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>;

export function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: 'danger' | 'success' }) {
  return (
    <div className="rounded-card border border-border bg-surface p-4">
      <p className="text-support text-text-secondary">{label}</p>
      <p className={`mt-1 text-xl font-semibold tabular ${tone === 'danger' ? 'text-danger-fg' : tone === 'success' ? 'text-success-fg' : 'text-navy'}`}>{value}</p>
      {hint && <p className="mt-0.5 text-support text-text-secondary">{hint}</p>}
    </div>
  );
}

export function Pair({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><dt className="text-support text-text-secondary">{label}</dt><dd className="mt-0.5 text-sm text-foreground">{children || '-'}</dd></div>;
}

/** Section > Semester > Division pickers, all optional, following the header term. */
export function useGradeClass() {
  const { ready } = useLive();
  const q = useAcademicLookups();
  const [std, setStd] = React.useState('');
  const [div, setDiv] = React.useState('');
  const scope = useScopeFilter(std, div, (s, d) => { setStd(s); setDiv(d); });
  const picker = <AcademicScopeSelects {...scope} allLabels={{ grade: 'All sections', standard: 'All semesters', division: 'All divisions' }} />;
  const params = { grade_id: scope.value.gradeId, standard_id: std, division_id: div };
  return { ready, loading: q.isLoading, error: q.error as Error | null, params, picker };
}

// ───────────────────────────── Request detail ─────────────────────────────

export function RequestDetailDialog({ id, onClose }: { id: number | null; onClose: () => void }) {
  const q = useQuery({ queryKey: ['live', 'deposit-request', id], queryFn: () => fetchRefundRequest(id as number), enabled: id !== null });
  const d = q.data;
  return (
    <Dialog open={id !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={d ? `Refund request ${d.request_no}` : 'Refund request'} description={d ? meta(d.student_name, d.enrollment_no) : undefined}>
        {q.isLoading ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : d && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-3"><StatusPill id={d.status} />{d.voucher_no && <span className="text-sm text-text-secondary">Voucher {d.voucher_no}</span>}</div>
            <dl className="grid gap-4 sm:grid-cols-3">
              <Pair label="Class">{d.stddiv}</Pair>
              <Pair label="Requested">{day(d.requested_date)}{d.requested_by_name ? ` by ${d.requested_by_name}` : ''}</Pair>
              <Pair label="Reason">{d.reason}</Pair>
              <Pair label="Receiver">{d.receiver_name}{d.receiver_relation ? ` (${d.receiver_relation})` : ''}</Pair>
              <Pair label="Payment mode">{d.payment_mode}</Pair>
              {d.payment_mode === 'Cheque' && <Pair label="Cheque">{d.cheque_no} · {day(d.cheque_date)}</Pair>}
              {d.payment_mode !== 'Cash' && <Pair label="Bank">{[d.bank_name, d.bank_branch].filter(Boolean).join(', ')}</Pair>}
              {d.payment_mode === 'Bank Transfer' && <Pair label="Account and IFSC">{d.bank_account_number} · {d.ifsc_code}</Pair>}
              {d.payment_reference && <Pair label="Payment reference">{d.payment_reference}</Pair>}
              {d.cancellation_reason && <Pair label="Cancellation reason">{d.cancellation_reason}</Pair>}
              {d.clerk_remarks && <Pair label="Clerk remarks">{d.clerk_remarks}</Pair>}
            </dl>
            <div className="grid gap-3 sm:grid-cols-4">
              <Stat label="Deposit balance" value={inr(d.deposit_balance)} />
              <Stat label="Deductions" value={inr(d.deduction_total)} />
              <Stat label="Refund amount" value={inr(d.final_refund_amount)} tone="success" />
              <Stat label="Unpaid fees at request" value={inr(d.unpaid_fees)} tone={d.unpaid_fees > 0 ? 'danger' : undefined} />
            </div>
            {d.deductions.length > 0 && (
              <div className="overflow-hidden rounded-card border border-border">
                <table className={TABLE}><thead className={HEAD}><tr><th className={TH}>Deduction</th><th className={TH}>Remarks</th><th className={`${TH} text-right`}>Amount</th></tr></thead>
                  <tbody className="divide-y divide-border">{d.deductions.map((x, i) => <tr key={i}><td className={TD}>{x.title}</td><td className={`${TD} text-text-secondary`}>{x.remarks ?? '-'}</td><td className={`${TD} text-right`}>{inr(x.amount)}</td></tr>)}</tbody></table>
              </div>
            )}
            {d.document_url && <a className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline" href={d.document_url} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-3.5" />Open supporting document</a>}
            <div>
              <h3 className="mb-2 text-sm font-semibold text-navy">Approval trail</h3>
              <ol className="space-y-2 border-l border-border pl-4">
                {d.log.map((l, i) => (
                  <li key={i} className="text-sm"><span className="font-medium">{l.action}</span>{l.to_status ? <span className="text-text-secondary"> · {l.to_status}</span> : null}
                    <p className="text-support text-text-secondary">{day(l.action_date)}{l.by_name ? ` · ${l.by_name}` : ''}{l.remarks ? ` · "${l.remarks}"` : ''}</p></li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ───────────────────────────── Voucher ─────────────────────────────

const PRINT_CSS = `@media print {
  body * { visibility: hidden !important; }
  .voucher-print, .voucher-print * { visibility: visible !important; }
  .voucher-print { position: absolute !important; left: 0; top: 0; width: 100% !important; border: 0 !important; box-shadow: none !important; }
  [role="dialog"] { position: static !important; transform: none !important; max-height: none !important; overflow: visible !important; }
}`;

export function VoucherSheet({ v }: { v: Voucher }) {
  return (
    <>
      <style>{PRINT_CSS}</style>
      <article className="voucher-print rounded-card border border-border bg-surface p-5 text-sm text-foreground sm:p-6" aria-label={`Deposit refund voucher ${v.voucher_no}`}>
        <header className="border-b border-border pb-3 text-center">
          {v.institute && <p className="text-sm font-semibold text-navy">{v.institute}</p>}
          <h2 className="text-section text-navy">Deposit refund voucher</h2>
        </header>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <p>Voucher no. <b className="tabular">{v.voucher_no}</b></p><p className="sm:text-right">Date <b>{day(v.date)}</b></p>
          <p>Request no. <b className="tabular">{v.request_no}</b></p><p className="sm:text-right">Enrolment no. <b className="tabular">{v.enrollment_no}</b></p>
        </div>
        <p className="mt-2">Student <b>{v.student_name}</b></p>
        <p className="mt-1">Received by <b>{v.receiver_name}{v.receiver_relation ? ` (${v.receiver_relation})` : ''}</b></p>
        <table className="mt-3 w-full border border-border text-left tabular">
          <thead className={HEAD}><tr><th className={TH}>Particulars</th><th className={`${TH} text-right`}>Amount</th></tr></thead>
          <tbody className="divide-y divide-border">
            <tr><td className={TD}>Deposit collected</td><td className={`${TD} text-right`}>{inr(v.deposit_collected)}</td></tr>
            <tr><td className={TD}>Deposit already settled</td><td className={`${TD} text-right`}>{inr(v.deposit_returned_before)}</td></tr>
            <tr><td className={TD}>Deposit balance</td><td className={`${TD} text-right`}>{inr(v.deposit_balance)}</td></tr>
            {v.deductions.map((d, i) => <tr key={i}><td className={TD}>Less: {d.title}</td><td className={`${TD} text-right`}>-{inr(d.amount)}</td></tr>)}
            <tr className="font-semibold"><td className={TD}>Final refund amount</td><td className={`${TD} text-right`}>{inr(v.final_refund_amount)}</td></tr>
          </tbody>
        </table>
        {v.in_words && <p className="mt-3">In words <b>{v.in_words}</b></p>}
        <p className="mt-1">Payment mode <b>{v.payment_mode}</b>
          {v.payment_mode === 'Cheque' && <> · Cheque <b className="tabular">{v.cheque_no}</b> dated <b>{day(v.cheque_date)}</b> · {v.bank_name}, {v.bank_branch}</>}
          {v.payment_mode === 'Bank Transfer' && <> · {v.bank_name}, {v.bank_branch} · A/C <b className="tabular">{v.bank_account_number}</b> · IFSC <b>{v.ifsc_code}</b></>}
        </p>
        {v.payment_reference && <p className="mt-1">Remarks <b>{v.payment_reference}</b></p>}
        <footer className="mt-6 flex items-end justify-between gap-4 text-support text-text-secondary">
          <p>This is a computer generated voucher.</p>
          <p className="text-center">{v.issued_by}<br />Signature</p>
        </footer>
      </article>
    </>
  );
}

/** Opens a paid request's voucher (fetched by request id), or one that was just issued. */
export function VoucherDialog({ id, data, onClose }: { id?: number | null; data?: Voucher | null; onClose: () => void }) {
  const q = useQuery({ queryKey: ['live', 'deposit-voucher', id], queryFn: () => fetchVoucher(id as number), enabled: !!id && !data });
  const v = data ?? q.data;
  const open = !!id || !!data;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title="Deposit refund voucher" footer={<><Button variant="outline" onClick={onClose}>Close</Button><Button onClick={() => window.print()} disabled={!v}><Printer className="size-3.5" />Print voucher</Button></>}>
        {!v ? (q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : <Loading />) : <VoucherSheet v={v} />}
      </DialogContent>
    </Dialog>
  );
}

// ───────────────────────────── Student statement ─────────────────────────────

export function StatementDialog({ student, onClose }: { student: string | null; onClose: () => void }) {
  const q = useQuery({ queryKey: ['live', 'deposit-statement', student], queryFn: () => fetchStatement(student as string), enabled: !!student });
  const s = q.data;
  return (
    <Dialog open={!!student} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title="Deposit statement" description={s ? `${s.student.name} · ${s.student.enrollment_no ?? ''}` : undefined}
        footer={<><Button variant="outline" onClick={onClose}>Close</Button><Button onClick={() => window.print()} disabled={!s}><Printer className="size-3.5" />Print</Button></>}>
        <style>{PRINT_CSS.replaceAll('voucher-print', 'statement-print')}</style>
        {q.isLoading ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : s && (
          <div className="statement-print space-y-4">
            <p className="text-sm"><b>{s.student.name}</b> · Enrolment {s.student.enrollment_no}{s.student.is_legacy ? ' · Imported record' : ''}</p>
            {s.lines.length === 0 ? <EmptyState title="No deposit entries" description="This student has no deposit receipts or refunds on record." /> : (
              <div className="overflow-hidden rounded-card border border-border">
                <table className={TABLE}>
                  <thead className={HEAD}><tr><th className={TH}>Date</th><th className={TH}>Entry</th><th className={TH}>Reference</th><th className={`${TH} text-right`}>Collected</th><th className={`${TH} text-right`}>Refunded</th><th className={`${TH} text-right`}>Kept as deduction</th><th className={`${TH} text-right`}>Balance</th></tr></thead>
                  <tbody className="divide-y divide-border">{s.lines.map((l, i) => (
                    <tr key={i}><td className={TD}>{day(l.date)}</td><td className={TD}>{l.type === 'receipt' ? 'Deposit received' : 'Refund paid'}</td><td className={TD}>{l.ref ?? '-'}</td>
                      <td className={`${TD} text-right`}>{l.collected ? inr(l.collected) : '-'}</td><td className={`${TD} text-right`}>{l.returned ? inr(l.returned) : '-'}</td><td className={`${TD} text-right`}>{l.deducted ? inr(l.deducted) : '-'}</td><td className={`${TD} text-right font-medium`}>{inr(l.balance)}</td></tr>
                  ))}</tbody>
                  <tfoot className="border-t border-border bg-background font-semibold"><tr><td className={TD} colSpan={3}>Total</td><td className={`${TD} text-right`}>{inr(s.collected)}</td><td className={`${TD} text-right`}>{inr(s.returned)}</td><td className={`${TD} text-right`}>{inr(s.deducted)}</td><td className={`${TD} text-right`}>{inr(s.balance)}</td></tr></tfoot>
                </table>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ───────────────────────────── Reason dialog ─────────────────────────────

/** Asks for a remark (optionally required) before an action such as returning, resubmitting or cancelling. */
export function ReasonDialog({ open, title, description, label, confirmLabel, required, destructive, saving, onClose, onConfirm }: {
  open: boolean; title: string; description?: string; label: string; confirmLabel: string; required?: boolean; destructive?: boolean; saving: boolean; onClose: () => void; onConfirm: (text: string) => void;
}) {
  const [text, setText] = React.useState('');
  const [touched, setTouched] = React.useState(false);
  React.useEffect(() => { if (open) { setText(''); setTouched(false); } }, [open]);
  const missing = !!required && text.trim() === '';
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" title={title} description={description}
        footer={<><Button variant="outline" onClick={onClose}>Back</Button><Button variant={destructive ? 'destructive' : 'primary'} loading={saving} onClick={() => { setTouched(true); if (!missing) onConfirm(text.trim()); }}>{confirmLabel}</Button></>}>
        <Field label={label} required={required} error={touched && missing ? `Enter a ${label.toLowerCase()}.` : undefined}>
          {(a) => <Textarea {...a} rows={4} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />}
        </Field>
      </DialogContent>
    </Dialog>
  );
}
