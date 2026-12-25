import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';
import type { PageMeta, Upload } from '@/services/office';

type Msg = { message: string };

// tasks and grievances
export interface Staff { id: number; name: string; role: string | null }
export interface StaffList { staff: Staff[]; me: number; is_admin: boolean }
export interface TaskRow {
  id: number; title: string; description: string | null; date: string | null; status: 'PENDING' | 'COMPLETE';
  by_id: number; by_name: string | null; to_id: number; to_name: string | null; reply: string | null;
  approved_by: string | null; approved_on: string | null; has_file: boolean; file_type: string | null; can_manage: boolean; can_reply: boolean;
}
export interface GrievanceRow {
  id: number; title: string; description: string | null; date: string | null; by_name: string | null; status: 'PENDING' | 'COMPLETE';
  solution_by: number | null; solver: string | null; has_file: boolean; file_type: string | null; can_manage: boolean;
}
export interface DeskList<T> { data: T[]; meta: PageMeta & { all: number; completed: number } }
export interface DeskFilter { q?: string; status?: string; whom?: string; from?: string; to?: string; page?: number; per_page?: number }

export const fetchStaff = () => liveGet<{ data: StaffList }>('admin-tools/desk/staff').then((r) => r.data);
export const fetchTasks = (p: DeskFilter) => liveGet<DeskList<TaskRow>>('admin-tools/tasks', { ...p });
export interface TaskBody { title?: string; description?: string; date?: string; to?: number[] | number; status?: string; reply?: string; file?: Upload }
export const saveTask = (id: number | null, body: TaskBody) => (id ? livePut<Msg>(`admin-tools/tasks/${id}`, body) : livePost<Msg>('admin-tools/tasks', body));
export const deleteTask = (id: number) => liveDelete<Msg>(`admin-tools/tasks/${id}`);

export const fetchGrievances = (p: DeskFilter) => liveGet<DeskList<GrievanceRow>>('admin-tools/grievances', { ...p });
export interface GrievanceBody { title?: string; description?: string; date?: string; status?: string; solution_by?: number; file?: Upload }
export const saveGrievance = (id: number | null, body: GrievanceBody) => (id ? livePut<Msg>(`admin-tools/grievances/${id}`, body) : livePost<Msg>('admin-tools/grievances', body));
export const deleteGrievance = (id: number) => liveDelete<Msg>(`admin-tools/grievances/${id}`);

// template master
export interface TemplateRow { id: number; module: string; title: string; created_by: string | null; created_on: string | null }
export interface TemplateList { data: TemplateRow[]; meta: PageMeta & { modules: string[] } }
export interface TemplateBody { module: string; title: string; html: string }
export const fetchTemplates = (p: { q?: string; module?: string; page?: number; per_page?: number }) => liveGet<TemplateList>('admin-tools/templates', p);
export const fetchTemplate = (id: number) => liveGet<{ data: TemplateBody & { id: number } }>(`admin-tools/templates/${id}`).then((r) => r.data);
export const saveTemplate = (id: number | null, body: TemplateBody) => (id ? livePut<Msg>(`admin-tools/templates/${id}`, body) : livePost<Msg>('admin-tools/templates', body));
export const deleteTemplate = (id: number) => liveDelete<Msg>(`admin-tools/templates/${id}`);
