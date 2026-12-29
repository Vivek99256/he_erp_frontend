import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** People & Competency > HRIT: attendance, office hours, leave, pay, ledger and travel visits. */
type Saved = { message: string };
type Data<T> = { data: T };
export type File64 = { name: string; data: string };
export interface Person { id: number; name: string; employee_no: string | null; department_id: number | null; department: string | null; active: boolean }
export interface Named { id: number; name: string }

export interface AttendanceDay { date: string; day: string; status: string; late: boolean; punch_in: string | null; punch_out: string | null; hours: string | null; shift: string | null; note: string | null }
export interface AttendanceMonth { employee: Person; staff: Person[]; departments: Named[]; summary: Record<string, number>; rows: AttendanceDay[] }
export const fetchAttendanceMonth = (user_id: number | undefined, month: string) => liveGet<Data<AttendanceMonth>>('hr/attendance-month', { user_id, month }).then((r) => r.data);

export interface WorkDay { day: string; works: boolean; in: string | null; out: string | null }
export interface HoursRequest { id: number; reason: string; status?: string; reviewer_comment?: string | null; days: WorkDay[]; name?: string; created_at?: string }
export const fetchOfficeHours = () => liveGet<Data<{ week: WorkDay[]; pending: HoursRequest | null; history: HoursRequest[] }>>('hr/office-hours').then((r) => r.data);
export const askOfficeHours = (body: unknown) => livePost<Saved>('hr/office-hours', body);
export const withdrawOfficeHours = (id: number) => liveDelete<Saved>(`hr/office-hours/${id}`);
export const fetchHoursApprovals = () => liveGet<Data<HoursRequest[]>>('hr/office-hours-approvals').then((r) => r.data);
export const decideOfficeHours = (id: number, status: string) => livePut<Saved>(`hr/office-hours-approvals/${id}`, { status });

export interface LeaveRow { id: number; user_id: number; name: string; employee_no: string | null; department_id: number | null; department: string | null; active: boolean; leave_type_id: number; leave_type: string; day_type: string | null; from: string; to: string; days: number; status: string; reason: string | null; approver: string | null; applied_on: string }
export interface Balance { leave_type_id: number; leave_type: string; total: number; used: number; remaining: number }
export interface LeaveData {
  year: number; from: string; to: string; rows: LeaveRow[]; balances: { user_id: number; name: string; employee_no: string | null; department_id: number | null; department: string | null; types: Balance[] }[];
  types: Named[]; departments: Named[]; staff: Person[]; holidays: { name: string; date: string }[]; entitlements: { id: number; department_id: number; leave_type_id: number; value: string }[];
}
export const fetchLeave = (params: { year?: number; from?: string; to?: string }) => liveGet<Data<LeaveData>>('hr/leave', params).then((r) => r.data);
export const addEntitlement = (body: unknown) => livePost<Saved>('hr/entitlements', body);
export const updateEntitlement = (id: number, days: unknown) => livePut<Saved>(`hr/entitlements/${id}`, { days });
export const removeEntitlement = (id: number) => liveDelete<Saved>(`hr/entitlements/${id}`);

export interface Encashment { id: number; leave_type: string; days: string; status: string; reason: string | null; amount: string | null; payroll_month: string | null; payroll_year: number | null; created_at: string; name?: string; department?: string | null }
export interface EncashmentData { options: { leave_type_id: number; leave_type: string; days: number }[]; per_day: number | null; month: string | null; reason: string | null; mine: Encashment[] }
export interface EncashRule { leave_type_id: number; leave_type: string; encash: boolean; keep_days: number; max_days: number | null }
export const fetchEncashment = () => liveGet<Data<EncashmentData>>('hr/encashment').then((r) => r.data);
export const askEncashment = (body: unknown) => livePost<Saved>('hr/encashment', body);
export const cancelEncashment = (id: number) => liveDelete<Saved>(`hr/encashment/${id}`);
export const fetchEncashApprovals = () => liveGet<Data<{ waiting: Encashment[]; rules: EncashRule[] }>>('hr/encashment-approvals').then((r) => r.data);
export const decideEncashment = (id: number, status: string) => livePut<Saved>(`hr/encashment-approvals/${id}`, { status });
export const saveEncashRule = (body: unknown) => livePost<Saved>('hr/encashment-rules', body);

export interface PayHead { id: number; name: string; kind: number }
export const fetchDeductions = (month: string, year: number, type_id: number) => liveGet<Data<{ types: PayHead[]; locked: boolean; rows: (Person & { amount: number | null })[] }>>('hr/deductions', { month, year, type_id }).then((r) => r.data);
export const saveDeductions = (body: unknown) => livePost<Saved>('hr/deductions', body);

export interface PayRow extends Person { saved_id: number | null; days: number; has_structure: boolean; heads: Record<string, number>; deductions: number; net: number }
export interface PayrollData { month: string; year: number; month_days: number; locked: boolean; types: PayHead[]; departments: Named[]; rows: PayRow[] }
export const fetchPayroll = (month: string, year: number, department_id?: number) => liveGet<Data<PayrollData>>('hr/payroll', { month, year, department_id }).then((r) => r.data);
export const previewPay = (body: unknown) => livePost<Data<{ heads: Record<string, number>; deductions: number; net: number }>>('hr/payroll/preview', body).then((r) => r.data);
export const savePayroll = (body: unknown) => livePost<Saved>('hr/payroll', body);
export const lockPayroll = (body: unknown) => livePost<Saved>('hr/payroll/lock', body);
export const removePayslip = (id: number) => liveDelete<Saved>(`hr/payroll/${id}`);
export const fetchPayslip = (id: number) => liveGet<Data<File64>>(`hr/payroll/${id}/payslip`).then((r) => r.data);

export interface CertificateData { staff: Person[]; departments: Named[]; heads: Named[]; rows: { id: number; name: string; year: number; month: string; reason: string | null; updated_at: string }[] }
export const fetchCertificates = () => liveGet<Data<CertificateData>>('hr/certificates').then((r) => r.data);
export const makeCertificate = (body: unknown) => livePost<Data<File64>>('hr/certificates', body).then((r) => r.data);

export interface LedgerTotals { salary_earned: number; salary_paid: number; advance_paid: number; advance_settled: number; expense_approved: number; expense_paid: number; net: number }
export interface LedgerLine { date: string; type: string; particulars: string; reference: string | null; debit: number; credit: number; payment_id: number | null }
export const fetchLedger = () => liveGet<Data<(Person & LedgerTotals)[]>>('hr/ledger').then((r) => r.data);
export const fetchStatement = (id: number) => liveGet<Data<{ employee: Person; totals: LedgerTotals; lines: LedgerLine[]; due: { month: string; year: number; due: number }[] }>>(`hr/ledger/${id}`).then((r) => r.data);
export const paySalary = (body: unknown) => livePost<Saved>('hr/ledger/payments', body);
export const reversePayment = (id: number) => liveDelete<Saved>(`hr/ledger/payments/${id}`);

export interface MyPayslip { id: number; month: string; year: number; days: number; gross: number; deductions: number; net: number; heads: { name: string; kind: number; amount: number }[] }
export const fetchMyHr = () => liveGet<Data<{ year: number; balances: Balance[]; payslips: MyPayslip[]; waiting: { id: number; leave_type: string; from: string; to: string }[]; structure_years: number[] }>>('hr/my').then((r) => r.data);
export const fetchMyPayslip = (id: number) => liveGet<Data<File64>>(`hr/my/payslips/${id}`).then((r) => r.data);
export const myCertificate = (year: number) => livePost<Data<File64>>('hr/my/certificate', { year }).then((r) => r.data);

export interface Visit { id: number; visit_no: string; employee: string; purpose: string | null; vehicle_type: string | null; remarks: string | null; end_remarks: string | null; status: string; start_at: string; end_at: string | null; from: { lat: number; lng: number; address: string | null } | null; to: { lat: number; lng: number; address: string | null } | null; distance: number; app_distance: number | null; has_selfie: boolean; has_end_selfie: boolean }
export const fetchVisits = (params: { status?: string; from?: string; to?: string }) => liveGet<Data<Visit[]>>('hr/travel-visits', params).then((r) => r.data);
export const fetchVisit = (id: number) => liveGet<Data<Visit & { points: { lat: string; lng: string; recorded_at: string }[] }>>(`hr/travel-visits/${id}`).then((r) => r.data);
export const fetchSelfie = (id: number, which: 'start' | 'end') => liveGet<Data<File64>>(`hr/travel-visits/${id}/selfie/${which}`).then((r) => r.data);
