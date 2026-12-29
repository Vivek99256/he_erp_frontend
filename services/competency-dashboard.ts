import { liveGet } from '@/lib/api/live';

/** People & Competency > Capability Intelligence > Dashboard. */
type Point = { label: string; value: number };
type Pick = { id: number; name: string };
export interface CompetencyDashboard {
  standing: { people: number; complete: number; required: number; met: number; unrated: number; competencies_with_gap: number };
  decisions: { approvals: number; ratings: number; plans: number; certificates: number };
  next: { roles_without_requirements: number; gaps_without_course: number; unrated: number; expired_certificates: number; overdue_plans: number };
  months: Point[]; levels: Point[]; gaps: { name: string; people: number }[]; due: { kind: string; title: string; date: string }[];
  recent: { id: number; description: string; created_at: string; first_name: string | null; last_name: string | null }[];
  filters: { departments: Pick[]; roles: Pick[] };
}
export const fetchCompetencyDashboard = (department: string, role: string) => {
  const s = new URLSearchParams();
  if (department) s.set('department_id', department);
  if (role) s.set('jobrole_id', role);
  return liveGet<{ data: CompetencyDashboard }>(`competency-dashboard${s.size ? `?${s}` : ''}`).then((r) => r.data);
};
