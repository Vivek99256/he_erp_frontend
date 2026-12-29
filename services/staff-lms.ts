import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** People & Competency > LMS: courses for employees. */
type Saved = { message: string };
export type Row = Record<string, string | number | boolean | null> & { id: number };
export type Named = { id: number; name: string };
export interface Course extends Row { title: string; status: string; published_at: string | null; learners: number; completion: number; lessons: number; department: string | null }
export type Lesson = { id: number; title: string; kind: string; url: string | null; description: string | null; sort_order: number; state?: string };
export interface Question { id: number; title: string; marks: number; options: { text: string; correct: boolean }[] }
export interface Builder { course: Course; modules: { id: number; title: string; lessons: Lesson[] }[]; questions: Question[] }
export interface Enrolment extends Row { course_id: number; user_id: number; course: string; status: string; approval_status: string; percent: number; done: number; total: number; overdue: boolean; due_date: string | null }
export interface Certificate extends Row { number: string; code: string; course: string; issued_at: string; expires_at: string | null }
export interface Session extends Row { name: string; event_date: string; from_time: string; to_time: string; format: string; seats: number | null; registered: number; mine: string | null; course: string | null }
export interface Learning {
  courses: Enrolment[];
  available: { id: number; title: string; short_description: string | null; category: string | null; duration_minutes: number | null; enrollment_rule: string }[];
  certificates: Certificate[];
  sessions: { id: number; name: string; event_date: string; from_time: string; to_time: string; venue: string | null; url: string | null; joining_notes: string | null }[];
}
export interface LearningCourse {
  course: { id: number; title: string; description: string | null; passing_score: number; max_attempts: number | null; status: string; done: number; total: number };
  modules: { id: number; title: string; lessons: Lesson[] }[];
  questions: { id: number; title: string; marks: number; multiple: boolean; options: string[] }[];
  attempts: { attempt_no: number; percent: number; passed: number | boolean }[];
  notes: { id: number; note: string }[];
  posts: { id: number; parent_id: number | null; message: string; author: string; mine: boolean }[];
}
export interface TeamPerson extends Named {
  department: string | null; department_id: number | null; learning: number; completed: number; in_progress: number; not_started: number; overdue: number; due_soon: number; next_due: string | null;
  courses: { course: string; status: string; percent: number; due_date: string | null; overdue: boolean }[];
}

const get = <T>(path: string) => liveGet<{ data: T }>(`staff-lms/${path}`).then((r) => r.data);
export const lmsPost = (path: string, body: unknown = {}) => livePost<Saved>(`staff-lms/${path}`, body);
export const lmsPut = (path: string, body: unknown) => livePut<Saved>(`staff-lms/${path}`, body);
export const lmsDelete = (path: string) => liveDelete<Saved>(`staff-lms/${path}`);
export const lmsSave = (path: string, id: number | null, body: unknown) => (id ? lmsPut(`${path}/${id}`, body) : lmsPost(path, body));

export const fetchCourses = () => get<{ courses: Course[]; departments: Named[] }>('courses');
export const fetchBuilder = (id: number) => get<Builder>(`courses/${id}/builder`);
export const fetchLearning = () => get<Learning>('learn');
export const fetchLearningCourse = (id: number) => get<LearningCourse>(`learn/${id}`);
export const fetchSessions = () => get<{ sessions: Session[]; courses: { id: number; title: string }[]; trainers: Named[] }>('sessions');
export const fetchAttendees = (id: number) => get<{ user_id: number; status: string; name: string }[]>(`sessions/${id}/attendees`);
export const fetchRecords = () => get<{ certificates: (Certificate & { learner: string })[]; transcript: (Enrolment & { learner: string; category: string | null })[] }>('records');
export const fetchTeam = () => get<{ people: TeamPerson[]; certificates_expiring: number; departments: Named[] }>('team');
export const fetchAssignments = () => get<{ rows: (Enrolment & { learner: string; department_id: number | null; assignment_type: string | null; assigned_by_name: string | null })[]; staff: (Named & { department_id: number | null })[]; courses: { id: number; title: string }[]; departments: Named[] }>('assignments');
export const fetchPartners = () => get<{ trainers: Row[]; vendors: Row[] }>('admin');
export const fetchCertificatePdf = (from: 'records' | 'learn/certificates', id: number) => get<{ name: string; data: string }>(`${from}/${id}/pdf`);
