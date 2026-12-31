import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** The curriculum, coherence map and lesson plan document of one course. */

type Msg = { message: string };
export type CourseKey = { standard_id: number; subject_id: number };

export interface CurriculumUnit { id: number; number: number; name: string; marks: number | null; periods: number | null; chapter_ids: number[] }
export interface CurriculumChapter {
  id: number; name: string; description: string | null;
  topics: { id: number; name: string; description: string | null }[];
  outcomes: { id: number; outcome: string; bloom_level: string }[];
  verified_concepts?: VerifiedConcept[];
}
export interface VerifiedConcept {
  name: string;
  statements: { text: string; status: 'source_verified' | 'cross_verified'; sources: { title: string; url: string | null; page: number | null; quote: string }[] }[];
}
export interface SyllabusNode { name: string; origin?: 'syllabus' | 'ai'; concepts: { name: string; quote: string }[]; subtopics?: SyllabusNode[] }
export interface OfficialSyllabus {
  document_id: number;
  header: Record<string, string | null>;
  scheme: {
    lecture_hours: number | null; tutorial_hours: number | null; practical_hours: number | null; credits: number | null;
    marks: Record<'theory_ese' | 'theory_pa' | 'practical_pa' | 'practical_ese' | 'total', number | null> | null;
  } | null;
  assessment_taxonomy: { percent: Record<string, number | null> } | null;
  practicals: { number?: number; text: string; hours?: number | null; unit?: number | null; concepts?: string[] }[];
  laboratory_resources: { number?: number; text: string }[];
  projects: { number?: number; text: string }[];
  units: {
    number: number; name: string; hours: number | null; weightage_percent: number | null; lab_session: boolean; page: number | null;
    practicals: number[]; practical_hours: number | null; official_text: string; organised_by: 'syllabus' | 'ai' | 'mixed' | 'rules' | null; topics: SyllabusNode[];
  }[];
  resources: { kind: string; title: string | null; citation: string; url: string | null; units: number[] }[];
}

export interface CourseCurriculumData {
  plan: { id: number; name: string; objective: string | null; alignment: string | null; approach: string | null; assessment: string | null; outcome: string | null } | null;
  units: CurriculumUnit[];
  chapters: CurriculumChapter[];
  course_outcomes: { id: number; code: string | null; title: string }[];
  syllabi?: OfficialSyllabus[];
}
export const fetchCourseCurriculum = (p: CourseKey) => liveGet<{ data: CourseCurriculumData }>('lms/course-curriculum', p).then((r) => r.data);

export type LinkType = 'prerequisite' | 'related';
export type LinkStatus = 'approved' | 'draft' | 'rejected';
export interface TopicNode { id: number; chapter_id: number; name: string; description: string | null }
export interface TopicLink { id: number; topic_id: number; requires_topic_id: number; relation_type: LinkType; status: LinkStatus; note: string | null }
export interface Coherence {
  units: { id: number; number: number; name: string; chapter_ids: number[] }[];
  chapters: { id: number; name: string }[];
  topics: TopicNode[];
  links: TopicLink[];
}
export const fetchCoherence = (p: CourseKey) => liveGet<{ data: Coherence }>('lms/coherence', p).then((r) => r.data);
export const addTopicLink = (b: CourseKey & { topic_id: number; requires_topic_id: number; relation_type: LinkType; note?: string }) => livePost<Msg>('lms/coherence/links', b);
export const setTopicLinkStatus = (id: number, status: LinkStatus) => livePut<Msg>(`lms/coherence/links/${id}`, { status });
export const removeTopicLink = (id: number) => liveDelete<Msg>(`lms/coherence/links/${id}`);

export interface LessonDocLookups {
  chapters: { id: number; name: string; planned: number[]; topics: { id: number; name: string }[] }[];
  contents: { id: number; chapter_id: number; title: string; category: string | null }[];
  papers: { id: number; title: string }[];
}
export interface LessonDay {
  topicname: string; classtime: string; duringcontent: string; learningobjective: string; learningoutcome: string; pedagogicalprocess: string; resource: string; closure: string;
  assessmentqualifying: string; selfstudyhomework: string; assessment: string; selfstudyactivity: number[]; assessmentactivity: number[];
}
export interface LessonDoc {
  numberofperiod: number | null; days: LessonDay[];
  classroomactivity: number[]; selfstudyactivity: number[]; assessmentactivity: number[];
  [field: string]: unknown;
}
export const fetchLessonDocLookups = (p: CourseKey) => liveGet<{ data: LessonDocLookups }>('lms/lesson-docs', p).then((r) => r.data);
export const fetchLessonDoc = (chapter: number, topic_id?: number) => liveGet<{ data: LessonDoc | null }>(`lms/lesson-docs/${chapter}`, { topic_id }).then((r) => r.data);
export const saveLessonDoc = (chapter: number, b: Record<string, unknown>) => livePut<Msg>(`lms/lesson-docs/${chapter}`, b);
export const deleteLessonDoc = (chapter: number, topic_id?: number) => liveDelete<Msg>(`lms/lesson-docs/${chapter}`, { topic_id });
