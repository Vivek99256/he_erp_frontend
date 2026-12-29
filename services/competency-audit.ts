import { liveGet, livePost, livePut } from '@/lib/api/live';

/** People & Competency > Capability Intelligence > Approvals & Audit Trail. */
export interface AuditEntry {
  id: number; date: string; user: string | null; class: string; type: string | null; record: string | null; description: string;
  changes: { field: string; old?: unknown; new?: unknown }[];
}
export interface AuditMeta {
  page: number; per_page: number; total: number; counts: Record<string, number>; types: string[]; users: { id: number; name: string }[]; pending: number;
}
export interface AuditPerson { user_id: number; name: string; last_active: string; total: number; create: number; update: number; delete: number; approval: number; io: number }
export interface Approval {
  id: number; subject_type: string; subject_id: number; subject_name: string | null; status: string;
  requested_by: string | null; requested_at: string; decided_by: string | null; decided_at: string | null; note: string | null;
}
type Params = Record<string, string | number | undefined>;
const query = (p: Params) => {
  const s = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => { if (v !== undefined && v !== '') s.set(k, String(v)); });
  return s.size ? `?${s}` : '';
};

export const fetchAudit = (p: Params) => liveGet<{ data: AuditEntry[]; meta: AuditMeta }>(`competency-audit${query(p)}`);
export const exportAudit = (p: Params) => liveGet<{ data: AuditEntry[] }>(`competency-audit/export${query(p)}`).then((r) => r.data);
export const fetchAuditPeople = (p: Params) => liveGet<{ data: AuditPerson[] }>(`competency-audit/people${query(p)}`).then((r) => r.data);
export const fetchApprovals = (status: string) => liveGet<{ data: Approval[] }>(`competency-approvals${query({ status })}`).then((r) => r.data);
export const sendForApproval = (subject_type: 'competency' | 'framework', subject_id: number) => livePost<{ message: string }>('competency-approvals', { subject_type, subject_id });
export const decideApproval = (id: number, decision: 'approve' | 'reject', note?: string) => livePut<{ message: string }>(`competency-approvals/${id}`, { decision, note });
