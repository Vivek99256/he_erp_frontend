import { liveGet, livePost } from '@/lib/api/live';

export type AttendanceCode = 'P' | 'A' | 'L';

export interface AttendanceRosterStudent {
  id: number;
  enrollment_no: string | null;
  roll_no: string;
  name: string;
  mobile: string | null;
  batch_id: number | null;
  batch_title: string | null;
}

export interface AttendanceRosterResponse {
  date: string;
  standard_id: number;
  division_id: number;
  is_sunday: boolean;
  holiday: string | null;
  already_marked: boolean;
  students: AttendanceRosterStudent[];
  attendance: Record<number, AttendanceCode>;
}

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

export async function fetchAttendanceRoster(params: {
  standard_id: number;
  division_id: number;
  date: string;
  subject_id?: number;
  period_id?: number;
  batch_id?: number;
}): Promise<AttendanceRosterResponse> {
  const res = await liveGet<{ data: AttendanceRosterResponse }>('attendance/roster', params);
  return res.data;
}

export async function saveAttendance(payload: {
  standard_id: number;
  division_id: number;
  date: string;
  subject_id?: number;
  period_id?: number;
  lecture_type?: string;
  marks: { student_id: number; code: AttendanceCode }[];
}): Promise<{ message: string; data: { saved_count: number; present: number; absent: number; late: number } }> {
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
}): Promise<{ rows: OverallAttendanceRow[] }> {
  const res = await liveGet<{ data: { rows: OverallAttendanceRow[] } }>('attendance/overall', params);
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
}

export async function fetchHrmsAttendanceReport(params: {
  from_date: string;
  to_date: string;
  user_id?: number;
}): Promise<{ rows: HrmsAttendanceRow[] }> {
  const res = await liveGet<{ data: { rows: HrmsAttendanceRow[] } }>('attendance/hrms-report', params);
  return res.data;
}

export async function fetchEarlyGoingReport(params: {
  from_date: string;
  to_date: string;
  user_id?: number;
  before_time?: string;
}): Promise<{ rows: HrmsAttendanceRow[]; before_time: string }> {
  const res = await liveGet<{ data: { rows: HrmsAttendanceRow[]; before_time: string } }>('attendance/early-going', params);
  return res.data;
}
