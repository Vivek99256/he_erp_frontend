import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** Written tests (Competency Assessments) and My Competency Assessment. */
export interface TestRow {
  id: number; title: string; jobrole: string | null; status: 'draft' | 'published' | 'superseded';
  time_limit_minutes: number | null; pass_percent: string | null; questions: number; assigned: number; attempts: number;
}
export interface TestDetail extends Omit<TestRow, 'questions' | 'assigned' | 'attempts'> {
  questions: { id: number; item_label: string; kasba_type: string; question_text: string; options: string[]; correct_option: string; max_score: number }[];
  assigned: { user_id: number; name: string; due_date: string | null; status: string | null }[];
}
export interface RoleItem { id: number; competency_id: number; competency: string; kasba_type: string; item_label: string }
export interface TestOptions { min_questions: number; roles: { id: number; name: string; items: RoleItem[] }[] }
export interface Attempt { id: number; name: string; title: string; status: string; total_score: string | null; max_score: string | null; percent: string | null; pass_percent: string | null; submitted_at: string | null }
export interface Marked {
  percent: string | null; total_score: string | null; max_score: string | null; submitted: boolean;
  answers: { question_text: string; item_label: string; correct_option: string; selected_option: string | null; score: string | null; max_score: number }[];
}
export interface Proposal {
  id: number; name: string; competency: string | null; item_label: string; kasba_type: string; questions: number;
  scored_percent: string; proposed_rating: number; current_rating: number | null; status: string;
}
export interface MyTest { id: number; title: string; time_limit_minutes: number | null; pass_percent: string | null; questions: number; state: 'not_started' | 'in_progress' | 'submitted'; percent: string | null }
export interface Paper {
  state: MyTest['state']; title: string; time_limit_minutes?: number | null; seconds_left?: number | null;
  questions?: { id: number; text: string; options: string[]; selected: string | null }[]; result?: Marked;
}

const data = <T,>(path: string) => liveGet<{ data: T }>(path).then((r) => r.data);
type Done = { message: string };
export const fetchTests = () => data<TestRow[]>('assessment-tests');
export const fetchTest = (id: number) => data<TestDetail>(`assessment-tests/${id}`);
export const fetchTestOptions = () => data<TestOptions>('assessment-tests/options');
export const createTest = (body: Record<string, unknown>) => livePost<Done>('assessment-tests', body);
export const publishTest = (id: number, publish: boolean) => livePut<Done>(`assessment-tests/${id}/publish`, { publish });
export const deleteTest = (id: number) => liveDelete<Done>(`assessment-tests/${id}`);
export const assignTest = (id: number, user_ids: number[], due_date: string) => livePost<Done>(`assessment-tests/${id}/assign`, { user_ids, due_date });
export const fetchAttempts = () => data<Attempt[]>('assessment-tests/attempts');
export const fetchAnswers = (id: number) => data<Marked>(`assessment-tests/attempts/${id}`);
export const fetchProposals = () => data<Proposal[]>('assessment-tests/proposals');
export const decideProposal = (id: number, decision: 'approve' | 'reject') => livePut<Done>(`assessment-tests/proposals/${id}`, { decision });
export const fetchMyTests = () => data<MyTest[]>('my-assessments');
export const fetchPaper = (id: number) => data<Paper>(`my-assessments/${id}`);
export const startTest = (id: number) => livePost<Done>(`my-assessments/${id}/start`, {});
export const saveAnswers = (id: number, answers: Record<number, string>, submit: boolean) => livePost<Done>(`my-assessments/${id}/answers`, { answers, submit });
