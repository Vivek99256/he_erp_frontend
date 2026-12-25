import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

export interface EvaluationComponentRule {
  key: string;
  label: string;
  evaluator: 'faculty' | 'industry' | 'panel';
  weightage: number;
  criteria?: string[];
}

export interface InternshipTypeRule {
  id: number;
  policy_id: number;
  code: string;
  name: string;
  description: string;
  is_system: boolean;
  is_active: boolean;
  sort_order: number;
  min_weeks: number;
  max_weeks: number;
  credit_bearing: boolean;
  credits_awarded: number;
  is_mandatory: boolean;
  eligible_section_ids: number[];
  eligible_standard_ids: number[];
  logbook_cadence: 'none' | 'daily' | 'weekly';
  required_documents: string[];
  evaluation_components: EvaluationComponentRule[];
  allow_midterm_eval: boolean;
  require_report_viva: boolean;
  application_approval_flow: 'auto' | 'coordinator' | 'hod' | 'coordinator_and_hod';
  self_arranged_approval_flow: 'coordinator' | 'hod' | 'coordinator_and_hod';
}

export interface InternshipPolicyMeta {
  id: number;
  version_no: number;
  name: string;
  is_active: boolean;
  notes: string;
  created_at: string;
}

export interface InternshipPolicyPayload {
  policy: InternshipPolicyMeta;
  types: InternshipTypeRule[];
  versions: InternshipPolicyMeta[];
}

export interface InternshipDashboardData {
  kpis: {
    students_required: number;
    in_internship: number;
    completed: number;
    pending_evaluation: number;
    non_compliant: number;
    avg_stipend: number;
    compliance_pct: number;
  };
  funnel: { stage: string; count: number }[];
  by_type: { type_id: number; name: string; count: number }[];
  by_company: { company: string; count: number }[];
  pending: {
    logbooks: { id: number; record_id: number; student: string; company: string; label: string }[];
    evaluations: { record_id: number; student: string; company: string; status: string }[];
    vivas: { record_id: number; student: string; company: string; viva_status: string }[];
  };
}

export interface InternshipOpportunity {
  id: number;
  type_id: number;
  type_name: string;
  credit_bearing: boolean;
  credits_awarded: number;
  company_name: string;
  role_title: string;
  origin: 'company' | 'faculty' | 'portal' | 'self_arranged';
  mode: 'on-site' | 'remote' | 'hybrid';
  location: string | null;
  duration_weeks: number;
  stipend_type: 'paid' | 'unpaid';
  stipend_amount: number | null;
  openings: number;
  applicants: number;
  eligible_section_ids: number[];
  eligible_standard_ids: number[];
  application_deadline: string | null;
  start_date: string | null;
  description: string | null;
  status: 'draft' | 'published' | 'closed';
}

export interface InternshipApplicationRow {
  id: number;
  student_id: number;
  student_name: string;
  enrollment_no: string | null;
  standard: string | null;
  opportunity_id: number | null;
  type_id: number;
  type_name: string;
  is_self_arranged: boolean;
  company_name: string | null;
  role_title: string | null;
  approval_flow: string;
  offer_letter_url: string | null;
  cover_note: string | null;
  eligibility_passed: boolean;
  eligibility_reason: string | null;
  status: 'applied' | 'shortlisted' | 'allocated' | 'rejected';
  applied_at: string;
  review_remark: string | null;
}

export type LifecycleStage = 'allocated' | 'joined' | 'ongoing' | 'under_evaluation' | 'completed';

export interface RecordPolicyFlags {
  logbook_cadence: 'none' | 'daily' | 'weekly';
  require_report_viva: boolean;
  credit_bearing: boolean;
  policy_credits: number;
  allow_midterm_eval: boolean;
  evaluation_components: EvaluationComponentRule[];
  required_documents: string[];
}

export interface InternshipDocumentRow {
  id: number;
  doc_type: string;
  doc_label: string;
  file_name: string | null;
  file_url: string | null;
  verification_status: 'pending' | 'verified' | 'rejected';
  remark: string | null;
}

export interface InternshipRecordRow {
  id: number;
  student_id: number;
  student_name: string;
  enrollment_no: string | null;
  mobile?: string | null;
  email?: string | null;
  type_id: number;
  type_name: string;
  company_name: string;
  role_title: string;
  mode: string;
  location: string | null;
  start_date: string | null;
  end_date: string | null;
  duration_weeks: number;
  stipend_amount: number | null;
  faculty_mentor_name: string | null;
  industry_mentor_name: string | null;
  industry_mentor_email: string | null;
  industry_mentor_phone?: string | null;
  lifecycle_status: LifecycleStage;
  total_score: number | null;
  credits_awarded: number | null;
  grade_awarded: string | null;
  certificate_ref: string | null;
  completed_at?: string | null;
  is_locked: boolean;
  documents?: InternshipDocumentRow[];
  policy: RecordPolicyFlags;
}

export interface LogbookEntry {
  id: number;
  record_id: number;
  entry_date: string;
  week_number: number | null;
  summary: string;
  hours_spent: number;
  skills_applied: string;
  mentor_status: 'pending' | 'approved' | 'returned';
  mentor_remark: string;
}

export interface LogbookPayload {
  /** false for students: only staff review entries. */
  can_review: boolean;
  cadence: 'none' | 'daily' | 'weekly';
  expected_entries: number;
  logged_entries: number;
  approved_entries: number;
  entries: LogbookEntry[];
}

export interface EvaluationScoreRow {
  id: number;
  phase: 'mid_term' | 'final';
  component_key: string;
  component_label: string;
  evaluator_role: 'faculty' | 'industry' | 'panel';
  weightage: number;
  max_marks: number;
  marks_obtained: number;
  weighted_score: number;
  remarks: string;
  status: 'draft' | 'submitted';
  submitted_at: string | null;
}

export interface EvaluationPayload {
  allow_midterm_eval: boolean;
  components: EvaluationComponentRule[];
  scores: EvaluationScoreRow[];
}

export interface VivaPayload {
  /** false for students: they submit the report, staff schedule and mark the viva. */
  can_manage: boolean;
  require_report_viva: boolean;
  evaluation_components: EvaluationComponentRule[];
  viva: {
    report_title: string;
    report_file_name: string;
    report_url: string;
    checklist_passed: boolean;
    similarity_score: number | null;
    originality_notes: string;
    report_submitted_at: string | null;
    viva_date: string | null;
    panel_members: string;
    viva_marks: number | null;
    viva_remarks: string;
    viva_status: 'not_scheduled' | 'scheduled' | 'completed';
  } | null;
}

export interface StudentHubPayload {
  student: { id: number; name: string; enrollment_no: string | null } | null;
  active_record_id: number | null;
  applications: {
    id: number;
    type_name: string;
    is_self_arranged: boolean;
    proposed_company: string | null;
    opp_company: string | null;
    status: string;
    created_at: string;
  }[];
}

export const DOCUMENT_CATALOG: { key: string; label: string }[] = [
  { key: 'offer_letter', label: 'Offer Letter' },
  { key: 'joining_letter', label: 'Joining Letter' },
  { key: 'completion_certificate', label: 'Completion Certificate' },
  { key: 'noc', label: 'Institute NOC' },
  { key: 'undertaking', label: 'Student Undertaking' },
  { key: 'parent_consent', label: 'Parent Consent' },
];

export const fetchInternshipPolicy = () =>
  liveGet<{ data: InternshipPolicyPayload }>('internships/policy').then((r) => r.data);

export const createInternshipType = (body: Omit<InternshipTypeRule, 'id' | 'policy_id' | 'is_system' | 'sort_order'>) =>
  livePost<{ message: string; data: InternshipTypeRule }>('internships/policy/types', body);

export const updateInternshipType = (id: number, body: Partial<InternshipTypeRule>) =>
  livePut<{ message: string; data: InternshipTypeRule }>(`internships/policy/types/${id}`, body);

export const deleteInternshipType = (id: number) =>
  liveDelete<{ message: string }>(`internships/policy/types/${id}`);

export const saveNewPolicyVersion = (body: { name: string; notes?: string }) =>
  livePost<{ message: string; data: { id: number } }>('internships/policy/version', body);

export const activatePolicyVersion = (id: number) =>
  livePost<{ message: string }>(`internships/policy/activate/${id}`, {});

export const fetchInternshipDashboard = (params: { grade_id?: string; type_id?: string; status?: string } = {}) =>
  liveGet<{ data: InternshipDashboardData }>('internships/dashboard', params).then((r) => r.data);

export const fetchOpportunities = (params: Record<string, string | number | undefined> = {}) =>
  liveGet<{ data: InternshipOpportunity[] }>('internships/opportunities', params).then((r) => r.data);

export const createOpportunity = (body: Record<string, unknown>) =>
  livePost<{ message: string; data: { id: number } }>('internships/opportunities', body);

export const updateOpportunityStatus = (id: number, status: 'draft' | 'published' | 'closed') =>
  livePut<{ message: string }>(`internships/opportunities/${id}/status`, { status });

export const fetchApplications = () =>
  liveGet<{ data: InternshipApplicationRow[] }>('internships/applications').then((r) => r.data);

export const submitApplication = (body: Record<string, unknown>) =>
  livePost<{ message: string; data: { id: number } }>('internships/applications', body);

export const decideApplications = (body: { application_ids: number[]; status: 'shortlisted' | 'allocated' | 'rejected'; remark?: string }) =>
  livePost<{ message: string; data: { updated: number; skipped: { id: number; reason: string }[] } }>('internships/applications/decision', body);

export const fetchInternshipRecords = (params: { type_id?: string; status?: string } = {}) =>
  liveGet<{ data: InternshipRecordRow[] }>('internships/records', params).then((r) => r.data);

export const fetchInternshipRecord = (id: number) =>
  liveGet<{ data: InternshipRecordRow }>(`internships/records/${id}`).then((r) => r.data);

export const updateInternshipRecord = (id: number, body: Record<string, unknown>) =>
  livePut<{ message: string }>(`internships/records/${id}`, body);

export const updateInternshipDocument = (id: number, body: Record<string, unknown>) =>
  livePost<{ message: string }>(`internships/documents/${id}/update`, body);

export const fetchLogbook = (recordId: number) =>
  liveGet<{ data: LogbookPayload }>(`internships/records/${recordId}/logbook`).then((r) => r.data);

export const addLogbookEntry = (recordId: number, body: Record<string, unknown>) =>
  livePost<{ message: string }>(`internships/records/${recordId}/logbook`, body);

export const reviewLogbookEntry = (entryId: number, body: { mentor_status: 'approved' | 'returned'; mentor_remark?: string }) =>
  livePost<{ message: string }>(`internships/logbook/${entryId}/review`, body);

export const fetchEvaluation = (recordId: number) =>
  liveGet<{ data: EvaluationPayload }>(`internships/records/${recordId}/evaluation`).then((r) => r.data);

export const saveEvaluation = (recordId: number, body: Record<string, unknown>) =>
  livePost<{ message: string }>(`internships/records/${recordId}/evaluation`, body);

export const fetchViva = (recordId: number) =>
  liveGet<{ data: VivaPayload }>(`internships/records/${recordId}/viva`).then((r) => r.data);

export const saveViva = (recordId: number, body: Record<string, unknown>) =>
  livePost<{ message: string }>(`internships/records/${recordId}/viva`, body);

/** The server calculates score, grade, credits and certificate; it refuses until the policy is met. */
export const completeInternship = (recordId: number) =>
  livePost<{ message: string; data: { total_score: number; grade_awarded: string | null; credits_awarded: number | null; passed: boolean } }>(`internships/records/${recordId}/complete`, {});

export const fetchStudentHub = (studentId?: number) =>
  liveGet<{ data: StudentHubPayload }>('internships/student-hub', studentId ? { student_id: studentId } : {}).then((r) => r.data);
