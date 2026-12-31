'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, CircleAlert, Database, Info, Siren } from 'lucide-react';
import { KpiCard } from '@/components/cards/kpi-card';
import { AnalyticsCard } from '@/components/cards/cards';
import { GroupedBars } from '@/components/charts/charts';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { useSession } from '@/hooks/use-session';
import { fmtInt, fmtMoney } from '@/lib/mock/gen';
import { fetchBrainSummary, type BrainCoverage, type BrainSignal, type BrainSummary } from '@/services/brain';

const yearLabel = (y: number) => `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
const SEVERITY = {
  high: { label: 'High', icon: Siren, box: 'bg-danger/10 text-danger-fg' },
  medium: { label: 'Medium', icon: AlertTriangle, box: 'bg-primary-soft text-primary' },
  low: { label: 'Low', icon: Info, box: 'bg-primary-soft text-text-secondary' },
} as const;

/** One request feeds all three pages, so their numbers always agree. */
function BrainPage({ children }: { children: (d: BrainSummary) => React.ReactNode }) {
  const { data: session } = useSession(); const { ready, institute_id, syear } = useLive();
  const q = useQuery({ queryKey: ['live', 'brain', session?.user.id, institute_id, syear], queryFn: fetchBrainSummary, enabled: ready });
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  if (!q.data) return <div className="space-y-4"><Skeleton className="h-28 w-full" /><Skeleton className="h-64 w-full" /></div>;
  return <div className="space-y-6">{children(q.data)}</div>;
}

function SignalCard({ s, selected }: { s: BrainSignal; selected: number }) {
  const tone = SEVERITY[s.severity];
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-support font-semibold ${tone.box}`}><tone.icon className="size-3.5" aria-hidden />{tone.label}</span>
        <Badge variant="info">{s.area}</Badge>
        {s.year !== null && s.year !== selected && <Badge>Data from {yearLabel(s.year)}</Badge>}
      </div>
      <h3 className="mt-2 text-card-title text-navy">{s.title}</h3>
      <p className="mt-1 text-sm text-text-secondary">{s.why}</p>
      <dl className="mt-3 space-y-2 text-sm">
        <div><dt className="font-semibold text-navy">Evidence</dt><dd className="text-text-secondary">{s.evidence}</dd></div>
        <div><dt className="font-semibold text-navy">Suggested action</dt><dd className="text-text-secondary">{s.action}</dd></div>
      </dl>
      {s.items.length > 0 && <ul className="mt-3 divide-y divide-border rounded-control border border-border">{s.items.map((i) => (
        <li key={i.label} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"><span className="font-medium">{i.label}</span><span className="text-text-secondary">{i.value}</span></li>
      ))}</ul>}
    </Card>
  );
}

function Signals({ list, selected }: { list: BrainSignal[]; selected: number }) {
  if (list.length === 0) return <Card className="flex items-center gap-3 p-5 text-sm"><CheckCircle2 className="size-5 text-primary" aria-hidden />No rule found a problem in the data available for this institute.</Card>;
  return <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">{list.map((s) => <SignalCard key={s.key} s={s} selected={selected} />)}</div>;
}

const STATUS: Record<BrainCoverage['status'], string> = { available: 'Available', older: 'Older year', missing: 'No records' };

export function OverviewView() {
  return <BrainPage>{(d) => {
    const have = d.coverage.filter((c) => c.status !== 'missing').length;
    const high = d.signals.filter((s) => s.severity === 'high').length;
    return (
      <>
        <section aria-label="Key metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <KpiCard title="Signals found" value={fmtInt(d.signals.length)} icon={<CircleAlert />} description={`Academic year ${yearLabel(d.syear)}`} />
          <KpiCard title="High priority" value={high ? fmtInt(high) : 'None'} icon={<Siren />} description="Act on these first" />
          <KpiCard title="Data coverage" value={`${have} of ${d.coverage.length}`} icon={<Database />} description="Modules with records" />
        </section>
        <section aria-label="Top signals"><h2 className="mb-3 text-section text-navy">Needs attention</h2><Signals list={d.signals.slice(0, 4)} selected={d.syear} /></section>
        <AnalyticsCard title="Data used by the Brain" description="Every module checked for your institute">
          <ul className="divide-y divide-border">{d.coverage.map((c) => (
            <li key={c.key} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <div><p className="font-medium">{c.label}</p>{c.status === 'missing' && <p className="text-support text-text-secondary">{c.action}</p>}</div>
              <div className="flex items-center gap-2">
                {c.status !== 'missing' && <span className="tabular text-text-secondary">{fmtInt(c.records)} records{c.year !== null ? ` · ${yearLabel(c.year)}` : ''}</span>}
                <Badge variant={c.status === 'available' ? 'info' : undefined}>{STATUS[c.status]}</Badge>
              </div>
            </li>
          ))}</ul>
        </AnalyticsCard>
      </>
    );
  }}</BrainPage>;
}

export function SignalsView() {
  return <BrainPage>{(d) => <Signals list={d.signals} selected={d.syear} />}</BrainPage>;
}

export function DepartmentsView() {
  return <BrainPage>{(d) => {
    const { rows, years } = d.departments;
    if (rows.length === 0) return <Card className="p-5 text-sm text-text-secondary">No course has students yet. Add courses in Academic Masters and enrol students.</Card>;
    const chart = rows.filter((r) => r.attendance !== undefined).map((r) => ({ name: r.name, attendance: r.attendance! }));
    return (
      <>
        <p className="text-sm text-text-secondary">
          {[years.students && `Students ${yearLabel(years.students)}`, years.attendance && `Attendance ${yearLabel(years.attendance)}`, years.fees && `Fees ${yearLabel(years.fees)}`].filter(Boolean).join(' · ')}
        </p>
        {chart.length > 0 && <AnalyticsCard title="Attendance by course" description="Present lectures (%)"><GroupedBars data={chart} xKey="name" series={[{ key: 'attendance', label: 'Attendance %' }]} /></AnalyticsCard>}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">{rows.map((r) => (
          <Card key={r.id} className="p-5">
            <h3 className="text-card-title text-navy">{r.name}</h3>
            <dl className="mt-3 space-y-1.5 text-sm">
              {([
                ['Students', r.students === undefined ? undefined : fmtInt(r.students)],
                ['Attendance', r.attendance === undefined ? undefined : `${r.attendance}%`],
                ['Below 75%', r.low_attendance ? `${fmtInt(r.low_attendance)} students` : undefined],
                ['Fees collected', r.fees_collected === undefined ? undefined : fmtMoney(r.fees_collected)],
              ] as const).filter(([, v]) => v !== undefined).map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-text-secondary">{k}</dt><dd className="tabular font-semibold text-navy">{v}</dd></div>)}
            </dl>
          </Card>
        ))}</div>
      </>
    );
  }}</BrainPage>;
}
