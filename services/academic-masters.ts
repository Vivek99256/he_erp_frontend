import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

type Msg = { message: string };
type Created = Msg & { data?: { id?: number } };
export interface PageMeta { page: number; per_page: number; total: number; last_page: number }
export type Upload = { file_name: string; content: string } | null;

export interface MasterLookups { teachers: { id: number; name: string }[]; categories: string[] }
export const fetchMasterLookups = () => liveGet<{ data: MasterLookups }>('academic-masters/lookups').then((r) => r.data);

// semester division mapping
export interface DivisionMapRow { standard_id: number; division_ids: number[] }
export const fetchDivisionMap = () => liveGet<{ data: DivisionMapRow[] }>('academic-masters/division-map').then((r) => r.data);
export const saveDivisionMap = (standardId: number, division_ids: number[]) => livePut<Msg>(`academic-masters/division-map/${standardId}`, { division_ids });

// subjects
export interface SubjectRow { id: number; standard_id: number; standard: string; subject_name: string; subject_code: string; short_name: string; major: boolean; mapped: number }
export interface SubjectBody { standard_id: number; subject_name: string; subject_code: string; short_name: string; major: boolean }
export const fetchSubjects = (p: { standard_id?: number; q?: string; page?: number; per_page?: number }) => liveGet<{ data: SubjectRow[]; meta: PageMeta }>('academic-masters/subjects', p);
export const saveSubject = (id: number | null, body: SubjectBody) => (id ? livePut<Msg>(`academic-masters/subjects/${id}`, body) : livePost<Created>('academic-masters/subjects', body));
export const deleteSubject = (id: number) => liveDelete<Msg>(`academic-masters/subjects/${id}`);

// subject semester mapping
export interface MapRow { id: number; standard_id: number; standard: string; subject_id: number; subject_name: string; subject_code: string; display_name: string; allow_grades: boolean; elective_subject: boolean; allow_content: boolean; subject_category: string | null; add_content: string | null; sort_order: number | null; has_image: boolean }
export interface MapBody { standard_id: number; subject_id: number; display_name: string; allow_grades: boolean; elective_subject: boolean; allow_content: boolean; subject_category: string; sort_order: number | null; image?: Upload }
export const fetchSubjectMap = (p: { standard_id?: number; q?: string; page?: number; per_page?: number }) => liveGet<{ data: MapRow[]; meta: PageMeta }>('academic-masters/subject-map', p);
export const fetchMappableSubjects = (standard_id: number) => liveGet<{ data: { id: number; name: string; code: string }[] }>('academic-masters/subject-map/subjects', { standard_id }).then((r) => r.data);
export const saveSubjectMap = (id: number | null, body: MapBody) => (id ? livePut<Msg>(`academic-masters/subject-map/${id}`, body) : livePost<Created>('academic-masters/subject-map', body));
export const deleteSubjectMap = (id: number) => liveDelete<Msg>(`academic-masters/subject-map/${id}`);

// batches
export interface BatchGroup { standard_id: number; division_id: number; standard: string; division: string; batches: { id: number; title: string }[] }
export const fetchBatches = () => liveGet<{ data: BatchGroup[] }>('academic-masters/batches').then((r) => r.data);
export const saveBatches = (standardId: number, divisionId: number, titles: string[]) => livePut<Msg>(`academic-masters/batches/${standardId}/${divisionId}`, { titles });

// class lecturers
export interface ClassTeacherRow { id: number; grade_id: number; section: string | null; standard_id: number; standard: string; division_id: number; division: string; teacher_id: number; teacher: string }
export interface ClassTeacherBody { standard_id: number; division_id: number; teacher_id: number }
export const fetchClassTeachers = () => liveGet<{ data: ClassTeacherRow[] }>('academic-masters/class-teachers').then((r) => r.data);
export const saveClassTeacher = (id: number | null, body: ClassTeacherBody) => (id ? livePut<Msg>(`academic-masters/class-teachers/${id}`, body) : livePost<Created>('academic-masters/class-teachers', body));
export const deleteClassTeacher = (id: number) => liveDelete<Msg>(`academic-masters/class-teachers/${id}`);

// division planner
export interface PlannerRow { id: number; grade_id: number; section: string | null; standard_id: number; standard: string; division_id: number; division: string; capacity: number | null; start_date: string | null; end_date: string | null; students: number }
export interface PlannerBody { standard_id: number; division_id: number; capacity: number; start_date: string; end_date: string }
export const fetchPlanner = () => liveGet<{ data: PlannerRow[] }>('academic-masters/division-planner').then((r) => r.data);
export const savePlanner = (id: number | null, body: PlannerBody) => (id ? livePut<Msg>(`academic-masters/division-planner/${id}`, body) : livePost<Created>('academic-masters/division-planner', body));
export const deletePlanner = (id: number) => liveDelete<Msg>(`academic-masters/division-planner/${id}`);
