import { liveDelete, liveGet, livePost } from '@/lib/api/live';

type Msg = { message: string; data?: { id?: number; count?: number; created?: number; skipped?: number } };

export type FormStatus = 'Submitted' | 'Approved' | 'Rejected';

export interface ExamFormLookups {
  terms: { id: number; name: string }[];
  standards: { id: number; name: string; grade_id: number | null }[];
  divisions: { id: number; name: string }[];
  exams: { id: number; title: string; standard_id: number; term_id: number }[];
}

export interface ExamFormRecord {
  id: number; status: FormStatus; subject_ids: number[]; exam_fee: number; fee_paid: boolean; fee_receipt_no: string | null;
  remarks: string | null; decision_remarks: string | null; decided_at: string | null; updated_at: string | null;
}
export interface ExamFormStudent {
  student_id: number; name: string; enrollment_no: string | null; roll_no: string | null; division: string | null; form: ExamFormRecord | null;
}
export interface ExamFormList {
  institute: string | null;
  exam: { id: number; title: string; standard: string | null; term: string | null; syear: number };
  subjects: { id: number; name: string; exam_date: string | null }[];
  counts: { total: number; none: number; submitted: number; approved: number; rejected: number };
  truncated: boolean;
  students: ExamFormStudent[];
}

export type FormFilter = 'all' | 'none' | FormStatus;

export const fetchExamFormLookups = () => liveGet<{ data: ExamFormLookups }>('exam/forms/lookups').then((r) => r.data);
export const fetchExamForms = (p: { exam_id: number; division_id?: number; status?: string; search?: string }) =>
  liveGet<{ data: ExamFormList }>('exam/forms', p).then((r) => r.data);
export const saveExamForm = (b: { exam_id: number; student_id: number; subject_ids: number[]; exam_fee: number; fee_paid: boolean; fee_receipt_no?: string; remarks?: string }) =>
  livePost<Msg>('exam/forms', b);
export const bulkExamForms = (b: { exam_id: number; student_ids: number[]; exam_fee?: number }) => livePost<Msg>('exam/forms/bulk', b);
export const decideExamForms = (b: { ids: number[]; decision: 'approve' | 'reject'; remarks?: string }) => livePost<Msg>('exam/forms/decide', b);
export const deleteExamForm = (id: number) => liveDelete<Msg>(`exam/forms/${id}`);
