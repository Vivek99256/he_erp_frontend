'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Search, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import { fetchEarlyGoingReport, fetchHrmsAttendanceReport } from '@/services/attendance';
import { toast } from '@/stores/toast-store';
import type { CustomProps } from '@/features/engine/types';

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const lines = [
    headers.map((h) => `"${String(h).replace(/"/g, '""')}"`).join(','),
    ...rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  toast.success('Exported', `${rows.length} rows downloaded.`);
}

/* ── Staff / HRMS Attendance Report ─────────────────────────────────────────── */
export function HrmsAttendanceReportScreen(_props: CustomProps) {
  const { ready, institute_id } = useLive();
  const { data: lookups } = useAcademicLookups();

  const [fromDate, setFromDate] = React.useState(() => `${new Date().toISOString().slice(0, 7)}-01`);
  const [toDate, setToDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [userId, setUserId] = React.useState('');
  const [applied, setApplied] = React.useState<{ fromDate: string; toDate: string; userId?: number; seq: number } | null>(null);

  const teachers = lookups?.teachers ?? [];

  const q = useQuery({
    queryKey: ['live', 'att-hrms', institute_id, applied],
    queryFn: () =>
      fetchHrmsAttendanceReport({
        from_date: applied!.fromDate,
        to_date: applied!.toDate,
        user_id: applied!.userId,
      }),
    enabled: ready && applied !== null,
    staleTime: 30_000,
  });

  const rows = applied ? (q.data?.rows ?? []) : [];

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setApplied((p) => ({
              fromDate,
              toDate,
              userId: Number(userId) || undefined,
              seq: (p?.seq ?? 0) + 1,
            }));
          }}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <Field label="From Date">
            {(a) => <DatePicker id={a.id} value={fromDate} onValueChange={setFromDate} />}
          </Field>
          <Field label="To Date">
            {(a) => <DatePicker id={a.id} value={toDate} onValueChange={setToDate} />}
          </Field>
          <Field label="Staff / Employee (optional)">
            {(a) => (
              <Select
                id={a.id}
                value={userId || '__all'}
                onValueChange={(v) => setUserId(v === '__all' ? '' : v)}
                options={[
                  { value: '__all', label: 'All Staff' },
                  ...teachers.map((t) => ({ value: String(t.id), label: t.name })),
                ]}
              />
            )}
          </Field>
          <div className="flex items-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={rows.length === 0}
              onClick={() =>
                downloadCsv(
                  'staff-attendance-report.csv',
                  ['Code', 'Staff Name', 'Date', 'Punch In', 'Punch Out', 'Duration', 'In Note', 'Out Note'],
                  rows.map((r) => [
                    r.user_code ?? '',
                    r.name,
                    r.day,
                    r.punchin_time ?? '-',
                    r.punchout_time ?? '-',
                    r.duration ?? '-',
                    r.in_note ?? '',
                    r.out_note ?? '',
                  ]),
                )
              }
            >
              <Download className="size-3.5" />
              Export CSV
            </Button>
            <Button type="submit" size="sm">
              <Search className="size-3.5" />
              Search
            </Button>
          </div>
        </form>
      </Card>

      {!applied ? (
        <Card className="p-8 text-center text-sm text-text-secondary">
          <Users className="mx-auto mb-2 size-7 text-text-muted" />
          Select Date range and click <strong>Search</strong> to view Staff Attendance Report.
        </Card>
      ) : (
        <>
          {q.data?.truncated && (
            <Alert variant="warning" title="Showing the first 5,000 records">
              {q.data.total.toLocaleString('en-IN')} records match. Narrow the date range or pick a staff member to see the rest.
            </Alert>
          )}
          <Card className="overflow-hidden">
          {q.isLoading ? (
            <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-text-secondary">No staff attendance logs found for this period.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[45rem] border-collapse text-left text-sm tabular">
                <thead>
                  <tr className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                    <th className="px-4 py-2.5">Code</th>
                    <th className="px-4 py-2.5">Staff Name</th>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Punch In</th>
                    <th className="px-4 py-2.5">Punch Out</th>
                    <th className="px-4 py-2.5">Duration</th>
                    <th className="px-4 py-2.5">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className="px-4 py-2.5 text-text-secondary">{r.user_code || '-'}</td>
                      <td className="px-4 py-2.5 font-medium">{r.name}</td>
                      <td className="px-4 py-2.5">{r.day}</td>
                      <td className="px-4 py-2.5">{r.punchin_time || '-'}</td>
                      <td className="px-4 py-2.5">{r.punchout_time || '-'}</td>
                      <td className="px-4 py-2.5">{r.duration || '-'}</td>
                      <td className="px-4 py-2.5 text-text-secondary">{r.in_note || r.out_note || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          </Card>
        </>
      )}
    </div>
  );
}

/* ── Early Going Report ─────────────────────────────────────────────────────── */
export function EarlyGoingReportScreen(_props: CustomProps) {
  const { ready, institute_id } = useLive();
  const { data: lookups } = useAcademicLookups();

  const [fromDate, setFromDate] = React.useState(() => `${new Date().toISOString().slice(0, 7)}-01`);
  const [toDate, setToDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [userId, setUserId] = React.useState('');
  const [beforeTime, setBeforeTime] = React.useState('');
  const [applied, setApplied] = React.useState<{
    fromDate: string;
    toDate: string;
    userId?: number;
    beforeTime?: string;
    seq: number;
  } | null>(null);

  const teachers = lookups?.teachers ?? [];

  const q = useQuery({
    queryKey: ['live', 'att-early-going', institute_id, applied],
    queryFn: () =>
      fetchEarlyGoingReport({
        from_date: applied!.fromDate,
        to_date: applied!.toDate,
        user_id: applied!.userId,
        before_time: applied!.beforeTime || undefined,
      }),
    enabled: ready && applied !== null,
    staleTime: 30_000,
  });

  const rows = applied ? (q.data?.rows ?? []) : [];

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setApplied((p) => ({
              fromDate,
              toDate,
              userId: Number(userId) || undefined,
              beforeTime: beforeTime || undefined,
              seq: (p?.seq ?? 0) + 1,
            }));
          }}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          <Field label="From Date">
            {(a) => <DatePicker id={a.id} value={fromDate} onValueChange={setFromDate} />}
          </Field>
          <Field label="To Date">
            {(a) => <DatePicker id={a.id} value={toDate} onValueChange={setToDate} />}
          </Field>
          <Field label="Staff / Employee (optional)">
            {(a) => (
              <Select
                id={a.id}
                value={userId || '__all'}
                onValueChange={(v) => setUserId(v === '__all' ? '' : v)}
                options={[
                  { value: '__all', label: 'All Staff' },
                  ...teachers.map((t) => ({ value: String(t.id), label: t.name })),
                ]}
              />
            )}
          </Field>
          <Field label="Punch out before (optional)" helper="Empty = each staff member's own out time">
            {(a) => <Input {...a} type="time" value={beforeTime} onChange={(e) => setBeforeTime(e.target.value)} />}
          </Field>
          <div className="flex items-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={rows.length === 0}
              onClick={() =>
                downloadCsv(
                  'early-going-report.csv',
                  ['Code', 'Staff Name', 'Date', 'Punch In', 'Punch Out', 'Expected Out', 'Duration', 'Out Note'],
                  rows.map((r) => [
                    r.user_code ?? '',
                    r.name,
                    r.day,
                    r.punchin_time ?? '-',
                    r.punchout_time ?? '-',
                    r.expected_out ?? '-',
                    r.duration ?? '-',
                    r.out_note ?? '',
                  ]),
                )
              }
            >
              <Download className="size-3.5" />
              Export CSV
            </Button>
            <Button type="submit" size="sm">
              <Search className="size-3.5" />
              Search
            </Button>
          </div>
        </form>
      </Card>

      {!applied ? (
        <Card className="p-8 text-center text-sm text-text-secondary">
          <Users className="mx-auto mb-2 size-7 text-text-muted" />
          Select Date range and threshold time, then click <strong>Search</strong> to view Early Going Report.
        </Card>
      ) : (
        <>
          {q.data?.truncated && (
            <Alert variant="warning" title="Showing the first 5,000 records">
              {q.data.total.toLocaleString('en-IN')} records match. Narrow the date range or pick a staff member to see the rest.
            </Alert>
          )}
          <Card className="overflow-hidden">
          {q.isLoading ? (
            <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-text-secondary">
              {applied.beforeTime
                ? 'No staff punched out before that time in this range.'
                : 'No staff left before their own set out time. Enter a cut-off time to check everybody against one time.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[43.75rem] border-collapse text-left text-sm tabular">
                <thead>
                  <tr className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                    <th className="px-4 py-2.5">Code</th>
                    <th className="px-4 py-2.5">Staff Name</th>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Punch In</th>
                    <th className="px-4 py-2.5">Punch Out</th>
                    <th className="px-4 py-2.5">Expected Out</th>
                    <th className="px-4 py-2.5">Duration</th>
                    <th className="px-4 py-2.5">Out Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className="px-4 py-2.5 text-text-secondary">{r.user_code || '-'}</td>
                      <td className="px-4 py-2.5 font-medium">{r.name}</td>
                      <td className="px-4 py-2.5">{r.day}</td>
                      <td className="px-4 py-2.5">{r.punchin_time || '-'}</td>
                      <td className="px-4 py-2.5 font-semibold text-warning-fg">{r.punchout_time || '-'}</td>
                      <td className="px-4 py-2.5">{r.expected_out || '-'}</td>
                      <td className="px-4 py-2.5">{r.duration || '-'}</td>
                      <td className="px-4 py-2.5 text-text-secondary">{r.out_note || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          </Card>
        </>
      )}
    </div>
  );
}
