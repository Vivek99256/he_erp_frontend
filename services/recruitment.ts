import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** People & Competency > Talent Management > Recruitment. */
type Named = { id: number; name: string };
type Saved = { message: string };
export interface Posting {
  id: number; title: string; department_id: number | null; department: string | null; jobrole_id: number | null; hiring_manager_id: number | null;
  location: string | null; employment_type: string | null; work_mode: string | null; experience: string | null; education: string | null;
  priority_level: string | null; positions: number; min_salary: string | null; max_salary: string | null; start_date: string | null; deadline: string | null;
  skills: string | null; certifications: string | null; benefits: string | null; description: string | null; status: 'draft' | 'active' | 'inactive' | 'closed';
  approval_status: 'pending' | 'approved' | 'rejected' | null; decision_note: string | null; applications: number; created_by_name: string; created_at: string;
}
export interface CareerSite { slug: string; enabled: boolean; intro: string | null }
export interface RecruitmentData { postings: Posting[]; site: CareerSite | null; options: { departments: Named[]; roles: Named[]; staff: Named[] } }
export interface Candidate {
  id: number; job_id: number; job_title: string | null; first_name: string; middle_name: string | null; last_name: string; email: string; mobile: string;
  current_location: string | null; employment_type: string | null; work_mode: string | null; experience: string | null; education: string | null;
  expected_salary: string | null; skills: string | null; certifications: string | null; has_resume: boolean; resume_name: string | null;
  applied_date: string | null; source: string; status: string; recruiter_id: number | null; recruiter: string | null; tags: string | null;
  consent_to_retain: number; updated_at: string;
}
export interface CandidateDetail extends Candidate {
  history: { id: number; kind: string; detail: string | null; created_at: string; first_name: string | null; last_name: string | null }[];
}

export const fetchRecruitment = () => liveGet<{ data: RecruitmentData }>('recruitment').then((r) => r.data);
export const savePosting = (id: number | null, body: Record<string, unknown>) => (id ? livePut<Saved>(`recruitment/postings/${id}`, body) : livePost<Saved>('recruitment/postings', body));
export const deletePosting = (id: number) => liveDelete<Saved>(`recruitment/postings/${id}`);
export const decidePosting = (id: number, decision: 'approve' | 'reject', note: string) => livePost<Saved>(`recruitment/postings/${id}/decision`, { decision, note });
export const saveCareerSite = (body: CareerSite) => livePut<Saved>('recruitment/careers-page', body);
export const fetchCandidates = () => liveGet<{ data: Candidate[] }>('recruitment/candidates').then((r) => r.data);
export const fetchCandidate = (id: number) => liveGet<{ data: CandidateDetail }>(`recruitment/candidates/${id}`).then((r) => r.data);
export const addCandidate = (body: Record<string, unknown>) => livePost<Saved>('recruitment/candidates', body);
export const updateCandidates = (body: { ids: number[]; status?: string; recruiter_id?: number | null; tags?: string; note?: string }) => livePut<Saved>('recruitment/candidates', body);
export const deleteCandidate = (id: number) => liveDelete<Saved>(`recruitment/candidates/${id}`);
export const emailCandidates = (ids: number[], subject: string, body: string) => livePost<Saved>('recruitment/candidates/email', { ids, subject, body });
export const fetchResume = (id: number) => liveGet<{ data: { name: string; data: string } }>(`recruitment/candidates/${id}/resume`).then((r) => r.data);
