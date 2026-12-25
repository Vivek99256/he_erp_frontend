'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileText, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import { fetchForm16, fetchForm16Employees, fetchForm16Lookups, type Form16, type Form16Lookups } from '@/services/pbas-hr';
import { CheckList } from '@/features/exam/common';
import { day, inr, Loading } from '@/features/finance/deposit/common';
import { printNode } from './common';

const ALL = 'all';

/** HRMS > Payroll Management > Form 16. */
export function Form16Screen() {
  const { ready, institute_id, syear } = useLive();
  const q = useQuery({ queryKey: ['live', 'pbas-form16-lookups', institute_id, syear], queryFn: fetchForm16Lookups, enabled: ready, staleTime: 0, retry: false });
  if (!ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  return <Form16Builder key={`${institute_id}-${syear}`} lookups={q.data} />;
}

function Form16Builder({ lookups }: { lookups: Form16Lookups }) {
  const { institute_id } = useLive();
  const [department, setDepartment] = React.useState(ALL);
  const [employee, setEmployee] = React.useState('');
  const [year, setYear] = React.useState(String(lookups.year));
  const [allowances, setAllowances] = React.useState(() => lookups.allowances.map((a) => a.id));
  const [deductions, setDeductions] = React.useState(() => lookups.deductions.map((a) => a.id));
  const [asked, setAsked] = React.useState<{ employee_id: string; year: string; allowances: string; deductions: string } | null>(null);
  const sheet = React.useRef<HTMLDivElement>(null);
  const people = useQuery({ queryKey: ['live', 'pbas-form16-employees', institute_id, department], queryFn: () => fetchForm16Employees(department === ALL ? undefined : department), staleTime: 0, retry: false });
  const q = useQuery({ queryKey: ['live', 'pbas-form16', institute_id, asked], queryFn: () => fetchForm16(asked!), enabled: !!asked, staleTime: 0, retry: false });

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (employee) setAsked({ employee_id: employee, year, allowances: allowances.join(','), deductions: deductions.join(',') }); }}>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Department">{(a) => <Select {...a} value={department} options={[{ value: ALL, label: 'All departments' }, ...lookups.departments.map((d) => ({ value: String(d.id), label: d.name }))]} onValueChange={(x) => { setDepartment(x); setEmployee(''); setAsked(null); }} />}</Field>
            <Field label="Employee" required>{(a) => <Select {...a} value={employee} placeholder={people.isLoading ? 'Loading' : 'Choose employee'} options={(people.data ?? []).map((p) => ({ value: String(p.id), label: p.employee_no ? `${p.name} (${p.employee_no})` : p.name }))} onValueChange={(x) => { setEmployee(x); setAsked(null); }} />}</Field>
            <Field label="Financial year" required>{(a) => <Select {...a} value={year} options={lookups.years.map((y) => ({ value: String(y.value), label: y.label }))} onValueChange={(x) => { setYear(x); setAsked(null); }} />}</Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <CheckList label="Salary heads" items={lookups.allowances} selected={allowances} onChange={(x) => { setAllowances(x); setAsked(null); }} />
            <CheckList label="Deductions" items={lookups.deductions} selected={deductions} onChange={(x) => { setDeductions(x); setAsked(null); }} />
          </div>
          {people.error && <p className="text-support text-danger-fg" role="alert">{(people.error as Error).message}</p>}
          <div className="flex justify-end"><Button type="submit" disabled={!employee} loading={q.isFetching}><FileText className="size-3.5" />Show Form 16</Button></div>
        </form>
      </Card>
      {!asked ? <Card><EmptyState title="Choose an employee" description="Form 16 is made from the salary structure of the chosen year." /></Card>
        : q.isLoading ? <Loading />
          : q.error instanceof LiveError && q.error.status === 404 ? <Card><EmptyState title="No salary structure" description={q.error.message} /></Card>
          : q.error || !q.data ? <Card><ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} /></Card> : (
            <div className="mx-auto max-w-4xl space-y-3">
              <div className="flex justify-end"><Button variant="outline" onClick={() => printNode(sheet.current, `Form 16 ${q.data!.employee.name} ${q.data!.financial_year}`)}><Printer className="size-3.5" />Print</Button></div>
              <Sheet f={q.data} sheetRef={sheet} />
            </div>
          )}
    </div>
  );
}

const CELL = 'border border-border px-2 py-1.5 align-top';

function Sheet({ f, sheetRef }: { f: Form16; sheetRef: React.RefObject<HTMLDivElement | null> }) {
  const money = (label: React.ReactNode, amount: number, bold = false) => (
    <tr className={bold ? 'font-bold' : undefined}><td className={CELL}>{label}</td><td className={`${CELL} w-40 text-right tabular`}>{inr(amount)}</td></tr>
  );
  return (
    <div ref={sheetRef}>
      <article className="theme-paper rounded-card border border-border bg-white p-4 text-sm text-foreground sm:p-6" aria-label="Form 16">
        <div className="text-center">
          <h2 className="text-base font-bold">FORM NO. 16</h2>
          <p>[See rule 31(1)(a)]</p>
          <p className="mt-1 font-semibold">Certificate under section 203 of the Income-tax Act, 1961 for tax deducted at source on salary</p>
        </div>
        <table className="mt-4 w-full border-collapse break-words">
          <thead><tr className="bg-background text-left"><th className={`${CELL} w-1/2`}>Name and address of the employer</th><th className={CELL}>Name and address of the employee</th></tr></thead>
          <tbody>
            <tr>
              <td className={CELL}><b>{f.employer.name}</b><br />{f.employer.address}</td>
              <td className={CELL}><b>{f.employee.name}</b><br />{f.employee.address}{f.employee.department && <><br />{f.employee.department}</>}</td>
            </tr>
            <tr><td className={CELL}>PAN of the employee: <b>{f.employee.pan || 'not recorded'}</b></td><td className={CELL}>Financial year <b>{f.financial_year}</b> · Assessment year <b>{f.assessment_year}</b></td></tr>
            <tr><td className={CELL} colSpan={2}>Period with the employer: {f.from_date && f.to_date ? <><b>{day(f.from_date)}</b> to <b>{day(f.to_date)}</b></> : 'not set for this year'}</td></tr>
          </tbody>
        </table>
        <table className="mt-4 w-full border-collapse">
          <thead><tr className="bg-background text-left"><th className={CELL}>Details of salary paid and tax deducted</th><th className={`${CELL} text-right`}>Amount</th></tr></thead>
          <tbody>
            {money('1. Gross salary', f.gross)}
            {f.deductions.map((d) => <React.Fragment key={d.name}>{money(`Less: ${d.name}`, d.amount)}</React.Fragment>)}
            {money('2. Total deductions', f.total_deductions)}
            {money('3. Total income (1 - 2)', f.total_income, true)}
          </tbody>
        </table>
        <p className="mt-6">I, ______________________, working as ______________________, certify that the information given above is true and correct as per the books of account and records of the employer.</p>
        <div className="mt-10 flex flex-wrap justify-between gap-6">
          <p>Place: ______________<br /><br />Date: ______________</p>
          <p className="text-center">Signature of the person responsible for deduction of tax<br /><br />Full name: ______________________</p>
        </div>
      </article>
    </div>
  );
}
