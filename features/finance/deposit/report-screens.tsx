'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, FileText, Printer, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtInt } from '@/lib/mock/gen';
import { fetchDeductions, fetchInHand, fetchPending, fetchRefundsGiven, fetchUnclaimed } from '@/services/deposit-refund';
import { ALL, HEAD, inr, day, Loading, Stat, StatementDialog, StatusPill, TABLE, TD, TH, useGradeClass, VoucherDialog } from './common';

const NOTE = 'text-sm text-text-secondary no-print';
const PrintButton = () => <Button className="no-print" variant="outline" onClick={() => window.print()}><Printer className="size-3.5" />Print</Button>;

function Body({ loading, error, onRetry, empty, emptyTitle, emptyText, children }: { loading: boolean; error?: Error | null; onRetry: () => void; empty: boolean; emptyTitle: string; emptyText: string; children: React.ReactNode }) {
  return <Card className="overflow-hidden">{loading ? <Loading /> : error ? <ErrorState description={error.message} onRetry={onRetry} /> : empty ? <EmptyState title={emptyTitle} description={emptyText} /> : children}</Card>;
}

function DateRange({ from, to, setFrom, setTo }: { from: string; to: string; setFrom: (v: string) => void; setTo: (v: string) => void }) {
  return (
    <>
      <Field label="From">{(a) => <DatePicker id={a.id} value={from} onValueChange={setFrom} />}</Field>
      <Field label="To">{(a) => <DatePicker id={a.id} value={to} onValueChange={setTo} min={from || undefined} />}</Field>
    </>
  );
}

// ───────────────────────────── Deposit in hand (menu 511) ─────────────────────────────

export function InHandScreen() {
  const { ready, institute_id, syear } = useLive();
  const q = useQuery({ queryKey: ['live', 'deposit-report', 'in-hand', institute_id, syear], queryFn: fetchInHand, enabled: ready });
  const rows = q.data?.data ?? [];
  const t = q.data?.totals;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={NOTE}>Security deposit the institute still holds for students enrolled this year, class wise. Refunds and deductions already settled are taken off.</p>
        <PrintButton />
      </div>
      {t && <div className="grid gap-3 sm:grid-cols-3"><Stat label="Collected" value={inr(t.collected)} /><Stat label="Refunded and deducted" value={inr(t.returned)} /><Stat label="Held now" value={inr(t.in_hand)} tone="success" /></div>}
      <Body loading={q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={rows.length === 0} emptyTitle="No deposits" emptyText="No security deposit has been collected for students enrolled this year.">
        <div className="overflow-x-auto"><table className={`${TABLE} min-w-[36rem]`}>
          <thead className={HEAD}><tr><th className={TH}>Class</th><th className={`${TH} text-right`}>Collected</th><th className={`${TH} text-right`}>Refunded and deducted</th><th className={`${TH} text-right`}>Held now</th></tr></thead>
          <tbody className="divide-y divide-border">{rows.map((r) => <tr key={r.standard_name}><td className={`${TD} font-medium`}>{r.standard_name}</td><td className={`${TD} text-right`}>{inr(r.collected)}</td><td className={`${TD} text-right`}>{inr(r.returned)}</td><td className={`${TD} text-right font-semibold`}>{inr(r.in_hand)}</td></tr>)}</tbody>
          {t && <tfoot className="border-t border-border bg-background font-semibold"><tr><td className={TD}>Total</td><td className={`${TD} text-right`}>{inr(t.collected)}</td><td className={`${TD} text-right`}>{inr(t.returned)}</td><td className={`${TD} text-right`}>{inr(t.in_hand)}</td></tr></tfoot>}
        </table></div>
      </Body>
    </div>
  );
}

// ───────────────────────────── Refunds given (menu 512) ─────────────────────────────

export function RefundsGivenScreen() {
  const { ready } = useLive();
  const gc = useGradeClass();
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [year, setYear] = React.useState('');
  const [applied, setApplied] = React.useState<Record<string, string>>({});
  const [voucher, setVoucher] = React.useState<number | null>(null);
  const q = useQuery({ queryKey: ['live', 'deposit-report', 'refunds', applied], queryFn: () => fetchRefundsGiven(applied), enabled: ready });
  const rows = q.data?.data ?? [];
  const run = (e: React.FormEvent) => { e.preventDefault(); setApplied({ ...gc.params, from_date: from, to_date: to, admission_year: year.trim() }); };
  return (
    <div className="space-y-4">
      <p className={NOTE}>Every refund paid, with who approved it. Imported (pre-ERP) refunds carry no class, so a class filter leaves them out.</p>
      <Card className="no-print p-4">
        <form onSubmit={run} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <DateRange from={from} to={to} setFrom={setFrom} setTo={setTo} />
          {gc.picker}
          <Field label="Admission year">{(a) => <Input {...a} inputMode="numeric" maxLength={4} value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, ''))} />}</Field>
          <div className="flex items-end gap-2"><Button type="submit"><Search className="size-3.5" />Show report</Button><PrintButton /></div>
        </form>
      </Card>
      {q.data && <div className="grid gap-3 sm:grid-cols-2"><Stat label="Refunds paid" value={fmtInt(q.data.totals.count)} /><Stat label="Total refunded" value={inr(q.data.totals.refunded)} tone="success" /></div>}
      <Body loading={q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={rows.length === 0} emptyTitle="No refunds found" emptyText="No refund has been paid for these filters.">
        <div className="overflow-x-auto"><table className={`${TABLE} min-w-[68rem]`}>
          <thead className={HEAD}><tr><th className={TH}>Voucher</th><th className={TH}>Paid on</th><th className={TH}>Student</th><th className={TH}>Class</th><th className={TH}>Mode</th><th className={`${TH} text-right`}>Deducted</th><th className={`${TH} text-right`}>Refunded</th><th className={TH}>Approved by</th><th className={`${TH} no-print`}><span className="sr-only">Open</span></th></tr></thead>
          <tbody className="divide-y divide-border">{rows.map((r) => (
            <tr key={r.id}>
              <td className={`${TD} font-medium`}>{r.voucher_no}<p className="text-support font-normal text-text-secondary">{r.request_no}</p></td>
              <td className={TD}>{day(r.paid_date)}</td>
              <td className={TD}>{r.student_name}<p className="text-support text-text-secondary">{r.enrollment_no}{r.admission_year ? ` · admitted ${r.admission_year}` : ''}</p></td>
              <td className={TD}>{[r.standard_name, r.division_name].filter(Boolean).join(' / ') || '-'}</td>
              <td className={TD}>{r.payment_mode}</td>
              <td className={`${TD} text-right`}>{r.deduction_total > 0 ? inr(r.deduction_total) : '-'}</td>
              <td className={`${TD} text-right font-semibold`}>{inr(r.final_refund_amount)}</td>
              <td className={TD}>{r.accounts_head_name || '-'}<p className="text-support text-text-secondary">{r.principal_name || '-'}</p></td>
              <td className={`${TD} no-print text-right`}>
                <div className="inline-flex gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setVoucher(r.id)}><FileText className="size-3.5" />Voucher</Button>
                  {r.document_url && <a className="inline-flex h-8 items-center gap-1 rounded-control px-2 text-sm font-medium text-primary hover:bg-primary-soft" href={r.document_url} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-3.5" />Document</a>}
                </div>
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      </Body>
      <VoucherDialog id={voucher} onClose={() => setVoucher(null)} />
    </div>
  );
}

// ───────────────────────────── Pending approvals (menu 513) ─────────────────────────────

export function PendingScreen() {
  const { ready } = useLive();
  const [kind, setKind] = React.useState(ALL);
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [applied, setApplied] = React.useState<Record<string, string>>({});
  const q = useQuery({ queryKey: ['live', 'deposit-report', 'pending', applied], queryFn: () => fetchPending(applied), enabled: ready });
  const rows = q.data?.data ?? [];
  const run = (e: React.FormEvent) => { e.preventDefault(); setApplied({ approval_status: kind === ALL ? '' : kind, from_date: from, to_date: to }); };
  return (
    <div className="space-y-4">
      <p className={NOTE}>Requests that are still moving: waiting for the Accounts Head or Principal, or approved and waiting for the cashier. The oldest wait comes first.</p>
      <Card className="no-print p-4">
        <form onSubmit={run} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Stage">{(a) => <Select {...a} value={kind} onValueChange={setKind} options={[{ value: ALL, label: 'All stages' }, { value: 'pending', label: 'Waiting for approval' }, { value: 'approved', label: 'Approved, waiting for payment' }]} />}</Field>
          <DateRange from={from} to={to} setFrom={setFrom} setTo={setTo} />
          <div className="flex items-end gap-2"><Button type="submit"><Search className="size-3.5" />Show report</Button><PrintButton /></div>
        </form>
      </Card>
      {q.data && <div className="grid gap-3 sm:grid-cols-2"><Stat label="Open requests" value={fmtInt(q.data.totals.count)} /><Stat label="Amount waiting" value={inr(q.data.totals.amount)} /></div>}
      <Body loading={q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={rows.length === 0} emptyTitle="Nothing pending" emptyText="No refund request is waiting at any stage.">
        <div className="overflow-x-auto"><table className={`${TABLE} min-w-[44rem]`}>
          <thead className={HEAD}><tr><th className={TH}>Request</th><th className={TH}>Student</th><th className={TH}>Stage</th><th className={TH}>Requested</th><th className={`${TH} text-right`}>Waiting</th><th className={`${TH} text-right`}>Amount</th></tr></thead>
          <tbody className="divide-y divide-border">{rows.map((r) => (
            <tr key={r.id}><td className={`${TD} font-medium`}>{r.request_no}</td><td className={TD}>{r.student_name}<p className="text-support text-text-secondary">{r.enrollment_no}</p></td><td className={TD}><StatusPill id={r.status} /></td>
              <td className={TD}>{day(r.requested_date)}</td><td className={`${TD} text-right`}>{r.days_pending} {r.days_pending === 1 ? 'day' : 'days'}</td><td className={`${TD} text-right font-semibold`}>{inr(r.final_refund_amount)}</td></tr>
          ))}</tbody>
        </table></div>
      </Body>
    </div>
  );
}

// ───────────────────────────── Unclaimed deposits (menu 514) ─────────────────────────────

export function UnclaimedScreen() {
  const { ready } = useLive();
  const gc = useGradeClass();
  const [year, setYear] = React.useState('');
  const [leftOnly, setLeftOnly] = React.useState(false);
  const [applied, setApplied] = React.useState<Record<string, string> | null>(null);
  const [text, setText] = React.useState('');
  const [page, setPage] = React.useState(0);
  const [size, setSize] = React.useState(25);
  const [stmt, setStmt] = React.useState<string | null>(null);
  const q = useQuery({ queryKey: ['live', 'deposit-report', 'unclaimed', applied], queryFn: () => fetchUnclaimed(applied ?? {}), enabled: ready && !!applied });
  const all = q.data?.data ?? [];
  const needle = text.trim().toLowerCase();
  const rows = needle ? all.filter((r) => r.student_name.toLowerCase().includes(needle) || (r.enrollment_no ?? '').toLowerCase().includes(needle)) : all;
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const shown = rows.slice(page * size, page * size + size);
  React.useEffect(() => { setPage(0); }, [text, size, applied]);
  const run = (e: React.FormEvent) => { e.preventDefault(); setApplied({ ...gc.params, admission_year: year.trim(), left_only: leftOnly ? '1' : '' }); };

  return (
    <div className="space-y-4">
      <p className={NOTE}>Students whose deposit has not been fully refunded. Tick the box to keep only students whose enrolment has ended. Imported (pre-ERP) records carry no class, so a class filter or the left-only option leaves them out.</p>
      <Card className="no-print p-4">
        <form onSubmit={run} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {gc.picker}
          <Field label="Admission year">{(a) => <Input {...a} inputMode="numeric" maxLength={4} value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, ''))} />}</Field>
          <label className="flex items-center gap-2 pb-2.5 text-sm lg:self-end"><Checkbox checked={leftOnly} onCheckedChange={(v) => setLeftOnly(v === true)} />Only students who have left</label>
          <div className="flex items-end gap-2"><Button type="submit"><Search className="size-3.5" />Show report</Button></div>
        </form>
      </Card>
      {!applied ? <Card><EmptyState title="Choose filters and show the report" description="Leave the filters empty to see every student with a balance." /></Card> : (
        <>
          {q.data && <div className="grid gap-3 sm:grid-cols-2"><Stat label="Students with a balance" value={fmtInt(q.data.totals.count)} /><Stat label="Deposit still held" value={inr(q.data.totals.balance)} tone="success" /></div>}
          <div className="no-print flex flex-wrap items-center justify-between gap-3">
            <div className="w-72"><Input aria-label="Search by name or enrolment number" placeholder="Search name or enrolment no." leading={<Search />} value={text} onChange={(e) => setText(e.target.value)} /></div>
            <PrintButton />
          </div>
          <Body loading={q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={rows.length === 0} emptyTitle="No unclaimed deposits" emptyText="No student matches these filters with a balance left.">
            <div className="overflow-x-auto"><table className={`${TABLE} min-w-[60rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Student</th><th className={TH}>Class</th><th className={TH}>Mobile</th><th className={TH}>Left on</th><th className={`${TH} text-right`}>Collected</th><th className={`${TH} text-right`}>Settled</th><th className={`${TH} text-right`}>Balance</th><th className={`${TH} no-print`}><span className="sr-only">Statement</span></th></tr></thead>
              <tbody className="divide-y divide-border">{shown.map((r) => (
                <tr key={r.student_key}>
                  <td className={`${TD} font-medium`}>{r.student_name}<p className="text-support font-normal text-text-secondary">{r.enrollment_no}{r.is_legacy ? ' · Imported record' : ''}</p></td>
                  <td className={TD}>{[r.standard_name, r.division_name].filter(Boolean).join(' / ') || '-'}</td><td className={TD}>{r.mobile || '-'}</td><td className={TD}>{r.left_on ? day(r.left_on) : 'Still enrolled'}</td>
                  <td className={`${TD} text-right`}>{inr(r.collected)}</td><td className={`${TD} text-right`}>{r.returned > 0 ? inr(r.returned) : '-'}</td><td className={`${TD} text-right font-semibold`}>{inr(r.balance)}</td>
                  <td className={`${TD} no-print text-right`}><Button size="sm" variant="ghost" onClick={() => setStmt(r.student_key)}><FileText className="size-3.5" />Statement</Button></td>
                </tr>
              ))}</tbody>
            </table></div>
            <div className="no-print border-t border-border"><Pagination page={page} pageCount={pages} pageSize={size} total={rows.length} onPageChange={setPage} onPageSizeChange={setSize} sizes={[25, 50, 100]} /></div>
          </Body>
        </>
      )}
      <StatementDialog student={stmt} onClose={() => setStmt(null)} />
    </div>
  );
}

// ───────────────────────────── Deductions made (menu 515) ─────────────────────────────

export function DeductionsScreen() {
  const { ready } = useLive();
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [applied, setApplied] = React.useState<Record<string, string>>({});
  const q = useQuery({ queryKey: ['live', 'deposit-report', 'deductions', applied], queryFn: () => fetchDeductions(applied), enabled: ready });
  const rows = q.data?.data ?? [];
  const run = (e: React.FormEvent) => { e.preventDefault(); setApplied({ from_date: from, to_date: to }); };
  return (
    <div className="space-y-4">
      <p className={NOTE}>What the institute has kept from deposits through deductions, on refunds that have been paid.</p>
      <Card className="no-print p-4">
        <form onSubmit={run} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <DateRange from={from} to={to} setFrom={setFrom} setTo={setTo} />
          <div className="flex items-end gap-2"><Button type="submit"><Search className="size-3.5" />Show report</Button><PrintButton /></div>
        </form>
      </Card>
      {q.data && q.data.totals.count > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Total deducted" value={inr(q.data.totals.amount)} tone="success" />
          {q.data.by_title.slice(0, 3).map((b) => <Stat key={b.title} label={b.title} value={inr(b.amount)} />)}
        </div>
      )}
      <Body loading={q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={rows.length === 0} emptyTitle="No deductions" emptyText="No paid refund has a deduction for these dates.">
        <div className="overflow-x-auto"><table className={`${TABLE} min-w-[44rem]`}>
          <thead className={HEAD}><tr><th className={TH}>Paid on</th><th className={TH}>Voucher</th><th className={TH}>Student</th><th className={TH}>Deduction</th><th className={`${TH} text-right`}>Amount</th></tr></thead>
          <tbody className="divide-y divide-border">{rows.map((r, i) => (
            <tr key={i}><td className={TD}>{day(r.paid_date)}</td><td className={TD}>{r.voucher_no}</td><td className={TD}>{r.student_name}<p className="text-support text-text-secondary">{r.enrollment_no}</p></td>
              <td className={TD}>{r.title}{r.remarks && <p className="text-support text-text-secondary">{r.remarks}</p>}</td><td className={`${TD} text-right font-semibold`}>{inr(r.amount)}</td></tr>
          ))}</tbody>
        </table></div>
      </Body>
    </div>
  );
}
