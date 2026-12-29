'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText, Lock, LockOpen, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/states';
import {
  fetchCertificates, fetchDeductions, fetchPayroll, fetchPayslip, lockPayroll, makeCertificate, previewPay, removePayslip, saveDeductions, savePayroll,
  type CertificateData, type PayRow, type PayrollData,
} from '@/services/hr';
import { downloadCsv } from '@/features/competency/csv';
import { Table, Td } from '@/features/competency/shared';
import { RecordForm } from '@/features/talent/record-form';
import { saveBase64 } from '@/features/talent/save-file';
import { useRunAndReload } from '@/features/talent/use-run';
import { Load, money, MonthYear, MONTHS, Tiles } from './parts';

const ALL = 'all';
const thisMonth = () => MONTHS[new Date().getMonth()];

export function DeductionScreen() {
  const [month, setMonth] = React.useState(thisMonth);
  const [year, setYear] = React.useState(() => new Date().getFullYear());
  const [type, setType] = React.useState(0);
  const [kind, setKind] = React.useState('1');
  return (
    <Load name={['deductions', month, year, type]} get={() => fetchDeductions(month, year, type)}>
      {(d) => (
        <div className="space-y-4">
          <Card className="flex flex-wrap items-center gap-2 p-3">
            <Select className="w-48" aria-label="Allowance or deduction" value={kind} onValueChange={(v) => { setKind(v); setType(0); }} options={[{ value: '1', label: 'Allowance' }, { value: '2', label: 'Deduction' }]} />
            <Select className="w-48" aria-label="Payroll name" value={String(type)} onValueChange={(v) => setType(Number(v))} options={[{ value: '0', label: 'Choose a payroll name' }, ...d.types.filter((t) => String(t.kind) === kind).map((t) => ({ value: String(t.id), label: t.name }))]} />
            <MonthYear month={month} year={year} onMonth={setMonth} onYear={setYear} />
          </Card>
          {!type ? <Card><EmptyState title="Choose a payroll name" description="Record one-off monthly allowances and deductions on top of the salary structure." /></Card>
            : <Amounts key={`${month}-${year}-${type}`} data={d} month={month} year={year} type={type} />}
        </div>
      )}
    </Load>
  );
}

function Amounts({ data, month, year, type }: { data: Awaited<ReturnType<typeof fetchDeductions>>; month: string; year: number; type: number }) {
  const run = useRunAndReload(['hr']);
  const [edits, setEdits] = React.useState<Record<number, string>>({});
  const [search, setSearch] = React.useState('');
  const value = (r: { id: number; amount: number | null }) => edits[r.id] ?? (r.amount === null ? '' : String(r.amount));
  const shown = data.rows.filter((r) => `${r.name} ${r.employee_no ?? ''} ${r.department ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()));
  const filled = data.rows.filter((r) => Number(value(r)) > 0);
  const save = async () => {
    const amounts = Object.entries(edits).map(([id, v]) => ({ employee_id: Number(id), amount: v === '' ? null : Number(v) }));
    if (await run(() => saveDeductions({ month, year, type_id: type, amounts }))) setEdits({});
  };

  return (
    <>
      <Tiles items={[['Employees listed', data.rows.length], ['Amounts captured', filled.length], ['Total amount', money(filled.reduce((s, r) => s + Number(value(r)), 0))], ['Unsaved changes', Object.keys(edits).length]]} />
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <div className="min-w-52 flex-1"><Input aria-label="Search employees" leading={<Search aria-hidden />} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" /></div>
          {data.locked && <p className="text-support text-danger">This month is locked.</p>}
          <Button variant="outline" onClick={() => downloadCsv(`payroll-amounts-${month}-${year}.csv`, ['Sr. No', 'Employee No', 'Employee', 'Department', 'Amount'], shown.map((r, i) => [String(i + 1), r.employee_no, r.name, r.department, value(r)]))}><Download />Export CSV</Button>
          <Button disabled={data.locked || !Object.keys(edits).length} onClick={save}>Save amounts</Button>
        </div>
        <Table head={['Sr. No', 'Employee code', 'Employee name', 'Department', 'Amount', 'State']}>
          {shown.map((r, i) => (
            <tr key={r.id}>
              <Td>{i + 1}</Td><Td>{r.employee_no ?? '-'}</Td><Td className="font-medium text-navy">{r.name}</Td><Td>{r.department ?? '-'}</Td>
              <Td><Input aria-label={`Amount for ${r.name}`} type="number" min={0} className="w-32" disabled={data.locked} value={value(r)} onChange={(e) => setEdits((s) => ({ ...s, [r.id]: e.target.value }))} /></Td>
              <Td>{edits[r.id] !== undefined ? 'Unsaved' : r.amount === null ? 'Not set' : 'Saved'}</Td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}

export function MonthlyPayrollScreen() {
  const [month, setMonth] = React.useState(thisMonth);
  const [year, setYear] = React.useState(() => new Date().getFullYear());
  const [department, setDepartment] = React.useState(ALL);
  return (
    <Load name={['payroll', month, year, department]} get={() => fetchPayroll(month, year, department === ALL ? undefined : Number(department))}>
      {(d) => <Register key={`${month}-${year}-${department}`} d={d} department={department} onDepartment={setDepartment} onMonth={setMonth} onYear={setYear} />}
    </Load>
  );
}

function Register({ d, department, onDepartment, onMonth, onYear }: { d: PayrollData; department: string; onDepartment: (v: string) => void; onMonth: (m: string) => void; onYear: (y: number) => void }) {
  const run = useRunAndReload(['hr']);
  // Rows whose days were changed, with the figures the server worked out for them.
  const [changed, setChanged] = React.useState<Record<number, Pick<PayRow, 'days' | 'heads' | 'deductions' | 'net'>>>({});
  const [reopening, setReopening] = React.useState(false);
  const [removing, setRemoving] = React.useState<PayRow | null>(null);
  const rows = d.rows.map((r) => ({ ...r, ...changed[r.id] }));
  const ready = rows.filter((r) => r.has_structure && (!r.saved_id || changed[r.id]));
  const recalc = async (r: PayRow, days: number) => {
    if (!Number.isInteger(days) || days < 0 || days > d.month_days || !r.has_structure) return;
    await run(async () => { const pay = await previewPay({ month: d.month, year: d.year, employee_id: r.id, days }); setChanged((s) => ({ ...s, [r.id]: { days, ...pay } })); return { message: 'Worked out again.' }; });
  };
  const generate = async (list: PayRow[]) => {
    if (await run(() => savePayroll({ month: d.month, year: d.year, rows: list.map((r) => ({ employee_id: r.id, days: r.days })) }))) setChanged({});
  };
  const status = (r: PayRow) => (!r.has_structure && !r.saved_id ? 'No salary structure' : r.saved_id && !changed[r.id] ? 'Generated' : 'Draft');

  return (
    <div className="space-y-4">
      <Tiles items={[['Employees', rows.length], ['Payslips generated', rows.filter((r) => r.saved_id).length], ['Ready to generate', ready.length], ['Net payout', money(rows.reduce((s, r) => s + (r.saved_id || r.has_structure ? r.net : 0), 0))]]} />
      <Card className="flex flex-wrap items-center gap-2 p-3">
        <MonthYear month={d.month} year={d.year} onMonth={onMonth} onYear={onYear} />
        <Select className="w-48" aria-label="Department" value={department} onValueChange={onDepartment} options={[{ value: ALL, label: 'All departments' }, ...d.departments.map((x) => ({ value: String(x.id), label: x.name }))]} />
        <p className="text-sm text-text-secondary">{d.month} {d.year} is {d.locked ? 'locked' : 'open'}.</p>
        {d.locked ? <Button variant="outline" onClick={() => setReopening(true)}><LockOpen />Reopen this month</Button>
          : <Button variant="outline" onClick={() => run(() => lockPayroll({ month: d.month, year: d.year, locked: true }))}><Lock />Lock {d.month} {d.year}</Button>}
        <Button variant="outline" className="ml-auto" onClick={() => downloadCsv(`payroll-${d.month}-${d.year}.csv`, ['Sr. No', 'Employee No', 'Employee', 'Department', 'Days attended', ...d.types.map((t) => t.name), 'Total deduction', 'Net pay', 'Status'],
          rows.map((r, i) => [String(i + 1), r.employee_no, r.name, r.department, String(r.days), ...d.types.map((t) => String(r.heads[t.id] ?? '')), String(r.deductions), String(r.net), status(r)]))}><Download />Export CSV</Button>
        <Button disabled={d.locked || !ready.length} onClick={() => generate(ready)}>Generate payroll ({ready.length})</Button>
      </Card>
      <Card className="overflow-hidden">
        {!rows.length ? <EmptyState title="No employees" description="" /> : (
          <Table head={['Employee', `Days / ${d.month_days}`, ...d.types.map((t) => `${t.name} ${t.kind === 2 ? '(−)' : ''}`), 'Deduction', 'Net pay', 'Status', 'Actions']}>
            {rows.map((r) => (
              <tr key={r.id}>
                <Td className="whitespace-nowrap font-medium text-navy">{r.name}<span className="block text-support font-normal text-text-secondary">{[r.employee_no, r.department].filter(Boolean).join(' · ')}</span></Td>
                <Td><Input key={r.days} aria-label={`Days for ${r.name}`} type="number" min={0} max={d.month_days} step={1} className="w-20" disabled={d.locked || !r.has_structure} defaultValue={r.days}
                  onBlur={(e) => { const v = Number(e.target.value); if (v !== r.days) recalc(r, v); }} /></Td>
                {d.types.map((t) => <Td key={t.id} className="tabular">{r.heads[t.id] !== undefined ? money(r.heads[t.id]) : '-'}</Td>)}
                <Td className="tabular">{money(r.deductions)}</Td><Td className="tabular font-semibold">{money(r.net)}</Td><Td className="whitespace-nowrap">{status(r)}</Td>
                <Td className="whitespace-nowrap">
                  {status(r) === 'Draft' && <Button size="sm" disabled={d.locked} onClick={() => generate([r])}>Generate</Button>}
                  {r.saved_id && <Button variant="ghost" size="icon-sm" aria-label={`Payslip of ${r.name}`} onClick={() => run(async () => { saveBase64(await fetchPayslip(r.saved_id!)); return { message: 'Downloaded.' }; })}><FileText /></Button>}
                  {r.saved_id && <Button variant="ghost" size="icon-sm" aria-label={`Delete payslip of ${r.name}`} disabled={d.locked} onClick={() => setRemoving(r)}><Trash2 /></Button>}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {reopening && <RecordForm title={`Reopen ${d.month} ${d.year}`} fields={[{ key: 'reason', label: 'Reason', required: true }]} onClose={() => setReopening(false)}
        onSave={(values) => run(async () => lockPayroll({ month: d.month, year: d.year, locked: false, ...(await values()) }))} />}
      <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} title="Delete this payslip?" description={removing ? `${removing.name}, ${d.month} ${d.year}` : ''} confirmLabel="Delete" destructive
        onConfirm={async () => { if (removing?.saved_id && await run(() => removePayslip(removing.saved_id!))) setRemoving(null); }} />
    </div>
  );
}

export function CertificateScreen() {
  return <Load name={['certificates']} get={fetchCertificates}>{(d) => <Certificate d={d} />}</Load>;
}

function Certificate({ d }: { d: CertificateData }) {
  const run = useRunAndReload(['hr']);
  const now = new Date().getFullYear();
  const [department, setDepartment] = React.useState(ALL);
  const [employee, setEmployee] = React.useState('0');
  const [year, setYear] = React.useState(String(now));
  const [months, setMonths] = React.useState<number[]>([]);
  const [heads, setHeads] = React.useState<number[]>([]);
  const [reason, setReason] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const toggle = (set: React.Dispatch<React.SetStateAction<number[]>>, n: number) => set((s) => (s.includes(n) ? s.filter((x) => x !== n) : [...s, n].sort((a, b) => a - b)));
  const boxes = (title: string, list: { id: number; name: string }[], on: number[], set: React.Dispatch<React.SetStateAction<number[]>>) => (
    <fieldset><legend className="mb-1 text-sm font-medium text-navy">{title}</legend>
      <div className="flex flex-wrap gap-3 text-sm">{list.map((x) => <label key={x.id} className="flex items-center gap-1.5"><input type="checkbox" checked={on.includes(x.id)} onChange={() => toggle(set, x.id)} />{x.name}</label>)}</div>
    </fieldset>
  );
  const generate = async () => {
    setBusy(true);
    await run(async () => { saveBase64(await makeCertificate({ employee_id: Number(employee), year: Number(year), months, heads, reason: reason || null })); return { message: 'Certificate downloaded.' }; });
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-4">
        <h2 className="font-semibold text-navy">Certificate details</h2>
        <div className="flex flex-wrap gap-2">
          <Select className="w-48" aria-label="Department" value={department} onValueChange={(v) => { setDepartment(v); setEmployee('0'); }} options={[{ value: ALL, label: 'All departments' }, ...d.departments.map((x) => ({ value: String(x.id), label: x.name }))]} />
          <Select className="w-48" aria-label="Employee" value={employee} onValueChange={setEmployee} options={[{ value: '0', label: 'Choose an employee' }, ...d.staff.filter((p) => department === ALL || String(p.department_id) === department).map((p) => ({ value: String(p.id), label: p.name }))]} />
          <Select className="w-48" aria-label="Year" value={year} onValueChange={setYear} options={Array.from({ length: 6 }, (_, i) => String(now - i)).map((y) => ({ value: y, label: y }))} />
        </div>
        {boxes('Months covered', MONTHS.map((name, i) => ({ id: i + 1, name })), months, setMonths)}
        {boxes('Earning heads', d.heads, heads, setHeads)}
        <Textarea aria-label="Reason" placeholder="Reason" rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        <div className="flex justify-end"><Button loading={busy} disabled={employee === '0' || !months.length || !heads.length} onClick={generate}><Download />Generate and download PDF</Button></div>
      </Card>
      {d.rows.length > 0 && (
        <Card className="overflow-hidden">
          <h2 className="border-b border-border p-3 font-semibold text-navy">Issued</h2>
          <Table head={['Employee', 'Year', 'Months', 'Reason']}>
            {d.rows.map((c) => <tr key={c.id}><Td className="font-medium text-navy">{c.name}</Td><Td>{c.year}</Td><Td>{c.month.split(',').map((m) => MONTHS[Number(m) - 1]).join(', ')}</Td><Td>{c.reason}</Td></tr>)}
          </Table>
        </Card>
      )}
    </div>
  );
}
