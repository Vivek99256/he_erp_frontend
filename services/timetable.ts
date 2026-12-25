import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

export interface TtPeriod { id: number; title: string; short_name: string | null; sort_order: number; used_for_attendance: string; start_time: string | null; end_time: string | null }
export interface PeriodRow extends TtPeriod { status: number; timetable_rows: number }
export interface TtLookups {
  standards: { id: number; name: string; grade_id: number | null }[];
  divisions: { standard_id: number; id: number; name: string }[];
  teachers: { id: number; name: string; department_id: number | null }[];
  departments: { id: number; name: string }[];
  rooms: { id: number; name: string }[];
  periods: TtPeriod[];
  days: { id: string; name: string }[];
  types: string[];
}
export interface ClassEntry {
  id: number; week_day: string; period_id: number; subject_id: number; subject: string | null; subject_code: string | null; teacher_id: number; teacher: string | null;
  room_id: number; room: string | null; type: string | null; batch_id: number | null; batch: string | null; extend_lab: string | null;
}
export interface ClassTimetable {
  class: { standard: string; division: string }; periods: TtPeriod[]; entries: ClassEntry[]; subjects: { id: number; name: string }[]; batches: { id: number; name: string }[];
  teacher_load: Record<string, { assigned: number; total: number | null }>;
}
export interface FacultyEntry { id: number; week_day: string; period_id: number; subject: string | null; subject_code: string | null; standard: string; division: string | null; batch: string | null; room: string | null; type: string | null; extend_lab: string | null }
export interface FacultyTimetable { teacher: string; periods: TtPeriod[]; entries: FacultyEntry[] }
export interface CellEntryInput { subject_id: number; teacher_id: number; room_id?: number | null; type?: string | null; batch_id?: number | null; extend_lab?: boolean }
export interface ProxyRow { id: number; date: string; week_day: string; period: string | null; standard: string | null; division: string | null; batch: string | null; subject: string | null; teacher_id: number; teacher: string | null; proxy_teacher_id: number; proxy_teacher: string | null }
export interface ProxySlot { date: string; week_day: string; timetable_id: number; period: string; class: string; subject: string | null; batch: string | null; proxy_id: number | null; proxy_teacher_id: number | null; free: number[] }
export interface ProxyPlan { teachers: { id: number; name: string; department_id: number | null }[]; slots: ProxySlot[] }
export interface ExtraLecture { id: number; date: string; type: string; lecture_no: string; teacher_id: number; teacher: string | null; department: string | null; standard: string | null; division: string | null; batch: string | null }

type Params = Record<string, string | number | undefined>;
type Msg = { message: string };

export const fetchTtLookups = () => liveGet<{ data: TtLookups }>('timetable/lookups').then((r) => r.data);

export const fetchPeriods = () => liveGet<{ data: PeriodRow[] }>('timetable/periods').then((r) => r.data);
export const savePeriod = (id: number | null, body: Record<string, unknown>) => (id ? livePut<Msg>(`timetable/periods/${id}`, body) : livePost<Msg>('timetable/periods', body));
export const deletePeriod = (id: number) => liveDelete<Msg>(`timetable/periods/${id}`);

export const fetchClassTimetable = (standard_id: number, division_id: number) => liveGet<{ data: ClassTimetable }>('timetable/class', { standard_id, division_id }).then((r) => r.data);
export const saveCell = (body: { standard_id: number; division_id: number; week_day: string; period_id: number; entries: CellEntryInput[]; allow_clash?: boolean }) => livePut<Msg>('timetable/class/cell', body);
export const fetchFaculty = (teacher_id: number) => liveGet<{ data: FacultyTimetable }>('timetable/faculty', { teacher_id }).then((r) => r.data);

export const fetchProxies = (p: Params) => liveGet<{ data: ProxyRow[] }>('timetable/proxies', p).then((r) => r.data);
export const fetchProxyPlan = (p: Params) => liveGet<{ data: ProxyPlan }>('timetable/proxies/plan', p).then((r) => r.data);
export const addProxies = (items: { date: string; timetable_id: number; proxy_teacher_id: number }[]) => livePost<Msg>('timetable/proxies', { items });
export const updateProxy = (id: number, proxy_teacher_id: number) => livePut<Msg>(`timetable/proxies/${id}`, { proxy_teacher_id });
export const deleteProxy = (id: number) => liveDelete<Msg>(`timetable/proxies/${id}`);

export const fetchExtraLectures = (p: Params) => liveGet<{ data: ExtraLecture[] }>('timetable/extra-lectures', p).then((r) => r.data);
export const addExtraLecture = (body: Record<string, unknown>) => livePost<Msg>('timetable/extra-lectures', body);
export const deleteExtraLecture = (id: number) => liveDelete<Msg>(`timetable/extra-lectures/${id}`);
