import { announcements, attendanceByDept, deptPerformance, enrollmentTrend, feeCollection, feeSplit, recentActivities, sparkline, upcomingExams } from '@/lib/mock/data';
import { fmtInt, rngFor } from '@/lib/mock/gen';
import { liveGet } from '@/lib/api/live';

/**
 * Live figures from Laravel GET /api/v1/dashboard/summary for the chosen institute and year. Laravel leaves out every
 * figure the user has no menu right for, so a missing key means "do not show", never zero.
 */
export interface DashboardSummary {
  students?: number;
  students_by_standard?: { name: string; students: number }[];
  enrollment_trend?: { month: string; students: number }[];
  staff?: number;
  fees?: { receipts: number; collected: number };
  fees_by_month?: { month: string; amount: number; receipts: number }[];
  fee_mix?: { name: string; value: number }[];
  attendance?: number;
  attendance_by_dept?: { dept: string; present: number; absent: number }[];
  announcements?: { title: string; date: string; tag: string }[];
  placement_rate?: number | null;
  upcoming_exams?: { title: string; date: string; standard: string | null }[];
  pass_rate?: number | null;
}
export const fetchDashboardSummary = () => liveGet<{ data: DashboardSummary }>('dashboard/summary').then((r) => r.data);

/**
 * MOCK service for the demo (no backend) dashboard only; the live dashboard never calls it. Real API: GET /api/v1/dashboard/{view}?institute=&year= (the server computes every total).
 * Figures vary by institute and year so the switchers visibly refetch. Latency is simulated so loading states show.
 */
export async function fetchDashboard(scope: string, year: string) {
  await new Promise((r) => setTimeout(r, 450));
  const r = rngFor(`${scope}|${year}`);
  const k = scope === 'group' ? 1 : 0.22 + r.next() * 0.3;
  const scale = (n: number) => Math.round(n * k);
  const yearBack = year === '2026-27' ? 1 : year === '2025-26' ? 0.94 : 0.88;
  return {
    totals: { students: fmtInt(scale(4730 * yearBack)), attendance: `${(84 + r.next() * 6).toFixed(1)}%`, fees: `₹${(3.2 * k * yearBack).toFixed(2)} Cr`, pass: `${(88 + r.next() * 6).toFixed(1)}%`, faculty: fmtInt(scale(312)), placement: `${r.int(68, 86)}%` },
    enrollmentTrend: enrollmentTrend.map((e) => ({ ...e, students: scale(e.students * yearBack), target: scale(e.target * yearBack) })),
    attendanceByDept,
    feeCollection: feeCollection.map((f) => ({ ...f, collected: +(f.collected * k).toFixed(1), pending: +(f.pending * k).toFixed(1) })),
    deptPerformance, feeSplit, upcomingExams, recentActivities, announcements,
    spark: [sparkline(3), sparkline(5), sparkline(7), sparkline(2), sparkline(4), sparkline(6)],
  };
}
