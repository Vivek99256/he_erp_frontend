'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, FileText, Plus, Search, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { FileUpload } from '@/components/ui/file-upload';
import { Input, Textarea } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import {
  createRefundRequest, fetchDepositAccount, fetchDepositLookups, searchDepositStudents, type DepositAccount, type DepositStudent,
} from '@/services/deposit-refund';
import { toast } from '@/stores/toast-store';
import { HEAD, inr, day, Loading, RequestDetailDialog, Stat, StatementDialog, StatusPill, TABLE, TD, TH, Pair, useGradeClass } from './common';

const MAX_BYTES = 4 * 1024 * 1024;
const readBase64 = (file: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
  r.onerror = () => reject(new Error('The file could not be read'));
  r.readAsDataURL(file);
});

export function DepositSearchScreen() {
  const { ready } = useLive();
  const gc = useGradeClass();
  const [enrol, setEnrol] = React.useState('');
  const [year, setYear] = React.useState('');
  const [applied, setApplied] = React.useState<Record<string, string> | null>(null);
  const [picked, setPicked] = React.useState<string | null>(null);

  const res = useQuery({ queryKey: ['live', 'deposit-students', applied], queryFn: () => searchDepositStudents(applied ?? {}), enabled: ready && !!applied });
  const search = (e: React.FormEvent) => {
    e.preventDefault();
    setApplied({ ...gc.params, enrollment_no: enrol.trim(), admission_year: year.trim() });
  };

  if (picked) return <AccountPanel student={picked} onBack={() => setPicked(null)} />;
  const rows = res.data?.data ?? [];

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Find a student who paid a security deposit, check the deposit account and raise a refund request for approval.</p>
      <Card className="p-4">
        {gc.error ? <ErrorState description={gc.error.message} /> : (
          <form onSubmit={search} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {gc.picker}
            <Field label="Enrolment no.">{(a) => <Input {...a} value={enrol} onChange={(e) => setEnrol(e.target.value)} />}</Field>
            <Field label="Admission year">{(a) => <Input {...a} inputMode="numeric" maxLength={4} placeholder="2024" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, ''))} />}</Field>
            <div className="flex items-end"><Button type="submit" disabled={gc.loading}><Search className="size-3.5" />Search</Button></div>
          </form>
        )}
      </Card>
      {!applied ? <Card><EmptyState title="Search for a student" description="Choose a semester, or type an enrolment number or admission year." /></Card> : (
        <Card className="overflow-hidden">
          {res.isLoading ? <Loading /> : res.error ? <ErrorState description={(res.error as Error).message} onRetry={() => res.refetch()} /> : rows.length === 0 ? (
            <EmptyState title="No student found" description="No student matching these filters has a deposit on record. Check the search panel." />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className={`${TABLE} min-w-[46rem]`}>
                  <thead className={HEAD}><tr><th className={TH}>Student</th><th className={TH}>Enrolment no.</th><th className={TH}>Class</th><th className={`${TH} text-right`}>Deposit paid</th><th className={TH}><span className="sr-only">Action</span></th></tr></thead>
                  <tbody className="divide-y divide-border">
                    {rows.map((s: DepositStudent) => (
                      <tr key={s.id}>
                        <td className={`${TD} font-medium`}>{s.student_name}{s.is_legacy && <span className="ml-2 text-support font-normal text-text-secondary">Imported record</span>}</td>
                        <td className={TD}>{s.enrollment_no}</td>
                        <td className={TD}>{[s.standard_name, s.division_name].filter(Boolean).join(' / ') || '-'}</td>
                        <td className={`${TD} text-right`}>{inr(s.deposit)}</td>
                        <td className={`${TD} text-right`}><Button size="sm" variant="outline" onClick={() => setPicked(s.id)}>Deposit account</Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {res.data?.truncated && <p className="border-t border-border px-4 py-2 text-support text-text-secondary">Showing the first 500 students. Narrow the search to see others.</p>}
            </>
          )}
        </Card>
      )}
    </div>
  );
}

// ───────────────────────────── Deposit account ─────────────────────────────

function AccountPanel({ student, onBack }: { student: string; onBack: () => void }) {
  const q = useQuery({ queryKey: ['live', 'deposit-account', student], queryFn: () => fetchDepositAccount(student, true) });
  const [form, setForm] = React.useState(false);
  const [statement, setStatement] = React.useState(false);
  const [detail, setDetail] = React.useState<number | null>(null);
  const a = q.data;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={onBack}><ArrowLeft className="size-3.5" />Back to search</Button>
        {a && <div className="flex gap-2">
          <Button variant="outline" onClick={() => setStatement(true)}><FileText className="size-3.5" />Statement</Button>
          <Button onClick={() => setForm(true)} disabled={a.has_active_request || a.ledger.balance <= 0}><Plus className="size-3.5" />Request refund</Button>
        </div>}
      </div>
      {q.isLoading ? <Card><Loading /></Card> : q.error ? <Card><ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></Card> : a && (
        <>
          <Card className="p-4">
            <h2 className="text-section text-navy">{a.student.name}</h2>
            <dl className="mt-3 grid gap-4 sm:grid-cols-4">
              <Pair label="Enrolment no.">{a.student.enrollment_no}</Pair>
              <Pair label="Class">{a.student.stddiv}</Pair>
              <Pair label="Father">{a.student.father_name}</Pair>
              <Pair label="Mobile">{a.student.mobile}</Pair>
            </dl>
          </Card>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Deposit collected" value={inr(a.ledger.collected)} />
            <Stat label="Refunded" value={inr(a.ledger.refunded)} hint={a.ledger.deducted > 0 ? `${inr(a.ledger.deducted)} kept as deductions` : undefined} />
            <Stat label="Balance to refund" value={inr(a.ledger.balance)} tone={a.ledger.balance > 0 ? 'success' : undefined} />
            <Stat label="Unpaid fees" value={inr(a.unpaid_fees ?? 0)} tone={(a.unpaid_fees ?? 0) > 0 ? 'danger' : undefined} hint="Fees still due, to consider as a deduction" />
          </div>
          {a.has_active_request && <Alert variant="warning" title="A refund request is already in progress">Wait for it to be paid or cancel it in My Deposit Refund Requests before raising another.</Alert>}
          {!a.has_active_request && a.ledger.balance <= 0 && <Alert variant="info" title="No balance left">The whole deposit has already been refunded or kept as deductions.</Alert>}
          <Card className="overflow-hidden">
            <h3 className="border-b border-border px-4 py-3 text-sm font-semibold text-navy">Deposit received</h3>
            {a.legacy ? (
              <dl className="grid gap-4 p-4 sm:grid-cols-4">
                <Pair label="Receipt">{a.legacy.receipt_no}</Pair><Pair label="Received">{day(a.legacy.received_date)}</Pair>
                <Pair label="Mode">{a.legacy.payment_mode}{a.legacy.cheque_no ? ` · ${a.legacy.cheque_no}` : ''}</Pair><Pair label="Bank">{[a.legacy.bank_name, a.legacy.bank_branch].filter(Boolean).join(', ')}</Pair>
              </dl>
            ) : (
              <table className={TABLE}><thead className={HEAD}><tr><th className={TH}>Receipt</th><th className={TH}>Date</th><th className={`${TH} text-right`}>Deposit</th></tr></thead>
                <tbody className="divide-y divide-border">{(a.receipts ?? []).map((r) => <tr key={r.receipt_no}><td className={TD}>{r.receipt_no}</td><td className={TD}>{day(r.receiptdate)}</td><td className={`${TD} text-right`}>{inr(r.deposit)}</td></tr>)}</tbody></table>
            )}
          </Card>
          <Card className="overflow-hidden">
            <h3 className="border-b border-border px-4 py-3 text-sm font-semibold text-navy">Refund history</h3>
            {a.history.length === 0 ? <p className="p-4 text-sm text-text-secondary">No refund has been requested for this student.</p> : (
              <div className="overflow-x-auto"><table className={`${TABLE} min-w-[40rem]`}>
                <thead className={HEAD}><tr><th className={TH}>Request</th><th className={TH}>Requested</th><th className={TH}>Status</th><th className={`${TH} text-right`}>Refund</th><th className={TH}><span className="sr-only">Open</span></th></tr></thead>
                <tbody className="divide-y divide-border">{a.history.map((h) => (
                  <tr key={h.id}><td className={`${TD} font-medium`}>{h.request_no}</td><td className={TD}>{day(h.requested_date)}</td><td className={TD}><StatusPill id={h.status} /></td>
                    <td className={`${TD} text-right`}>{inr(h.final_refund_amount)}</td><td className={`${TD} text-right`}><Button size="sm" variant="ghost" onClick={() => setDetail(h.id)}>Details</Button></td></tr>
                ))}</tbody></table></div>
            )}
          </Card>
          <RefundForm open={form} account={a} onClose={() => setForm(false)} onSaved={() => { setForm(false); q.refetch(); }} />
          <StatementDialog student={statement ? student : null} onClose={() => setStatement(false)} />
          <RequestDetailDialog id={detail} onClose={() => setDetail(null)} />
        </>
      )}
    </div>
  );
}

// ───────────────────────────── Refund request form ─────────────────────────────

interface Ded { title: string; amount: string; remarks: string }
const MODES = ['Cash', 'Cheque', 'Bank Transfer'];

function RefundForm({ open, account, onClose, onSaved }: { open: boolean; account: DepositAccount; onClose: () => void; onSaved: () => void }) {
  const qc = useQueryClient();
  const { ready } = useLive();
  const lk = useQuery({ queryKey: ['live', 'deposit-lookups'], queryFn: fetchDepositLookups, enabled: ready && open });
  const [f, setF] = React.useState({ reason: '', receiver_name: '', receiver_relation: '', payment_mode: '', cheque_no: '', cheque_date: '', bank_name: '', bank_branch: '', bank_account_number: '', ifsc_code: '', clerk_remarks: '' });
  const [deds, setDeds] = React.useState<Ded[]>([]);
  const [files, setFiles] = React.useState<File[]>([]);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => {
    if (!open) return;
    setF({ reason: '', receiver_name: '', receiver_relation: '', payment_mode: '', cheque_no: '', cheque_date: '', bank_name: '', bank_branch: '', bank_account_number: '', ifsc_code: '', clerk_remarks: '' });
    setDeds([]); setFiles([]); setErrors({}); setSaving(false);
  }, [open]);

  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const bal = account.ledger.balance;
  const dedTotal = deds.reduce((s, d) => s + (Number(d.amount) || 0), 0);
  const finalAmt = bal - dedTotal;
  const banks = Array.from(new Set((lk.data?.banks ?? []).map((b) => b.trim()))).sort((a, b) => a.localeCompare(b));
  const mode = f.payment_mode;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (!f.reason.trim()) err.reason = 'Enter the reason for the refund.';
    if (!f.receiver_name.trim()) err.receiver_name = 'Enter who will receive the refund.';
    if (!mode) err.payment_mode = 'Choose how the refund will be paid.';
    if (mode === 'Cheque') { if (!f.cheque_no.trim()) err.cheque_no = 'Enter the cheque number.'; if (!f.cheque_date) err.cheque_date = 'Choose the cheque date.'; }
    if (mode === 'Bank Transfer') {
      if (!f.bank_account_number.trim()) err.bank_account_number = 'Enter the account number.';
      if (!/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/.test(f.ifsc_code.trim())) err.ifsc_code = 'Enter a valid IFSC code, for example SBIN0001234.';
    }
    if (deds.some((d) => (d.title.trim() === '') !== ((Number(d.amount) || 0) <= 0))) err.deductions = 'Each deduction needs a title and an amount above zero.';
    if (finalAmt <= 0) err.deductions = 'The deductions are as large as the balance. Nothing would be left to refund.';
    if (files[0] && files[0].size > MAX_BYTES) err.document = 'The document must be 4 MB or smaller.';
    setErrors(err);
    if (Object.keys(err).length) return;

    setSaving(true);
    try {
      const document = files[0] ? { name: files[0].name, content: await readBase64(files[0]) } : undefined;
      const res = await createRefundRequest({
        student_id: account.student.student_id, reason: f.reason.trim(), receiver_name: f.receiver_name.trim(), receiver_relation: f.receiver_relation.trim() || undefined,
        payment_mode: mode, cheque_no: f.cheque_no.trim() || undefined, cheque_date: f.cheque_date || undefined, bank_name: f.bank_name || undefined, bank_branch: f.bank_branch.trim() || undefined,
        bank_account_number: f.bank_account_number.trim() || undefined, ifsc_code: f.ifsc_code.trim() || undefined, clerk_remarks: f.clerk_remarks.trim() || undefined,
        deductions: deds.filter((d) => d.title.trim() && Number(d.amount) > 0).map((d) => ({ title: d.title.trim(), amount: Number(d.amount), remarks: d.remarks.trim() || undefined })), document,
      });
      toast.success('Request submitted', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'deposit-requests'] });
      qc.invalidateQueries({ queryKey: ['live', 'deposit-account'] });
      onSaved();
    } catch (x) {
      if (x instanceof LiveError && x.fields) setErrors(Object.fromEntries(Object.entries(x.fields).map(([k, v]) => [k, v[0]])));
      toast.error('Could not submit', (x as Error).message);
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title="Request deposit refund" description={`${account.student.name} · balance ${inr(bal)}`}>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Reason for refund" required error={errors.reason} className="sm:col-span-2">{(a) => <Input {...a} placeholder="For example, Transfer Certificate issued" maxLength={2000} value={f.reason} onChange={(e) => set('reason')(e.target.value)} />}</Field>
            <Field label="Refund received by" required error={errors.receiver_name}>{(a) => <Input {...a} maxLength={150} value={f.receiver_name} onChange={(e) => set('receiver_name')(e.target.value)} />}</Field>
            <Field label="Relation to student">{(a) => <Input {...a} placeholder="For example, Father" maxLength={100} value={f.receiver_relation} onChange={(e) => set('receiver_relation')(e.target.value)} />}</Field>
            <Field label="Payment mode" required error={errors.payment_mode}>{(a) => <Select {...a} value={mode || undefined} placeholder="Choose" onValueChange={set('payment_mode')} options={MODES.map((m) => ({ value: m, label: m }))} />}</Field>
          </div>
          {mode === 'Cheque' && (
            <div className="grid gap-3 rounded-control border border-border bg-background/60 p-3 sm:grid-cols-2">
              <Field label="Cheque no." required error={errors.cheque_no}>{(a) => <Input {...a} maxLength={50} value={f.cheque_no} onChange={(e) => set('cheque_no')(e.target.value)} />}</Field>
              <Field label="Cheque date" required error={errors.cheque_date}>{(a) => <DatePicker id={a.id} value={f.cheque_date} onValueChange={set('cheque_date')} />}</Field>
              <Field label="Bank">{(a) => <Select {...a} value={f.bank_name || undefined} placeholder="Choose" onValueChange={set('bank_name')} options={banks.map((b) => ({ value: b, label: b }))} />}</Field>
              <Field label="Branch">{(a) => <Input {...a} maxLength={150} value={f.bank_branch} onChange={(e) => set('bank_branch')(e.target.value)} />}</Field>
            </div>
          )}
          {mode === 'Bank Transfer' && (
            <div className="grid gap-3 rounded-control border border-border bg-background/60 p-3 sm:grid-cols-2">
              <Field label="Bank">{(a) => <Select {...a} value={f.bank_name || undefined} placeholder="Choose" onValueChange={set('bank_name')} options={banks.map((b) => ({ value: b, label: b }))} />}</Field>
              <Field label="Branch">{(a) => <Input {...a} maxLength={150} value={f.bank_branch} onChange={(e) => set('bank_branch')(e.target.value)} />}</Field>
              <Field label="Account number" required error={errors.bank_account_number}>{(a) => <Input {...a} inputMode="numeric" maxLength={50} value={f.bank_account_number} onChange={(e) => set('bank_account_number')(e.target.value)} />}</Field>
              <Field label="IFSC code" required error={errors.ifsc_code}>{(a) => <Input {...a} maxLength={11} value={f.ifsc_code} onChange={(e) => set('ifsc_code')(e.target.value.toUpperCase())} />}</Field>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-navy">Deductions</h3>
              <Button type="button" size="sm" variant="outline" onClick={() => setDeds((d) => [...d, { title: '', amount: '', remarks: '' }])}><Plus className="size-3.5" />Add deduction</Button>
            </div>
            {(account.unpaid_fees ?? 0) > 0 && <Alert variant="warning" title={`${inr(account.unpaid_fees)} in fees is still unpaid`}>Add it as a deduction if it should be recovered from the deposit.</Alert>}
            {deds.map((d, i) => (
              <div key={i} className="grid items-end gap-2 sm:grid-cols-[1.4fr_0.8fr_1.2fr_auto]">
                <Field label={i === 0 ? 'Title' : undefined}>{(a) => <Input {...a} aria-label="Deduction title" placeholder="For example, Library fine" maxLength={150} value={d.title} onChange={(e) => setDeds((x) => x.map((r, j) => (j === i ? { ...r, title: e.target.value } : r)))} />}</Field>
                <Field label={i === 0 ? 'Amount (₹)' : undefined}>{(a) => <Input {...a} aria-label="Deduction amount" type="number" min={0} step="0.01" value={d.amount} onChange={(e) => setDeds((x) => x.map((r, j) => (j === i ? { ...r, amount: e.target.value } : r)))} />}</Field>
                <Field label={i === 0 ? 'Remarks' : undefined}>{(a) => <Input {...a} aria-label="Deduction remarks" maxLength={255} value={d.remarks} onChange={(e) => setDeds((x) => x.map((r, j) => (j === i ? { ...r, remarks: e.target.value } : r)))} />}</Field>
                <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove deduction" onClick={() => setDeds((x) => x.filter((_, j) => j !== i))}><Trash2 className="size-3.5 text-danger-fg" /></Button>
              </div>
            ))}
            {errors.deductions && <p role="alert" className="text-support text-danger-fg">{errors.deductions}</p>}
            <div className="grid gap-3 rounded-control border border-border bg-background/60 p-3 sm:grid-cols-3">
              <Stat label="Deposit balance" value={inr(bal)} /><Stat label="Deductions" value={inr(dedTotal)} /><Stat label="Refund amount" value={inr(finalAmt)} tone={finalAmt > 0 ? 'success' : 'danger'} />
            </div>
          </div>

          <Field label="Supporting document" helper="PDF, JPG or PNG, up to 4 MB." error={errors.document}>{(a) => <FileUpload id={a.id} files={files} onFilesChange={setFiles} accept=".pdf,.jpg,.jpeg,.png" maxSizeMB={4} onError={(m) => toast.error('File rejected', m)} />}</Field>
          <Field label="Remarks">{(a) => <Textarea {...a} rows={2} maxLength={2000} value={f.clerk_remarks} onChange={(e) => set('clerk_remarks')(e.target.value)} />}</Field>

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving}>Submit for approval</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
