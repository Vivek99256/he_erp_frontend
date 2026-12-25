import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

export interface AcademicLookups {
  sections: { id: number; title: string; short_name: string; institute_id: number }[];
  standards: { id: number; name: string; short_name: string; grade_id: number; institute_id: number }[];
  divisions: { id: number; name: string; institute_id: number }[];
  std_div_map: { standard_id: number; division_id: number }[];
  quotas: { id: number; title: string }[];
  houses: { id: number; house_name: string }[];
  batches: { id: number; title: string; standard_id: number; division_id: number }[];
  subjects: { id: number; standard_id: number; grade_id?: number | null; name: string; code: string | null; elective_subject: string | null }[];
  religions?: { id: number; name: string }[];
  castes?: { id: number; name: string }[];
  blood_groups?: { id: number; name: string }[];
  custom_fields?: { field_name: string; field_label: string; field_type: string; options: { value: string; label: string }[] }[];
  teachers?: { id: number; name: string }[];
  next_enrollment_no: string;
}

export interface LiveStudentDetail {
  id: number;
  enrollment_id: number;
  enrollment_no: string | null;
  first_name: string | null;
  middle_name: string | null;
  last_name: string | null;
  name: string;
  father_name: string | null;
  mother_name: string | null;
  gender: string | null;
  dob: string | null;
  mobile: string | null;
  mother_mobile: string | null;
  email: string | null;
  admission_date: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: number | null;
  blood_group: string | null;
  religion: string | null;
  caste: string | null;
  standard_id: number;
  standard: string | null;
  division_id: number | null;
  division: string | null;
  roll_no: number | null;
  house_id: number | null;
  house: string | null;
  student_quota: string | null;
  quota: string | null;
  batch: string | null;
  status: 'Active' | 'Inactive';
  documents: { id: number; document_title: string | null; file_name: string | null; document_type: string | null; created_on: string | null }[];
  certificates: { id: number; certificate_type: string | null; certificate_number: number | null; syear: number; created_at: string | null }[];
}

export interface QuotaRow { id: number; title: string; sort_order: number | null; institute_id: number }
export interface HouseRow { id: number; house_name: string; sort_order: number | null; institute_id: number }

export const fetchAcademicLookups = () => liveGet<{ data: AcademicLookups }>('lookups/academics').then((r) => r.data);
export const fetchStudentDetail = (id: number) => liveGet<{ data: LiveStudentDetail }>(`students/${id}`).then((r) => r.data);
export const createStudent = (body: Record<string, unknown>) => livePost<{ message: string; data: { id: number } }>('students', body);
export const updateStudent = (id: number, body: Record<string, unknown>) => livePut<{ message: string }>(`students/${id}`, body);
export const bulkUpdateStudents = (rows: Record<string, unknown>[]) => livePost<{ message: string; data: { updated: number; skipped?: { id: number; reason: string }[] } }>('students/bulk-update', { rows });
export interface PromotionStudent { id: number; enrollment_no: string | null; name: string; roll_no: number | null; division: string | null; already_promoted: boolean }
export interface PromotionPreview {
  from: { standard_id: number; standard: string };
  to: { standard_id: number; standard: string; syear: number | null; term_id: number | null } | null;
  students: PromotionStudent[];
}
export const fetchPromotion = (standardId: number, divisionId?: number) =>
  liveGet<{ data: PromotionPreview }>('students/promotion', { standard_id: standardId, division_id: divisionId }).then((r) => r.data);
export const transferStudents = (body: { student_ids: number[]; target_division_id?: number }) =>
  livePost<{ message: string; data: { transferred: number; skipped: { id: number; reason: string }[] } }>('students/transfer', body);
export const bulkAssignBatch = (body: { student_ids: number[]; batch_id: number }) =>
  livePost<{ message: string; data: { updated: number } }>('students/bulk-batch', body);

export interface OptionalSubjectStudent { id: number; enrollment_no: string | null; name: string; roll_no: number | null; subject_ids: number[]; batch_by_subject: Record<string, number | null> }
export interface OptionalSubjectList { data: OptionalSubjectStudent[]; meta: { electives: { id: number; name: string; code: string | null }[] } }
export const fetchOptionalSubjects = (standardId?: number, divisionId?: number) =>
  liveGet<OptionalSubjectList>('students/optional-subjects', { standard_id: standardId, division_id: divisionId });

export const saveOptionalSubjects = (body: { subject_id: number; student_ids: number[]; mode: 'assign' | 'remove'; batch_id?: number }) =>
  livePost<{ message: string }>('students/optional-subjects', body);

export const fetchQuotas = () => liveGet<{ data: QuotaRow[] }>('students/quotas').then((r) => r.data);
export const createQuota = (body: { title: string; sort_order?: number }) => livePost<{ message: string }>('students/quotas', body);
export const updateQuota = (id: number, body: { title: string; sort_order?: number }) => livePut<{ message: string }>(`students/quotas/${id}`, body);
export const deleteQuota = (id: number) => liveDelete<{ message: string }>(`students/quotas/${id}`);

export const fetchHouses = () => liveGet<{ data: HouseRow[] }>('students/houses').then((r) => r.data);
export const createHouse = (body: { house_name: string; sort_order?: number }) => livePost<{ message: string }>('students/houses', body);
export const updateHouse = (id: number, body: { house_name: string; sort_order?: number }) => livePut<{ message: string }>(`students/houses/${id}`, body);
export const deleteHouse = (id: number) => liveDelete<{ message: string }>(`students/houses/${id}`);
