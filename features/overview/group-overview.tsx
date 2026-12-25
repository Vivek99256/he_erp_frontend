'use client';
import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Building2, Percent, Users, Wallet } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { KpiCard } from '@/components/cards/kpi-card';
import { AnalyticsCard } from '@/components/cards/cards';
import { GroupedBars } from '@/components/charts/charts';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { LazySection } from '@/components/ui/lazy-section';
import { Alert } from '@/components/ui/alert';
import { useSession } from '@/hooks/use-session';
import { useUIStore } from '@/stores/ui-store';
import { fmtInt, fmtLakh, MOCK_NOTICE, rngFor } from '@/lib/mock/gen';
import type { CustomProps } from '@/features/engine/types';

/** Mock for GET /api/v1/group/overview: the server computes every total, the browser never adds up. */
async function fetchOverview(year: string, institutes: { id: string; name: string; short: string; termClosed?: boolean }[]) {
  await new Promise((r) => setTimeout(r, 400));
  const rows = institutes.map((i) => { const r = rngFor(`${i.id}|${year}`); const students = r.int(700, 1800); const billed = students * r.int(52000, 88000); const collected = Math.round(billed * (0.68 + r.next() * 0.26)); return { ...i, students, billed, collected, attendance: r.int(79, 93), faculty: Math.round(students / r.int(12, 18)) }; });
  const totals = { students: rows.reduce((a, r) => a + r.students, 0), collected: rows.reduce((a, r) => a + r.collected, 0), billed: rows.reduce((a, r) => a + r.billed, 0), faculty: rows.reduce((a, r) => a + r.faculty, 0), attendance: Math.round(rows.reduce((a, r) => a + r.attendance, 0) / Math.max(rows.length, 1)) };
  return { rows, totals };
}

export function GroupOverview({ label }: CustomProps) {
  const { data: session } = useSession(); const year = useUIStore((s) => s.academicYear); const setInstitution = useUIStore((s) => s.setInstitution); const setGroupView = useUIStore((s) => s.setGroupView);
  const institutes = session?.institutions ?? [];
  const demo = !!session && !session.live;
  const q = useQuery({ queryKey: ['group-overview', year, institutes.map((i) => i.id).join()], queryFn: () => fetchOverview(year, institutes), enabled: demo && institutes.length > 0 });
  const d = q.data;
  // every figure below is generated; there is no group overview endpoint yet
  if (session?.live) return <><PageHeader title={label} /><Alert variant="info" title="Not available yet">The group overview is not connected to the ERP yet. Choose an institute, or "All institutes", and open the dashboard to see live figures.</Alert></>;
  return (
    <>
      <PageHeader title={label} description={`${session?.group?.name ?? 'Group'}: every institute in one view for AY ${year}.`} />
      <Alert variant="info" className="mb-4" title="Server-computed totals">In the live app these figures come from GET /api/v1/group/overview. Laravel derives the institute list from the token and checks it against the group, so the browser cannot ask for another group's data.</Alert>
      <section aria-label="Group totals" className="stagger mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {!d ? Array.from({ length: 4 }).map((_, i) => <KpiCard key={i} loading title="" value="" icon={null} />) : <>
          <KpiCard title="Students" value={fmtInt(d.totals.students)} icon={<Users />} description={`Across ${d.rows.length} institutes`} />
          <KpiCard title="Fees collected" value={fmtLakh(d.totals.collected)} icon={<Wallet />} description={`Of ${fmtLakh(d.totals.billed)} billed`} />
          <KpiCard title="Avg. attendance" value={`${d.totals.attendance}%`} icon={<Percent />} description="Last 30 days" />
          <KpiCard title="Faculty" value={fmtInt(d.totals.faculty)} icon={<Building2 />} description="Active across the group" />
        </>}
      </section>
      <div className="grid grid-cols-12 gap-4">
        <AnalyticsCard className="col-span-12 xl:col-span-5" title="Students by institute" loading={!d}>{d && <GroupedBars data={d.rows.map((r) => ({ name: r.short, students: r.students }))} xKey="name" series={[{ key: 'students', label: 'Students' }]} />}</AnalyticsCard>
        <AnalyticsCard className="col-span-12 xl:col-span-7" title="Fee collection by institute" description="Billed vs collected" loading={!d}>{d && <GroupedBars data={d.rows.map((r) => ({ name: r.short, Billed: +(r.billed / 1e7).toFixed(2), Collected: +(r.collected / 1e7).toFixed(2) }))} xKey="name" series={[{ key: 'Billed', label: 'Billed (₹ Cr)' }, { key: 'Collected', label: 'Collected (₹ Cr)' }]} />}</AnalyticsCard>
        <LazySection className="col-span-12" minHeight={240}>
          <Card className="overflow-hidden">
            <div className="border-b border-border px-5 py-3"><h2 className="text-card-title text-navy">Institutes</h2></div>
            {!d ? <div className="space-y-2 p-5"><Skeleton className="h-8 w-full" /><Skeleton className="h-8 w-full" /></div> : (
              <div className="overflow-x-auto"><table className="w-full min-w-[45rem] text-sm"><thead><tr className="border-b border-border bg-background/80 text-left text-support font-semibold uppercase tracking-wide text-text-secondary">{['Institute', 'Term', 'Students', 'Fees collected', 'Attendance', ''].map((h) => <th key={h} scope="col" className="px-4 py-2.5">{h}</th>)}</tr></thead>
                <tbody>{d.rows.map((r) => (
                  <tr key={r.id} className="border-b border-border last:border-0 hover:bg-primary-soft/40">
                    <td className="px-4 py-3"><p className="font-medium">{r.name}</p><p className="text-support text-subtle">{r.short}</p></td>
                    <td className="px-4 py-3">{r.termClosed ? <StatusBadge status="Closed" /> : <StatusBadge status="Open" />}</td>
                    <td className="tabular px-4 py-3">{fmtInt(r.students)}</td><td className="tabular px-4 py-3">{fmtLakh(r.collected)} <Badge variant="neutral" className="ml-1">{Math.round((r.collected / r.billed) * 100)}%</Badge></td>
                    <td className="tabular px-4 py-3">{r.attendance}%</td>
                    <td className="px-4 py-3 text-right"><Button asChild size="sm" variant="outline" disabled={r.termClosed}><Link href="/overview/dashboard/executive" onClick={() => { setInstitution(r.id); setGroupView(false); }}>Open institute</Link></Button></td>
                  </tr>))}</tbody></table></div>)}
          </Card>
        </LazySection>
      </div>
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
