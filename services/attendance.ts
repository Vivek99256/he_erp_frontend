import { liveGet, livePost } from '@/lib/api/live';

export type AttendanceCode = 'P' | 'A';
export type AttendanceKind = 'Regular' | 'Extra' | 'Proxy';

export interface AttendanceStudent {
  id: number;
  enrollment_no: string | null;
  roll_no: string;
  name: string;
  mobile: string | null;
  batch_id: number | null;
  batch_title: string | null;
}
/** @deprecated kept for older imports */
export type AttendanceRosterStudent = AttendanceStudent;

/** One lecture / lab / tutorial the user can take attendance for, straight from the timetable. */
export interface AttendanceSlot {
  attendance_type: AttendanceKind;
  label: string;
  type: 'Lecture' | 'Lab' | 'Tutorial' | string;
  subject_id: string;
  period_id: string;
  timetable_id: string;
  lecture_no: string | null;
}

export interface AttendanceLecturesResponse {
  date: string;
  attendance_type: AttendanceKind;
  is_sunday: boolean;
  holiday: string | null;
  blocked: string | null;
  show_extra: boolean;
  show_proxy: boolean;
  slots: AttendanceSlot[];
}

export interface AttendanceRosterResponse {
  date: string;
  standard_id: number;
  division_id: number;
  slot: AttendanceSlot;
  is_sunday: boolean;
  holiday: string | null;
  blocked: string | null;
  already_marked: boolean;
  students: AttendanceStudent[];
  attendance: Record<number, AttendanceCode>;
}

export type SlotQuery = {
  standard_id: number;
  division_id: number;
  date: string;
  attendance_type: AttendanceKind;
  subject_id: string;
  period_id: string;
  batch_id?: number;
};

export interface AttendanceRegisterRow {
  id: number;
  enrollment_no: string | null;
  roll_no: string;
  name: string;
  present: number;
  absent: number;
  late: number;
  marked: number;
  percentage: number;
  daily: Record<string, AttendanceCode>;
}

export interface AttendanceRegisterResponse {
  month: string;
  dates: string[];
  kpis: {
    students_count: number;
    sessions_marked: number;
    avg_pct: number;
    below_75: number;
  };
  rows: AttendanceRegisterRow[];
}

export async function fetchAttendanceLectures(params: {
  standard_id: number;
  division_id: number;
  date: string;
  attendance_type?: AttendanceKind;
}): Promise<AttendanceLecturesResponse> {
  const res = await liveGet<{ data: AttendanceLecturesResponse }>('attendance/lectures', params);
  return res.data;
}

export async function fetchAttendanceBatches(params: {
  standard_id: number;
  division_id: number;
  date: string;
  subject_id: string;
  period_id: string;
}): Promise<{ id: number; title: string }[]> {
  const res = await liveGet<{ data: { batches: { id: number; title: string }[] } }>('attendance/batches', params);
  return res.data.batches;
}

export async function fetchAttendanceRoster(params: SlotQuery): Promise<AttendanceRosterResponse> {
  const res = await liveGet<{ data: AttendanceRosterResponse }>('attendance/roster', params);
  return res.data;
}

export async function saveAttendance(
  payload: SlotQuery & { marks: { student_id: number; code: AttendanceCode }[] },
): Promise<{ message: string; data: { saved_count: number; present: number; absent: number } }> {
  return livePost('attendance/save', payload);
}

export async function fetchAttendanceRegister(params: {
  standard_id: number;
  division_id: number;
  month: string;
  subject_id?: number;
  batch_id?: number;
  lecture_type?: string;
  teacher_id?: number;
}): Promise<AttendanceRegisterResponse> {
  const res = await liveGet<{ data: AttendanceRegisterResponse }>('attendance/register', params);
  return res.data;
}

export interface MonthlySummaryRow {
  id: number;
  enrollment_no: string | null;
  roll_no: string;
  name: string;
  months: Record<string, { p: number; t: number; pct: number } | null>;
  present: number;
  total: number;
  percentage: number;
}

export async function fetchYearlyAttendance(params: {
  standard_id: number;
  division_id: number;
  subject_id?: number;
  lecture_type?: string;
  from_date?: string;
  to_date?: string;
}): Promise<{ months: string[]; rows: MonthlySummaryRow[] }> {
  const res = await liveGet<{ data: { months: string[]; rows: MonthlySummaryRow[] } }>('attendance/yearly', params);
  return res.data;
}

export interface SemwiseSubject {
  id: number;
  name: string;
  code: string | null;
}

export interface SemwiseRow {
  id: number;
  enrollment_no: string | null;
  roll_no: string;
  name: string;
  subjects: Record<number, { p: number; t: number; pct: number | null }>;
  present: number;
  total: number;
  percentage: number;
}

export async function fetchSemwiseAttendance(params: {
  standard_id: number;
  division_id: number;
  lecture_type?: string;
  subject_id?: number;
  batch_id?: number;
  from_date?: string;
  to_date?: string;
}): Promise<{ subjects: SemwiseSubject[]; rows: SemwiseRow[] }> {
  const res = await liveGet<{ data: { subjects: SemwiseSubject[]; rows: SemwiseRow[] } }>('attendance/semwise', params);
  return res.data;
}

export async function fetchMonthToMonthAttendance(params: {
  standard_id: number;
  division_id: number;
  from_date: string;
  to_date: string;
  subject_id?: number;
  lecture_type?: string;
  teacher_id?: number;
}): Promise<{ months: string[]; rows: MonthlySummaryRow[] }> {
  const res = await liveGet<{ data: { months: string[]; rows: MonthlySummaryRow[] } }>('attendance/month-to-month', params);
  return res.data;
}

export interface OverallAttendanceRow {
  id: number;
  enrollment_no: string | null;
  roll_no: string;
  name: string;
  present: number;
  absent: number;
  late: number;
  total: number;
  percentage: number;
}

export async function fetchOverallAttendance(params: {
  standard_id: number;
  division_id: number;
  from_date?: string;
  to_date?: string;
}): Promise<{ lectures_held: number; rows: OverallAttendanceRow[] }> {
  const res = await liveGet<{ data: { lectures_held: number; rows: OverallAttendanceRow[] } }>('attendance/overall', params);
  return res.data;
}

export interface HrmsAttendanceRow {
  id: number;
  user_id: number;
  user_code: string | null;
  name: string;
  day: string;
  punchin_time: string | null;
  punchout_time: string | null;
  duration: string | null;
  status?: number | string | null;
  in_note?: string | null;
  out_note?: string | null;
  expected_out?: string | null;
}

export async function fetchHrmsAttendanceReport(params: {
  from_date: string;
  to_date: string;
  user_id?: number;
}): Promise<{ rows: HrmsAttendanceRow[]; total: number; truncated: boolean }> {
  const res = await liveGet<{ data: { rows: HrmsAttendanceRow[]; total: number; truncated: boolean } }>('attendance/hrms-report', params);
  return res.data;
}

export async function fetchEarlyGoingReport(params: {
  from_date: string;
  to_date: string;
  user_id?: number;
  before_time?: string;
}): Promise<{ rows: HrmsAttendanceRow[]; before_time: string | null; total: number; truncated: boolean }> {
  const res = await liveGet<{ data: { rows: HrmsAttendanceRow[]; before_time: string | null; total: number; truncated: boolean } }>('attendance/early-going', params);
  return res.data;
}
