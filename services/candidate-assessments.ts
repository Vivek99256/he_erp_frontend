import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** Recruitment > Assessments. */
type Saved = { message: string };
export interface Question { question: string; options: string[]; correct: number; marks: number; chosen?: number | null }
export interface Test {
  id: number; jobrole_id: number | null; jobrole: string | null; round_no: number; title: string; instructions: string | null;
  time_limit_minutes: number; pass_percent: number; status: 'draft' | 'published' | 'paused'; questions: Question[];
}
export interface Sitting {
  id: number; test_id: number; test: string; application_id: number; candidate: string; job_id: number; job_title: string | null;
  status: 'invited' | 'started' | 'submitted' | 'cancelled' | 'expired'; expires_at: string; submitted_at: string | null; deadline_at: string | null;
  score: number | null; total: number | null; percent: number | null; passed: number | null; away_count: number;
}

export const fetchAssessments = () => liveGet<{ data: { tests: Test[]; sittings: Sitting[] } }>('recruitment/assessments').then((r) => r.data);
export const saveTest = (id: number | null, body: Record<string, unknown>) => (id ? livePut<Saved>(`recruitment/assessments/${id}`, body) : livePost<Saved>('recruitment/assessments', body));
export const deleteTest = (id: number) => liveDelete<Saved>(`recruitment/assessments/${id}`);
export const setTestStatus = (id: number, status: 'published' | 'paused') => livePost<Saved>(`recruitment/assessments/${id}/status`, { status });
export const sendTest = (id: number, application_ids: number[], valid_days: number) => livePost<Saved>(`recruitment/assessments/${id}/invite`, { application_ids, valid_days });
export const fetchSitting = (id: number) => liveGet<{ data: Question[] }>(`recruitment/assessments/sittings/${id}`).then((r) => r.data);
export const extendSitting = (id: number, minutes: number) => livePost<Saved>(`recruitment/assessments/sittings/${id}/extend`, { minutes });
export const cancelSitting = (id: number) => livePost<Saved>(`recruitment/assessments/sittings/${id}/cancel`, {});
