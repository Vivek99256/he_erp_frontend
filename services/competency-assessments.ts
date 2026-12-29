import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** People & Competency > Capability Intelligence > Competency Assessments (review cycles). */
export interface Cycle {
  id: number; name: string; type: string | null; framework_id: number | null; framework_name: string | null;
  status: 'scheduled' | 'active' | 'closed'; start_date: string | null; end_date: string | null; description?: string | null; test_id?: number | null;
}
export interface CycleRow extends Cycle { participants: number; completion: number }
export interface CycleMetrics { active_cycles: number; completion_percent: number; completed: number; total: number; awaiting_sign_off: number; awaiting_review: number }
export interface AssessmentRow {
  id: number; user_id: number; name: string; employee_no: string | null; jobrole: string | null; department: string | null; cycle: string | null;
  score: number | null; status: 'open' | 'in_progress' | 'completed' | 'overdue'; review_status: string | null; completed_at: string | null;
}
export interface CycleDetail {
  cycle: Cycle;
  progress: { total: number; completed: number; in_progress: number; not_started: number; overdue: number; reviewed: number; pending_review: number; completion_percent: number };
  scores: { target: number; rated: number; average: number | null; meeting: number; bands: { range: string; count: number }[] };
  departments: { department: string; total: number; completed: number }[];
  people: AssessmentRow[];
  audit: { id: number; description: string; by: string; at: string | null }[];
}
export interface CyclePerson { id: number; name: string; employee_no: string | null; department: string | null; jobrole: string | null }
export interface CycleOptions { tests: { id: number; title: string }[]; frameworks: { id: number; name: string }[]; people: CyclePerson[] }
export type Queue = 'ratings' | 'rating-review' | 'approvals';

export const fetchCycles = () => liveGet<{ data: CycleRow[]; meta: CycleMetrics }>('assessment-cycles');
export const fetchCycleOptions = () => liveGet<{ data: CycleOptions }>('assessment-cycles/options').then((r) => r.data);
export const fetchCycle = (id: number) => liveGet<{ data: CycleDetail }>(`assessment-cycles/${id}`).then((r) => r.data);
export const fetchQueue = (tab: Queue) => liveGet<{ data: AssessmentRow[] }>('assessment-cycles/queue', { tab }).then((r) => r.data);
export const saveCycle = (id: number | null, body: Record<string, unknown>) =>
  id ? livePut<{ message: string }>(`assessment-cycles/${id}`, body) : livePost<{ message: string }>('assessment-cycles', body);
export const addCyclePeople = (id: number, user_ids: number[]) => livePost<{ message: string }>(`assessment-cycles/${id}/participants`, { user_ids });
export const removeCyclePerson = (assessmentId: number) => liveDelete<{ message: string }>(`assessment-cycles/participants/${assessmentId}`);
export const reviewAssessment = (assessmentId: number, action: 'approve' | 'calibrate') =>
  livePut<{ message: string }>(`assessment-cycles/participants/${assessmentId}/review`, { action });
