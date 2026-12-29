'use client';
import * as React from 'react';
import Link from 'next/link';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { useMenu } from '@/hooks/use-menu';
import { fmtDate } from '@/lib/mock/gen';
import { fetchCompetencyDashboard } from '@/services/competency-dashboard';
import { Loading } from './shared';

const ALL = 'all';

function Bars({ points, empty }: { points: { label: string; value: number }[]; empty: string }) {
  const max = Math.max(...points.map((p) => p.value), 0);
  if (!max) return <p className="text-sm text-text-secondary">{empty}</p>;
  return (
    <ul className="space-y-1.5">
      {points.map((p) => (
        <li key={p.label} className="grid grid-cols-[7rem_minmax(0,1fr)_3rem] items-center gap-2 text-sm">
          <span className="truncate text-text-secondary" title={p.label}>{p.label}</span>
          <span className="h-2.5 rounded-full bg-background"><span className="block h-2.5 rounded-full bg-primary" style={{ width: `${(p.value / max) * 100}%` }} /></span>
          <span className="text-right tabular text-navy">{p.value}</span>
        </li>
      ))}
    </ul>
  );
}

/** People & Competency > Capability Intelligence > Dashboard. */
export function CompetencyDashboardScreen() {
  const { ready } = useLive();
  const { items } = useMenu();
  const [department, setDepartment] = React.useState(ALL);
  const [role, setRole] = React.useState(ALL);
  const [chart, setChart] = React.useState('months');
  const record = useQuery({ queryKey: ['live', 'competency-dashboard', department, role], queryFn: () => fetchCompetencyDashboard(department === ALL ? '' : department, role === ALL ? '' : role), enabled: ready, placeholderData: keepPreviousData });
  const d = record.data;
  if (record.isError) return <Card><ErrorState description={(record.error as Error).message} onRetry={() => record.refetch()} /></Card>;
  if (!d) return <Card><Loading /></Card>;
  const href = (legacy: string) => items.find((i) => i.legacy === legacy)?.href;
  const s = d.standing;

  const Row = ({ label, value, to }: { label: string; value: number; to: string }) => {
    const link = href(to);
    return (
      <li className="flex items-center justify-between gap-3 py-2 text-sm">
        {link ? <Link href={link} className="text-navy hover:text-primary hover:underline">{label}</Link> : <span className="text-navy">{label}</span>}
        <span className="font-semibold tabular text-navy">{value}</span>
      </li>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Select className="w-48" aria-label="Department" value={department} onValueChange={setDepartment} options={[{ value: ALL, label: 'All departments' }, ...d.filters.departments.map((x) => ({ value: String(x.id), label: x.name }))]} />
        <Select className="w-48" aria-label="Job role" value={role} onValueChange={setRole} options={[{ value: ALL, label: 'All job roles' }, ...d.filters.roles.map((x) => ({ value: String(x.id), label: x.name }))]} />
      </div>
      <h2 className="font-semibold text-navy">Where we stand</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {[['People meeting every requirement', `${s.complete} of ${s.people}`], ['Role requirements met', `${s.met} of ${s.required}`], ['Competencies with a gap', String(s.competencies_with_gap)]].map(([label, value]) => (
          <Card key={label} className="p-4"><p className="text-support text-text-secondary">{label}</p><p className="text-2xl font-semibold tabular text-navy">{value}</p></Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <h3 className="font-semibold text-navy">Waiting for your decision</h3>
          <ul className="divide-y divide-border">
            <Row label="Approvals" value={d.decisions.approvals} to="competency_audit.index" />
            <Row label="Ratings proposed by assessments" value={d.decisions.ratings} to="competency_assessments.index" />
            <Row label="Development plans" value={d.decisions.plans} to="competency_development.index" />
            <Row label="Certificates to verify" value={d.decisions.certificates} to="competency_certifications.index" />
          </ul>
        </Card>
        <Card className="p-4">
          <h3 className="font-semibold text-navy">Do these next</h3>
          <ul className="divide-y divide-border">
            <Row label="Job roles with no requirements" value={d.next.roles_without_requirements} to="competency_framework.index" />
            <Row label="Gaps with no course" value={d.next.gaps_without_course} to="competency_gaps.index" />
            <Row label="Requirements nobody has rated" value={d.next.unrated} to="competency_profiles.index" />
            <Row label="Expired certificates" value={d.next.expired_certificates} to="competency_certifications.index" />
            <Row label="Overdue development plans" value={d.next.overdue_plans} to="competency_development.index" />
          </ul>
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3 p-4">
          <Tabs value={chart} onValueChange={setChart}>
            <TabsList aria-label="Chart"><TabsTrigger value="months">By month</TabsTrigger><TabsTrigger value="levels">By level</TabsTrigger><TabsTrigger value="due">Coming due</TabsTrigger></TabsList>
          </Tabs>
          {chart === 'months' && <><h3 className="font-semibold text-navy">Ratings over time</h3><Bars points={d.months} empty="No rating has changed in the last six months." /></>}
          {chart === 'levels' && <><h3 className="font-semibold text-navy">How people are rated</h3><Bars points={d.levels} empty="Nobody has been rated yet." /></>}
          {chart === 'due' && (
            <>
              <h3 className="font-semibold text-navy">Coming due in 90 days</h3>
              {d.due.length === 0 ? <p className="text-sm text-text-secondary">Nothing is due.</p> : (
                <ul className="divide-y divide-border">
                  {d.due.map((x, i) => <li key={i} className="flex justify-between gap-3 py-1.5 text-sm"><span className="text-navy">{x.title}<span className="block text-support text-text-secondary">{x.kind}</span></span><span className="whitespace-nowrap text-text-secondary">{fmtDate(x.date)}</span></li>)}
                </ul>
              )}
            </>
          )}
        </Card>
        <Card className="space-y-3 p-4">
          <h3 className="font-semibold text-navy">Where the gaps are</h3>
          <Bars points={d.gaps.map((g) => ({ label: g.name, value: g.people }))} empty="Nobody who has been rated is below a requirement." />
          {href('competency_gaps.index') && <Link href={href('competency_gaps.index')!} className="text-sm font-medium text-primary hover:underline">Open Gap Inbox</Link>}
        </Card>
      </div>
      <Card className="p-4">
        <h3 className="font-semibold text-navy">Recent activity</h3>
        {d.recent.length === 0 ? <p className="text-sm text-text-secondary">Nothing recorded yet.</p> : (
          <ul className="divide-y divide-border">
            {d.recent.map((r) => <li key={r.id} className="py-2 text-sm"><p className="text-navy">{r.description}</p><p className="text-support text-text-secondary">{[r.first_name, r.last_name].filter(Boolean).join(' ')} · {fmtDate(r.created_at)}</p></li>)}
          </ul>
        )}
        {href('competency_audit.index') && <Link href={href('competency_audit.index')!} className="text-sm font-medium text-primary hover:underline">See all activity</Link>}
      </Card>
    </div>
  );
}
