import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

export interface ExamLookups {
  terms: { id: number; name: string }[];
  standards: { id: number; name: string; grade_id: number | null }[];
  divisions: { id: number; name: string }[];
}
export interface ExamSubject { id: number; name: string; elective_subject: string | null }
export interface Outcome { id: number; title: string; short_code: string | null }
export interface ExamMaster {
  id: number; code: string; title: string; sort_order: number; weightage: number; standard_id: number; standard: string | null; term_id: number; term: string | null;
  exams_this_year: number; exams_total: number;
}
export interface ExamPart {
  id: number; term_id: number; term: string | null; exam_master_id: number; exam: string | null; standard_id: number; standard: string; subject_id: number; subject: string | null;
  title: string; points: number; cutoff: number | null; marks_type: 'MARKS' | 'GRADE'; report_card_status: 'Y' | 'N'; app_disp_status: 'Y' | 'N'; sort_order: number;
  exam_date: string | null; medium: string | null; is_remedial: number; co_id: number | null; outcome: string | null; marks_entered: number;
}
export interface PartInput { title: string; points: number | ''; sort_order?: number | ''; exam_date?: string; co_id?: number | null; marks_type?: 'MARKS' | 'GRADE'; report_card_status?: 'Y' | 'N'; cutoff?: number | null }
export interface GradeItem { id: number; grade_id: number; title: string; breakoff: number; gp: string | number; sort_order: number | null; comment: string | null }
export interface GradeScale { id: number; name: string; sort_order: number | null; items: GradeItem[]; items_all_years: number; classes: number }
export interface GradeMapping { scale_id: number; scale: string; standards: { id: number; name: string }[] }
export interface SheetExam { id: number; title: string; points: number; cutoff: number | null; is_remedial: number; co_id: number | null; outcome: string | null; exam_date: string | null }
export interface SheetStudent { id: number; enrollment_no: string | null; name: string; marks: Record<string, { points: number | null; absent: string | null }> }
export interface Sheet { exams: SheetExam[]; students: SheetStudent[]; elective_only: boolean; approved: boolean; approved_by: string | null }
export interface SheetKey { term_id: number; standard_id: number; division_id: number; subject_id: number; exam_master_id: number }

/** The shared request scope already sends the header's term as term_id, so a screen asking for "all terms" must send term_id=0 to override it. */
type Params = Record<string, string | number | undefined>;
type Msg = { message: string };

export const fetchExamLookups = () => liveGet<{ data: ExamLookups }>('exam/lookups').then((r) => r.data);
export const fetchExamSubjects = (standard_id: number) => liveGet<{ data: ExamSubject[] }>('exam/subjects', { standard_id }).then((r) => r.data);
export const fetchOutcomes = (standard_id: number, subject_id: number) => liveGet<{ data: Outcome[] }>('exam/outcomes', { standard_id, subject_id }).then((r) => r.data);

export const fetchMasters = (p: Params = {}) => liveGet<{ data: ExamMaster[] }>('exam/masters', p).then((r) => r.data);
export const addMaster = (body: { title: string; weightage?: number | ''; standard_ids: number[]; term_ids: number[] }) => livePost<Msg>('exam/masters', body);
export const updateMaster = (id: number, body: { title: string; weightage?: number | '' }) => livePut<Msg>(`exam/masters/${id}`, body);
export const deleteMaster = (id: number) => liveDelete<Msg>(`exam/masters/${id}`);

export const fetchExamParts = (p: Params) => liveGet<{ data: ExamPart[]; meta: { truncated: boolean } }>('exam/exams', p);
export const addExamParts = (body: { term_id: number; exam_master_id: number; standard_id: number; subject_id: number; is_remedial?: boolean; parts: PartInput[] }) => livePost<Msg>('exam/exams', body);
export const updateExamPart = (id: number, body: Record<string, unknown>) => livePut<Msg>(`exam/exams/${id}`, body);
export const deleteExamPart = (id: number) => liveDelete<Msg>(`exam/exams/${id}`);

export const fetchGrades = () => liveGet<{ data: GradeScale[] }>('exam/grades').then((r) => r.data);
export const saveScale = (id: number | null, name: string) => (id ? livePut<Msg>(`exam/grades/${id}`, { name }) : livePost<Msg>('exam/grades', { name }));
export const deleteScale = (id: number) => liveDelete<Msg>(`exam/grades/${id}`);
export const saveGrade = (scaleId: number, id: number | null, body: Record<string, unknown>) => (id ? livePut<Msg>(`exam/grade-items/${id}`, body) : livePost<Msg>(`exam/grades/${scaleId}/items`, body));
export const deleteGrade = (id: number) => liveDelete<Msg>(`exam/grade-items/${id}`);

export const fetchGradeMapping = () => liveGet<{ data: GradeMapping[] }>('exam/grade-mapping').then((r) => r.data);
export const addGradeMapping = (scale_id: number, standard_ids: number[]) => livePost<Msg>('exam/grade-mapping', { scale_id, standard_ids });
export const updateGradeMapping = (scale_id: number, standard_ids: number[]) => livePut<Msg>(`exam/grade-mapping/${scale_id}`, { standard_ids });
export const deleteGradeMapping = (scale_id: number) => liveDelete<Msg>(`exam/grade-mapping/${scale_id}`);

export const fetchSheet = (k: SheetKey) => liveGet<{ data: Sheet }>('exam/marks/sheet', { ...k }).then((r) => r.data);
export const saveMarks = (k: SheetKey, entries: { student_id: number; exam_id: number; value: string }[]) => livePost<Msg & { data: { saved: number } }>('exam/marks', { ...k, entries });
export const approveMarks = (k: SheetKey, approve: boolean) => livePut<Msg>('exam/marks/approve', { ...k, approve });

// ── Result reports, marks sheet download and grade cards (read-only) ──
export interface ReportLookups {
  terms: { id: number; name: string }[]; default_term: number | null;
  standards: { id: number; name: string }[];
  divisions: { standard_id: number; id: number; name: string }[];
  subjects: { standard_id: number; subject_id: number; name: string }[];
  exam_masters: { id: number; title: string; standard_id: number; term_id: number }[];
}
export interface ReportStudent { id: number; roll_no: string | null; enrollment_no: string | null; name: string; division: string | null }
export interface MeritRow extends ReportStudent { obtained: number; total: number; percent: number | null; grade: string | null; failed: number; rank: number | null }
export interface SubjectCell { obtained: number; total: number; percent: number | null; grade: string | null; absent: boolean }
export interface ClasswiseReport {
  subjects: { id: number; name: string }[];
  rows: (ReportStudent & { cells: Record<string, SubjectCell>; obtained: number; total: number; percent: number | null; grade: string | null; rank: number | null })[];
  students: number;
}
export interface ProgressReport {
  parts: { id: number; title: string; date: string | null; total: number }[];
  rows: (ReportStudent & { cells: Record<string, { obtained: number; absent: boolean }>; obtained: number; total: number; percent: number | null })[];
  students: number;
}
export interface MarksSheetReport {
  exam: string; standard: string | null;
  parts: { id: number; title: string; total: number }[];
  students: (ReportStudent & { cells: Record<string, string> })[];
}
export interface GradeCard {
  student: { id: number; name: string; enrollment_no: string | null; roll_no: string | null; standard: string; division: string | null; dob: string | null; father_name: string | null; mother_name: string | null };
  term: string; year: string;
  exams: { id: number; title: string; term: string | null }[];
  subjects: { id: number; name: string; cells: Record<string, { obtained: number; total: number; absent: boolean }>; obtained: number; total: number; percent: number | null; grade: string | null }[];
  overall: { obtained: number; total: number; percent: number | null; grade: string | null; rank: number | null; classmates: number };
  attendance: { attended: number; working_days: number | null; remark: string | null } | null;
  grade_scale: { title: string; from: number; to: number }[];
}

export const fetchReportLookups = () => liveGet<{ data: ReportLookups }>('exam/reports/lookups').then((r) => r.data);
export const fetchMerit = (p: Params) => liveGet<{ data: MeritRow[]; meta: { term_id: number; pass_percent: number } }>('exam/reports/merit', p);
export const fetchClasswise = (p: Params) => liveGet<{ data: ClasswiseReport }>('exam/reports/classwise', p).then((r) => r.data);
export const fetchProgress = (p: Params) => liveGet<{ data: ProgressReport }>('exam/reports/subject-progress', p).then((r) => r.data);
export const fetchMarksSheet = (p: Params) => liveGet<{ data: MarksSheetReport }>('exam/reports/marks-sheet', p).then((r) => r.data);
export const fetchReportStudents = (p: Params) => liveGet<{ data: ReportStudent[] }>('exam/reports/students', p).then((r) => r.data);
export const fetchGradeCard = (student: number, term_id: number | 'all') => liveGet<{ data: GradeCard }>(`exam/reports/grade-card/${student}`, { term_id }).then((r) => r.data);
