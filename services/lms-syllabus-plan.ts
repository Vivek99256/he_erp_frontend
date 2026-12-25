import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

export interface SyllabusPlan {
  id: number;
  standard_id: number;
  standard: string;
  subject_id: number;
  subject: string | null;
  curriculum_id: number;
  curriculum: string | null;
  title: string | null;
  objectives: string | null;
  learning_outcomes: string | null;
  suggested_materials: string | null;
  assessment_plan: string | null;
  progress_tracking: number;
}

const base = 'lms/syllabus-plans';
export const fetchSyllabusPlans = (p: Record<string, number | undefined>) => liveGet<{ data: SyllabusPlan[] }>(base, p).then((r) => r.data);
export const fetchPlanCurricula = (p: { standard_id: number; subject_id: number }) => liveGet<{ data: { id: number; name: string }[] }>(`${base}/curricula`, p).then((r) => r.data);
export const saveSyllabusPlan = (id: number | null, body: Record<string, unknown>) =>
  id ? livePut<{ message: string }>(`${base}/${id}`, body) : livePost<{ message: string }>(base, body);
export const deleteSyllabusPlan = (id: number) => liveDelete<{ message: string }>(`${base}/${id}`);
