import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

type Msg = { message: string };
type Params = Record<string, string | number | undefined>;

export interface LmsLookups {
  standards: { id: number; name: string; grade_id: number | null }[];
  subjects: { standard_id: number; subject_id: number; name: string; allow_content: string | null; add_content: string | null }[];
  content_categories: string[];
}
export interface Course { standard_id: number; standard: string; grade_id: number | null; section: string | null; subject_id: number; subject: string; category: string; chapters: number; contents: number; covered_chapters: number }
export interface OutlineContent { id: number; title: string; category: string | null; type: string | null; link: string | null }
export type ExtractionStatus = 'processing' | 'stored' | 'incomplete' | 'published';
export const EXTRACTION_STATUS: Record<ExtractionStatus, string> = { processing: 'Processing', stored: 'Stored', incomplete: 'Incomplete', published: 'Published' };
export interface Outline {
  subject: string; standard: string;
  chapters: { id: number; name: string; description: string | null; visible: boolean; sort_order: number; available: boolean; questions: number; extraction_document_id?: number | null; extraction_status?: ExtractionStatus | null; publishable?: boolean; contents: OutlineContent[];
    topics: { id: number; name: string; contents: OutlineContent[]; sub_topics: { id: number; name: string; contents: OutlineContent[] }[] }[] }[];
}
export interface ChapterRow { id: number; standard_id: number; subject_id: number; name: string; description: string; availability: boolean; show_hide: boolean; sort_order: number; topics: number; contents: number }
export interface TopicRow { id: number; chapter_id: number; chapter: string; main_topic_id: number; name: string; description: string; show_hide: boolean; sort_order: number; sub_topics: number; contents: number }
export interface ContentRow {
  id: number; standard_id: number; subject_id: number; chapter_id: number; chapter: string; topic_id: number; topic: string | null; sub_topic_id: number; sub_topic: string | null; title: string; description: string;
  category: string; file_type: string | null; link: string | null; file_name: string | null; show_hide: boolean; sort_order: number; restrict_date: string | null; meta_tags: string;
}
export interface SyllabusRow { id: number; standard_id: number; standard: string; subject_id: number; subject: string | null; title: string; message: string; file_name: string | null; date: string | null }
export interface BookRow { id: number; standard_id: number; standard: string; subject_id: number; subject: string | null; chapter_id: number; chapter: string | null; topic_id: number; topic: string | null; title: string; message: string; link: string; file_name: string | null; date: string | null }

const list = <T,>(path: string, p?: Params) => liveGet<{ data: T[] }>(`lms/${path}`, p).then((r) => r.data);
const save = (path: string, id: number | null, body: Record<string, unknown>) => (id ? livePut<Msg>(`lms/${path}/${id}`, body) : livePost<Msg>(`lms/${path}`, body));
const remove = (path: string, id: number) => liveDelete<Msg>(`lms/${path}/${id}`);

export const fetchLmsLookups = () => liveGet<{ data: LmsLookups }>('lms/lookups').then((r) => r.data);
export const fetchCourses = (p?: Params) => list<Course>('courses', p);
export const fetchOutline = (standard_id: number, subject_id: number) => liveGet<{ data: Outline }>('lms/courses/outline', { standard_id, subject_id }).then((r) => r.data);
export const fetchChapters = (p?: Params) => list<ChapterRow>('chapters', p);
export const saveChapter = (id: number | null, b: Record<string, unknown>) => save('chapters', id, b);
export const deleteChapter = (id: number) => remove('chapters', id);
export const fetchTopics = (p?: Params) => list<TopicRow>('topics', p);
export const saveTopic = (id: number | null, b: Record<string, unknown>) => save('topics', id, b);
export const deleteTopic = (id: number) => remove('topics', id);
export const fetchContents = (p?: Params) => liveGet<{ data: ContentRow[]; meta: { total: number; truncated: boolean } }>('lms/contents', p);
export const saveContent = (id: number | null, b: Record<string, unknown>) => save('contents', id, b);
export const deleteContent = (id: number) => remove('contents', id);
export const fetchSyllabus = (p?: Params) => list<SyllabusRow>('syllabus', p);
export const saveSyllabus = (id: number | null, b: Record<string, unknown>) => save('syllabus', id, b);
export const deleteSyllabus = (id: number) => remove('syllabus', id);
export const fetchBooks = (p?: Params) => liveGet<{ data: BookRow[]; meta: { total: number; truncated: boolean } }>('lms/book-list', p);
export const saveBook = (id: number | null, b: Record<string, unknown>) => save('book-list', id, b);
export const deleteBook = (id: number) => remove('book-list', id);

/* ───────────── Assessments ───────────── */
export interface AssessLookups { question_types: { id: number; name: string; has_options: boolean }[]; divisions: { standard_id: number; id: number; name: string }[] }
export interface QuestionRow { id: number; question_type_id: number; type_name: string; standard_id: number; standard: string; subject_id: number; subject: string | null; chapter_id: number | null; chapter: string | null; topic_id: number | null; topic: string | null; title: string; points: number; created_on: string | null; option_count: number; paper_count: number }
export interface QuestionOption { answer: string; feedback: string | null; correct: boolean }
export interface QuestionFull { id: number; question_type_id: number; standard_id: number; subject_id: number; chapter_id: number | null; topic_id: number | null; question_title: string; points: number; hint_text: string | null; description: string | null; answer: string | null; options: QuestionOption[] }
export interface PaperRow {
  id: number; paper_name: string; paper_desc: string | null; standard_id: number; standard: string; subject_id: number; subject: string | null; open_date: string | null; close_date: string | null;
  total_marks: number; total_ques: number; timelimit_enable: boolean; time_allowed: number; attempt_allowed: number; show_hide: boolean; attempts: number;
}
export interface PaperFull {
  id: number; paper_name: string; paper_desc: string | null; standard_id: number; subject_id: number; open_date: string | null; close_date: string | null; timelimit_enable: boolean; time_allowed: number; attempt_allowed: number;
  shuffle_question: boolean; show_feedback: boolean; result_show_ans: boolean; show_hide: boolean; attempts: number; questions: { id: number; title: string; points: number; type_name: string }[];
}
export interface PaperResults {
  paper: { id: number; name: string; total_marks: number; total_ques: number };
  attempts: { id: number; enrollment_no: string | null; student: string; right: number; wrong: number; marks: number; total_marks: number; percent: number; attempted_on: string | null }[];
}
export interface HomeworkRow { id: number; student_id: number; enrollment_no: string | null; student: string; standard: string; division: string | null; subject_id: number; subject: string | null; title: string; description: string | null; date: string | null; submission_date: string | null; submission_remarks: string | null; done: boolean; attachment: string | null; submission_file: string | null }
export interface AssignmentRow {
  id: number; student_id: number; enrollment_no: string | null; student: string; standard: string; division: string | null; subject_id: number; subject: string | null; title: string | null; description: string | null; exam_id: number | null; paper_name: string | null;
  created_date: string | null; submission_date: string | null; student_submitted_date: string | null; teacher_remarks: string | null; teacher_submission_date: string | null; submitted: boolean; reviewed: boolean; submission_file: string | null; attachment: string | null;
}
export interface StoredFile { name: string; mime: string; content: string }
type Attachment = { name: string; content: string };
export interface ClassStudent { id: number; roll_no: number | null; enrollment_no: string | null; name: string }

export const fetchAssessLookups = () => liveGet<{ data: AssessLookups }>('lms/assessment/lookups').then((r) => r.data);
export const fetchClassStudents = (standard_id: number, division_id?: number) => list<ClassStudent>('assessment/students', { standard_id, division_id });
export const fetchQuestions = (p?: Params) => list<QuestionRow>('questions', p);
export const fetchQuestion = (id: number) => liveGet<{ data: QuestionFull }>(`lms/questions/${id}`).then((r) => r.data);
export const saveQuestion = (id: number | null, b: Record<string, unknown>) => save('questions', id, b);
export const deleteQuestion = (id: number) => remove('questions', id);
/** Worksheets and projects are assignments sent from their own question papers, on their own endpoints. */
export type WorkType = 'worksheet' | 'project';
const papersPath = (type?: WorkType) => (type ? `${type}-papers` : 'question-papers');
const workPath = (type?: WorkType) => (type ? `${type}s` : 'assignments');
export const fetchPapers = (p?: Params, type?: WorkType) => list<PaperRow>(papersPath(type), p);
export const fetchPaper = (id: number, type?: WorkType) => liveGet<{ data: PaperFull }>(`lms/${papersPath(type)}/${id}`).then((r) => r.data);
export const fetchPaperResults = (id: number) => liveGet<{ data: PaperResults }>(`lms/question-papers/${id}/results`).then((r) => r.data);
export const savePaper = (id: number | null, b: Record<string, unknown>, type?: WorkType) => save(papersPath(type), id, b);
export const deletePaper = (id: number, type?: WorkType) => remove(papersPath(type), id);
export const fetchHomework = (p?: Params) => list<HomeworkRow>('homework', p);
export const createHomework = (b: Record<string, unknown>) => livePost<Msg>('lms/homework', b);
export const deleteHomework = (ids: number[]) => liveDelete<Msg>('lms/homework', { ids: ids.join(',') });
export const submitHomework = (items: { id: number; remarks?: string; attachment?: Attachment }[]) => livePut<Msg>('lms/homework/submit', { items });
export const fetchHomeworkFile = (id: number, of: 'set' | 'submission' = 'set') => liveGet<{ data: StoredFile }>(`lms/homework/${id}/file`, { of }).then((r) => r.data);
export const fetchAssignmentFile = (id: number, of?: 'attachment') => liveGet<{ data: StoredFile }>(`lms/assignments/${id}/file`, { of }).then((r) => r.data);
export const fetchAssignments = (p?: Params, type?: WorkType) => list<AssignmentRow>(workPath(type), p);
export const createAssignment = (b: Record<string, unknown>, type?: WorkType) => livePost<Msg>(`lms/${workPath(type)}`, b);
export const deleteAssignments = (ids: number[], type?: WorkType) => liveDelete<Msg>(`lms/${workPath(type)}`, { ids: ids.join(',') });
export const reviewAssignment = (id: number, remarks: string) => livePut<Msg>(`lms/assignments/${id}/review`, { remarks });

/* ───────────── Planning ───────────── */
export interface PlanningLookups {
  admin: boolean; slots: { standard_id: number; standard: string; division_id: number; division: string; subject_id: number; subject: string | null }[];
  boards: { id: number; name: string }[]; models: string[];
}
export interface LessonPlanRow {
  id: number; title: string; description: string | null; school_date: string | null; standard_id: number; standard: string; division_id: number; division: string | null; subject_id: number; subject: string | null;
  teacher_id: number; teacher: string | null; status: 'YES' | 'NO' | null; reason: string | null; done_on: string | null; mine: boolean;
}
export interface CurriculumRow { id: number; standard_id: number; standard: string; subject_id: number; subject: string | null; board_id: number; board: string | null; curriculum_name: string; models: string[]; total_lessons: number; completed_lessons: number }
export interface CurriculumFull {
  id: number; standard_id: number; subject_id: number; board_id: number; curriculum_name: string; curriculum_alignment: string | null; holistic_curriculum: string | null; models: string[]; objective: string | null; chapter: string | null;
  outcome: string | null; assessment_tool: string | null; total_lessons: number; completed_lessons: number; outcomes: { id: number; title: string; short_code: string | null; programme_outcomes: string[] }[];
}

export const fetchPlanningLookups = () => liveGet<{ data: PlanningLookups }>('lms/planning/lookups').then((r) => r.data);
export const fetchLessonPlans = (p?: Params) => list<LessonPlanRow>('lesson-plans', p);
export const saveLessonPlan = (id: number | null, b: Record<string, unknown>) => save('lesson-plans', id, b);
export const recordLesson = (id: number, b: { status: 'YES' | 'NO'; reason: string; date: string }) => livePut<Msg>(`lms/lesson-plans/${id}/execution`, b);
export const deleteLessonPlan = (id: number) => remove('lesson-plans', id);
export const fetchCurricula = (p?: Params) => list<CurriculumRow>('curriculum-plans', p);
export const fetchCurriculum = (id: number) => liveGet<{ data: CurriculumFull }>(`lms/curriculum-plans/${id}`).then((r) => r.data);
export const saveCurriculum = (id: number | null, b: Record<string, unknown>) => save('curriculum-plans', id, b);
export const deleteCurriculum = (id: number) => remove('curriculum-plans', id);

/* ───────────── Engagement ───────────── */
export interface RoomRow {
  id: number; standard_id: number; standard: string; subject_id: number; subject: string | null; chapter_id: number; chapter: string | null; topic_id: number; topic: string | null; room_name: string; description: string | null;
  event_date: string | null; from_time: string | null; to_time: string | null; recurring: 'Yes' | 'No'; url: string; password: string | null; status: string | null; notification: string | null; sort_order: number; teacher: string | null; active: boolean;
}
export interface PortfolioRow { id: number; title: string; description: string; type: 'personal' | 'coursewise'; file_name: string | null; feedback: string | null; created_at: string | null; student: string; enrollment_no: string | null; standard: string | null; feedback_by: string | null }
export interface CounsellingOverview {
  courses: { id: number; title: string; active: boolean; questions: number; attempts: number; people: number }[];
  attempts: { id: number; course: string; person: string | null; right: number; wrong: number; marks: string | null; date: string | null }[];
}

export const fetchRooms = (p?: Params) => list<RoomRow>('virtual-classrooms', p);
export const saveRoom = (id: number | null, b: Record<string, unknown>) => save('virtual-classrooms', id, b);
export const deleteRoom = (id: number) => remove('virtual-classrooms', id);
export const fetchPortfolio = (p?: Params) => list<PortfolioRow>('portfolio', p);
export const giveFeedback = (id: number, feedback: string) => livePut<Msg>(`lms/portfolio/${id}/feedback`, { feedback });
export const fetchCounselling = () => liveGet<{ data: CounsellingOverview }>('lms/counselling').then((r) => r.data);

/* ───────────── Communication ───────────── */
export interface NotificationRow { id: number; type: string | null; date: string | null; message: string; read: boolean; screen: string | null; student: string; enrollment_no: string | null }

export const fetchNotifications = (p?: Params) => liveGet<{ data: NotificationRow[]; meta: { total: number; truncated: boolean } }>('lms/notifications', p);

/* ───────────── Global mapping ───────────── */
export interface MappingValue { id: number; name: string; active: boolean; used: number }
export interface MappingType extends MappingValue { values: MappingValue[] }

export const fetchMappings = (p?: Params) => liveGet<{ data: MappingType[]; meta: { scope: 'global' | 'chapter' | 'topic'; shared: boolean } }>('lms/mappings', p);
export const addMappings = (b: { type_id?: number; name?: string; values: string[]; chapter_id?: number; topic_id?: number }) => livePost<Msg>('lms/mappings', b);
export const renameMapping = (id: number, b: { name: string; active?: boolean }) => livePut<Msg>(`lms/mappings/${id}`, b);
export const deleteMapping = (id: number) => remove('mappings', id);

/* ───────────── Bulk upload ───────────── */
export type BulkKind = 'chapters' | 'topics' | 'contents';
export interface BulkResult { message: string; data: { total: number; failed: number; saved: boolean; results: { row: number; ok: boolean; message: string | null }[] } }
export const bulkUpload = (kind: BulkKind, b: { standard_id: number; subject_id: number; rows: Record<string, string>[]; dry_run?: boolean }) => livePost<BulkResult>(`lms/bulk/${kind}`, b);

/* ───────────── Reports ───────────── */
export interface ReportPaper { id: number; name: string; total_marks: number; total_ques: number }
export interface ReportStudent { id: number; roll_no: string | number | null; enrollment_no: string | null; mobile: string | null; division: string | null; name: string }
export interface MappingScore { name: string; type: string; questions: number; percent: number }
export interface AnalysisPaper { paper_id: number; name: string; total_marks: number; attempts: number; marks: number[]; best: number | null; percent: number | null; mapping: MappingScore[] }
export interface StudentAnalysis {
  student: { id: number; name: string; enrollment_no: string | null; roll_no: string | number | null; standard: string; division: string | null; mobile: string | null; dob: string | null; city: string | null };
  subjects: { id: number; name: string }[]; subject_id: number; papers: AnalysisPaper[];
  summary: { papers: number; attempted: number; obtained: number; total: number; percent: number | null };
}
export interface ExamwiseReport {
  exams: { id: number; name: string; total_marks: number }[]; total_marks: number;
  rows: { id: number; name: string; roll_no: string | number | null; enrollment_no: string | null; division: string | null; cells: Record<string, { best: number; attempts: number; marks: number[] } | null>; obtained: number; percent: number | null }[];
  summary: { students: number; attempted: number };
}
export type QResult = 'right' | 'wrong' | 'skipped';
export interface QuestionWiseReport {
  paper: { id: number; name: string; total_marks: number };
  questions: { id: number; no: number; title: string; points: number | null; right: number; wrong: number; skipped: number; percent_right: number | null }[];
  rows: { id: number; name: string; roll_no: string | number | null; division: string | null; attempted: boolean; marks: number | null; cells: Record<string, QResult> }[];
  summary: { students: number; attempted: number };
}

export const fetchReportPapers = (standard_id: number, subject_id: number) => list<ReportPaper>('reports/papers', { standard_id, subject_id });
export const fetchReportStudents = (standard_id: number, division_id?: number) => list<ReportStudent>('reports/students', { standard_id, division_id });
export const fetchStudentAnalysis = (student: number, p: { standard_id?: number; subject_id?: number }) => liveGet<{ data: StudentAnalysis }>(`lms/reports/student-analysis/${student}`, p).then((r) => r.data);
export const fetchExamwise = (p: { standard_id: number; division_id?: number; subject_id: number; paper_ids: string }) => liveGet<{ data: ExamwiseReport }>('lms/reports/examwise', p).then((r) => r.data);
export const fetchQuestionWise = (p: { standard_id: number; division_id?: number; subject_id: number; paper_id: number }) => liveGet<{ data: QuestionWiseReport }>('lms/reports/question-wise', p).then((r) => r.data);
