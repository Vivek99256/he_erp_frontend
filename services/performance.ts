import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** Talent Management > Performance Reviews, and My Performance. */
type Saved = { message: string };
type Named = { id: number; name: string };
type Row = Record<string, string | number | null>;
export interface Cycle extends Row { id: number; name: string; cycle_type: string; status: string; rating_scale_max: number; reviews: number; completed: number }
export interface Review {
  id: number; cycle_id: number; user_id: number; employee: string; manager_id: number | null; manager: string | null; department: string | null; jobrole: string | null;
  stage: string; scale: number; self_rating: string | null; manager_rating: string | null; calibrated_rating: string | null; potential_rating: string | null;
  overall_rating: number | null; overall_rating_label: string | null; self_comments: string | null; manager_comments: string | null; due_date: string | null; calibration_session_id: number | null;
}
export interface ReviewDetail extends Review { goals: (Row & { id: number; title: string; progress: number })[]; notes: { id: number; body: string; author: string | null; created_at: string }[] }
export interface Goal extends Row { id: number; user_id: number; employee: string; title: string; category: string; progress: number; status: string }
export interface Appraisal extends Row { id: number; user_id: number; employee: string; status: string; approver: string | null; final_rating_label: string | null }
export interface Calibration extends Row { id: number; cycle_id: number; name: string; status: string; facilitator: string | null; department: string | null; participants: number }
export interface PerformanceData { cycles: Cycle[]; reviews: Review[]; goals: Goal[]; appraisals: Appraisal[]; calibrations: Calibration[]; options: { staff: Named[]; departments: Named[] } }
export type PerfKind = 'cycles' | 'goals' | 'appraisals' | 'calibrations';
export interface MyReview {
  id: number; cycle: string; cycle_status: string; employee: string; jobrole: string | null; stage: string; scale: number; due_date: string | null;
  self_rating: string | null; self_comments: string | null; manager_rating: string | null; manager_comments: string | null; overall_rating: number | null; overall_rating_label: string | null;
}
export interface MyPerformance { mine: MyReview[]; team: MyReview[]; goals: (Row & { id: number; title: string; progress: number; status: string })[] }

export const fetchPerformance = () => liveGet<{ data: PerformanceData }>('performance').then((r) => r.data);
export const savePerf = (kind: PerfKind, id: number | null, body: Record<string, unknown>) => (id ? livePut<Saved>(`performance/${kind}/${id}`, body) : livePost<Saved>(`performance/${kind}`, body));
export const deletePerf = (kind: PerfKind, id: number) => liveDelete<Saved>(`performance/${kind}/${id}`);
export const cycleAction = (id: number, body: Record<string, unknown>) => livePost<Saved>(`performance/cycles/${id}/action`, body);
export const fetchReview = (id: number) => liveGet<{ data: ReviewDetail }>(`performance/reviews/${id}`).then((r) => r.data);
export const saveReview = (id: number, body: Record<string, unknown>) => livePut<Saved>(`performance/reviews/${id}`, body);
export const advanceReview = (id: number, direction: 'next' | 'back') => livePost<Saved>(`performance/reviews/${id}/advance`, { direction });
export const assignReviewer = (ids: number[], manager_id: number) => livePost<Saved>('performance/reviews/assign', { ids, manager_id });
export const decideAppraisal = (id: number, action: 'submit' | 'approve' | 'reject') => livePost<Saved>(`performance/appraisals/${id}/decision`, { action });
export const fetchMyPerformance = () => liveGet<{ data: MyPerformance }>('my-performance').then((r) => r.data);
export const saveMyReview = (id: number, side: 'self' | 'team', body: Record<string, unknown>) => livePut<Saved>(`my-performance/reviews/${id}/${side}`, body);
export const saveMyGoal = (id: number, body: Record<string, unknown>) => livePut<Saved>(`my-performance/goals/${id}`, body);
