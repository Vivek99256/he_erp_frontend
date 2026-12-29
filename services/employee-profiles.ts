import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** People & Competency > Capability Intelligence > Employee Profiles. */
export interface ProfilePerson { id: number; name: string; employee_no: string | null; jobrole: string | null; department: string | null; joined_date: string | null }
export interface ProfileItem { id: number; kasba_type: string; label: string; rating: number | null; source: string | null; rated_at: string | null }
export interface ProfileCompetency {
  id: number; name: string; code: string; category: string | null; required: number | null; mandatory: boolean; level: number | null; gap: number | null;
  coverage: number; self_only: boolean; rated_at: string | null; items: ProfileItem[];
}
export interface Evidence { id: number; title: string; evidence_type: string; description: string | null; link: string | null; status: string; competency: string | null; created_at: string | null }
export interface Profile {
  employee: ProfilePerson; score: number | null; latest_assessment: { title: string; percent: string; submitted_at: string } | null;
  competencies: ProfileCompetency[]; level_names: string[]; evidence: Evidence[]; note: string | null;
}
type Done = { message: string };
export const fetchProfilePeople = () => liveGet<{ data: ProfilePerson[] }>('employee-profiles').then((r) => r.data);
export const fetchProfile = (id: number) => liveGet<{ data: Profile }>(`employee-profiles/${id}`).then((r) => r.data);
export const rateItem = (id: number, kasba_item_id: number, rating: number | null) => livePut<Done>(`employee-profiles/${id}/ratings`, { kasba_item_id, rating });
export const saveNote = (id: number, note: string) => livePut<Done>(`employee-profiles/${id}/note`, { note });
export const addEvidence = (id: number, body: Record<string, unknown>) => livePost<Done>(`employee-profiles/${id}/evidence`, body);
export const removeEvidence = (id: number, evidence: number) => liveDelete<Done>(`employee-profiles/${id}/evidence/${evidence}`);
