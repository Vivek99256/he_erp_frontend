import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

type Msg = { message: string };
export interface Meta { page: number; per_page: number; total: number; last_page: number }
export interface Paged<T> { data: T[]; meta: Meta }
export type Upload = { file_name: string; content: string };
export type ListParams = Record<string, string | number | undefined>;

// circular
export interface CircularRow { id: number; date: string; title: string; message: string; type_id: number; type: string | null; standard: string | null; division: string | null; has_file: boolean }
export const fetchCirculars = (p: ListParams) => liveGet<{ data: CircularRow[]; meta: Meta & { types: { id: number; type: string }[] } }>('comm/circulars', p);
export const saveCircular = (body: { date: string; title: string; type: number; message: string; standard_id: number; division_ids: number[]; file?: Upload; notify: boolean }) => livePost<Msg>('comm/circulars', body);
export const deleteCircular = (id: number) => liveDelete<Msg>(`comm/circulars/${id}`);

// exam schedule
export interface ExamScheduleRow { id: number; date: string; title: string; standard: string | null; division: string | null; has_file: boolean; file_type: string | null }
export const fetchExamSchedules = (p: ListParams) => liveGet<Paged<ExamScheduleRow>>('comm/exam-schedules', p);
export const saveExamSchedule = (body: { date: string; title: string; standard_id: number; division_ids: number[]; file?: Upload }) => livePost<Msg>('comm/exam-schedules', body);
export const deleteExamSchedule = (id: number) => liveDelete<Msg>(`comm/exam-schedules/${id}`);

// photo / video gallery
export interface GalleryRow { id: number; date: string; title: string; album: string | null; type: 'Photo' | 'Video'; active: boolean; standard: string | null; division: string | null; has_file: boolean; link: string | null }
export const fetchGallery = (p: ListParams) => liveGet<Paged<GalleryRow>>('comm/gallery', p);
export const saveGallery = (body: { date: string; title: string; album_title: string; type: string; standard_id: number; division_ids: number[]; files?: Upload[]; youtube_link?: string; notify: boolean }) => livePost<Msg>('comm/gallery', body);
export const setGalleryActive = (id: number, active: boolean) => livePut<Msg>(`comm/gallery/${id}`, { active });
export const deleteGallery = (id: number) => liveDelete<Msg>(`comm/gallery/${id}`);

// academic calendar
export type EventType = 'holiday' | 'vacation' | 'event';
export interface CalendarEvent { id: number; date: string; title: string | null; description: string | null; type: EventType; standard_ids: number[] }
export interface CalendarData { data: CalendarEvent[]; meta: { standards: { id: number; name: string }[] } }
export const fetchCalendar = () => liveGet<CalendarData>('comm/calendar');
export const saveEvent = (id: number | null, body: { date: string; title: string; description: string; type: string; standard_ids: number[] }) => (id ? livePut<Msg>(`comm/calendar/${id}`, body) : livePost<Msg>('comm/calendar', body));
export const deleteEvent = (id: number) => liveDelete<Msg>(`comm/calendar/${id}`);

// student leave applications
export interface LeaveRow { id: number; title: string; message: string; apply_date: string; from_date: string; to_date: string; reply: string | null; reply_on: string | null; replied_by: string | null; status: string | null; has_file: boolean; student: string; enrollment_no: string | null; mobile: string | null; standard: string | null; division: string | null }
export const fetchLeaves = (p: ListParams) => liveGet<{ data: LeaveRow[]; meta: Meta & { statuses: string[] } }>('comm/leave-applications', p);
export const replyLeave = (id: number, body: { reply: string; status: string; notify: boolean }) => livePut<Msg>(`comm/leave-applications/${id}`, body);

// about us
export interface AboutEntry { id: number; type: string; content: string; updated_at: string | null }
export const fetchAbout = () => liveGet<{ data: AboutEntry[]; meta: { types: string[] } }>('comm/about-us');
export const saveAbout = (id: number | null, body: { type?: string; content: string }) => (id ? livePut<Msg>(`comm/about-us/${id}`, body) : livePost<Msg>('comm/about-us', body));
export const deleteAbout = (id: number) => liveDelete<Msg>(`comm/about-us/${id}`);
