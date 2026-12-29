import { liveGet, livePost, livePut } from '@/lib/api/live';

/** Recruitment interviews and offers, and My Interviews. */
type Saved = { message: string };
export interface PanelSeat {
  user_id: number; mine: boolean; name: string; done: boolean; technical_score?: number | null; communication_score?: number | null; recommendation?: string | null;
  strengths?: string | null; concerns?: string | null; comments?: string | null;
}
export interface Interview {
  id: number; application_id: number; candidate: string; job_title: string | null; round_no: number; interview_date: string; interview_time: string; duration: number;
  mode: 'in_person' | 'online' | 'phone'; location: string | null; meeting_link: string | null; instructions: string | null;
  status: 'scheduled' | 'completed' | 'cancelled' | 'no_show'; cancel_reason: string | null; has_resume: boolean; panel: PanelSeat[];
}
export interface Offer { template_id?: number | null;
  id: number; application_id: number; candidate: string; job_title: string | null; position: string; salary: string | null; start_date: string | null; expires_at: string | null;
  reporting_manager_id: number | null; manager: string | null; punch_in: string | null; punch_out: string | null; notes: string | null;
  status: 'draft' | 'approved' | 'sent' | 'accepted' | 'declined' | 'withdrawn' | 'expired'; sent_at: string | null;
}

export const fetchInterviews = () => liveGet<{ data: Interview[] }>('recruitment/interviews').then((r) => r.data);
export const saveInterview = (id: number | null, body: Record<string, unknown>) => (id ? livePut<Saved>(`recruitment/interviews/${id}`, body) : livePost<Saved>('recruitment/interviews', body));
export const closeInterview = (id: number, status: string, reason = '', notify = false) => livePost<Saved>(`recruitment/interviews/${id}/status`, { status, reason, notify });
export const fetchMyInterviews = () => liveGet<{ data: Interview[] }>('my-interviews').then((r) => r.data);
export const saveFeedback = (id: number, body: Record<string, unknown>) => livePut<Saved>(`my-interviews/${id}/feedback`, body);
export const fetchMyInterviewResume = (id: number) => liveGet<{ data: { name: string; data: string } }>(`my-interviews/${id}/resume`).then((r) => r.data);
export const fetchOffers = () => liveGet<{ data: Offer[] }>('recruitment/offers').then((r) => r.data);
export const saveOffer = (id: number | null, body: Record<string, unknown>) => (id ? livePut<Saved>(`recruitment/offers/${id}`, body) : livePost<Saved>('recruitment/offers', body));
export const actOnOffer = (id: number, action: 'approve' | 'send' | 'accept' | 'decline' | 'withdraw') => livePost<Saved>(`recruitment/offers/${id}/action`, { action });
