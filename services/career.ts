/** Career Counseling (ported from the K12 ERP): Laravel /api/v1/career/*. */
import { liveGet, livePost } from '@/lib/api/live';

type Data<T> = { data: T };
const get = <T>(path: string, params: Record<string, string | number | undefined> = {}) => liveGet<Data<T>>(path, params).then((r) => r.data);

export interface FilterNode { element_id: string | number; element_name: string; element_type: string; children?: FilterNode[] }
export interface Occupation { onetsoc_code: string; title: string; description: string }
export interface Cluster {
  career_id?: number; career_cluster?: string; career_pathway?: string; image?: string; children?: Cluster[];
  onetsoc_code?: string; title?: string; description?: string;
}
export interface DetailItem { element_name: string; description: string; percentage?: number }
export interface DetailSection { main_id: number; main_title: string; main_description: string; children: { sub_title: string; sub_description: string; children: DetailItem[] }[] }
export interface Institute {
  id: number; college_name: string; type: string | null; level: string | null; district: string | null; state: string | null; women: string | null; minority: string | null;
}
export interface Course {
  course_name: string; description: string | null; programme: string | null; course_level: string | null; course_type: string | null; course_fees: string | number | null; institute_data: Institute[];
}
export interface Employer {
  id: number; profile: string | null; company_name: string | null; company_logo: string | null; category: string | null; description: string | null;
  type: string | null; duration: string | null; stipend: string | null;
}
export interface Sector { title: string; image: string | null; data: { key: string; value: string; html: string }[] }
export interface Expert {
  name: string; description: string | null; image: string | null; education: string | null; city: string | null; state: string | null;
  contact_no: string | null; benefits: string | null; university_shortlist: string | null;
}

export const fetchFilters = () => get<FilterNode[]>('career/explore/filters');
export const fetchClusters = () => get<Cluster[]>('career/explore/clusters');
export const fetchResults = (filters: Record<string, string>) => get<Occupation[]>('career/explore/results', filters);
export const searchOccupations = (title: string) => get<Occupation[]>('career/explore/occupations', { title });
export const fetchOccupation = (code: string) => get<DetailSection[]>(`career/explore/occupations/${encodeURIComponent(code)}`);
export const fetchInstitutes = (q: string) => get<Institute[]>('career/explore/institutes', { q });
export const fetchCourseProfiles = () => get<Course[]>('career/explore/courses');
export const fetchEmployers = () => get<Employer[]>('career/explore/employers');
export const fetchSector = (title: string) => get<Sector | null>('career/explore/sectors', { title });
export const fetchAdvice = (title: string) => get<{ title: string; data: Expert[] } | null>('career/explore/advice', { title });

export interface CounsellingAttempt { id: number; person: string | null; exam_date: string; total_right: number | null; total_wrong: number | null; obtain_marks: number | null }
export interface CounsellingCourse { id: number; title: string; description: string; total_ques: number; total_points: number; attempts: CounsellingAttempt[] }
export interface Question { index: number; area: string; text: string }
export interface InterestScore { area: string; score: number; description: string }

export const fetchCounsellingCourses = () => get<CounsellingCourse[]>('career/counselling/courses');
export const fetchQuestions = () => get<{ question: Question[] }>('career/counselling/interest/questions');
export const fetchInterestResults = (answers: string) => get<{ result: InterestScore[] }>('career/counselling/interest/results', { answers });

export interface StudentRow { id: number; roll_no: number | string | null; enrollment_no: string | null; name: string }
export interface Aspiration {
  occupation_id: string | null; occupation_name: string | null; expectation_age_30: string | null; certainty: string | number | null; parent_occupation_name: string | null;
}
export interface StudentRecord {
  student: { id: number; name: string; enrollment_no: string | null; standard: string; division: string | null };
  aspiration: Aspiration | null;
  subjects: string[];
}
export type Certainty = 'not_sure' | 'somewhat_sure' | 'very_sure';
export interface AspirationInput {
  occupation_id?: string; occupation_name?: string; expectation_age_30: string; certainty: Certainty; parent_occupation_id?: string; parent_occupation_name?: string;
}

export const fetchStudents = (params: { standard_id?: string; division_id?: string; q?: string }) => get<StudentRow[]>('career/students', params);
export const fetchStudentRecord = (id: number) => get<StudentRecord>(`career/students/${id}`);
export const saveAspiration = (id: number, body: AspirationInput) => livePost(`career/students/${id}/aspiration`, body);
