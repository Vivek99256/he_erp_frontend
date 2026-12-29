'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Download, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState } from '@/components/ui/states';
import { fmtDate } from '@/lib/mock/gen';
import { decideLeave } from '@/services/hrms';
import {
  addEntitlement, askEncashment, cancelEncashment, decideEncashment, fetchEncashApprovals, fetchEncashment, fetchLeave, removeEntitlement, saveEncashRule, updateEntitlement,
  type EncashmentData, type EncashRule, type LeaveData, type LeaveRow,
} from '@/services/hr';
import { downloadCsv } from '@/features/competency/csv';
import { Table, Td } from '@/features/competency/shared';
import { RecordForm } from '@/features/talent/record-form';
import { useRunAndReload } from '@/features/talent/use-run';
import { label, Load, MONTHS, money, Tiles } from './parts';

const ALL = 'all';
const approved = (r: LeaveRow) => r.status === 'approved' || r.status === 'approved_lwp';
const today = () => new Date().toISOString().slice(0, 10);
const counts = (rows: LeaveRow[]) => [rows.length, rows.filter(approved).length, rows.filter((r) => r.status === 'pending').length, rows.filter((r) => r.status === 'rejected').length];

function Grouped({ title, rows, by }: { title: string; rows: LeaveRow[]; by: (r: LeaveRow) => string }) {
  const groups = Array.from(new Set(rows.map(by)));
  return (
    <Card className="overflow-hidden">
      <h2 className="border-b border-border p-3 font-semibold text-navy">{title}</h2>
      {!groups.length ? <EmptyState title="No requests" description="" /> : (
        <Table head={['', 'Requests', 'Approved', 'Pending', 'Rejected']}>
          {groups.map((g) => <tr key={g}><Td className="font-medium text-navy">{g}</Td>{counts(rows.filter((r) => by(r) === g)).map((n, i) => <Td key={i} className="tabular">{n}</Td>)}</tr>)}
        </Table>
      )}
    </Card>
  );
}

export function LeaveDashboardScreen() {
  return <Load name={['leave']} get={() => fetchLeave({})}>{(d) => <Dashboard d={d} />}</Load>;
}

function Dashboard({ d }: { d: LeaveData }) {
  const run = useRunAndReload(['hr']);
  const pending = d.rows.filter((r) => r.status === 'pending');
  const [total, ok, waiting, rejected] = counts(d.rows);
  const onLeave = new Set(d.rows.filter((r) => approved(r) && r.from <= today() && r.to >= today()).map((r) => r.user_id)).size;
  const left = d.balances.reduce((n, p) => n + p.types.reduce((m, t) => m + Math.max(0, t.remaining), 0), 0);
  const months = Array.from({ length: 12 }, (_, i) => (i + 3) % 12);
  const perMonth = months.map((m) => d.rows.filter((r) => Number(r.from.slice(5, 7)) === m + 1).length);
  const top = Math.max(1, ...perMonth);

  return (
    <Tabs defaultValue="overview">
      <TabsList aria-label="Leave sections"><TabsTrigger value="overview">Overview</TabsTrigger><TabsTrigger value="entitlement">Leave entitlement</TabsTrigger></TabsList>
      <TabsContent value="overview" className="space-y-4">
        <Tiles items={[['Total leave requests', total], ['Pending requests', waiting], ['Approved requests', ok], ['Rejected requests', rejected], ['Employees on leave today', onLeave], ['Available leave balance (days)', money(left)]]} />
        <Card className="p-4">
          <h2 className="mb-3 font-semibold text-navy">Leave through the year</h2>
          <div className="flex h-36 items-end gap-2">
            {months.map((m, i) => (
              <div key={m} className="flex flex-1 flex-col items-center gap-1 text-support text-text-secondary">
                <span className="tabular">{perMonth[i]}</span><div className="w-full rounded-t bg-primary" style={{ height: `${(perMonth[i] / top) * 96}px` }} /><span>{MONTHS[m]}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card className="overflow-hidden">
          <h2 className="border-b border-border p-3 font-semibold text-navy">Pending approvals ({pending.length})</h2>
          {!pending.length ? <EmptyState title="Nothing is waiting" description="" /> : (
            <Table head={['Employee', 'Leave type', 'Dates', 'Days', 'Reason', 'Actions']}>
              {pending.map((r) => (
                <tr key={r.id}>
                  <Td className="font-medium text-navy">{r.name}<span className="block text-support font-normal text-text-secondary">{r.department}</span></Td>
                  <Td>{r.leave_type}</Td><Td>{fmtDate(r.from)} – {fmtDate(r.to)}</Td><Td className="tabular">{r.days}</Td><Td>{r.reason}</Td>
                  <Td className="whitespace-nowrap">
                    <Button variant="ghost" size="icon-sm" aria-label={`Approve leave of ${r.name}`} onClick={() => run(() => decideLeave(r.id, 'approved', ''))}><Check /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Reject leave of ${r.name}`} onClick={() => run(() => decideLeave(r.id, 'rejected', ''))}><X /></Button>
                  </Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
        <div className="grid gap-4 xl:grid-cols-2">
          <Grouped title="Department distribution" rows={d.rows} by={(r) => r.department ?? 'No department'} />
          <Grouped title="Leave type distribution" rows={d.rows} by={(r) => r.leave_type} />
        </div>
        <Card className="p-4 text-sm">
          <h2 className="mb-1 font-semibold text-navy">Upcoming holidays</h2>
          {!d.holidays.length ? <p className="text-text-secondary">None entered.</p> : d.holidays.map((h) => <p key={h.date + h.name}>{fmtDate(h.date)} · {h.name}</p>)}
        </Card>
        <Card className="overflow-hidden">
          <h2 className="border-b border-border p-3 font-semibold text-navy">Recent leave requests</h2>
          <Table head={['Employee', 'Leave type', 'Dates', 'Days', 'Status', 'Applied on']}>
            {d.rows.slice(0, 10).map((r) => <tr key={r.id}><Td className="font-medium text-navy">{r.name}</Td><Td>{r.leave_type}</Td><Td>{fmtDate(r.from)} – {fmtDate(r.to)}</Td><Td className="tabular">{r.days}</Td><Td>{label(r.status)}</Td><Td>{fmtDate(r.applied_on)}</Td></tr>)}
          </Table>
        </Card>
      </TabsContent>
      <TabsContent value="entitlement"><Entitlements d={d} /></TabsContent>
    </Tabs>
  );
}

/** The old ERP's leave allocation: days of each leave type for a department in a leave year. */
function Entitlements({ d }: { d: LeaveData }) {
  const run = useRunAndReload(['hr']);
  const [adding, setAdding] = React.useState(false);
  const [edit, setEdit] = React.useState<LeaveData['entitlements'][number] | null>(null);
  const name = (list: { id: number; name: string }[], id: number) => list.find((x) => x.id === id)?.name ?? '-';

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-border p-3">
        <h2 className="font-semibold text-navy">Leave year {d.year}–{(d.year + 1) % 100}</h2>
        <Button onClick={() => setAdding(true)}><Plus />Give days</Button>
      </div>
      {!d.entitlements.length ? <EmptyState title="No days given yet" description="Balances stay empty until a department has days." /> : (
        <Table head={['Department', 'Leave type', 'Days', 'Actions']}>
          {d.entitlements.map((e) => (
            <tr key={e.id}>
              <Td className="font-medium text-navy">{name(d.departments, e.department_id)}</Td><Td>{name(d.types, e.leave_type_id)}</Td><Td className="tabular">{money(e.value)}</Td>
              <Td className="whitespace-nowrap">
                <Button variant="ghost" size="icon-sm" aria-label="Edit days" onClick={() => setEdit(e)}><Pencil /></Button>
                <Button variant="ghost" size="icon-sm" aria-label="Remove" onClick={() => run(() => removeEntitlement(e.id))}><Trash2 /></Button>
              </Td>
            </tr>
          ))}
        </Table>
      )}
      {adding && <RecordForm title="Give leave days" onClose={() => setAdding(false)}
        fields={[{ key: 'department_id', label: 'Department', type: 'select', required: true, options: [{ value: 'all', label: 'All departments' }, ...d.departments.map((x) => ({ value: String(x.id), label: x.name }))] },
          { key: 'leave_type_id', label: 'Leave type', type: 'select', required: true, options: d.types.map((x) => ({ value: String(x.id), label: x.name })) }, { key: 'days', label: 'Days', type: 'number', required: true }]}
        onSave={(values) => run(async () => { const v = await values(); return addEntitlement({ department_id: v.department_id, leave_type_ids: [Number(v.leave_type_id)], year: d.year, days: v.days }); })} />}
      {edit && <RecordForm title="Change days" initial={{ days: Number(edit.value) }} fields={[{ key: 'days', label: 'Days', type: 'number', required: true }]} onClose={() => setEdit(null)}
        onSave={(values) => run(async () => updateEntitlement(edit.id, (await values()).days))} />}
    </Card>
  );
}

export function LeaveReportsScreen() {
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  return <Load name={['leave-report', from, to]} get={() => fetchLeave({ from: from || undefined, to: to || undefined })}>{(d) => <Reports d={d} onFrom={setFrom} onTo={setTo} />}</Load>;
}

function Reports({ d, onFrom, onTo }: { d: LeaveData; onFrom: (v: string) => void; onTo: (v: string) => void }) {
  const [report, setReport] = React.useState('summary');
  const [type, setType] = React.useState(ALL);
  const [department, setDepartment] = React.useState(ALL);
  const [employee, setEmployee] = React.useState(ALL);
  const [status, setStatus] = React.useState(ALL);
  const [who, setWho] = React.useState('active');
  const person = (p: { user_id: number; department_id: number | null }) => (department === ALL || String(p.department_id) === department) && (employee === ALL || String(p.user_id) === employee);
  const rows = d.rows.filter((r) => person(r) && (type === ALL || String(r.leave_type_id) === type) && (status === ALL || r.status === status) && (who === 'all' || r.active === (who === 'active')));
  const balances = d.balances.filter(person);
  const types = d.types.filter((t) => type === ALL || String(t.id) === type);
  const summary = types.map((t) => {
    const mine = rows.filter((r) => r.leave_type_id === t.id);
    const n = (s: string) => mine.filter((r) => r.status === s).length;
    const days = mine.filter((r) => approved(r) || r.status === 'pending').reduce((sum, r) => sum + r.days, 0);
    return [t.name, mine.length, n('approved') + n('approved_lwp'), n('pending'), n('rejected'), n('cancelled'), days] as (string | number)[];
  });
  const table: { head: string[]; body: (string | number)[][] } = report === 'summary'
    ? { head: ['Leave type', 'Total requests', 'Approved', 'Pending', 'Rejected', 'Cancelled', 'Total days'], body: [...summary, ['Total', ...[1, 2, 3, 4, 5, 6].map((i) => summary.reduce((s, r) => s + Number(r[i]), 0))]] }
    : report === 'register'
      ? { head: ['Employee', 'Employee ID', 'Department', 'Leave type', 'From', 'To', 'Days', 'Status', 'Approver', 'Reason'], body: rows.map((r) => [r.name, r.employee_no ?? '', r.department ?? '', r.leave_type, r.from, r.to, r.days, label(r.status), r.approver ?? '', r.reason ?? '']) }
      : { head: ['Employee', 'Department', ...types.map((t) => t.name)], body: balances.map((p) => [p.name, p.department ?? '', ...types.map((t) => { const b = p.types.find((x) => x.leave_type_id === t.id); return b ? `${b.used} / ${b.total} (${b.remaining} left)` : '-'; })]) };
  const [total, ok, waiting, rejected] = counts(rows);
  const options = (all: string, list: { id: number; name: string }[]) => [{ value: ALL, label: all }, ...list.map((x) => ({ value: String(x.id), label: x.name }))];

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center gap-2 p-3">
        <Select className="w-48" aria-label="Report" value={report} onValueChange={setReport} options={[{ value: 'summary', label: 'Leave Summary Report' }, { value: 'register', label: 'Leave Register Report' }, { value: 'balance', label: 'Leave Balance Report' }]} />
        <Input aria-label="From date" type="date" className="w-40" defaultValue={d.from} onChange={(e) => onFrom(e.target.value)} />
        <Input aria-label="To date" type="date" className="w-40" defaultValue={d.to} onChange={(e) => onTo(e.target.value)} />
        <Select className="w-48" aria-label="Leave type" value={type} onValueChange={setType} options={options('All leave types', d.types)} />
        <Select className="w-48" aria-label="Department" value={department} onValueChange={(v) => { setDepartment(v); setEmployee(ALL); }} options={options('All departments', d.departments)} />
        <Select className="w-48" aria-label="Employee" value={employee} onValueChange={setEmployee} options={options('All employees', d.staff.filter((p) => department === ALL || String(p.department_id) === department))} />
        {report !== 'balance' && <Select className="w-48" aria-label="Status" value={status} onValueChange={setStatus} options={[{ value: ALL, label: 'All statuses' }, ...['pending', 'approved', 'rejected', 'cancelled', 'approved_lwp'].map((s) => ({ value: s, label: label(s) }))]} />}
        {report !== 'balance' && <Select className="w-48" aria-label="Employee status" value={who} onValueChange={setWho} options={[{ value: 'active', label: 'Active employees only' }, { value: 'all', label: 'All' }, { value: 'inactive', label: 'Inactive only' }]} />}
        <Button variant="outline" className="ml-auto" disabled={!table.body.length} onClick={() => downloadCsv(`leave-${report}-${d.from}-to-${d.to}.csv`, table.head, table.body.map((r) => r.map(String)))}><Download />Export CSV</Button>
        <Button variant="outline" onClick={() => window.print()}>Print</Button>
      </Card>
      {report !== 'balance' && <Tiles items={[['Total requests', total], ['Approved', ok], ['Pending', waiting], ['Rejected', rejected]]} />}
      <Card className="overflow-hidden">
        {!table.body.length ? <EmptyState title="Nothing to show" description="" /> : (
          <Table head={table.head}>{table.body.map((r, i) => <tr key={i}>{r.map((c, j) => <Td key={j} className={j === 0 ? 'font-medium text-navy' : ''}>{c}</Td>)}</tr>)}</Table>
        )}
      </Card>
    </div>
  );
}

export function EncashmentScreen() {
  return <Load name={['encashment']} get={fetchEncashment}>{(d) => <Encash d={d} />}</Load>;
}

function Encash({ d }: { d: EncashmentData }) {
  const run = useRunAndReload(['hr']);
  const hr = useQuery({ queryKey: ['live', 'hr', 'encash-approvals'], queryFn: fetchEncashApprovals, retry: false });
  const [type, setType] = React.useState(d.options[0] ? String(d.options[0].leave_type_id) : '');
  const [days, setDays] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [rule, setRule] = React.useState<EncashRule | null>(null);
  const option = d.options.find((o) => String(o.leave_type_id) === type);
  const n = Number(days);

  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-4">
        <div><h2 className="font-semibold text-navy">Cash in leave</h2><p className="text-sm text-text-secondary">Turn days you have not used into pay. The days are set aside while a request waits for a decision.</p></div>
        {!d.options.length || d.per_day === null ? <p className="text-sm">{d.reason ?? 'Nothing to cash in yet.'}</p> : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Select className="w-48" aria-label="Leave type" value={type} onValueChange={setType} options={d.options.map((o) => ({ value: String(o.leave_type_id), label: `${o.leave_type} (${o.days} days left)` }))} />
              <Input aria-label="Days to cash in" type="number" min={0.5} step={0.5} max={option?.days} className="w-36" placeholder="Days" value={days} onChange={(e) => setDays(e.target.value)} />
              <div className="min-w-52 flex-1"><Input aria-label="Reason" placeholder="Reason (optional)" maxLength={255} value={reason} onChange={(e) => setReason(e.target.value)} /></div>
              <Button disabled={!option || !(n > 0) || n > option.days} onClick={async () => { if (await run(() => askEncashment({ leave_type_id: Number(type), days: n, reason: reason || null }))) { setDays(''); setReason(''); } }}>Send request</Button>
            </div>
            <p className="text-sm text-text-secondary">You can cash in up to {option?.days ?? 0} days.{n > 0 ? ` About ₹${money(n * d.per_day)} will be added to your pay for ${d.month}.` : ''}</p>
          </>
        )}
      </Card>
      <Card className="overflow-hidden">
        <h2 className="border-b border-border p-3 font-semibold text-navy">Your requests</h2>
        {!d.mine.length ? <EmptyState title="No requests yet" description="" /> : (
          <Table head={['Leave type', 'Days', 'Asked on', 'Reason', 'Amount', 'Status', '']}>
            {d.mine.map((r) => (
              <tr key={r.id}>
                <Td className="font-medium text-navy">{r.leave_type}</Td><Td className="tabular">{money(r.days)}</Td><Td>{fmtDate(r.created_at)}</Td><Td>{r.reason}</Td>
                <Td>{r.amount ? `₹${money(r.amount)} · paid with ${r.payroll_month} ${r.payroll_year} pay` : '-'}</Td><Td>{label(r.status)}</Td>
                <Td>{r.status === 'pending' && <Button variant="outline" size="sm" onClick={() => run(() => cancelEncashment(r.id))}>Cancel</Button>}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {hr.data && (
        <>
          <Card className="overflow-hidden">
            <h2 className="border-b border-border p-3 font-semibold text-navy">Waiting for you</h2>
            {!hr.data.waiting.length ? <EmptyState title="Nothing is waiting" description="" /> : (
              <Table head={['Employee', 'Leave type', 'Days', 'Reason', 'Actions']}>
                {hr.data.waiting.map((r) => (
                  <tr key={r.id}>
                    <Td className="font-medium text-navy">{r.name}<span className="block text-support font-normal text-text-secondary">{r.department}</span></Td>
                    <Td>{r.leave_type}</Td><Td className="tabular">{money(r.days)}</Td><Td>{r.reason}</Td>
                    <Td className="whitespace-nowrap">
                      <Button size="sm" onClick={() => run(() => decideEncashment(r.id, 'approved'))}>Approve</Button>{' '}
                      <Button size="sm" variant="outline" onClick={() => run(() => decideEncashment(r.id, 'rejected'))}>Reject</Button>
                    </Td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
          <Card className="overflow-hidden">
            <h2 className="border-b border-border p-3 font-semibold text-navy">Which leave can be cashed in</h2>
            <Table head={['Leave type', 'Days can be cashed in', 'Days a person must keep', 'Most days at a time', '']}>
              {hr.data.rules.map((r) => (
                <tr key={r.leave_type_id}>
                  <Td className="font-medium text-navy">{r.leave_type}</Td><Td>{r.encash ? 'Yes' : 'No'}</Td><Td className="tabular">{r.keep_days}</Td><Td className="tabular">{r.max_days ?? 'No limit'}</Td>
                  <Td><Button variant="ghost" size="icon-sm" aria-label={`Change ${r.leave_type}`} onClick={() => setRule(r)}><Pencil /></Button></Td>
                </tr>
              ))}
            </Table>
          </Card>
        </>
      )}
      {rule && <RecordForm title={rule.leave_type} onClose={() => setRule(null)} initial={{ encash: rule.encash ? '1' : '0', keep_days: rule.keep_days, max_days: rule.max_days }}
        fields={[{ key: 'encash', label: 'Days can be cashed in', type: 'select', required: true, options: [{ value: '1', label: 'Yes' }, { value: '0', label: 'No' }] },
          { key: 'keep_days', label: 'Days a person must keep', type: 'number' }, { key: 'max_days', label: 'Most days to cash in at a time', type: 'number' }]}
        onSave={(values) => run(async () => saveEncashRule({ ...(await values()), leave_type_id: rule.leave_type_id }))} />}
    </div>
  );
}
