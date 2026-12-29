import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** Talent Management > Talent Dashboard, and Administration. */
type Saved = { message: string };
export type HiringRole = 'recruiter' | 'hiring_manager' | 'interviewer';
export interface OfferTemplate { id: number; title: string; body: string; status: 'active' | 'inactive' }
export interface TalentAdmin {
  templates: OfferTemplate[];
  team: { id: number; user_id: number; role: HiringRole; name: string }[];
  staff: { id: number; name: string }[];
}
export interface TalentDashboard {
  open_positions: number; candidates: number; pipeline: { label: string; value: number }[]; acceptance_rate: number | null;
  offer_approvals: number; requisition_approvals: number; onboarding: number; exits: number;
  interviews: { id: number; interview_date: string; interview_time: string | null; first_name: string; last_name: string }[];
  new_hires: { id: number; candidate_name: string; position: string | null; joining_date: string }[];
}

export const fetchTalentDashboard = () => liveGet<{ data: TalentDashboard }>('talent-dashboard').then((r) => r.data);
export const fetchTalentAdmin = () => liveGet<{ data: TalentAdmin }>('talent-admin').then((r) => r.data);
export const saveTemplate = (id: number | null, body: Record<string, unknown>) => (id ? livePut<Saved>(`talent-admin/templates/${id}`, body) : livePost<Saved>('talent-admin/templates', body));
export const deleteTemplate = (id: number) => liveDelete<Saved>(`talent-admin/templates/${id}`);
export const addMember = (body: { user_id: number; role: HiringRole }) => livePost<Saved>('talent-admin/team', body);
export const removeMember = (id: number) => liveDelete<Saved>(`talent-admin/team/${id}`);
