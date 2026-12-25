import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

export interface HrmsLookups {
  departments: { id: number; name: string }[];
  employees: { id: number; name: string; employee_no: string | null; department_id: number | null }[];
  leave_types: { id: number; name: string }[];
}
export interface LeaveType { id: number; code: string; name: string; used: number }
export interface HolidayGroup { ids: number[]; holiday_name: string; day_type: 'full' | 'half'; from_date: string; to_date: string; departments: string[] }
export type LeaveStatus = 'pending' | 'approved' | 'approved_lwp' | 'rejected' | 'cancelled';
export interface LeaveRow {
  id: number; user_id: number; employee: string; employee_no: string | null; department: string | null; leave_type: string | null; day_type: string; slot: string | null;
  from_date: string; to_date: string | null; days: string; comment: string | null; status: LeaveStatus; hr_remarks: string | null; hr_remark_date: string | null; decided_by: string | null;
}
export interface JobTitle { id: number; title: string; description: string | null; is_active: number; employees: number }
export interface PunchSession { id: number; in_time: string; out_time: string | null; hours: string | null }
export interface PunchState { date: string; now: string; sessions: PunchSession[]; can_in: boolean; can_out: boolean }
export interface AttendanceEmployee { id: number; name: string; employee_no: string | null; department: string | null; on_leave: boolean; sessions: (PunchSession & { in_note: number })[] }
export interface PayType { id: number; kind: number; name: string; amount_type: number; percentage: number; day_count: string; sort_order: number; status: number; in_use: number }
export interface StructureRow {
  id: number; name: string; employee_no: string | null; department: string | null; has_structure: boolean;
  amounts: Record<string, number>; gross: number | null; deductions: number | null; net: number | null;
}
export interface StructureMeta { year: number; types: { id: number; kind: number; name: string; amount_type: number; percentage: number }[] }

type Params = Record<string, string | number | undefined>;
type Msg = { message: string };

export const fetchHrmsLookups = () => liveGet<{ data: HrmsLookups }>('hrms/lookups').then((r) => r.data);

export const fetchLeaveTypes = () => liveGet<{ data: LeaveType[] }>('hrms/leave-types').then((r) => r.data);
export const saveLeaveType = (id: number | null, name: string) => (id ? livePut<Msg>(`hrms/leave-types/${id}`, { name }) : livePost<Msg>('hrms/leave-types', { name }));
export const deleteLeaveType = (id: number) => liveDelete<Msg>(`hrms/leave-types/${id}`);

export const fetchHolidays = (year?: number) => liveGet<{ data: HolidayGroup[] }>('hrms/holidays', { year }).then((r) => r.data);
export const addHoliday = (body: Record<string, unknown>) => livePost<Msg & { data: { departments: number; skipped: number } }>('hrms/holidays', body);
export const deleteHoliday = (ids: number[]) => liveDelete<Msg>(`hrms/holidays/${ids.join(',')}`);

export const fetchLeaves = (p: Params) => liveGet<{ data: LeaveRow[] }>('hrms/leaves', p).then((r) => r.data);
export const fetchMyLeaves = () => liveGet<{ data: LeaveRow[]; meta: { approved_this_year: number; pending_days: number } }>('hrms/leaves/mine');
export const applyLeave = (body: Record<string, unknown>) => livePost<Msg>('hrms/leaves', body);
export const decideLeave = (id: number, status: 'approved' | 'approved_lwp' | 'rejected', remarks: string) => livePut<Msg>(`hrms/leaves/${id}/decision`, { status, remarks });
export const cancelLeave = (id: number) => livePost<Msg>(`hrms/leaves/${id}/cancel`, {});

export const fetchJobTitles = () => liveGet<{ data: JobTitle[] }>('hrms/job-titles').then((r) => r.data);
export const saveJobTitle = (id: number | null, body: Record<string, unknown>) => (id ? livePut<Msg>(`hrms/job-titles/${id}`, body) : livePost<Msg>('hrms/job-titles', body));
export const deleteJobTitle = (id: number) => liveDelete<Msg>(`hrms/job-titles/${id}`);

export const fetchPunch = () => liveGet<{ data: PunchState }>('hrms/punch').then((r) => r.data);
export const punchIn = () => livePost<Msg>('hrms/punch/in', {});
export const punchOut = () => livePost<Msg>('hrms/punch/out', {});
export const fetchAttendance = (p: Params) => liveGet<{ data: AttendanceEmployee[]; meta: { date: string; present: number; total: number } }>('hrms/attendance', p);
export const addAttendance = (body: Record<string, unknown>) => livePost<Msg>('hrms/attendance', body);
export const updateAttendance = (id: number, body: Record<string, unknown>) => livePut<Msg>(`hrms/attendance/${id}`, body);
export const deleteAttendance = (id: number) => liveDelete<Msg>(`hrms/attendance/${id}`);

export const fetchPayTypes = () => liveGet<{ data: PayType[] }>('payroll/types').then((r) => r.data);
export const savePayType = (id: number | null, body: Record<string, unknown>) => (id ? livePut<Msg>(`payroll/types/${id}`, body) : livePost<Msg>('payroll/types', body));
export const deletePayType = (id: number) => liveDelete<Msg>(`payroll/types/${id}`);
export const fetchStructure = (p: Params) => liveGet<{ data: StructureRow[]; meta: StructureMeta }>('payroll/structure', p);
export const saveStructure = (employeeId: number, amounts: Record<string, number>) =>
  livePut<Msg & { data: { amounts: Record<string, number>; gross: number; deductions: number; net: number } }>(`payroll/structure/${employeeId}`, { amounts });
export const deleteStructure = (employeeId: number) => liveDelete<Msg>(`payroll/structure/${employeeId}`);
export const fetchRollover = () => liveGet<{ data: { current_year: number; years: { year: number; structures: number }[] } }>('payroll/rollover').then((r) => r.data);
export const runRollover = (fromYear: number) => livePost<Msg & { data: { copied: number; skipped: number; to_year: number } }>('payroll/rollover', { from_year: fromYear });
