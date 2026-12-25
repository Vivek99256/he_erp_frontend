import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

type Msg = { message: string; data?: Record<string, unknown> };

// ───────────── designer (Admin) ─────────────
export interface CmModule {
  id: number; module_name: string; module_type: 'ENTRY' | 'MASTER'; table_name: string; display_under: string | null; columns: number;
  table_exists: boolean; menu_id: number | null; access_link: string; own_screen: boolean;
}
export interface CmColumn {
  id: number; column_name: string; type: string; length: number; not_null: boolean; default: string | null; field_type: string; options: string[]; managed: boolean;
}
export interface CmModuleDetail {
  id: number; module_name: string; module_type: 'ENTRY' | 'MASTER'; display_under: number | null; level_2: number | null; table_name: string; access_link: string; icon: string;
  helper_function: string | null; syear_wise: boolean; table_exists: boolean; rows: number; own_screen: boolean; menu_id: number | null; columns: CmColumn[];
}
export interface CmOptions {
  display_under: { id: number; name: string }[]; level_2: { id: number; name: string }[]; module_types: string[]; helpers: string[]; column_types: string[];
  field_types: string[]; default_icon: string; max_table_name: number;
}
export interface CmPlan {
  table: string; exists: boolean; rows: number; create: string[] | null; add: { column: string; type: string }[];
  modify: { column: string; from: string; to: string; risky: boolean }[]; drop: { column: string; filled_rows: number }[];
  statements: string[]; needs_confirm_drop: boolean; needs_confirm_modify: boolean; blockers: string[];
}
export interface CmModuleBody {
  module_name: string; module_type: string; display_under: number; level_2?: number | null; table_name?: string; access_link?: string; icon?: string; helper_function?: string; syear_wise?: boolean;
}
export interface CmColumnBody {
  column_name: string; type: string; length?: number; not_null?: boolean; default?: string; field_type: string; options?: string[];
}

const B = 'account-tools/custom-module';
export const fetchCmOptions = (display_under?: number) => liveGet<{ data: CmOptions }>(`${B}/options`, { display_under }).then((r) => r.data);
export const fetchCmModules = () => liveGet<{ data: CmModule[] }>(`${B}/tables`).then((r) => r.data);
export const fetchCmModule = (id: number) => liveGet<{ data: CmModuleDetail }>(`${B}/tables/${id}`).then((r) => r.data);
export const createCmModule = (b: CmModuleBody) => livePost<Msg & { data: CmModuleDetail }>(`${B}/tables`, b);
export const updateCmModule = (id: number, b: CmModuleBody) => livePut<Msg>(`${B}/tables/${id}`, b);
export const deleteCmModule = (id: number, confirm_name: string) => liveDelete<Msg>(`${B}/tables/${id}`, { confirm_name });
export const addCmColumn = (id: number, b: CmColumnBody) => livePost<Msg>(`${B}/tables/${id}/columns`, b);
export const updateCmColumn = (id: number, col: number, b: CmColumnBody) => livePut<Msg>(`${B}/tables/${id}/columns/${col}`, b);
export const deleteCmColumn = (id: number, col: number) => liveDelete<Msg>(`${B}/tables/${id}/columns/${col}`);
export const fetchCmPlan = (id: number) => liveGet<{ data: CmPlan }>(`${B}/tables/${id}/plan`).then((r) => r.data);
export const applyCmPlan = (id: number, b: { confirm_drop?: boolean; confirm_modify?: boolean }) => livePost<Msg & { data: { created: boolean; menu_id: number | null } }>(`${B}/tables/${id}/apply`, b);

// ───────────── pages of a custom module (any user with the right) ─────────────
export type CmKind = 'text' | 'textarea' | 'number' | 'date' | 'email' | 'mobile' | 'select' | 'radio' | 'checkbox' | 'file' | 'grade' | 'standard' | 'division' | 'term' | 'department' | 'employee' | 'student';
export interface CmField { name: string; label: string; kind: CmKind; type: string; required: boolean; options: string[]; max: number }
export interface CmNamed { id: number; name: string }
export interface CmPage {
  id: number; name: string; type: string; fields: CmField[]; can: { add: boolean; edit: boolean; delete: boolean }; own_only: boolean; syear_wise: boolean;
  lookups: { grades: CmNamed[]; standards: (CmNamed & { grade_id: number | null })[]; divisions: CmNamed[]; terms: CmNamed[]; departments: CmNamed[] };
}
export interface CmRecord { id: number; values: Record<string, unknown>; labels: Record<string, string>; created_at: string | null }
export interface CmRecords { data: CmRecord[]; meta: { page: number; per_page: number; total: number; last_page: number } }

export const resolveCmPage = (link: string) => liveGet<{ data: { id: number; name: string } }>('custom-modules/resolve', { link }).then((r) => r.data);
export const fetchCmPage = (id: number) => liveGet<{ data: CmPage }>(`custom-modules/${id}`).then((r) => r.data);
export const fetchCmRecords = (id: number, p: { q?: string; page?: number; per_page?: number }) => liveGet<CmRecords>(`custom-modules/${id}/records`, p);
export const saveCmRecord = (id: number, rid: number | null, values: Record<string, unknown>) =>
  rid ? livePut<Msg>(`custom-modules/${id}/records/${rid}`, { values }) : livePost<Msg>(`custom-modules/${id}/records`, { values });
export const fetchCmFile = (id: number, rid: number, column: string) => liveGet<{ data: { name: string; mime: string; content: string } }>(`custom-modules/${id}/records/${rid}/file/${column}`).then((r) => r.data);
export const deleteCmRecord = (id: number, rid: number) => liveDelete<Msg>(`custom-modules/${id}/records/${rid}`);
export const fetchCmStudents = (id: number, p: { standard_id?: number; division_id?: number; grade_id?: number; q?: string }) =>
  liveGet<{ data: { id: number; name: string; enrollment_no: string | null }[] }>(`custom-modules/${id}/students`, p).then((r) => r.data);
export const fetchCmEmployees = (id: number, p: { department_id?: number; q?: string }) => liveGet<{ data: CmNamed[] }>(`custom-modules/${id}/employees`, p).then((r) => r.data);
