import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

type Msg = { message: string };
type Params = Record<string, string | number | undefined>;
/** A picture sent as base64; the server checks it really is a JPG or PNG. */
export interface ImageInput { name: string; content: string }

export interface SetupLookups {
  terms: { id: number; name: string }[];
  grades: { id: number; name: string }[];
  standards: { id: number; name: string; grade_id: number | null }[];
  divisions: { id: number; name: string }[];
}
export const fetchSetupLookups = () => liveGet<{ data: SetupLookups }>('exam/setup/lookups').then((r) => r.data);

// ── Result settings (menu 60) ──
export interface ResultSetting {
  id: number; term_id: number; term: string | null; standard_id: number; standard: string | null; grade: string | null;
  result_date: string; reopen_date: string; vacation_start_date: string; vacation_end_date: string;
  result_remark: 'grade_master' | 'individual'; optional_subject_display: boolean; remove_fail_per: boolean;
  has_teacher_sign: boolean; has_principal_sign: boolean; has_director_sign: boolean;
}
export interface SettingInput {
  term_id?: number; standard_ids?: number[]; result_date: string; reopen_date: string; vacation_start_date: string; vacation_end_date: string;
  result_remark: string; optional_subject_display: boolean; remove_fail_per: boolean;
  teacher_sign?: ImageInput | null; principal_sign?: ImageInput | null; director_sign?: ImageInput | null;
}
export const fetchResultSettings = () => liveGet<{ data: ResultSetting[] }>('exam/setup/result-settings').then((r) => r.data);
export const addResultSetting = (b: SettingInput) => livePost<Msg>('exam/setup/result-settings', b);
export const updateResultSetting = (id: number, b: SettingInput) => livePut<Msg>(`exam/setup/result-settings/${id}`, b);
export const deleteResultSetting = (id: number) => liveDelete<Msg>(`exam/setup/result-settings/${id}`);
export const fetchSettingImage = (id: number, kind: 'teacher' | 'principal' | 'director') =>
  liveGet<{ data: { mime: string; content: string } }>(`exam/setup/result-settings/${id}/image/${kind}`).then((r) => r.data);

// ── Result remarks (menu 61) ──
export interface ResultRemark { id: number; term_id: number; term: string | null; title: string; active: boolean; sort_order: number }
export interface RemarkInput { term_id: number; title: string; sort_order: number | ''; active: boolean }
export const fetchRemarks = (p: Params = {}) => liveGet<{ data: ResultRemark[] }>('exam/setup/remarks', p).then((r) => r.data);
export const addRemark = (b: RemarkInput) => livePost<Msg>('exam/setup/remarks', b);
export const updateRemark = (id: number, b: RemarkInput) => livePut<Msg>(`exam/setup/remarks/${id}`, b);
export const deleteRemark = (id: number) => liveDelete<Msg>(`exam/setup/remarks/${id}`);

// ── Result book header (menu 62) ──
export interface ResultBook {
  id: number; line1: string; line2: string; line3: string; line4: string; active: boolean; has_left_logo: boolean; has_right_logo: boolean;
  standards: { id: number; name: string }[];
}
export interface BookInput { line1: string; line2: string; line3: string; line4: string; active: boolean; standard_ids: number[]; left_logo?: ImageInput | null; right_logo?: ImageInput | null }
export const fetchResultBooks = () => liveGet<{ data: ResultBook[] }>('exam/setup/result-books').then((r) => r.data);
export const addResultBook = (b: BookInput) => livePost<Msg>('exam/setup/result-books', b);
export const updateResultBook = (id: number, b: BookInput) => livePut<Msg>(`exam/setup/result-books/${id}`, b);
export const deleteResultBook = (id: number) => liveDelete<Msg>(`exam/setup/result-books/${id}`);
export const fetchBookImage = (id: number, side: 'left' | 'right') =>
  liveGet<{ data: { mime: string; content: string } }>(`exam/setup/result-books/${id}/image/${side}`).then((r) => r.data);

// ── Working days (menu 64) ──
export interface WorkingDay { id: number; term_id: number; term: string | null; standard_id: number; standard: string | null; grade: string | null; total_working_day: number }
export const fetchWorkingDays = (p: Params = {}) => liveGet<{ data: WorkingDay[] }>('exam/setup/working-days', p).then((r) => r.data);
export const addWorkingDays = (b: { term_id: number; standard_ids: number[]; total_working_day: number | '' }) => livePost<Msg>('exam/setup/working-days', b);
export const updateWorkingDays = (id: number, total_working_day: number | '') => livePut<Msg>(`exam/setup/working-days/${id}`, { total_working_day });
export const deleteWorkingDays = (id: number) => liveDelete<Msg>(`exam/setup/working-days/${id}`);

// ── Student attendance and remark (menu 65) ──
export interface AttendanceStudent {
  id: number; enrollment_no: string | null; roll_no: string | null; division: string | null; name: string;
  saved: boolean; attendance: number | null; percentage: number | null; remark_id: number | null; teacher_remark: string;
}
export interface AttendanceSheet { total_working_day: number; remarks: { id: number; title: string }[]; students: AttendanceStudent[] }
export interface AttendanceRow { student_id: number; attendance: number | ''; remark_id: number; teacher_remark: string }
export const fetchAttendance = (p: Params) => liveGet<{ data: AttendanceSheet }>('exam/setup/student-attendance', p).then((r) => r.data);
export const saveAttendance = (b: { term_id: number; standard_id: number; division_id?: number; rows: AttendanceRow[] }) => livePost<Msg & { data: { saved: number } }>('exam/setup/student-attendance', b);

// ── Result templates (menu 395) ──
export interface ResultTemplate { id: number; module_name: string; title: string; html_content: string; active: boolean; created_by: string | null; created_at: string | null }
export interface TemplateInput { module_name: string; title: string; html_content: string; active: boolean }
export interface TemplateTagGroup { group: string; tags: { tag: string; description: string }[] }
export const fetchResultTemplates = () => liveGet<{ data: ResultTemplate[] }>('exam/setup/result-templates').then((r) => r.data);
export const fetchTemplateTags = () => liveGet<{ data: TemplateTagGroup[] }>('exam/setup/result-templates/tags').then((r) => r.data);
export const addResultTemplate = (b: TemplateInput) => livePost<Msg>('exam/setup/result-templates', b);
export const updateResultTemplate = (id: number, b: TemplateInput) => livePut<Msg>(`exam/setup/result-templates/${id}`, b);
export const deleteResultTemplate = (id: number) => liveDelete<Msg>(`exam/setup/result-templates/${id}`);
