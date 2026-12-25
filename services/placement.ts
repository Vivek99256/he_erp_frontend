import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** API of the placement screens (Laravel routes/modules/placement.php). */
export interface Msg { message: string; id?: number | null }
export interface Opt { value: string; label: string }
/** Which buttons the signed-in user may use; the routes enforce the same rule. */
export interface Can { write: boolean; act: boolean; office: boolean; approve: boolean }
export const NO_CAN: Can = { write: false, act: false, office: false, approve: false };
export interface View<T> { data: T; can: Can }
export interface Rows<T = Row> { data: T[]; total: number }
export type Cell = string | number | boolean | null;
export type Row = Record<string, Cell> & { id: number };
export interface FileBody { file_name: string; content: string }
export interface Download { name: string; mime: string; content: string }
export type Labels = Record<string, string>;
export type Params = Record<string, string | number | undefined>;

const P = 'placement';
export const view = <T>(path: string, params: Params = {}) => liveGet<View<T>>(`${P}/${path}`, params);
export const rows = <T = Row>(path: string, params: Params = {}) => liveGet<Rows<T>>(`${P}/${path}`, params);
export const record = <T>(path: string, params: Params = {}) => liveGet<{ data: T }>(`${P}/${path}`, params).then((r) => r.data);
export const post = (path: string, body: unknown = {}, params: Params = {}) => livePost<Msg>(`${P}/${path}`, body, params);
export const put = (path: string, body: unknown, params: Params = {}) => livePut<Msg>(`${P}/${path}`, body, params);
export const remove = (path: string, params: Params = {}) => liveDelete<Msg>(`${P}/${path}`, params);
export const download = (path: string, params: Params = {}) => record<Download>(path, params);

// ───────────── masters and other simple records ─────────────
export interface CrudField {
  name: string; label: string; type: 'text' | 'number' | 'date' | 'datetime-local' | 'textarea' | 'select' | 'multiselect';
  options?: Opt[]; required?: boolean; help?: string;
}
export interface CrudMeta {
  title: string; columns: Labels; fields: CrudField[]; tabs?: Labels; query: Record<string, string> | [];
  canWrite: boolean; canDelete: boolean;
}

// ───────────── companies ─────────────
export interface CompanyIndex {
  statuses: Labels; industries: Opt[]; status_counts: Record<string, number>;
  follow_ups: { id: number; company_id: number; notes: string | null; follow_up_date: string; company?: { name: string } | null }[];
}
export interface Contact { id: number; name: string; designation: string | null; contact_type: string; email: string | null; mobile: string | null; is_primary: number | boolean }
export interface Communication { id: number; contact_id: number | null; mode: string; subject: string | null; notes: string | null; communicated_at: string; follow_up_date: string | null; follow_up_done: number | boolean }
export interface Company {
  id: number; name: string; industry_id: number | null; website: string | null; hq_location: string | null; address: string | null;
  mou_status: string; mou_valid_till: string | null; status: string; blacklist_reason: string | null; visit_history: string | null;
  rating: string | null; feedback: string | null; season_id: number | null;
}
export interface CompanyShow {
  company: Company & { contacts: Contact[]; communications: Communication[] }; industry: string | null;
  next_statuses: string[]; statuses: Labels; logo_url: string | null; gst_no: string | null; pan_no: string | null;
}
export interface CompanyForm { company: Partial<Company>; industries: Opt[]; seasons: Opt[]; mou_statuses: Labels; has_gst: boolean; has_pan: boolean }

// ───────────── drives ─────────────
export interface DriveIndex { statuses: Labels; status_counts: Record<string, number> }
export interface Drive {
  id: number; company_id: number; season_id: number | null; title: string; description: string | null; drive_mode: string;
  drive_date: string | null; start_time: string | null; end_time: string | null; venue: string | null; registration_deadline: string | null;
  status: string; bond_details: string | null; cancel_reason: string | null; company?: Company;
}
export interface DriveForm { drive: Partial<Drive>; companies: Opt[]; seasons: Opt[]; modes: Labels }
export interface DriveRole { id: number; title: string; role_master_id: number | null; job_type_id: number | null; ctc_min: string | null; ctc_max: string | null; stipend: string | null; location: string | null; openings: number | null }
export interface Criteria {
  id: number; role_id: number | null; template_id: number | null; min_cgpa: string | null; min_10th_percent: string | null; min_12th_percent: string | null;
  max_active_backlogs: number | null; standard_ids: (number | string)[] | null; passing_year: number | null; gender: string | null;
}
export interface Template extends Omit<Criteria, 'role_id' | 'template_id'> { name: string }
export interface DriveShow {
  drive: Drive & { roles: DriveRole[]; eligibilities: Criteria[] }; next_statuses: string[]; statuses: Labels; modes: Labels; jd_url: string | null;
  job_types: Opt[]; job_roles: Opt[]; templates: Template[]; standards: Opt[]; counts: { eligible: number; applications: number; shortlisted: number }; editable: boolean;
}
export interface Round {
  id: number; drive_id: number; name: string; sequence: number; round_type_id: number | null; mode: string; round_date: string | null; start_time: string | null;
  end_time: string | null; venue: string | null; status: string; is_final: number | boolean; results_published_at: string | null; results_count?: number;
  drive?: Drive;
}
export interface RoundRow {
  application_id: number; enrollment_no: string; student: string; course: string | null; attendance: string; result: string; score: string | null;
  remarks: string | null; published_at: string | null; slot_start: string | null; slot_end: string | null; panel: string | null;
}
export interface RoundShow { round: Round; rows: RoundRow[]; qr_url: string | null; attendance: Labels; results: Labels; summary: { participants: number; present: number; cleared: number } }

// ───────────── people ─────────────
export interface Student { id: number; enrollment_no: string; name: string; gender: string | null; email: string | null; mobile: string | null; standard_id: number | null; standard_name: string | null }
export interface Profile {
  id: number; cgpa: string | null; tenth_percent: string | null; twelfth_percent: string | null; active_backlogs: number | null; passing_year: number | null;
  projects: string | null; certifications: string | null; achievements: string | null; preferences: string | null; linkedin_url: string | null; github_url: string | null; portfolio_url: string | null;
  verification_status: string; verification_remarks: string | null; registration_status: string; completeness: number; skills?: { id: number; name?: string; skill_name?: string }[];
}
export interface ProfileShow { profile: Profile; student: Student | null; resume_url: string | null }
export interface ReviewShow { review: { id: number; status: string; request_note: string | null; feedback: string | null }; student: Student | null; profile: Profile | null; resume_url: string | null }

// ───────────── offers ─────────────
export interface OfferIndex { statuses: Labels; status_counts: Record<string, number> }
export interface OfferForm { ppo: boolean; applications: { id: number; label: string; role_title: string | null }[]; companies: Opt[]; internships: ({ id: number; label?: string } | Opt)[] }
export interface OfferShow {
  offer: {
    id: number; role_title: string; ctc_fixed: string | null; ctc_variable: string | null; joining_bonus: string | null; ctc_total: string | null; location: string | null;
    offer_date: string | null; joining_date: string | null; status: string; is_ppo: number | boolean; status_reason: string | null; override_reason: string | null;
    bond_details: string | null; verified_at: string | null; company?: { name: string } | null; drive?: { title: string } | null;
  };
  student: Student | null; next: string[]; statuses: Labels; letter_url: string | null;
}

// ───────────── training ─────────────
export interface TrainingSession {
  id: number; title: string; training_type: string; trainer: string | null; session_date: string | null; start_time: string | null; end_time: string | null;
  venue: string | null; max_score: string | null; standard_ids: (number | string)[] | null; description: string | null; status: string;
}
export interface TrainingForm { training: Partial<TrainingSession>; types: Labels; standards: Opt[] }
export interface Participant { student_id: number; enrollment_no: string; student: string; course: string | null; attendance: string; score: string | null; rating: number | null; feedback: string | null }
export interface TrainingShow { training: TrainingSession; rows: Participant[]; types: Labels; standards: string }

// ───────────── messages, settings ─────────────
export interface NotifyForm { templates: { id: number; channel: string; event_key: string; name: string }[]; drives: Opt[]; standards: Opt[]; counts: Record<string, number> }
export interface Settings { values: Record<string, string>; labels: Labels; entities: string[] }

// ───────────── dashboard and reports ─────────────
export interface Ctc { highest: number | null; average: number | null; median: number | null; lowest: number | null; count: number }
export interface Kpi {
  registered: number; verified: number; eligible: number; placed: number; unplaced: number; placed_percent: number; companies: Record<string, number>;
  offers_made: number; ctc: Ctc; active_drives: number; pending_verification: number; pending_offer_verification: number;
  departments: { course: string; total: number; placed: number; unplaced: number; percent: number }[];
  upcoming: { type: string; date: string; time: string | null; title: string }[];
}
export interface Dashboard {
  seasons: Opt[]; season_id: number | null; view: string; kpi?: Kpi;
  analytics?: Record<string, unknown>;
  actions?: Record<string, number>;
}
export interface ReportDef { title: string; description: string; filters: string[] }
export interface ReportList { reports: Record<string, ReportDef> }
export interface ReportShow { key: string; def: ReportDef; options: Record<string, Opt[] | Labels>; columns: Labels; summary: Record<string, Cell> | [] }
