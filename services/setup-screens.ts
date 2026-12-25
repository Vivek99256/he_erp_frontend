import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** API of the setup module screens (Laravel routes/modules/setup.php). */
export interface Msg { message: string }

// ───────────── short masters ─────────────
export type MasterKind = 'room-types' | 'admission-categories' | 'request-types' | 'biometric';
export type MasterRow = { id: number; used: number } & Record<string, string | number>;
export const fetchMasterRows = (kind: MasterKind) => liveGet<{ data: MasterRow[] }>(`setup/${kind}`).then((r) => r.data);
export const saveMasterRow = (kind: MasterKind, id: number | null, body: Record<string, string>) =>
  (id ? livePut<Msg>(`setup/${kind}/${id}`, body) : livePost<Msg>(`setup/${kind}`, body));
export const deleteMasterRow = (kind: MasterKind, id: number) => liveDelete<Msg>(`setup/${kind}/${id}`);

// ───────────── field settings ─────────────
export interface CustomField {
  id: number; table_name: string; module: string; field_name: string; field_label: string | null; field_type: string; field_message: string;
  sort_order: number; required: boolean; common_to_all: boolean; own: boolean; options: { label: string; value: string }[];
}
export interface FieldList { data: CustomField[]; modules: { value: string; label: string }[]; types: { value: string; label: string }[]; can_common: boolean }
export const fetchFields = () => liveGet<FieldList>('setup/fields');
export const addField = (body: Record<string, unknown>) => livePost<Msg>('setup/fields', body);
export const removeField = (id: number) => liveDelete<Msg>(`setup/fields/${id}`);

// ───────────── exam & question master ─────────────
export interface QuestionLookups {
  subjects: { medium: string; standard: string; subject: string; label: string }[];
  indicators: { id: number; medium: string; standard: string; subject: string; indicator: string }[];
  exam_types: string[];
}
export interface Paper { date: string; medium: string; standard: string; subject: string }
export interface PaperQuestion { id: number; title: string; marks: string; indicator: string | null; exam_type: string; exam_code: string; has_marks: boolean }
export const fetchQuestionLookups = () => liveGet<{ data: QuestionLookups }>('setup/question-map/lookups').then((r) => r.data);
export const fetchPaperQuestions = (p: Paper) => liveGet<{ data: PaperQuestion[] }>('setup/question-map', { ...p }).then((r) => r.data);
export const saveQuestions = (body: Paper & { exam_type: string; exam_code: string; questions: { title: string; marks: string; indicator_id: string }[] }) => livePost<Msg>('setup/question-map', body);
export const deleteQuestion = (id: number) => liveDelete<Msg>(`setup/question-map/${id}`);

// ───────────── implementation management ─────────────
export interface Strength {
  saved: boolean; total_boys: string; total_girls: string; total_male: string; total_female: string;
  standards: { standard_id: number; name: string; section: string | null; boys: string; girls: string }[];
}
export const fetchStrength = () => liveGet<{ data: Strength }>('setup/implementation').then((r) => r.data);
export const saveStrength = (body: unknown) => livePut<Msg>('setup/implementation', body);

// ───────────── SMTP and SMS gateway ─────────────
export interface SmtpRow { id: number; email: string; server_address: string; port: string; has_password: boolean }
export const fetchSmtp = () => liveGet<{ data: SmtpRow[] }>('setup/smtp').then((r) => r.data);
export const saveSmtp = (id: number | null, body: Record<string, string>) => (id ? livePut<Msg>(`setup/smtp/${id}`, body) : livePost<Msg>('setup/smtp', body));
export const deleteSmtp = (id: number) => liveDelete<Msg>(`setup/smtp/${id}`);
export interface SmsRow {
  id: number; url: string; url_display: string; url_hidden: boolean; params_display: string; has_params: boolean;
  mobile_var: string; text_var: string; last_display: string; has_last: boolean; is_active: boolean;
}
export const fetchSmsApi = () => liveGet<{ data: SmsRow[] }>('setup/sms-api').then((r) => r.data);
export const saveSmsApi = (id: number | null, body: Record<string, unknown>) => (id ? livePut<Msg>(`setup/sms-api/${id}`, body) : livePost<Msg>('setup/sms-api', body));
export const deleteSmsApi = (id: number) => liveDelete<Msg>(`setup/sms-api/${id}`);

// ───────────── online admission report ─────────────
export interface OnlineApplication {
  id: number; eligible: boolean; token: string; child_name: string; admission_std: string; date_of_birth: string | null; age: string; quota: string; mobile: string;
  address: string; father_name: string; email: string; father_aadhaar: string; mother_aadhaar: string; sibling_details: string; twins: string;
  has_birth_certificate: boolean; applied_on: string | null;
}
export const fetchOnlineApplications = () => liveGet<{ data: OnlineApplication[]; truncated: boolean }>('setup/online-admissions');
export const markEligible = (ids: number[]) => livePost<Msg>('setup/online-admissions/eligible', { ids });
export const fetchBirthCertificate = (id: number) => liveGet<{ data: { mime: string; content: string } }>(`setup/online-admissions/${id}/birth-certificate`).then((r) => r.data);

// ───────────── cheque reconciliation report ─────────────
export interface ChequeReportRow {
  id: string; name: string; enrollment_no: string | null; mobile: string | null; standard: string | null; division: string | null;
  receipt_no: string; receipt_date: string | null; cheque_no: string | null; cheque_date: string | null; bank: string | null; branch: string | null;
  amount: number; status_date: string | null; remarks: string | null; old_screen: boolean;
}
export const fetchChequeReport = (p: { mode: string; from_date: string; to_date: string }) =>
  liveGet<{ data: ChequeReportRow[]; truncated: boolean }>('setup/cheque-report', p);

// ───────────── dynamic report ─────────────
export interface DynReport { id: number; name: string; description: string; module: string; public: boolean; own: boolean; runnable: boolean }
export interface DynModule { id: number; name: string; subs: { id: number; name: string }[] }
export interface DynField { index: number; label: string; aggregate: boolean }
export const fetchDynReports = () => liveGet<{ data: DynReport[]; modules: DynModule[] }>('setup/dynamic-reports');
export const fetchDynFields = (main: number, subs: number[]) => liveGet<{ data: DynField[] }>('setup/dynamic-reports/fields', { main, subs: subs.join(',') }).then((r) => r.data);
export const saveDynReport = (body: Record<string, unknown>) => livePost<Msg & { data: { id: number } }>('setup/dynamic-reports', body);
export const runDynReport = (id: number) =>
  liveGet<{ report: { id: number; name: string; description: string }; columns: string[]; rows: (string | number | null)[][]; truncated: boolean }>(`setup/dynamic-reports/${id}`);
export const deleteDynReport = (id: number) => liveDelete<Msg>(`setup/dynamic-reports/${id}`);
