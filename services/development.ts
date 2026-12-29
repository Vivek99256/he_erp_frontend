import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** People & Competency > Capability Intelligence > Development & Career Paths. */
export interface Plan {
  id: number; title: string; user_id: number; employee: string; jobrole: string | null; approver_id: number | null; approver: string | null; approval_status: string | null;
  status: string; progress: number; start_date: string | null; due_date: string | null; competency_id: number | null; career_path_id: number | null;
}
export interface PlanAction { id: number; title: string; description: string | null; action_type: string; status: string; competency_id: number | null; due_date: string | null }
export interface PlanDetail extends Plan {
  objective: string | null; focus_areas: string | null; decision_note: string | null; actions: PlanAction[];
  gaps: { id: number; name: string; required: number | null; level: number | null; gap: number | null; mandatory: boolean }[];
  history: { id: number; description: string; created_at: string; first_name: string | null; last_name: string | null }[];
}
export interface PlanOptions {
  employees: { id: number; name: string; jobrole: string | null }[]; competencies: { id: number; name: string }[];
  career_paths: { id: number; name: string }[]; departments: { id: number; name: string }[]; roles: { id: number; name: string }[];
}
export interface CareerPath {
  id: number; name: string; description: string | null; department_id: number | null; job_family: string | null; status: string; created_at: string | null;
  linked_plans: number; steps: { jobrole_id: number; jobrole: string }[];
}
export interface Explorer {
  current_role: string | null;
  paths: { id: number; name: string; steps: { jobrole: string; current: boolean }[]; next_role: string | null; needs: { id: number; name: string; required: number; level: number | null; mandatory: boolean }[] }[];
}
type Done = { message: string };
type Params = Record<string, string | number | undefined>;
const query = (p: Params) => {
  const s = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => { if (v !== undefined && v !== '') s.set(k, String(v)); });
  return s.size ? `?${s}` : '';
};

export const fetchPlans = (p: Params) => liveGet<{ data: Plan[]; meta: { page: number; per_page: number; total: number; counts: Record<string, number> } }>(`development-plans${query(p)}`);
export const fetchPlanOptions = () => liveGet<{ data: PlanOptions }>('development-plans/options').then((r) => r.data);
export const fetchPlan = (id: number) => liveGet<{ data: PlanDetail }>(`development-plans/${id}`).then((r) => r.data);
export const savePlan = (id: number | null, body: Record<string, unknown>) => (id ? livePut<Done>(`development-plans/${id}`, body) : livePost<Done>('development-plans', body));
export const deletePlan = (id: number) => liveDelete<Done>(`development-plans/${id}`);
export const decidePlan = (id: number, decision: 'approve' | 'reject', note?: string) => livePost<Done>(`development-plans/${id}/decision`, { decision, note });
export const saveAction = (plan: number, action: number | null, body: Record<string, unknown>) =>
  (action ? livePut<Done>(`development-plans/${plan}/actions/${action}`, body) : livePost<Done>(`development-plans/${plan}/actions`, body));
export const deleteAction = (plan: number, action: number) => liveDelete<Done>(`development-plans/${plan}/actions/${action}`);
export const fetchCareerPaths = () => liveGet<{ data: CareerPath[] }>('career-paths').then((r) => r.data);
export const saveCareerPath = (id: number | null, body: Record<string, unknown>) => (id ? livePut<Done>(`career-paths/${id}`, body) : livePost<Done>('career-paths', body));
export const deleteCareerPath = (id: number) => liveDelete<Done>(`career-paths/${id}`);
export const fetchExplorer = (user_id: number) => liveGet<{ data: Explorer }>(`career-paths/explorer?user_id=${user_id}`).then((r) => r.data);
