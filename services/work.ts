import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** People & Competency > Task Management. */
type Saved = { message: string };
export type Named = { id: number; name: string };
export type Task = {
  id: number; title: string; description: string | null; assignee_id: number; created_by: number; observer_id: number | null; assignee: string; creator: string;
  project_id: number | null; workstream_id: number | null; project: string | null; parent_id: number | null; state: string; status_id: number | null; priority_id: number | null;
  start_date: string; due_date: string | null; estimated_hours: string | null; completed_at: string | null; approval: string | null; approval_note: string | null; hours: number; overdue: boolean;
};
export type Setting = { id: number; name: string; state?: string; sla_hours?: number | null; color: string | null; sort_order: number; active: number };
export type Dependency = { id: number; task_id: number; depends_on_id: number; type: string; lag_days: number };
export type Work = {
  me: number; tasks: Task[]; dependencies: Dependency[]; statuses: Setting[]; priorities: Setting[]; staff: (Named & { department_id: number | null })[]; departments: Named[];
  projects: Named[]; workstreams: (Named & { project_id: number })[];
};
export type TaskDetail = {
  comments: { id: number; name: string; body: string; created_at: string }[];
  time: { id: number; name: string; work_date: string; hours: string; note: string | null }[];
  extensions: { id: number; name: string; requested_date: string; reason: string; status: string; remarks: string | null }[];
  subtasks: { id: number; title: string; state: string }[];
};
export type Row = Record<string, string | number | boolean | null> & { id: number };
export type Projects = { projects: (Row & { member_ids: number[] })[]; workstreams: Row[] };
export type CalendarEvent = { id: number; title: string; description: string | null; location: string | null; event_date: string; end_date: string | null; start_time: string | null; end_time: string | null; private: number; repeats: string; owner: string; mine: boolean };

const get = <T>(path: string) => liveGet<{ data: T }>(`work/${path}`).then((r) => r.data);
export const fetchMyWork = () => get<Work>('mine');
export const fetchAllWork = () => get<Work>('all');
export const fetchTask = (id: number) => get<TaskDetail>(`tasks/${id}`);
export const fetchProjects = () => get<Projects>('projects');
export const fetchEvents = () => get<{ events: CalendarEvent[]; tasks: { id: number; title: string; due_date: string; state: string }[] }>('events');
export const fetchAudit = () => get<{ id: number; user: string; action: string; description: string; created_at: string }[]>('audit');
export const workPost = (path: string, body: unknown = {}) => livePost<Saved>(`work/${path}`, body);
export const workSave = (path: string, id: number | null, body: unknown) => (id ? livePut<Saved>(`work/${path}/${id}`, body) : livePost<Saved>(`work/${path}`, body));
export const workDelete = (path: string) => liveDelete<Saved>(`work/${path}`);
