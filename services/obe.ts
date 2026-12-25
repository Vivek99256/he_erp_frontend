import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

type Msg = { message: string };
type Params = Record<string, string | number | undefined>;

export interface ObeLookups {
  grades: { id: number; name: string }[];
  standards: { id: number; name: string; grade_id: number }[];
  subjects: { standard_id: number; subject_id: number; name: string }[];
}
export interface Outcome {
  id: number; grade_id: number; grade: string | null; standard_id: number | null; standard: string | null; subject_id: number | null; subject: string | null;
  chapter_id?: number | null; chapter?: string | null; title: string; short_code: string; sort_order: number | null; availability: number; show_hide: number;
}
export interface OutcomeInput {
  grade_id: number; standard_id?: number | null; subject_id?: number | null; chapter_id?: number | null; title: string; short_code: string; sort_order?: number | ''; availability: boolean; show_hide: boolean;
}
export interface CourseDetail {
  id: number; academic_year: string; programme: string; standard_id: number | null; standard: string | null; subject_id: number | null; subject: string | null; course_code: string | null;
  course_code_nba: string | null; course_coordinator: string | null; subject_teachers: string | null; subject_types: string | null; no_student: number | null; linked: boolean;
}
export interface CourseDetailInput {
  academic_year: string; programme: string; standard_id: number; subject_id: number; course_code?: string; course_code_nba?: string; course_coordinator?: string; subject_teachers?: string; subject_types?: string; no_student?: number | '';
}
export interface Mapping {
  cos: { id: number; title: string; short_code: string }[];
  pos: { id: number; title: string; short_code: string }[];
  values: Record<string, Record<string, string>>;
}
export type FeedbackSource = 'alumni' | 'hod' | 'principal' | 'employer';
export interface Attainment {
  course: { standard: string; subject: string | null; detail: { academic_year: string; programme: string; course_code: string | null; course_code_nba: string | null; course_coordinator: string | null; subject_teachers: string | null } | null };
  levels: number[]; level_scale_ok: boolean;
  cos: { id: number; code: string; title: string; students: number; counted: number; levels: Record<string, number>; attainment: number | null }[];
  course_attainment: number | null;
  pos: {
    id: number; code: string; title: string; mapped_cos: number; strength: number | null; attainment: number | null;
    indirect: { average: number | null; percent: number | null; level: number | null; by_kind: { kind: FeedbackSource; average: number; responses: number }[] };
    final: number | null; basis: 'direct' | 'both' | null;
  }[];
  weights: { direct: number; indirect: number };
  indirect: { sources: FeedbackSource[]; feedback: Partial<Record<FeedbackSource, number>> | never[] };
  students: { id: number; enrollment_no: string | null; roll_no: string | null; division: string | null; name: string; cells: Record<string, { obtained: number; total: number; percent: number | null; level: number | null }> }[];
  enrolled: number;
}

export const fetchObeLookups = () => liveGet<{ data: ObeLookups }>('obe/lookups').then((r) => r.data);
export const fetchObeChapters = (subject_id: number) => liveGet<{ data: { id: number; name: string }[] }>('obe/chapters', { subject_id }).then((r) => r.data);

export const fetchProgramOutcomes = (p: Params = {}) => liveGet<{ data: Outcome[] }>('obe/program-outcomes', p).then((r) => r.data);
export const saveProgramOutcome = (id: number | null, body: OutcomeInput) => (id ? livePut<Msg>(`obe/program-outcomes/${id}`, body) : livePost<Msg>('obe/program-outcomes', body));
export const deleteProgramOutcome = (id: number) => liveDelete<Msg>(`obe/program-outcomes/${id}`);

export const fetchCourseOutcomes = (p: Params = {}) => liveGet<{ data: Outcome[] }>('obe/course-outcomes', p).then((r) => r.data);
export const saveCourseOutcome = (id: number | null, body: OutcomeInput) => (id ? livePut<Msg>(`obe/course-outcomes/${id}`, body) : livePost<Msg>('obe/course-outcomes', body));
export const deleteCourseOutcome = (id: number) => liveDelete<Msg>(`obe/course-outcomes/${id}`);

export const fetchCourseDetails = () => liveGet<{ data: CourseDetail[] }>('obe/course-details').then((r) => r.data);
export const saveCourseDetail = (id: number | null, body: CourseDetailInput) => (id ? livePut<Msg>(`obe/course-details/${id}`, body) : livePost<Msg>('obe/course-details', body));
export const deleteCourseDetail = (id: number) => liveDelete<Msg>(`obe/course-details/${id}`);

export const fetchMapping = (standard_id: number, subject_id: number) => liveGet<{ data: Mapping }>('obe/co-po', { standard_id, subject_id }).then((r) => r.data);
export const saveMapping = (standard_id: number, subject_id: number, values: Record<string, Record<string, string>>) => livePut<Msg>('obe/co-po', { standard_id, subject_id, values });
export const fetchAttainment = (p: Params) => liveGet<{ data: Attainment }>('obe/attainment', p).then((r) => r.data);
export const saveAttainmentWeights = (direct_weight: number) => livePut<Msg & { data: { direct: number; indirect: number } }>('obe/attainment/weights', { direct_weight });
