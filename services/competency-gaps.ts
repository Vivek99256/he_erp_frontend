import { liveDelete, liveGet, livePost } from '@/lib/api/live';

/** People & Competency > Capability Intelligence > Gap Inbox. */
export interface GapPerson { name: string; level?: number; required?: number }
export interface Gap {
  competency_id: number; name: string; code: string; mandatory: boolean; affected: number; people: GapPerson[]; severe?: boolean;
  courses?: { id: number; name: string }[]; state: 'open' | 'resolved' | 'dismissed'; reason: string | null;
}
type Done = { message: string };
export const fetchGaps = () => liveGet<{ data: { gaps: Gap[]; unrated: Gap[] } }>('competency-gaps').then((r) => r.data);
export const fetchCourses = () => liveGet<{ data: { id: number; name: string }[] }>('competency-gaps/courses').then((r) => r.data);
export const linkCourse = (competency_id: number, course_id: number) => livePost<Done>('competency-gaps/courses', { competency_id, course_id });
export const unlinkCourse = (competency_id: number, course_id: number) => liveDelete<Done>(`competency-gaps/courses?competency_id=${competency_id}&course_id=${course_id}`);
export const dismissGap = (competency_id: number, kind: 'course' | 'assessment', reason: string) => livePost<Done>('competency-gaps/dismiss', { competency_id, kind, reason });
