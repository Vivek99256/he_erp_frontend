'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Download, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { fmtDate } from '@/lib/mock/gen';
import { askOfficeHours, decideOfficeHours, fetchAttendanceMonth, fetchHoursApprovals, fetchOfficeHours, withdrawOfficeHours, type HoursRequest, type WorkDay } from '@/services/hr';
import { downloadCsv } from '@/features/competency/csv';
import { Table, Td } from '@/features/competency/shared';
import { useRunAndReload } from '@/features/talent/use-run';
import { label, Load, Tiles } from './parts';

const ALL = 'all';
const STATUS: Record<string, string> = { present: 'Present', absent: 'Absent', leave: 'On leave', holiday: 'Holiday', weekend: 'Weekly off', incomplete: 'No punch-out', upcoming: '-' };

export function MonthlyAttendanceScreen() {
  const [user, setUser] = React.useState<number>();
  const [department, setDepartment] = React.useState(ALL);
  const [month, setMonth] = React.useState(() => new Date().toISOString().slice(0, 7));
  return (
    <Load name={['attendance', user, month]} get={() => fetchAttendanceMonth(user, month)}>
      {(d) => {
        const staff = d.staff.filter((p) => department === ALL || String(p.department_id) === department);
        const s = d.summary;
        return (
          <div className="space-y-4">
            <Card className="flex flex-wrap items-center gap-2 p-3">
              <Select className="w-48" aria-label="Department" value={department} onValueChange={setDepartment} options={[{ value: ALL, label: 'All departments' }, ...d.departments.map((x) => ({ value: String(x.id), label: x.name }))]} />
              <Select className="w-48" aria-label="Employee" value={String(d.employee.id)} onValueChange={(v) => setUser(Number(v))} options={(staff.some((p) => p.id === d.employee.id) ? staff : [d.employee, ...staff]).map((p) => ({ value: String(p.id), label: p.name }))} />
              <Input aria-label="Month" type="month" className="w-44" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
              <Button variant="outline" className="ml-auto" onClick={() => downloadCsv(`attendance-${d.employee.name}-${month}.csv`, ['Date', 'Day', 'Status', 'Punch in', 'Punch out', 'Working hours', 'Late', 'Shift', 'Note'],
                d.rows.map((r) => [r.date, r.day, STATUS[r.status], r.punch_in, r.punch_out, r.hours, r.late ? 'Yes' : '', r.shift, r.note]))}><Download />Export CSV</Button>
              <Button variant="outline" onClick={() => window.print()}>Print</Button>
            </Card>
            <Tiles items={[['Working days', s.working_days], ['Present', s.present], ['Absent', s.absent], ['Leave', s.leave], ['Late', s.late], ['Holidays', s.holiday], ['Weekends', s.weekend], ['Days in month', s.days_in_month]]} />
            <Card className="overflow-hidden">
              <Table head={['Date', 'Day', 'Status', 'Punch in', 'Punch out', 'Working hours', 'Shift', 'Note']}>
                {d.rows.map((r) => (
                  <tr key={r.date}>
                    <Td className="font-medium text-navy">{fmtDate(r.date)}</Td><Td>{r.day}</Td>
                    <Td>{STATUS[r.status] ?? r.status}{r.late && <span className="ml-1 text-support text-danger">Late</span>}</Td>
                    <Td className="tabular">{r.punch_in ?? '-'}</Td><Td className="tabular">{r.punch_out ?? '-'}</Td><Td className="tabular">{r.hours ?? '-'}</Td>
                    <Td className="tabular">{r.shift ?? '-'}</Td><Td>{r.note ?? '-'}</Td>
                  </tr>
                ))}
              </Table>
            </Card>
          </div>
        );
      }}
    </Load>
  );
}

const hours = (d: WorkDay) => (d.works ? `${d.in ?? '?'} to ${d.out ?? '?'}` : 'Off');

export function OfficeHoursScreen() {
  return <Load name={['office-hours']} get={fetchOfficeHours}>{(d) => <OfficeHours data={d} />}</Load>;
}

function OfficeHours({ data }: { data: { week: WorkDay[]; pending: HoursRequest | null; history: HoursRequest[] } }) {
  const run = useRunAndReload(['hr']);
  const [week, setWeek] = React.useState<WorkDay[]>(data.week);
  const [reason, setReason] = React.useState('');
  const approvals = useQuery({ queryKey: ['live', 'hr', 'hours-approvals'], queryFn: fetchHoursApprovals, retry: false });
  const set = (day: string, patch: Partial<WorkDay>) => setWeek((w) => w.map((x) => (x.day === day ? { ...x, ...patch } : x)));
  const changed = week.filter((d, i) => JSON.stringify(d) !== JSON.stringify(data.week[i]));
  const bad = changed.some((d) => d.works && (!d.in || !d.out || d.out <= d.in));
  const monday = week[0];

  return (
    <div className="space-y-4">
      {data.pending && (
        <Card className="space-y-2 p-4 text-sm">
          <h2 className="font-semibold text-navy">A change is waiting for review</h2>
          <p>{data.pending.reason}</p>
          <p className="text-text-secondary">{data.pending.days.map((d) => `${label(d.day)}: ${hours(d)}`).join(' · ')}</p>
          <Button variant="outline" size="sm" onClick={() => run(() => withdrawOfficeHours(data.pending!.id))}>Withdraw</Button>
        </Card>
      )}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-3">
          <h2 className="font-semibold text-navy">My week: {week.filter((d) => d.works).length} working days</h2>
          <Button variant="outline" size="sm" onClick={() => setWeek((w) => w.map((d, i) => (i > 0 && i < 5 ? { ...d, works: monday.works, in: monday.in, out: monday.out } : d)))}>Apply Monday to Tue–Fri</Button>
        </div>
        <Table head={['Day', 'Working', 'In', 'Out']}>
          {week.map((d) => (
            <tr key={d.day}>
              <Td className="font-medium text-navy">{label(d.day)}</Td>
              <Td><input type="checkbox" aria-label={`${label(d.day)} is a working day`} checked={d.works} onChange={(e) => set(d.day, { works: e.target.checked, in: d.in ?? '09:00', out: d.out ?? '18:00' })} /></Td>
              <Td><Input aria-label={`${label(d.day)} in time`} type="time" className="w-32" disabled={!d.works} value={d.in ?? ''} onChange={(e) => set(d.day, { in: e.target.value || null })} /></Td>
              <Td><Input aria-label={`${label(d.day)} out time`} type="time" className="w-32" disabled={!d.works} value={d.out ?? ''} onChange={(e) => set(d.day, { out: e.target.value || null })} /></Td>
            </tr>
          ))}
        </Table>
        <div className="flex flex-wrap items-center gap-2 border-t border-border p-3">
          <div className="min-w-64 flex-1"><Input aria-label="Why" placeholder="Why should it change?" maxLength={255} value={reason} onChange={(e) => setReason(e.target.value)} /></div>
          <Button disabled={!changed.length || bad || !reason.trim()} onClick={async () => { if (await run(() => askOfficeHours({ reason: reason.trim(), days: changed }))) setReason(''); }}>Send for approval</Button>
        </div>
      </Card>
      {approvals.data && approvals.data.length > 0 && (
        <Card className="overflow-hidden">
          <h2 className="border-b border-border p-3 font-semibold text-navy">Waiting for you</h2>
          <Table head={['Employee', 'Asked for', 'Reason', 'Actions']}>
            {approvals.data.map((r) => (
              <tr key={r.id}>
                <Td className="font-medium text-navy">{r.name}</Td><Td>{r.days.map((d) => `${label(d.day)}: ${hours(d)}`).join(' · ')}</Td><Td>{r.reason}</Td>
                <Td className="whitespace-nowrap">
                  <Button variant="ghost" size="icon-sm" aria-label={`Approve ${r.name}`} onClick={() => run(() => decideOfficeHours(r.id, 'approved'))}><Check /></Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`Reject ${r.name}`} onClick={() => run(() => decideOfficeHours(r.id, 'rejected'))}><X /></Button>
                </Td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
      {data.history.length > 0 && (
        <Card className="space-y-1 p-4 text-sm">
          <h2 className="font-semibold text-navy">Previous requests</h2>
          {data.history.map((r) => <p key={r.id}>{r.status === 'approved' ? 'Approved' : 'Not approved'} · {fmtDate(String(r.created_at))} · {r.reason}{r.reviewer_comment ? ` · ${r.reviewer_comment}` : ''}</p>)}
        </Card>
      )}
    </div>
  );
}
