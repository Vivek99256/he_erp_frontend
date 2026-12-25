'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Receipt, Search, ShieldCheck, UserRound } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/states';
import { fmtDate, fmtMoney, MOCK_NOTICE } from '@/lib/mock/gen';
import { toast } from '@/stores/toast-store';
import type { CustomProps } from '@/features/engine/types';
import {
  BANKS, CASH_LIMIT, CASHIERS, CONCESSION_LIMIT, COUNTER_MODES, FEE_STUDENTS, LATE_FINE_CAP, LATE_FINE_PER_DAY, TODAY, ACADEMIC_YEAR,
  balanceOf, dueStatus, duesFor, lateFine, receiptNo, type CounterMode, type DueRow, type FeeStudent, type ReceiptData, type ReceiptLine,
} from './data';
import { ReceiptDialog } from './receipt-sheet';

const num = (s: string) => (s.trim() === '' || Number.isNaN(Number(s)) ? 0 : Math.max(0, Math.round(Number(s))));

/** Counter for collecting fees. Everything here is a preview of what the user enters: the server recalculates the dues, fine and receipt number when "Collect" is pressed. */
export function FeeCollectionScreen({ label }: CustomProps) {
  const router = useRouter();
  const [query, setQuery] = React.useState('');
  const [student, setStudent] = React.useState<FeeStudent>(FEE_STUDENTS[0]);
  /** Extra amount paid per due row in this session, keyed by student and row. */
  const [extraPaid, setExtraPaid] = React.useState<Record<string, number>>({});
  const [settled, setSettled] = React.useState<Record<string, boolean>>({});
  const [seq, setSeq] = React.useState(842);
  const [receipt, setReceipt] = React.useState<ReceiptData | null>(null);

  const matches = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return FEE_STUDENTS.filter((s) => s.name.toLowerCase().includes(q) || s.enrollment.toLowerCase().includes(q) || s.mobile.includes(q)).slice(0, 6);
  }, [query]);

  const dues = React.useMemo<DueRow[]>(() => duesFor(student).map((d) => ({ ...d, paid: d.paid + (extraPaid[`${student.id}:${d.id}`] ?? 0) })), [student, extraPaid]);
  const totalFee = dues.reduce((a, d) => a + d.amount - d.concession, 0);
  const totalPaid = dues.reduce((a, d) => a + d.paid, 0);
  const totalDue = dues.reduce((a, d) => a + balanceOf(d), 0);

  return (
    <>
      <div className="no-print"><PageHeader title={label} description="Search a student, choose the instalments to collect, record the payment and print the receipt."
        actions={<Button variant="outline" onClick={() => router.push('/finance/fees/receipts')}><Receipt />View receipts</Button>} /></div>

      <Counter
        key={student.id}
        student={student} dues={dues} settled={settled} seq={seq}
        top={<>
          <Card className="p-4 no-print">
            <Field label="Find student" helper="Search by name, enrolment number or guardian mobile.">
              {(a) => <Input {...a} value={query} onChange={(e) => setQuery(e.target.value)} leading={<Search />} placeholder="Type at least one character" autoComplete="off" />}
            </Field>
            {query.trim() !== '' && (
              <ul className="mt-3 divide-y divide-border rounded-control border border-border" aria-label="Matching students">
                {matches.length === 0 && <li className="px-3 py-3 text-sm text-text-secondary">No student matches "{query}".</li>}
                {matches.map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => { setStudent(s); setQuery(''); }} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-primary-soft">
                      <Avatar name={s.name} size="sm" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{s.name}</span><span className="block truncate text-support text-text-secondary">{s.enrollment} - {s.program}, semester {s.semester}</span></span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <StudentSummary student={student} totalFee={totalFee} totalPaid={totalPaid} totalDue={totalDue} />
        </>}
            onCollected={(data, allocation) => {
              setExtraPaid((s) => { const n = { ...s }; for (const [id, amt] of Object.entries(allocation)) n[`${student.id}:${id}`] = (n[`${student.id}:${id}`] ?? 0) + amt; return n; });
              setSettled((s) => { const n = { ...s }; for (const id of Object.keys(allocation)) n[`${student.id}:${id}`] = true; return n; });
              setSeq((n) => n + 1); setReceipt(data);
              toast.success('Receipt generated', `${data.no} for ${fmtMoney(data.total)}`);
            }}
      />

      <ReceiptDialog receipt={receipt} onClose={() => setReceipt(null)} />
      <p className="mt-3 text-support text-subtle no-print">{MOCK_NOTICE}</p>
    </>
  );
}

function StudentSummary({ student, totalFee, totalPaid, totalDue }: { student: FeeStudent; totalFee: number; totalPaid: number; totalDue: number }) {
  return (
    <Card className="p-5 no-print">
      <div className="flex flex-wrap items-start gap-4">
        <Avatar name={student.name} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><h2 className="text-card-title text-navy">{student.name}</h2><StatusBadge status={totalDue === 0 ? 'Paid' : 'Due'} /></div>
          <p className="text-sm text-text-secondary">{student.enrollment} - {student.program}, semester {student.semester}, division {student.division}</p>
          <p className="text-support text-text-secondary">Guardian: {student.guardian} - {student.mobile} - {student.category}, {student.quota}</p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-border pt-4">
        <div><dt className="text-support text-text-secondary">Net fee {ACADEMIC_YEAR}</dt><dd className="tabular text-lg font-bold text-navy">{fmtMoney(totalFee)}</dd></div>
        <div><dt className="text-support text-text-secondary">Paid</dt><dd className="tabular text-lg font-bold text-success-fg">{fmtMoney(totalPaid)}</dd></div>
        <div><dt className="text-support text-text-secondary">Outstanding</dt><dd className={`tabular text-lg font-bold ${totalDue > 0 ? 'text-danger-fg' : 'text-navy'}`}>{fmtMoney(totalDue)}</dd></div>
      </dl>
    </Card>
  );
}

/** Dues table plus the payment panel for one student. Remounted per student so the form starts clean. */
function Counter({ student, dues, settled, seq, top, onCollected }: { top: React.ReactNode; student: FeeStudent; dues: DueRow[]; settled: Record<string, boolean>; seq: number; onCollected: (r: ReceiptData, allocation: Record<string, number>) => void }) {
  const [picked, setPicked] = React.useState<string[]>([]);
  const [mode, setMode] = React.useState<CounterMode>('Cash');
  const [refNo, setRefNo] = React.useState('');
  const [chequeDate, setChequeDate] = React.useState<string | undefined>(undefined);
  const [bank, setBank] = React.useState('');
  const [receivedInput, setReceivedInput] = React.useState<string | null>(null);
  const [concession, setConcession] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [remarks, setRemarks] = React.useState('');
  const [showErrors, setShowErrors] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const fineOf = React.useCallback((d: DueRow) => (settled[`${student.id}:${d.id}`] ? 0 : lateFine(d.dueDate, balanceOf(d))), [settled, student.id]);
  const payable = dues.filter((d) => balanceOf(d) > 0);
  const chosen = payable.filter((d) => picked.includes(d.id));
  const subtotal = chosen.reduce((a, d) => a + balanceOf(d), 0);
  const fine = chosen.reduce((a, d) => a + fineOf(d), 0);
  const gross = subtotal + fine;
  const concessionAmt = num(concession);
  const net = Math.max(0, gross - concessionAmt);
  React.useEffect(() => { setReceivedInput(null); }, [net]);
  const received = receivedInput === null ? net : num(receivedInput);
  const allSelected = payable.length > 0 && chosen.length === payable.length;

  const problems: string[] = [];
  if (chosen.length === 0) problems.push('Select at least one instalment to collect.');
  if (concessionAmt > gross) problems.push('Concession cannot exceed the amount payable.');
  if (concessionAmt > CONCESSION_LIMIT) problems.push(`Concessions above ${fmtMoney(CONCESSION_LIMIT)} need approval. Raise a request in Concessions.`);
  if (concessionAmt > 0 && reason.trim() === '') problems.push('Give a reason for the concession.');
  if (chosen.length > 0 && (received <= 0 || received > net)) problems.push(`Amount received must be between ${fmtMoney(1)} and ${fmtMoney(net)}.`);
  if (mode === 'Cash' && received > CASH_LIMIT) problems.push(`Cash receipts are limited to ${fmtMoney(CASH_LIMIT)}. Use cheque, DD or UPI.`);
  if ((mode === 'Cheque' || mode === 'DD') && !/^\d{6}$/.test(refNo)) problems.push(`Enter the 6-digit ${mode === 'DD' ? 'DD' : 'cheque'} number.`);
  if ((mode === 'Cheque' || mode === 'DD') && !chequeDate) problems.push('Pick the instrument date.');
  if ((mode === 'Cheque' || mode === 'DD') && !bank) problems.push('Choose the drawee bank.');
  if (mode === 'UPI' && !/^\d{12}$/.test(refNo)) problems.push('Enter the 12-digit UPI reference (UTR).');
  if (mode === 'POS' && refNo.trim().length < 4) problems.push('Enter the POS approval code.');

  const toggle = (id: string, on: boolean) => setPicked((p) => (on ? [...p, id] : p.filter((x) => x !== id)));
  const refLabel = mode === 'UPI' ? 'UPI reference (UTR)' : mode === 'POS' ? 'POS approval code' : mode === 'DD' ? 'DD number' : 'Cheque number';
  const errorFor = (cond: boolean, text: string) => (showErrors && cond ? text : undefined);

  const collect = () => {
    setShowErrors(true);
    if (problems.length > 0) { toast.error('Cannot collect yet', problems[0]); return; }
    setBusy(true);
    // The real flow posts the selection to the server, which re-prices the dues and returns the receipt.
    window.setTimeout(() => {
      let pool = received + concessionAmt;
      const lines: ReceiptLine[] = []; const allocation: Record<string, number> = {}; let fineTaken = 0;
      for (const d of [...chosen].sort((a, b) => a.dueDate.localeCompare(b.dueDate))) {
        const owed = balanceOf(d) + fineOf(d);
        const take = Math.min(owed, pool); pool -= take;
        const fineShare = Math.min(fineOf(d), take); fineTaken += fineShare;
        const principal = take - fineShare;
        if (principal > 0) { lines.push({ head: d.head, instalment: d.instalment, amount: principal }); }
        allocation[d.id] = principal;
      }
      const remainingAfter = dues.reduce((a, d) => a + balanceOf(d), 0) - Object.values(allocation).reduce((a, b) => a + b, 0);
      const data: ReceiptData = {
        no: receiptNo(seq), date: TODAY, academicYear: ACADEMIC_YEAR,
        student: { name: student.name, enrollment: student.enrollment, program: student.program, semester: student.semester, division: student.division },
        lines, fine: fineTaken, concession: concessionAmt, concessionReason: reason.trim() || undefined, total: received,
        mode, reference: refNo.trim() || undefined, bank: bank || undefined, collectedBy: CASHIERS[0], remarks: remarks.trim() || undefined, status: 'Paid', balanceAfter: remainingAfter,
      };
      setBusy(false); setShowErrors(false); setPicked([]); setConcession(''); setReason(''); setRemarks(''); setRefNo(''); setBank(''); setChequeDate(undefined);
      onCollected(data, allocation);
    }, 700);
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-4">
        {top}
      <Card className="no-print">
        <CardHeader><div><CardTitle>Fee dues</CardTitle><CardDescription>Tick the instalments to collect. Late fine is {fmtMoney(LATE_FINE_PER_DAY)} per day after the due date, capped at {fmtMoney(LATE_FINE_CAP)}.</CardDescription></div></CardHeader>
        <CardContent>
          {dues.length === 0 ? <EmptyState title="No dues generated" description="Assign a fee structure to this student first." /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[47.5rem] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-support text-text-secondary">
                    <th className="w-10 px-2 py-2"><Checkbox aria-label="Select all payable instalments" checked={allSelected ? true : chosen.length > 0 ? 'indeterminate' : false} onCheckedChange={(v) => setPicked(v === true ? payable.map((d) => d.id) : [])} disabled={payable.length === 0} /></th>
                    <th className="px-2 py-2 font-medium">Fee head</th><th className="px-2 py-2 font-medium">Instalment</th><th className="px-2 py-2 font-medium">Due date</th>
                    <th className="px-2 py-2 text-right font-medium">Fee</th><th className="px-2 py-2 text-right font-medium">Concession</th><th className="px-2 py-2 text-right font-medium">Paid</th>
                    <th className="px-2 py-2 text-right font-medium">Balance</th><th className="px-2 py-2 text-right font-medium">Late fine</th><th className="px-2 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {dues.map((d) => {
                    const bal = balanceOf(d); const fn = fineOf(d); const on = picked.includes(d.id);
                    return (
                      <tr key={d.id} className={`border-b border-border ${on ? 'bg-primary-soft/50' : ''}`}>
                        <td className="px-2 py-2"><Checkbox aria-label={`Select ${d.head} ${d.instalment}`} checked={on} disabled={bal === 0} onCheckedChange={(v) => toggle(d.id, v === true)} /></td>
                        <td className="px-2 py-2 font-medium">{d.head}</td><td className="px-2 py-2">{d.instalment}</td><td className="px-2 py-2 tabular text-subtle">{fmtDate(d.dueDate)}</td>
                        <td className="px-2 py-2 text-right tabular">{fmtMoney(d.amount)}</td><td className="px-2 py-2 text-right tabular">{d.concession ? fmtMoney(d.concession) : '-'}</td><td className="px-2 py-2 text-right tabular">{fmtMoney(d.paid)}</td>
                        <td className="px-2 py-2 text-right font-semibold tabular">{fmtMoney(bal)}</td><td className={`px-2 py-2 text-right tabular ${fn > 0 ? 'text-danger-fg' : ''}`}>{fn > 0 ? fmtMoney(fn) : '-'}</td>
                        <td className="px-2 py-2"><StatusBadge status={dueStatus(d)} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
      </div>

      <div className="no-print">
        <Card className="lg:sticky lg:top-4">
          <CardHeader><div><CardTitle>Payment</CardTitle><CardDescription>Collect for {student.name}</CardDescription></div><UserRound className="size-5 text-text-secondary" aria-hidden /></CardHeader>
          <CardContent className="space-y-4">
            <Field label="Payment mode" required>
              {(a) => <Select {...a} value={mode} onValueChange={(v) => { setMode(v as CounterMode); setRefNo(''); setBank(''); setChequeDate(undefined); }} options={COUNTER_MODES.map((m) => ({ value: m, label: m === 'DD' ? 'Demand draft (DD)' : m === 'POS' ? 'POS terminal' : m === 'NACH' ? 'NACH debit' : m }))} />}
            </Field>

            {mode === 'NACH' ? (
              <Alert variant="info">NACH instalments are debited by the bank on the presentation date. Use this mode only to record a debit already confirmed by the bank.</Alert>
            ) : mode !== 'Cash' && (
              <div className="space-y-3">
                <Field label={refLabel} required error={errorFor(mode === 'Cheque' || mode === 'DD' ? !/^\d{6}$/.test(refNo) : mode === 'UPI' ? !/^\d{12}$/.test(refNo) : refNo.trim().length < 4, 'Check this reference')}>
                  {(a) => <Input {...a} value={refNo} inputMode={mode === 'POS' ? 'text' : 'numeric'} maxLength={mode === 'UPI' ? 12 : mode === 'POS' ? 12 : 6} onChange={(e) => setRefNo(mode === 'POS' ? e.target.value : e.target.value.replace(/\D/g, ''))} />}
                </Field>
                {(mode === 'Cheque' || mode === 'DD') && (
                  <>
                    <Field label="Instrument date" required error={errorFor(!chequeDate, 'Pick the date')}>{(a) => <DatePicker {...a} value={chequeDate} onValueChange={setChequeDate} />}</Field>
                    <Field label="Drawee bank" required error={errorFor(!bank, 'Choose the bank')}>{(a) => <Select {...a} value={bank} onValueChange={setBank} options={BANKS.map((b) => ({ value: b, label: b }))} placeholder="Select bank" />}</Field>
                  </>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Field label="Concession (₹)" helper={`Up to ${fmtMoney(CONCESSION_LIMIT)} at the counter.`}>
                {(a) => <Input {...a} inputMode="numeric" value={concession} onChange={(e) => setConcession(e.target.value.replace(/\D/g, ''))} placeholder="0" />}
              </Field>
              <Field label="Amount received (₹)" required error={errorFor(chosen.length > 0 && (received <= 0 || received > net), 'Out of range')}>
                {(a) => <Input {...a} inputMode="numeric" value={receivedInput ?? String(net)} onChange={(e) => setReceivedInput(e.target.value.replace(/\D/g, ''))} />}
              </Field>
            </div>
            {concessionAmt > 0 && <Field label="Concession reason" required error={errorFor(reason.trim() === '', 'Reason is required')}>{(a) => <Input {...a} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example, sibling concession" />}</Field>}
            <Field label="Remarks">{(a) => <Textarea {...a} value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={2} />}</Field>

            <dl className="space-y-1.5 rounded-control bg-background p-3 text-sm">
              <Row label={`Selected instalments (${chosen.length})`} value={fmtMoney(subtotal)} />
              <Row label="Late fine" value={fmtMoney(fine)} />
              <Row label="Concession" value={concessionAmt ? `- ${fmtMoney(concessionAmt)}` : fmtMoney(0)} />
              <div className="flex items-center justify-between border-t border-border pt-1.5 font-semibold text-navy"><dt>Net payable</dt><dd className="tabular text-lg">{fmtMoney(net)}</dd></div>
              {chosen.length > 0 && received < net && <Row label="Balance left after this receipt" value={fmtMoney(net - received)} />}
            </dl>

            {showErrors && problems.length > 0 && <Alert variant="danger" title="Fix before collecting"><ul className="list-disc pl-4">{problems.map((p) => <li key={p}>{p}</li>)}</ul></Alert>}
            <Button className="w-full" size="lg" loading={busy} onClick={collect}><ShieldCheck />Collect {chosen.length > 0 ? fmtMoney(received) : ''}</Button>
            <p className="text-support text-text-secondary">The server re-checks the dues, fine and concession limit before it issues the receipt number.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center justify-between gap-3"><dt className="text-text-secondary">{label}</dt><dd className="tabular">{value}</dd></div>;
}
