import { liveGet } from '@/lib/api/live';

export interface PlanningReport {
  own_only: boolean;
  totals: { planned: number; due: number; delivered: number; pending: number; upcoming: number; per_week: number };
  subjects: { subject: string; planned: number; due: number; delivered: number; behind: number }[];
  months: { month: string; delivered: number }[];
}

export const fetchPlanningReport = (p: Record<string, number | undefined>) => liveGet<{ data: PlanningReport }>('lms/planning/report', p).then((r) => r.data);
