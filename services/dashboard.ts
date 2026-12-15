import { announcements, attendanceByDept, deptPerformance, enrollmentTrend, feeCollection, feeSplit, recentActivities, sparkline, upcomingExams } from '@/lib/mock/data';
import { fmtInt, fmtMoney, rngFor } from '@/lib/mock/gen';
import { liveGet } from '@/lib/api/live';

/** Live totals from Laravel GET /api/v1/dashboard/summary (students, staff, fees collected for the chosen institute and year). */
export interface LiveSummary { students: number; staff: number; fees: { receipts: number; collected: number } }
const inr = (n: number) => (n >= 1e7 ? `₹${(n / 1e7).toFixed(2)} Cr` : n >= 1e5 ? `₹${(n / 1e5).toFixed(2)} L` : fmtMoney(n));

/**
 * MOCK service for the dashboard. Real API: GET /api/v1/dashboard/{view}?institute=&year= (the server computes every total).
 * Figures vary by institute and year so the switchers visibly refetch. Latency is simulated so loading states show.
 */
export async function fetchDashboard(scope: string, year: string, live = false) {
  const summary = live ? (await liveGet<{ data: LiveSummary }>('dashboard/summary')).data : undefined;
  await new Promise((r) => setTimeout(r, live ? 0 : 450));
  const r = rngFor(`${scope}|${year}`);
  const k = scope === 'group' ? 1 : 0.22 + r.next() * 0.3;
  const scale = (n: number) => Math.round(n * k);
  const yearBack = year === '2026-27' ? 1 : year === '2025-26' ? 0.94 : 0.88;
  return {
    live: summary ? { students: fmtInt(summary.students), staff: fmtInt(summary.staff), fees: inr(summary.fees.collected), receipts: fmtInt(summary.fees.receipts) } : undefined,
    totals: { students: fmtInt(scale(4730 * yearBack)), attendance: `${(84 + r.next() * 6).toFixed(1)}%`, fees: `₹${(3.2 * k * yearBack).toFixed(2)} Cr`, pass: `${(88 + r.next() * 6).toFixed(1)}%`, faculty: fmtInt(scale(312)), placement: `${r.int(68, 86)}%` },
    enrollmentTrend: enrollmentTrend.map((e) => ({ ...e, students: scale(e.students * yearBack), target: scale(e.target * yearBack) })),
    attendanceByDept,
    feeCollection: feeCollection.map((f) => ({ ...f, collected: +(f.collected * k).toFixed(1), pending: +(f.pending * k).toFixed(1) })),
    deptPerformance, feeSplit, upcomingExams, recentActivities, announcements,
    spark: [sparkline(3), sparkline(5), sparkline(7), sparkline(2), sparkline(4), sparkline(6)],
  };
}
