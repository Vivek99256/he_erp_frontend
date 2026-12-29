import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** People & Competency > Certifications and My Certifications. */
export interface Certificate {
  id: number; user_id: number; requirement_id: number | null; competency_id: number | null; name: string; certification_type: string | null; issuing_body: string | null;
  credential_id: string | null; link: string | null; issued_date: string | null; expiry_date: string | null; status: string; verification_status: string; notes: string | null;
}
export interface StaffCertificate extends Certificate { employee: string; jobrole: string | null; department_id: number }
export interface Requirement {
  id: number; name: string; certification_type: string | null; issuing_body: string | null; description: string | null; department_id: number | null; department: string | null;
  jobrole_id: number | null; jobrole: string | null; competency_id: number | null; is_mandatory: boolean; validity_months: number | null; renewal_reminder_days: number;
  grace_period_days: number; status: string; applies: number; held: number; missing: string[];
}
type Pick = { id: number; name: string };
export interface CertificationOptions { employees: Pick[]; competencies: Pick[]; departments: Pick[]; roles: Pick[]; requirements: Pick[] }
export interface MyCertifications { items: Certificate[]; requirements: { id: number; name: string; issuing_body: string | null; is_mandatory: boolean; held: boolean }[] }
type Done = { message: string };
type Params = Record<string, string | number | undefined>;
const query = (p: Params) => {
  const s = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => { if (v !== undefined && v !== '') s.set(k, String(v)); });
  return s.size ? `?${s}` : '';
};

export const fetchCertificates = (p: Params) => liveGet<{ data: StaffCertificate[]; meta: { page: number; per_page: number; total: number; counts: Record<string, number> } }>(`certifications${query(p)}`);
export const fetchCertificationOptions = () => liveGet<{ data: CertificationOptions }>('certifications/options').then((r) => r.data);
export const saveCertificate = (id: number | null, body: Record<string, unknown>) => (id ? livePut<Done>(`certifications/${id}`, body) : livePost<Done>('certifications', body));
export const deleteCertificate = (id: number) => liveDelete<Done>(`certifications/${id}`);
export const bulkCertificates = (ids: number[], action: string) => livePost<Done>('certifications/bulk', { ids, action });
export const fetchRequirementRules = () => liveGet<{ data: Requirement[] }>('certification-requirements').then((r) => r.data);
export const saveRequirementRule = (id: number | null, body: Record<string, unknown>) => (id ? livePut<Done>(`certification-requirements/${id}`, body) : livePost<Done>('certification-requirements', body));
export const deleteRequirementRule = (id: number) => liveDelete<Done>(`certification-requirements/${id}`);
export const fetchMyCertifications = () => liveGet<{ data: MyCertifications }>('my-certifications').then((r) => r.data);
export const saveMyCertificate = (id: number | null, body: Record<string, unknown>) => (id ? livePut<Done>(`my-certifications/${id}`, body) : livePost<Done>('my-certifications', body));
export const deleteMyCertificate = (id: number) => liveDelete<Done>(`my-certifications/${id}`);
