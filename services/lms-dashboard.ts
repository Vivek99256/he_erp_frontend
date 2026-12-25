import { liveGet } from '@/lib/api/live';

/** LMS + PAL > Teach/Learn > LMS dashboard. */

export interface Score { obtain: number; total: number; percent: number }
export type ScorePart = Score & { title: string };
export type DashboardSubject = Score & { subject_id: number; name: string; exams: ScorePart[]; chapters: ScorePart[] };
export interface LmsDashboard {
  student: { id: number; name: string; enrollment_no: string | null };
  standard: { id: number; name: string };
  standard_count: number;
  timeline: { standard: string; syear: number }[];
  past: { label: string; subjects: (Score & { name: string })[] }[];
  subjects: DashboardSubject[];
}

export const fetchLmsDashboard = (student: number, standard_id: number) => liveGet<{ data: LmsDashboard }>(`lms/dashboard/${student}`, { standard_id }).then((r) => r.data);
