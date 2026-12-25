'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { MetricCard } from '@/components/cards/cards';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { LazySection } from '@/components/ui/lazy-section';
import { useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import { fmtInt } from '@/lib/mock/gen';
import { fetchInternshipDashboard, fetchInternshipPolicy } from '@/services/internships';
import type { CustomProps } from '@/features/engine/types';

export function InternshipDashboardScreen(_props: CustomProps) {
  const { ready, institute_id, syear } = useLive();
  const { data: lookups } = useAcademicLookups();
  const [gradeId, setGradeId] = React.useState('');
  const [typeId, setTypeId] = React.useState('');
  const [status, setStatus] = React.useState('');

  const policyQuery = useQuery({
    queryKey: ['live', 'internships', 'policy', institute_id],
    queryFn: fetchInternshipPolicy,
    enabled: ready,
  });

  const dashQuery = useQuery({
    queryKey: ['live', 'internships', 'dashboard', institute_id, syear, gradeId, typeId, status],
    queryFn: () => fetchInternshipDashboard({ grade_id: gradeId || undefined, type_id: typeId || undefined, status: status || undefined }),
    enabled: ready,
  });

  const d = dashQuery.data;
  const maxFunnel = Math.max(1, ...(d?.funnel ?? []).map((f) => f.count));
  const maxType = Math.max(1, ...(d?.by_type ?? []).map((t) => t.count));

  const exportCsv = () => {
    if (!d) return;
    const lines = [
      'Metric,Value',
      `Students required,${d.kpis.students_required}`,
      `In internship,${d.kpis.in_internship}`,
      `Completed,${d.kpis.completed}`,
      `Pending evaluation,${d.kpis.pending_evaluation}`,
      `Non-compliant,${d.kpis.non_compliant}`,
      `Average stipend,${d.kpis.avg_stipend}`,
      `Compliance %,${d.kpis.compliance_pct}%`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `internship-compliance-${syear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!ready || dashQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 w-full rounded-card" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-card" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters & Export */}
      <Card className="p-3.5">
        <div data-density="compact" className="group/form flex flex-wrap items-end gap-2.5">
          <Field label="Department / Section" className="min-w-[10rem] flex-1">
            {(a) => (
              <Select
                {...a}
                value={gradeId || '__all'}
                onValueChange={(v) => setGradeId(v === '__all' ? '' : v)}
                options={[{ value: '__all', label: 'All departments' }, ...(lookups?.sections ?? []).map((s) => ({ value: String(s.id), label: s.title }))]}
              />
            )}
          </Field>
          <Field label="Internship Type" className="min-w-[10rem] flex-1">
            {(a) => (
              <Select
                {...a}
                value={typeId || '__all'}
                onValueChange={(v) => setTypeId(v === '__all' ? '' : v)}
                options={[{ value: '__all', label: 'All policy types' }, ...(policyQuery.data?.types ?? []).map((t) => ({ value: String(t.id), label: t.name }))]}
              />
            )}
          </Field>
          <Field label="Lifecycle Status" className="min-w-[9.375rem] flex-1">
            {(a) => (
              <Select
                {...a}
                value={status || '__all'}
                onValueChange={(v) => setStatus(v === '__all' ? '' : v)}
                options={[
                  { value: '__all', label: 'All stages' },
                  { value: 'allocated', label: 'Allocated' },
                  { value: 'joined', label: 'Joined' },
                  { value: 'ongoing', label: 'Ongoing' },
                  { value: 'under_evaluation', label: 'Under evaluation' },
                  { value: 'completed', label: 'Completed' },
                ]}
              />
            )}
          </Field>
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="size-3.5" />
            Export CSV
          </Button>
        </div>
      </Card>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <MetricCard label="Students required" value={fmtInt(d?.kpis.students_required ?? 0)} hint="Per mandatory policy" />
        <MetricCard label="In internship" value={fmtInt(d?.kpis.in_internship ?? 0)} hint="Allocated to eval" />
        <MetricCard label="Completed" value={fmtInt(d?.kpis.completed ?? 0)} hint={`${d?.kpis.compliance_pct ?? 0}% compliance`} />
        <MetricCard label="Pending evaluation" value={fmtInt(d?.kpis.pending_evaluation ?? 0)} hint="Faculty / industry due" />
        <MetricCard label="Non-compliant" value={fmtInt(d?.kpis.non_compliant ?? 0)} hint="Required, not placed" />
        <MetricCard label="Avg stipend" value={`₹${fmtInt(d?.kpis.avg_stipend ?? 0)}`} hint="Monthly (paid)" />
      </div>

      {/* Compliance Gauge + Status Funnel + Distribution */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="p-4 lg:col-span-4">
          <h3 className="text-sm font-semibold text-navy">Policy Compliance</h3>
          <p className="text-support text-text-secondary">Mandatory students who have completed internship requirements.</p>
          <div className="mt-4 flex items-center justify-between">
            <span className="font-display text-3xl font-bold tabular text-navy">{d?.kpis.compliance_pct ?? 0}%</span>
            <Badge variant={(d?.kpis.compliance_pct ?? 0) >= 75 ? 'success' : 'warning'}>
              {d?.kpis.completed ?? 0} / {d?.kpis.students_required ?? 0} completed
            </Badge>
          </div>
          <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-background">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.min(100, d?.kpis.compliance_pct ?? 0)}%` }} />
          </div>
        </Card>

        <Card className="p-4 lg:col-span-4">
          <h3 className="text-sm font-semibold text-navy">Status Funnel</h3>
          <div className="mt-3 space-y-2.5">
            {(d?.funnel ?? []).map((item) => (
              <div key={item.stage} className="space-y-1">
                <div className="flex justify-between text-support">
                  <span className="font-medium text-foreground">{item.stage}</span>
                  <span className="tabular text-text-secondary">{item.count}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-background">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${(item.count / maxFunnel) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-4 lg:col-span-4">
          <h3 className="text-sm font-semibold text-navy">Distribution by Type</h3>
          <div className="mt-3 space-y-2.5">
            {(d?.by_type ?? []).length === 0 ? (
              <p className="text-support text-text-secondary">No active internship records match the filter.</p>
            ) : (
              (d?.by_type ?? []).map((item) => (
                <div key={item.type_id} className="space-y-1">
                  <div className="flex justify-between text-support">
                    <span className="truncate font-medium text-foreground">{item.name}</span>
                    <span className="tabular text-text-secondary">{item.count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-background">
                    <div className="h-full rounded-full bg-navy dark:!bg-sky" style={{ width: `${(item.count / maxType) * 100}%` }} />
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Pending Action Lists + Top Companies */}
      <LazySection minHeight={200}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Card className="p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-navy">Logbooks awaiting review</h3>
              <Badge variant="warning" className="tabular">{d?.pending.logbooks.length ?? 0}</Badge>
            </div>
            <ul className="space-y-2 text-support">
              {(d?.pending.logbooks ?? []).length === 0 && <li className="text-text-secondary">All caught up.</li>}
              {(d?.pending.logbooks ?? []).map((l) => (
                <li key={l.id} className="flex justify-between gap-2 rounded-control border border-border px-2.5 py-1.5">
                  <span className="truncate font-medium">{l.student}</span>
                  <span className="shrink-0 text-text-secondary">{l.label}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-navy">Evaluations due</h3>
              <Badge variant="info" className="tabular">{d?.pending.evaluations.length ?? 0}</Badge>
            </div>
            <ul className="space-y-2 text-support">
              {(d?.pending.evaluations ?? []).length === 0 && <li className="text-text-secondary">No pending evaluations.</li>}
              {(d?.pending.evaluations ?? []).map((ev) => (
                <li key={ev.record_id} className="flex justify-between gap-2 rounded-control border border-border px-2.5 py-1.5">
                  <span className="truncate font-medium">{ev.student}</span>
                  <span className="truncate text-text-secondary">{ev.company}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-navy">Reports / Viva pending</h3>
              <Badge variant="neutral" className="tabular">{d?.pending.vivas.length ?? 0}</Badge>
            </div>
            <ul className="space-y-2 text-support">
              {(d?.pending.vivas ?? []).length === 0 && <li className="text-text-secondary">No vivas pending.</li>}
              {(d?.pending.vivas ?? []).map((v) => (
                <li key={v.record_id} className="flex justify-between gap-2 rounded-control border border-border px-2.5 py-1.5">
                  <span className="truncate font-medium">{v.student}</span>
                  <Badge variant="neutral">{v.viva_status.replace('_', ' ')}</Badge>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-navy">By host company</h3>
              <Badge variant="neutral" className="tabular">{d?.by_company.length ?? 0}</Badge>
            </div>
            <ul className="space-y-2 text-support">
              {(d?.by_company ?? []).map((c) => (
                <li key={c.company} className="flex justify-between gap-2 rounded-control border border-border px-2.5 py-1.5">
                  <span className="truncate font-medium">{c.company}</span>
                  <span className="tabular text-text-secondary">{c.count}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </LazySection>
    </div>
  );
}
