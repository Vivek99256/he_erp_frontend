import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

type Msg = { message: string };

export type FeedbackKind = 'alumni' | 'hod' | 'principal' | 'employer';
export interface FeedbackOutcome { id: number; short_code: string; title: string }
export interface FeedbackLookups { grades: { id: number; name: string }[]; outcomes: FeedbackOutcome[] }
export interface Feedback {
  id: number; grade_id: number; grade: string | null; feedback_date: string; respondent_name: string; designation: string | null; organization: string | null;
  email: string | null; phone: string | null; batch_year: number | null; course: string | null; person_name: string | null; average_rating: number; comment: string | null;
  ratings: { outcome_id: number; rating: number }[];
}
export interface FeedbackSummary { responses: number; average: number | null; outcomes: (FeedbackOutcome & { average: number | null; responses: number })[] }
export interface FeedbackInput {
  grade_id: number; feedback_date: string; respondent_name: string; designation?: string; organization?: string; email?: string; phone?: string;
  batch_year?: number | ''; course?: string; person_name?: string; comment?: string; ratings: { outcome_id: number; rating: number }[];
}

export const fetchFeedbackLookups = (grade_id?: number) => liveGet<{ data: FeedbackLookups }>('obe/feedback/outcomes', { grade_id }).then((r) => r.data);
export const fetchFeedback = (kind: FeedbackKind, grade_id?: number) => liveGet<{ data: Feedback[]; summary: FeedbackSummary | null }>(`obe/feedback/${kind}`, { grade_id });
export const addFeedback = (kind: FeedbackKind, b: FeedbackInput) => livePost<Msg>(`obe/feedback/${kind}`, b);
export const updateFeedback = (kind: FeedbackKind, id: number, b: FeedbackInput) => livePut<Msg>(`obe/feedback/${kind}/${id}`, b);
export const deleteFeedback = (kind: FeedbackKind, id: number) => liveDelete<Msg>(`obe/feedback/${kind}/${id}`);
