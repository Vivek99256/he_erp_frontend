'use client';
import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { History, Play } from 'lucide-react';
import { MetricCard } from '@/components/cards/cards';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { StatusBadge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/checkbox';
import { fmtDate, rngFor } from '@/lib/mock/gen';
import type { CustomProps } from '@/features/engine/types';
import { toast } from '@/stores/toast-store';
import { BASE_DATE, Page, addDays, hhmm, sampleToast } from './shared';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const clock = (h: string, m: string) => { const hh = Number(h); const ap = hh >= 12 ? 'pm' : 'am'; return `${hh % 12 || 12}:${m.padStart(2, '0')} ${ap}`; };

/** Plain-words reading of a 5-field cron expression. Covers the shapes used by the sample tasks. */
export function cronInWords(expr: string): string {
  const [m, h, dom, , dow] = expr.split(' ');
  if (m.startsWith('*/') && h === '*') return `Every ${m.slice(2)} minutes`;
  if (h.startsWith('*/') && m === '0') return `Every ${h.slice(2)} hours`;
  const at = clock(h, m);
  if (dom !== '*') return `${dom === '1' ? 'On the 1st' : `On day ${dom}`} of every month at ${at}`;
  if (dow === '*') return `Every day at ${at}`;
  if (dow === '1-5') return `Weekdays at ${at}`;
  return `Every ${DAYS[Number(dow)] ?? dow} at ${at}`;
}

interface Task { id: string; name: string; module: string; cron: string; next: string; nextTime: string; last: string; lastStatus: string; duration: string }
const TASKS: { name: string; module: string; cron: string }[] = [
  { name: 'Fee due reminders', module: 'Finance', cron: '0 9 * * *' },
  { name: 'Daily attendance summary', module: 'Attendance', cron: '30 18 * * 1-5' },
  { name: 'Database backup', module: 'Platform', cron: '0 2 * * *' },
  { name: 'Library overdue notices', module: 'Library', cron: '0 8 * * 1' },
  { name: 'Biometric punch sync', module: 'Attendance', cron: '*/15 * * * *' },
  { name: 'Hostel mess billing', module: 'Hostel', cron: '0 6 1 * *' },
  { name: 'Scheduled reports mail-out', module: 'Reports', cron: '0 7 * * 1' },
  { name: 'Expired document check', module: 'Registry', cron: '0 */6 * * *' },
];

export function SchedulesScreen({ label }: CustomProps) {
  const tasks = React.useMemo<Task[]>(() => {
    const r = rngFor('platform|schedules');
    return TASKS.map((t, i) => ({ id: `JOB-${i + 1}`, ...t, next: addDays(BASE_DATE, r.int(0, 3)), nextTime: hhmm(r.int(0, 23), r.pick([0, 15, 30])), last: addDays(BASE_DATE, -r.int(0, 2)), lastStatus: r.weighted(['Success', 'Failed', 'Processing'], [10, 1, 1]), duration: `${r.int(2, 140)} s` }));
  }, []);
  const [on, setOn] = React.useState<Record<string, boolean>>(() => Object.fromEntries(TASKS.map((t, i) => [`JOB-${i + 1}`, i !== 6])));
  const cols = React.useMemo<ColumnDef<Task, any>[]>(() => [
    { accessorKey: 'name', header: 'Task', cell: ({ row }) => <div><p className="font-medium">{row.original.name}</p><p className="text-support text-subtle">{row.original.module}</p></div> },
    { id: 'schedule', header: 'Schedule', accessorFn: (t) => cronInWords(t.cron), cell: ({ row }) => <div><p>{cronInWords(row.original.cron)}</p><code className="tabular text-support text-subtle">{row.original.cron}</code></div> },
    { id: 'next', header: 'Next run', accessorFn: (t) => `${t.next} ${t.nextTime}`, cell: ({ row }) => on[row.original.id] ? <span className="tabular">{fmtDate(row.original.next)} {row.original.nextTime}</span> : <span className="text-subtle">Paused</span> },
    { id: 'last', header: 'Last run', accessorFn: (t) => t.last, cell: ({ row }) => <span className="tabular text-subtle">{fmtDate(row.original.last)} ({row.original.duration})</span> },
    { accessorKey: 'lastStatus', header: 'Last status', filterFn: 'equalsString', cell: ({ getValue }) => <StatusBadge status={getValue<string>()} /> },
    { id: 'enabled', header: 'Enabled', enableSorting: false, cell: ({ row }) => <Switch checked={on[row.original.id]} aria-label={`Enable ${row.original.name}`} onCheckedChange={(v) => { setOn((s) => ({ ...s, [row.original.id]: v })); toast.success(`${row.original.name} ${v ? 'enabled' : 'paused'}`, 'Sample screen: no server is connected'); }} /> },
  ], [on]);
  return (
    <Page title={label} description="Recurring background tasks. Schedules are written as cron expressions and shown here in plain words.">
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Scheduled tasks" value={String(tasks.length)} />
        <MetricCard label="Enabled" value={String(Object.values(on).filter(Boolean).length)} />
        <MetricCard label="Failed last run" value={String(tasks.filter((t) => t.lastStatus === 'Failed').length)} hint="Open the run history to see why" />
        <MetricCard label="Next run" value={fmtDate(tasks.map((t) => t.next).sort()[0])} />
      </div>
      <EnterpriseDataTable<Task> columns={cols} data={tasks} getRowId={(t) => t.id} exportName="scheduled-tasks" searchPlaceholder="Search tasks..."
        filters={[{ id: 'lastStatus', label: 'Last status', type: 'select', options: ['Success', 'Failed', 'Processing'].map((v) => ({ value: v, label: v })) }]}
        rowActions={[{ label: 'Run now', icon: <Play />, onClick: (t) => sampleToast(`${t.name} queued`) }, { label: 'View run history', icon: <History />, onClick: (t) => sampleToast(`History of ${t.name}`) }]} />
    </Page>
  );
}
