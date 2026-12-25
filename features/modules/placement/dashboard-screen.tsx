'use client';
import * as React from 'react';
import { BadgeCheck, Briefcase, GraduationCap, IndianRupee, UserCheck, Users } from 'lucide-react';
import { KpiCard } from '@/components/cards/kpi-card';
import { Donut, GroupedBars } from '@/components/charts/charts';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { HEAD, Stat, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { view, type Dashboard, type Kpi } from '@/services/placement';
import { day, Gate, lpa, Panel, usePlacementQuery, words } from './common';

interface Analytics {
  trend: { season: string; placed: number; average: number; median: number; highest: number; offers: number }[];
  top: { company: string; hires: number; highest: number }[];
  distribution: { label: string; count: number }[];
  sectors: Record<string, number> | [];
  ctc: { highest: number; average: number; median: number; lowest: number; count: number };
}

export function PlacementDashboardScreen() {
  const [season, setSeason] = React.useState('');
  const [mode, setMode] = React.useState('');
  const q = usePlacementQuery(['dashboard', season, mode], () => view<Dashboard>('dashboard', { season_id: season, view: mode }));
  return (
    <Gate q={q}>
      {({ data }) => (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <Field label="Placement season" className="w-60">
              {(a) => <Select {...a} value={season || String(data.season_id ?? '')} onValueChange={setSeason} options={data.seasons} placeholder="No season yet" />}
            </Field>
            {data.view !== 'coordinator' && (
              <Tabs value={data.view} onValueChange={setMode}>
                <TabsList><TabsTrigger value="management">Operations</TabsTrigger><TabsTrigger value="principal">Analytics</TabsTrigger></TabsList>
              </Tabs>
            )}
          </div>
          {data.kpi && <Operations kpi={data.kpi} actions={data.actions} />}
          {data.analytics && <AnalyticsView a={data.analytics as unknown as Analytics} />}
        </div>
      )}
    </Gate>
  );
}

function Operations({ kpi, actions }: { kpi: Kpi; actions?: Record<string, number> }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard title="Registered students" value={String(kpi.registered)} icon={<Users />} description={`${kpi.verified} verified`} />
        <KpiCard title="Eligible for a drive" value={String(kpi.eligible)} icon={<UserCheck />} description={`${kpi.active_drives} drive${kpi.active_drives === 1 ? '' : 's'} active`} />
        <KpiCard title="Placed" value={String(kpi.placed)} icon={<GraduationCap />} description={`${kpi.placed_percent}% placed · ${kpi.unplaced} not yet`} />
        <KpiCard title="Offers made" value={String(kpi.offers_made)} icon={<Briefcase />} description={`${kpi.pending_offer_verification} to verify`} />
        <KpiCard title="Average CTC" value={lpa(kpi.ctc.average)} icon={<IndianRupee />} description={`Highest ${lpa(kpi.ctc.highest)} · median ${lpa(kpi.ctc.median)}`} />
        <KpiCard title="Profiles to verify" value={String(kpi.pending_verification)} icon={<BadgeCheck />} description="Waiting for a check" />
      </div>
      {actions && (
        <Panel title="Students who need a nudge">
          <div className="grid gap-3 sm:grid-cols-3">{Object.entries(actions).map(([k, v]) => <Stat key={k} label={words(k)} value={v} />)}</div>
        </Panel>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="By course">
          {kpi.departments.length === 0 ? <p className="text-sm text-text-secondary">No registrations in this season.</p> : (
            <div className="overflow-x-auto">
              <table className={TABLE}>
                <thead className={HEAD}><tr><th className={TH}>Course</th><th className={`${TH} text-right`}>Registered</th><th className={`${TH} text-right`}>Placed</th><th className={`${TH} text-right`}>Not placed</th><th className={`${TH} text-right`}>%</th></tr></thead>
                <tbody className="divide-y divide-border">{kpi.departments.map((d) => (
                  <tr key={d.course}><td className={TD}>{d.course}</td><td className={`${TD} text-right`}>{d.total}</td><td className={`${TD} text-right`}>{d.placed}</td><td className={`${TD} text-right`}>{d.unplaced}</td><td className={`${TD} text-right`}>{d.percent}</td></tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </Panel>
        <Panel title="Coming up">
          {kpi.upcoming.length === 0 ? <p className="text-sm text-text-secondary">Nothing is scheduled.</p> : (
            <ul className="space-y-2">{kpi.upcoming.map((u, i) => (
              <li key={i} className="flex flex-wrap gap-x-3 text-sm"><span className="w-28 tabular text-text-secondary">{day(u.date)}</span><span className="font-medium">{u.title}</span><span className="text-text-secondary">{u.type}{u.time ? ` · ${u.time}` : ''}</span></li>
            ))}</ul>
          )}
        </Panel>
      </div>
    </>
  );
}

function AnalyticsView({ a }: { a: Analytics }) {
  const sectors = Object.entries(Array.isArray(a.sectors) ? {} : a.sectors).map(([name, value]) => ({ name, value }));
  const none = <p className="text-sm text-text-secondary">No placement in this season yet.</p>;
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Highest CTC" value={lpa(a.ctc.highest)} /><Stat label="Average CTC" value={lpa(a.ctc.average)} />
        <Stat label="Median CTC" value={lpa(a.ctc.median)} /><Stat label="Lowest CTC" value={lpa(a.ctc.lowest)} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Season by season">
          {a.trend.length === 0 ? none : <GroupedBars data={a.trend} xKey="season" series={[{ key: 'placed', label: 'Placed' }, { key: 'offers', label: 'Offers' }]} />}
        </Panel>
        <Panel title="Package slabs">
          {a.ctc.count === 0 ? none : <GroupedBars data={a.distribution.map((d) => ({ label: d.label, count: d.count }))} xKey="label" series={[{ key: 'count', label: 'Students' }]} />}
        </Panel>
        <Panel title="Top recruiters">
          {a.top.length === 0 ? none : (
            <table className={TABLE}>
              <thead className={HEAD}><tr><th className={TH}>Company</th><th className={`${TH} text-right`}>Hires</th><th className={`${TH} text-right`}>Highest CTC</th></tr></thead>
              <tbody className="divide-y divide-border">{a.top.map((t) => <tr key={t.company}><td className={TD}>{t.company}</td><td className={`${TD} text-right`}>{t.hires}</td><td className={`${TD} text-right`}>{lpa(t.highest)}</td></tr>)}</tbody>
            </table>
          )}
        </Panel>
        <Panel title="Hires by sector">{sectors.length === 0 ? none : <Donut data={sectors} />}</Panel>
      </div>
    </>
  );
}
