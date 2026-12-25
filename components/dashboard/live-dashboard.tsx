'use client';
import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Briefcase, CalendarCheck2, ClipboardCheck, CreditCard, FileCheck2, GraduationCap, Megaphone, Percent, UserPlus, Users, Wallet } from 'lucide-react';
import { KpiCard } from '@/components/cards/kpi-card';
import { AnalyticsCard } from '@/components/cards/cards';
import { AreaTrend, Donut, GroupedBars } from '@/components/charts/charts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/states';
import { fmtInt, fmtMoney } from '@/lib/mock/gen';
import { categoryHref } from '@/lib/categories';
import { liveScreens } from '@/lib/live-menu';
import { fetchDashboardSummary } from '@/services/dashboard';
import { useLive } from '@/hooks/use-live';
import { useMenu } from '@/hooks/use-menu';
import { useSession } from '@/hooks/use-session';
import { useUIStore } from '@/stores/ui-store';
import { MyBoxes } from './my-boxes';

/** Shortcuts, each tied to the ERP menu page it opens. */
const QUICK = [
  { label: 'Add student', icon: UserPlus, link: 'add_student.index' },
  { label: 'Mark attendance', icon: CalendarCheck2, link: 'students_attendance.index' },
  { label: 'Collect fee', icon: CreditCard, link: 'fees_collect.index' },
  { label: 'Create exam', icon: FileCheck2, link: 'exam_creation.index' },
  { label: 'New notice', icon: Megaphone, link: 'circular.index' },
  { label: 'Placement drives', icon: Briefcase, link: 'placement.drives.index' },
];

/**
 * The page for a legacy menu link, only when the menu the server sent for this user holds it (and its screen is built).
 * The first of the given links that matches wins.
 */
function useMenuHref() {
  const { items } = useMenu(); const { data: session } = useSession();
  return (...links: string[]) => {
    for (const link of links) {
      const item = items.find((i) => i.legacy === link && i.opId);
      if (item) return `/m/${item.id}`;
      if (!liveScreens[link]) continue;
      // master setup pages of a submenu are not menu items: they open as a tab of that submenu's Master Setup page
      for (const [l2Id, groups] of Object.entries(session?.rightMenus ?? {})) {
        const child = groups.flatMap((g) => g.children).find((c) => c.link === link);
        if (child && items.some((i) => i.id === l2Id && i.level === 2)) return `${categoryHref(l2Id, 'master-setup')}?tab=${child.id}`;
      }
    }
    return undefined;
  };
}

const inr = (n: number) => (n >= 1e7 ? `₹${(n / 1e7).toFixed(2)} Cr` : n >= 1e5 ? `₹${(n / 1e5).toFixed(2)} L` : fmtMoney(n));
const monthLabel = (ym: string) => new Date(`${ym}-01T00:00:00Z`).toLocaleString('en', { month: 'short', year: 'numeric', timeZone: 'UTC' });

/**
 * Dashboard on the real backend: every widget is a server answer or is not shown. Figures the user has no menu right
 * for are not in the response at all, so their cards and charts are simply absent.
 */
export function LiveDashboard({ view }: { view: 'executive' | 'academic' | 'financial' }) {
  const { data: session } = useSession(); const href = useMenuHref();
  const year = useUIStore((s) => s.academicYear);
  const { ready, institute_id, syear, term_id } = useLive();
  // the user id keeps one user's figures from being shown to the next from the cache
  const q = useQuery({ queryKey: ['live', 'dashboard', session?.user.id, institute_id, syear, term_id], queryFn: fetchDashboardSummary, enabled: ready });
  const d = q.data; const loading = q.isPending;
  const hr = new Date().getHours(); const greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';

  const students = view !== 'financial' ? d?.students : undefined;
  const attendance = view !== 'financial' ? d?.attendance : undefined;
  const fees = view !== 'academic' ? d?.fees : undefined;
  const staff = view === 'executive' ? d?.staff : undefined;
  const placement = view === 'executive' ? d?.placement_rate : undefined;
  const passRate = view !== 'financial' ? d?.pass_rate : undefined;
  const kpis = [
    students !== undefined && { title: 'Total students', value: fmtInt(students), icon: <Users />, description: 'Enrolled this year', href: href('search_student.index', 'add_student.index') },
    attendance !== undefined && { title: 'Avg. attendance', value: attendance === null ? 'No data' : `${attendance}%`, icon: <Percent />, description: 'Last 30 days', href: href('students_attendance.index') },
    fees && { title: 'Fees collected', value: inr(fees.collected), icon: <Wallet />, description: `${fmtInt(fees.receipts)} receipts this year`, href: href('fees_collection_report.index', 'fees_collect.index') },
    passRate !== undefined && { title: 'Pass percentage', value: passRate === null ? 'No data' : `${passRate}%`, icon: <GraduationCap />, description: 'All recorded results, 40% cutoff', href: href('result_report.index', 'student-result.index') },
    staff !== undefined && { title: 'Active staff', value: fmtInt(staff), icon: <ClipboardCheck />, description: 'Teaching and non-teaching', href: href('add_user.index', 'user_report.index') },
    placement !== undefined && { title: 'Placement rate', value: placement === null ? 'No data' : `${placement}%`, icon: <Briefcase />, description: 'This placement season', href: href('placement.dashboard') },
  ].filter((k) => !!k);

  const enrollmentTrend = view !== 'financial' ? d?.enrollment_trend ?? [] : [];
  const byMonth = view !== 'academic' ? d?.fees_by_month ?? [] : [];
  const feeMix = view !== 'academic' ? d?.fee_mix ?? [] : [];
  const byDept = view !== 'financial' ? d?.attendance_by_dept ?? [] : [];
  const announcements = d?.announcements ?? [];
  const upcomingExams = view !== 'financial' ? d?.upcoming_exams ?? [] : [];
  const peak = Math.max(0, ...byMonth.map((m) => m.amount));
  const [unit, unitLabel] = peak >= 1e7 ? [1e7, '₹ Cr'] : peak >= 1e5 ? [1e5, '₹ lakh'] : [1, '₹'];
  const quick = QUICK.map((a) => ({ ...a, href: href(a.link) })).filter((a) => !!a.href);
  const addStudent = href('add_student.index');

  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  return (
    <div className="space-y-7">
      <Card className="relative overflow-hidden border-primary/15 bg-primary-soft/60 p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><Badge className="mb-2">Academic year {year}</Badge><h1 className="text-[1.625rem] font-bold leading-9 text-navy md:text-[1.875rem]">{greet}, {session?.user.name.split(' ').slice(0, 2).join(' ') ?? '...'}</h1>
            <p className="text-sm text-text-secondary">{institute_id === 'all' ? 'All institutes of the group' : 'Your institute'}: {view === 'executive' ? 'executive overview' : view === 'academic' ? 'academic overview' : 'financial overview'}.</p></div>
          {addStudent && <Button asChild><Link href={addStudent}><UserPlus />Add student</Link></Button>}
        </div>
      </Card>

      {(loading || kpis.length > 0) && (
        <section aria-label="Key metrics" className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {loading ? Array.from({ length: 6 }).map((_, i) => <KpiCard key={i} loading title="" value="" icon={null} />) : kpis.map((k) => {
            const card = <KpiCard title={k.title} value={k.value} icon={k.icon} description={k.description} />;
            return k.href ? <Link key={k.title} href={k.href} className="block rounded-card">{card}</Link> : <div key={k.title}>{card}</div>;
          })}
        </section>
      )}
      {!loading && view === 'financial' && !d?.fees && <Card className="p-5 text-sm text-text-secondary">You do not have access to fee figures. Ask your administrator for a fee report menu right.</Card>}
      {!loading && view !== 'financial' && kpis.length === 0 && <Card className="p-5 text-sm text-text-secondary">No student, fee or staff figures are available to your account on this view.</Card>}

      <section aria-label="Trends and charts">
        <h2 className="mb-3 text-section text-navy">Trends</h2>
        <div className="stagger grid grid-cols-12 gap-4">
        {enrollmentTrend.length > 0 && (
          <AnalyticsCard className={`col-span-12 ${byMonth.length > 0 ? 'xl:col-span-8' : ''}`} title="Student enrollment" description="Total enrolled, running total by month">
            <AreaTrend data={enrollmentTrend.map((m) => ({ month: monthLabel(m.month), students: m.students }))} xKey="month" series={[{ key: 'students', label: 'Enrolled' }]} />
          </AnalyticsCard>
        )}
        {byMonth.length > 0 && (
          <AnalyticsCard className={`col-span-12 ${enrollmentTrend.length > 0 ? 'xl:col-span-4' : ''}`} title="Fee collection" description={`Collected (${unitLabel}), latest months with receipts`}>
            <GroupedBars data={byMonth.map((m) => ({ month: monthLabel(m.month), amount: +(m.amount / unit).toFixed(2) }))} xKey="month" series={[{ key: 'amount', label: `Collected (${unitLabel})` }]} />
          </AnalyticsCard>
        )}
        {byDept.length > 0 && (
          <AnalyticsCard className="col-span-12" title="Attendance by department" description="Present vs. absent (%), last 30 days">
            <GroupedBars data={byDept} xKey="dept" series={[{ key: 'present', label: 'Present' }, { key: 'absent', label: 'Absent' }]} stacked />
          </AnalyticsCard>
        )}
        {feeMix.length > 0 && (
          <AnalyticsCard className="col-span-12 md:col-span-6 xl:col-span-4" title="Fee mix" description="Collected this year, by head">
            <Donut data={feeMix} />
          </AnalyticsCard>
        )}
        {upcomingExams.length > 0 && (
          <AnalyticsCard className="col-span-12 md:col-span-6 xl:col-span-4" title="Upcoming examinations" description="From the exam schedule">
            <ul className="divide-y divide-border">{upcomingExams.map((e, i) => <li key={i} className="flex items-center gap-3 py-2.5"><div className="flex size-11 shrink-0 flex-col items-center justify-center rounded-[10px] bg-primary-soft text-primary"><span className="text-[0.625rem] font-semibold uppercase leading-none">{new Date(e.date).toLocaleString('en', { month: 'short', timeZone: 'UTC' })}</span><span className="tabular text-base font-bold leading-tight">{new Date(e.date).getUTCDate()}</span></div><div className="min-w-0"><p className="truncate text-sm font-medium">{e.title}</p>{e.standard && <p className="truncate text-support text-text-secondary">{e.standard}</p>}</div></li>)}</ul>
          </AnalyticsCard>
        )}
        {announcements.length > 0 && (
          <AnalyticsCard className="col-span-12 md:col-span-6 xl:col-span-4" title="Announcements" description="Latest circulars for your institute">
            <ul className="space-y-3">{announcements.map((a, i) => <li key={i} className="flex items-start justify-between gap-3 rounded-control border border-border p-3"><div><p className="text-sm font-medium">{a.title}</p><p className="text-support text-text-secondary">{a.date}</p></div><Badge variant="info">{a.tag}</Badge></li>)}</ul>
          </AnalyticsCard>
        )}
        {quick.length > 0 && (
          <Card className="col-span-12 p-5"><h3 className="mb-3 text-card-title text-navy">Quick actions</h3>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{quick.map((a) => <Link key={a.label} href={a.href!} className="flex flex-col items-center gap-2 rounded-card border border-border bg-background/50 p-4 text-center text-sm font-medium transition-colors hover:border-primary hover:bg-primary-soft hover:text-primary"><a.icon className="size-6 text-primary" aria-hidden />{a.label}</Link>)}</div>
          </Card>
        )}
        </div>
      </section>

      <MyBoxes />
    </div>
  );
}
