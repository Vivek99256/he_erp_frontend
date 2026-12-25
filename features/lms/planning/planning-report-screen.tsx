'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChartColumn, Download } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { THEAD, th } from '@/features/inventory/common';
import { useLive } from '@/hooks/use-live';
import { fetchPlanningReport, type PlanningReport } from '@/services/lms-planning-report';
import { useScope } from '../common';

/** LMS + PAL > Curriculum Planning > Planning Reports: how much of the planned lessons has been delivered. */

const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const monthName = (v: string) => new Date(`${v}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });

function Bar({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 truncate font-medium">{label}</span>
        <span className="shrink-0 text-support tabular-nums text-subtle">{note}</span>
      </div>
      <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="mt-1 h-2 overflow-hidden rounded-full bg-background">
        <div className="h-full rounded-full bg-primary" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function download(report: PlanningReport) {
  const cell = (v: string | number) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const lines = [['Subject', 'Planned', 'Due so far', 'Delivered', 'Behind'], ...report.subjects.map((s) => [s.subject, s.planned, s.due, s.delivered, s.behind])];
  const url = URL.createObjectURL(new Blob(['﻿' + lines.map((l) => l.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'lesson-delivery.csv';
  a.click();
  URL.revokeObjectURL(url);
}

export function PlanningReportScreen() {
  const { ready } = useLive();
  const sc = useScope('subject', 'none');
  const params = { standard_id: sc.standard, subject_id: sc.subject };
  const q = useQuery({ queryKey: ['live', 'lms-planning-report', params], queryFn: () => fetchPlanningReport(params), enabled: ready });
  const report = q.data;
  const t = report?.totals;
  const most = Math.max(1, ...(report?.months ?? []).map((m) => m.delivered));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="text-sm text-subtle">Planned lessons against delivered ones{report?.own_only ? ', for your own lesson plans' : ''}.</p>
        <Button variant="outline" size="sm" disabled={!report?.subjects.length} onClick={() => report && download(report)}><Download aria-hidden className="h-4 w-4" /> Download CSV</Button>
      </div>
      {sc.picker}

      {!ready || q.isLoading ? <div className="space-y-3"><Skeleton className="h-24" /><Skeleton className="h-60" /></div>
        : q.error ? <Card><ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></Card>
          : !report || !t || t.planned === 0 ? <Card><EmptyState icon={<ChartColumn aria-hidden />} title="No lesson plans yet" description="The report fills in as lesson plans are added and marked as taught." /></Card>
            : (
              <>
                <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    ['Delivered so far', `${percent(t.delivered, t.due)}%`, `${t.delivered} delivered, ${t.due} due`],
                    ['Lessons planned', String(t.planned), `${t.upcoming} still to come`],
                    ['Waiting', String(t.pending), 'Date passed, not marked as taught'],
                    ['Lessons a week', t.per_week.toFixed(1), 'Between the first and last delivered'],
                  ].map(([label, value, note]) => (
                    <Card key={label} className="p-4">
                      <dt className="text-support font-medium text-subtle">{label}</dt>
                      <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
                      <dd className="mt-0.5 text-support text-subtle">{note}</dd>
                    </Card>
                  ))}
                </dl>

                <div className="grid gap-4 xl:grid-cols-2">
                  <Card className="space-y-3 p-4">
                    <h2 className="font-semibold">Subject completion</h2>
                    {report.subjects.map((s) => <Bar key={s.subject} label={s.subject} value={percent(s.delivered, s.planned)} note={`${s.delivered} of ${s.planned}`} />)}
                  </Card>
                  <Card className="space-y-3 p-4">
                    <h2 className="font-semibold">Lessons delivered each month</h2>
                    {report.months.length === 0 ? <p className="text-sm text-subtle">Nothing has been marked as taught yet.</p>
                      : report.months.map((m) => <Bar key={m.month} label={monthName(m.month)} value={percent(m.delivered, most)} note={String(m.delivered)} />)}
                  </Card>
                </div>

                <Card className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <caption className="px-4 py-3 text-left font-semibold">Schedule status by subject</caption>
                    <thead className={THEAD}><tr><th className={th}>Subject</th><th className={th}>Planned</th><th className={th}>Due so far</th><th className={th}>Delivered</th><th className={th}>Status</th></tr></thead>
                    <tbody className="divide-y divide-border">
                      {report.subjects.map((s) => (
                        <tr key={s.subject}>
                          <td className="px-4 py-2.5 font-medium">{s.subject}</td>
                          <td className="px-4 py-2.5 tabular-nums">{s.planned}</td>
                          <td className="px-4 py-2.5 tabular-nums">{s.due}</td>
                          <td className="px-4 py-2.5 tabular-nums">{s.delivered}</td>
                          <td className="px-4 py-2.5"><Badge variant={s.behind ? 'warning' : 'success'}>{s.behind ? `${s.behind} behind` : 'On track'}</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>
              </>
            )}
    </div>
  );
}
