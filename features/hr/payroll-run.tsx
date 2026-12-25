'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, Download, Lock, Search } from 'lucide-react';
import { MetricCard } from '@/components/cards/cards';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { SuccessState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { fmtLakh, fmtMoney, MOCK_NOTICE } from '@/lib/mock/gen';
import { toast } from '@/stores/toast-store';
import type { CustomProps } from '@/features/engine/types';
import { PAY_GROUPS, PAY_MONTHS, genPayroll, sum, type PayEmployee } from './payroll-data';

const STEPS = ['Select period', 'Review salaries', 'Approve and lock'] as const;

/** Payroll run: pick the month, review every payslip line and exception, then approve. Approval locks the month on the server. */
export function PayrollRunScreen({ label }: CustomProps) {
  const router = useRouter();
  const [step, setStep] = React.useState(0);
  const [month, setMonth] = React.useState<string>(PAY_MONTHS[0]);
  const [group, setGroup] = React.useState<string>(PAY_GROUPS[0]);
  const [payDate, setPayDate] = React.useState<string | undefined>('2026-08-31');
  const [held, setHeld] = React.useState<string[]>([]);
  const [query, setQuery] = React.useState('');
  const [flaggedOnly, setFlaggedOnly] = React.useState('all');
  const [ack, setAck] = React.useState(false);
  const [note, setNote] = React.useState('');
  const [confirm, setConfirm] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [approved, setApproved] = React.useState(false);

  const all = React.useMemo(() => genPayroll(month), [month]);
  const staff = React.useMemo(() => all.filter((e) => group === 'All staff' || e.group === group), [all, group]);
  const paying = staff.filter((e) => !held.includes(e.id));
  const flagged = staff.filter((e) => e.flags.length > 0);
  const t = {
    gross: sum(paying.map((e) => e.gross)), pf: sum(paying.map((e) => e.pf)), esi: sum(paying.map((e) => e.esi)), pt: sum(paying.map((e) => e.pt)), tds: sum(paying.map((e) => e.tds)),
    lop: sum(paying.map((e) => e.lop)), ded: sum(paying.map((e) => e.deductions)), net: sum(paying.map((e) => e.net)), erPf: sum(paying.map((e) => e.employerPf)), erEsi: sum(paying.map((e) => e.employerEsi)),
  };
  const locked = month !== PAY_MONTHS[0];

  const shown = staff.filter((e) => (flaggedOnly === 'all' || e.flags.length > 0) && `${e.name} ${e.empId} ${e.dept}`.toLowerCase().includes(query.trim().toLowerCase()));

  const reset = () => { setStep(0); setHeld([]); setAck(false); setNote(''); setApproved(false); };
  const approve = () => {
    setBusy(true);
    window.setTimeout(() => { setBusy(false); setConfirm(false); setApproved(true); toast.success('Payroll approved', `${month}: ${paying.length} employees, net ${fmtMoney(t.net)}`); }, 700);
  };

  return (
    <>
      <div className="no-print"><PageHeader title={label} description="Run monthly salary processing in three steps. Salaries are computed on the server from attendance, leave and the salary structure." /></div>

      <ol className="no-print mb-5 grid grid-cols-1 gap-2 sm:grid-cols-3" aria-label="Payroll run steps">
        {STEPS.map((s, i) => {
          const done = approved || i < step; const current = !approved && i === step;
          return (
            <li key={s} aria-current={current ? 'step' : undefined} className={cn('flex items-center gap-3 rounded-card border bg-surface px-4 py-3', current ? 'border-primary' : 'border-border')}>
              <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold', done ? 'bg-success/10 text-success-fg' : current ? 'bg-primary text-primary-foreground' : 'bg-background text-subtle border border-border')}>{done ? <Check className="size-4" aria-hidden /> : i + 1}</span>
              <span className="min-w-0"><span className="block text-support text-text-secondary">Step {i + 1}</span><span className={cn('block truncate text-sm font-medium', current ? 'text-navy' : 'text-foreground')}>{s}</span></span>
            </li>
          );
        })}
      </ol>

      {approved ? (
        <Card><SuccessState title={`Payroll for ${month} approved`} description={`${paying.length} salaries totalling ${fmtMoney(t.net)} are locked. The bank advice and payslips are ready.`}
          action={<div className="flex flex-wrap justify-center gap-2"><Button variant="outline" onClick={() => toast.success('Bank advice downloaded', 'salary-advice-aug-2026.csv (sample)')}><Download />Bank advice</Button><Button onClick={() => router.push('/hr/payroll/payslips')}>View payslips</Button><Button variant="ghost" onClick={reset}>Start another run</Button></div>} /></Card>
      ) : step === 0 ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><div><CardTitle>Payroll period</CardTitle><CardDescription>Choose the month and who is included.</CardDescription></div></CardHeader>
            <CardContent className="space-y-4">
              <Field label="Salary month" required>{(a) => <Select {...a} value={month} onValueChange={setMonth} options={PAY_MONTHS.map((m) => ({ value: m, label: m }))} />}</Field>
              <Field label="Pay group" required>{(a) => <Select {...a} value={group} onValueChange={setGroup} options={PAY_GROUPS.map((m) => ({ value: m, label: m }))} />}</Field>
              <Field label="Salary credit date" required helper="The bank advice file carries this date.">{(a) => <DatePicker {...a} value={payDate} onValueChange={setPayDate} />}</Field>
              {locked && <Alert variant="info" title={`${month} is already processed`}>Salaries for this month were approved and locked. You can review them but not run them again.</Alert>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><div><CardTitle>Checks before processing</CardTitle><CardDescription>{month}, {group.toLowerCase()}</CardDescription></div></CardHeader>
            <CardContent>
              <ul className="divide-y divide-border">
                {[['Staff attendance finalised', 'Completed'], ['Approved leave synced to payroll', 'Completed'], ['Leave requests awaiting approval', locked ? 'Completed' : 'Pending'], ['Salary revisions applied', 'Completed'], ['New joiners and exits reviewed', flagged.length ? 'Needs attention' : 'Completed']].map(([l, s]) => (
                  <li key={l} className="flex items-center justify-between gap-3 py-2.5 text-sm"><span>{l}</span><StatusBadge status={s} /></li>
                ))}
              </ul>
              <p className="mt-3 text-support text-text-secondary">{staff.length} employees will be processed. {flagged.length} need a look in the next step.</p>
            </CardContent>
          </Card>
        </div>
      ) : step === 1 ? (
        <div className="space-y-4">
          <Totals t={t} count={paying.length} total={staff.length} />
          <Card>
            <CardHeader><div><CardTitle>Salary review</CardTitle><CardDescription>Hold a salary to leave it out of this run, for example when bank details are missing.</CardDescription></div></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="w-full sm:w-72"><Input aria-label="Search employees" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, ID or department" leading={<Search />} /></div>
                <Tabs value={flaggedOnly} onValueChange={setFlaggedOnly}><TabsList aria-label="Row filter"><TabsTrigger value="all">All ({staff.length})</TabsTrigger><TabsTrigger value="flagged">Exceptions ({flagged.length})</TabsTrigger></TabsList></Tabs>
              </div>
              <div className="overflow-x-auto rounded-control border border-border">
                <table className="w-full min-w-[61.25rem] border-collapse text-left text-sm">
                  <thead><tr className="border-b border-border bg-background text-support text-text-secondary">
                    <th className="px-3 py-2 font-medium">Employee</th><th className="px-3 py-2 text-right font-medium">Basic</th><th className="px-3 py-2 text-right font-medium">Gross</th><th className="px-3 py-2 text-right font-medium">PF</th><th className="px-3 py-2 text-right font-medium">ESI</th>
                    <th className="px-3 py-2 text-right font-medium">PT</th><th className="px-3 py-2 text-right font-medium">TDS</th><th className="px-3 py-2 text-right font-medium">LOP</th><th className="px-3 py-2 text-right font-medium">Net pay</th><th className="px-3 py-2 font-medium">Exceptions</th><th className="px-3 py-2 font-medium">Hold</th>
                  </tr></thead>
                  <tbody>
                    {shown.length === 0 && <tr><td colSpan={11} className="px-3 py-8 text-center text-text-secondary">No employees match.</td></tr>}
                    {shown.map((e) => <ReviewRow key={e.id} e={e} held={held.includes(e.id)} onHold={(on) => setHeld((h) => (on ? [...h, e.id] : h.filter((x) => x !== e.id)))} />)}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-4">
            <Totals t={t} count={paying.length} total={staff.length} />
            <Card>
              <CardHeader><div><CardTitle>Statutory payable</CardTitle><CardDescription>Amounts to deposit after this run.</CardDescription></div></CardHeader>
              <CardContent>
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Line label="Provident fund (employee and employer)" value={fmtMoney(t.pf + t.erPf)} hint="Due by 15 Sep 2026" />
                  <Line label="ESI (employee and employer)" value={fmtMoney(t.esi + t.erEsi)} hint="Due by 15 Sep 2026" />
                  <Line label="Income tax deducted (TDS)" value={fmtMoney(t.tds)} hint="Due by 7 Sep 2026" />
                  <Line label="Professional tax" value={fmtMoney(t.pt)} hint="Due by 30 Sep 2026" />
                </dl>
              </CardContent>
            </Card>
          </div>
          <Card className="h-fit">
            <CardHeader><div><CardTitle>Approve payroll</CardTitle><CardDescription>{month}, {group.toLowerCase()}</CardDescription></div><Lock className="size-5 text-text-secondary" aria-hidden /></CardHeader>
            <CardContent className="space-y-4">
              {held.length > 0 && <Alert variant="warning" title={`${held.length} salar${held.length > 1 ? 'ies' : 'y'} on hold`}>Held salaries stay in the pending list and can be released in a supplementary run.</Alert>}
              <Field label="Approval note">{(a) => <Textarea {...a} rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note for the audit trail" />}</Field>
              <label className="flex cursor-pointer items-start gap-2 text-sm"><Checkbox checked={ack} onCheckedChange={(v) => setAck(v === true)} aria-label="I have reviewed the exceptions" className="mt-0.5" /><span>I have reviewed the {flagged.length} exception{flagged.length === 1 ? '' : 's'} and the totals above.</span></label>
              <Button className="w-full" size="lg" disabled={!ack || locked || paying.length === 0} onClick={() => setConfirm(true)}><Lock />Approve and lock {month}</Button>
              {locked && <p className="text-support text-text-secondary">This month is already locked.</p>}
            </CardContent>
          </Card>
        </div>
      )}

      {!approved && (
        <div className="no-print mt-5 flex items-center justify-between gap-2">
          <Button variant="outline" disabled={step === 0} onClick={() => setStep((s) => s - 1)}><ArrowLeft />Back</Button>
          {step < 2 && <Button onClick={() => { if (step === 0 && !payDate) { toast.error('Pick the salary credit date'); return; } setStep((s) => s + 1); }}>{step === 0 ? 'Compute and review' : 'Continue to approval'}<ArrowRight /></Button>}
        </div>
      )}

      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={`Approve payroll for ${month}?`} description={`${paying.length} salaries, net ${fmtMoney(t.net)}. The month is locked after approval and corrections need a supplementary run.`} confirmLabel="Approve and lock" loading={busy} onConfirm={approve} />
      <p className="mt-3 text-support text-subtle no-print">{MOCK_NOTICE}</p>
    </>
  );
}

function Totals({ t, count, total }: { t: { gross: number; ded: number; net: number; erPf: number; erEsi: number }; count: number; total: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <MetricCard label="Employees paid" value={`${count} of ${total}`} />
      <MetricCard label="Gross earnings" value={fmtLakh(t.gross)} />
      <MetricCard label="Deductions" value={fmtLakh(t.ded)} />
      <MetricCard label="Net payable" value={fmtLakh(t.net)} hint={`Employer PF and ESI ${fmtLakh(t.erPf + t.erEsi)}`} />
    </div>
  );
}

function Line({ label, value, hint }: { label: string; value: string; hint: string }) {
  return <div className="rounded-control border border-border p-3"><dt className="text-support text-text-secondary">{label}</dt><dd className="tabular text-lg font-bold text-navy">{value}</dd><p className="text-support text-text-secondary">{hint}</p></div>;
}

function ReviewRow({ e, held, onHold }: { e: PayEmployee; held: boolean; onHold: (on: boolean) => void }) {
  const money = (n: number) => (n ? fmtMoney(n) : '-');
  return (
    <tr className={cn('border-b border-border', held && 'bg-background text-text-secondary')}>
      <td className="px-3 py-2"><p className="font-medium">{e.name}</p><p className="text-support text-subtle">{e.empId} - {e.designation}</p></td>
      <td className="px-3 py-2 text-right tabular">{fmtMoney(e.basic)}</td><td className="px-3 py-2 text-right tabular">{fmtMoney(e.gross)}</td><td className="px-3 py-2 text-right tabular">{money(e.pf)}</td><td className="px-3 py-2 text-right tabular">{money(e.esi)}</td>
      <td className="px-3 py-2 text-right tabular">{money(e.pt)}</td><td className="px-3 py-2 text-right tabular">{money(e.tds)}</td><td className="px-3 py-2 text-right tabular">{money(e.lop)}</td><td className="px-3 py-2 text-right font-semibold tabular text-navy">{fmtMoney(e.net)}</td>
      <td className="px-3 py-2">{held ? <StatusBadge status="On hold" /> : e.flags.length ? <div className="space-y-1">{e.flags.map((fl) => <p key={fl} className="text-support text-warning-fg">{fl}</p>)}</div> : <span className="text-support text-subtle">None</span>}</td>
      <td className="px-3 py-2"><Checkbox checked={held} onCheckedChange={(v) => onHold(v === true)} aria-label={`Hold salary of ${e.name}`} /></td>
    </tr>
  );
}
