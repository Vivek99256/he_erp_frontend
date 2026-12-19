'use client';
import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Briefcase, CalendarCheck2, ClipboardCheck, CreditCard, FileCheck2, GraduationCap, Megaphone, Percent, UserPlus, Users, Wallet } from 'lucide-react';
import { KpiCard } from '@/components/cards/kpi-card';
import { AnalyticsCard } from '@/components/cards/cards';
import { AreaTrend, Donut, GroupedBars } from '@/components/charts/charts';
import { Timeline } from '@/components/ui/timeline';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LazySection } from '@/components/ui/lazy-section';
import { ErrorState } from '@/components/ui/states';
import { fetchDashboard } from '@/services/dashboard';
import { useSession, usePermission } from '@/hooks/use-session';
import { useLive } from '@/hooks/use-live';
import { useUIStore } from '@/stores/ui-store';

const quick = [
  { label: 'Add student', icon: UserPlus, href: '/academics/students/add', perm: 'students:create' },
  { label: 'Mark attendance', icon: CalendarCheck2, href: '/academics/attendance/mark', perm: 'attendance:mark' },
  { label: 'Collect fee', icon: CreditCard, href: '/finance/fees/collection', perm: 'fees:view' },
  { label: 'Create exam', icon: FileCheck2, href: '/examination/schedule/create', perm: 'exams:create' },
  { label: 'New notice', icon: Megaphone, href: '/administration/communication/notices', perm: 'communication:view' },
  { label: 'Placement drives', icon: Briefcase, href: '/career/placements/drives', perm: 'placements:view' },
];

export function Dashboard({ view = 'executive' }: { view?: 'executive' | 'academic' | 'financial' }) {
  const { data: session } = useSession(); const { can } = usePermission();
  const year = useUIStore((s) => s.academicYear); const institutionId = useUIStore((s) => s.institutionId); const groupView = useUIStore((s) => s.groupView);
  const scope = groupView && session?.group?.isGroupAdmin ? 'group' : institutionId;
  // Query key carries institute and year, so switching either refetches (gap in the sample, map section 8.3).
  const { live, ready } = useLive();
  const q = useQuery({ queryKey: ['dashboard', scope, year, live], queryFn: () => fetchDashboard(scope, year, live), enabled: !!session && (!live || ready) });
  const d = q.data; const loading = q.isPending;
  const hr = new Date().getHours(); const greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  // With the backend connected, students / staff / fees are real; the other tiles stay sample values (labelled) until their APIs exist.
  const L = d?.live; const sampleTag = (t: string) => (live ? `${t} (sample)` : t);
  const kpis = [
    { title: 'Total students', value: L?.students ?? d?.totals.students ?? '-', icon: <Users />, trend: L ? undefined : 6.2, description: L ? 'Enrolled this year' : 'Enrolled this year', href: '/academics/students/directory', show: view !== 'financial' },
    { title: 'Avg. attendance', value: d?.totals.attendance ?? '-', icon: <Percent />, trend: 1.1, description: sampleTag('Last 30 days'), href: '/academics/attendance/register', show: view !== 'financial' },
    { title: 'Fees collected', value: L?.fees ?? '₹3.2 Cr', icon: <Wallet />, trend: L ? undefined : 8.4, description: L ? `${L.receipts} receipts this year` : 'Of ₹4.1 Cr billed', href: '/finance/fees/collection', show: view !== 'academic' && can('fees:view') },
    { title: 'Pass percentage', value: d?.totals.pass ?? '-', icon: <GraduationCap />, trend: -0.8, description: sampleTag('Last semester'), href: '/examination/results/analysis', show: view !== 'financial' },
    { title: L ? 'Active staff' : 'Faculty strength', value: L?.staff ?? d?.totals.faculty ?? '-', icon: <ClipboardCheck />, trend: L ? undefined : 2.3, description: L ? 'Teaching and non-teaching' : 'Active faculty', href: '/hr/faculty/directory', show: view === 'executive' },
    { title: 'Placement rate', value: d?.totals.placement ?? '-', icon: <Briefcase />, trend: 4.5, description: sampleTag('Final-year batch'), href: '/career/placements/drives', show: view === 'executive' },
  ].filter((k) => k.show);
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  return (
    <div className="space-y-5">
      <Card className="relative overflow-hidden border-primary/15 bg-primary-soft/60 p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><Badge className="mb-2">Academic year {year}</Badge><h1 className="text-[26px] font-bold leading-9 text-navy md:text-[30px]">{greet}, {session?.user.name.split(' ').slice(0, 2).join(' ') ?? '...'}</h1>
            <p className="text-sm text-text-secondary">Here is how {scope === 'group' ? 'the group' : 'the institute'} is doing today: {view === 'executive' ? 'executive overview' : view === 'academic' ? 'academic overview' : 'financial overview'}.</p></div>
          <div className="flex gap-2"><Button asChild variant="outline"><Link href="/administration/reports/library">View reports</Link></Button>{can('students:create') && <Button asChild><Link href="/academics/students/add"><UserPlus />Add student</Link></Button>}</div>
        </div>
      </Card>

      <section aria-label="Key metrics" className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        {loading ? Array.from({ length: 6 }).map((_, i) => <KpiCard key={i} loading title="" value="" icon={null} />) : kpis.map((k, i) => <Link key={k.title} href={k.href} className="block rounded-card"><KpiCard title={k.title} value={k.value} icon={k.icon} trend={k.trend} description={k.description} sparkline={L && ['Total students', 'Fees collected', 'Active staff'].includes(k.title) ? undefined : d?.spark[i]} /></Link>)}
      </section>
      {L && !loading && <p className="-mt-2 text-support text-subtle">Students, staff and fees are live from the ERP. Attendance, pass rate, placement and the charts below are still sample values until their APIs are connected.</p>}

      <div className="stagger grid grid-cols-12 gap-4">
        {view !== 'financial' && <AnalyticsCard className="col-span-12 xl:col-span-8" title="Student enrollment" description="Monthly headcount vs. target" loading={loading}>{d && <AreaTrend data={d.enrollmentTrend} xKey="month" series={[{ key: 'students', label: 'Enrolled' }, { key: 'target', label: 'Target' }]} />}</AnalyticsCard>}
        {view !== 'academic' && can('fees:view') && <AnalyticsCard className={view === 'financial' ? 'col-span-12 xl:col-span-8' : 'col-span-12 xl:col-span-4'} title="Fee collection" description={'Collected vs. pending (₹ Cr)'} loading={loading}>{d && <GroupedBars data={d.feeCollection} xKey="month" series={[{ key: 'collected', label: 'Collected' }, { key: 'pending', label: 'Pending' }]} stacked />}</AnalyticsCard>}
        {view === 'financial' && <AnalyticsCard className="col-span-12 xl:col-span-4" title="Fee mix" description="Share of collections" loading={loading}>{d && <Donut data={d.feeSplit} />}</AnalyticsCard>}
        <LazySection className="col-span-12" minHeight={260}>
          <div className="grid grid-cols-12 gap-4">
            {view !== 'financial' && <AnalyticsCard className="col-span-12 lg:col-span-6" title="Attendance by department" description="Present vs. absent (%)" loading={loading}>{d && <GroupedBars data={d.attendanceByDept} xKey="dept" series={[{ key: 'present', label: 'Present' }, { key: 'absent', label: 'Absent' }]} stacked />}</AnalyticsCard>}
            {view !== 'financial' && <AnalyticsCard className="col-span-12 lg:col-span-6" title="Department performance" description="Pass rate and average score (%)" loading={loading}>{d && <GroupedBars data={d.deptPerformance} xKey="dept" series={[{ key: 'passRate', label: 'Pass rate' }, { key: 'avgScore', label: 'Avg. score' }]} />}</AnalyticsCard>}
            {view === 'executive' && can('fees:view') && <AnalyticsCard className="col-span-12 md:col-span-6 xl:col-span-4" title="Fee mix" description="Share of collections" loading={loading}>{d && <Donut data={d.feeSplit} />}</AnalyticsCard>}
            <AnalyticsCard className="col-span-12 md:col-span-6 xl:col-span-4" title="Upcoming examinations" loading={loading} action={<Button asChild variant="ghost" size="sm"><Link href="/examination/schedule/calendar">All</Link></Button>}>
              <ul className="divide-y divide-border">{d?.upcomingExams.map((e) => <li key={e.id} className="flex items-center gap-3 py-2.5"><div className="flex size-11 shrink-0 flex-col items-center justify-center rounded-[10px] bg-primary-soft text-primary"><span className="text-[10px] font-semibold uppercase leading-none">{new Date(e.date).toLocaleString('en', { month: 'short' })}</span><span className="tabular text-base font-bold leading-tight">{new Date(e.date).getDate()}</span></div><div className="min-w-0"><p className="truncate text-sm font-medium">{e.title}</p><p className="truncate text-support text-text-secondary">{e.hall} - {e.dept}</p></div></li>)}</ul>
            </AnalyticsCard>
            <AnalyticsCard className="col-span-12 md:col-span-6 xl:col-span-4" title="Recent activities" loading={loading}>{d && <Timeline items={d.recentActivities.map((a) => ({ id: a.id, title: a.title, detail: a.detail, time: a.time, tone: a.tone as 'success' | 'info' | 'warning' }))} />}</AnalyticsCard>
            <AnalyticsCard className="col-span-12 md:col-span-6 xl:col-span-4" title="Announcements" loading={loading}>
              <ul className="space-y-3">{d?.announcements.map((a) => <li key={a.id} className="flex items-start justify-between gap-3 rounded-control border border-border p-3"><div><p className="text-sm font-medium">{a.title}</p><p className="text-support text-text-secondary">{a.date}</p></div><Badge variant="info">{a.tag}</Badge></li>)}</ul>
            </AnalyticsCard>
            <Card className="col-span-12 p-5"><h2 className="mb-3 text-card-title text-navy">Quick actions</h2>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{quick.filter((a) => can(a.perm)).map((a) => <motion.div key={a.label} whileHover={{ y: -2 }} transition={{ duration: 0.2 }}><Link href={a.href} className="flex flex-col items-center gap-2 rounded-card border border-border bg-background/50 p-4 text-center text-sm font-medium transition-colors hover:border-primary hover:bg-primary-soft hover:text-primary"><a.icon className="size-6 text-primary" aria-hidden />{a.label}</Link></motion.div>)}</div>
            </Card>
          </div>
        </LazySection>
      </div>
    </div>
  );
}
