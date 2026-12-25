import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

type Msg = { message: string };
type Named = { id: number; name: string };

// Form 16
export interface Form16Lookups { departments: Named[]; years: { value: number; label: string }[]; year: number; allowances: Named[]; deductions: Named[] }
export interface Form16 {
  employer: { name: string; address: string };
  employee: { name: string; address: string; pan: string; department: string };
  financial_year: string; assessment_year: string; from_date: string | null; to_date: string | null;
  gross: number; deductions: { name: string; amount: number }[]; total_deductions: number; total_income: number;
}
export const fetchForm16Lookups = () => liveGet<{ data: Form16Lookups }>('pbas/form16/lookups').then((r) => r.data);
export const fetchForm16Employees = (departmentId?: string) => liveGet<{ data: (Named & { employee_no: string | null })[] }>('pbas/form16/employees', { department_id: departmentId }).then((r) => r.data);
export const fetchForm16 = (p: { employee_id: string; year: string; allowances: string; deductions: string }) => liveGet<{ data: Form16 }>('pbas/form16', p).then((r) => r.data);

// Import leave
export interface LeaveImportLookups { leave_types: { id: number; code: string; name: string }[]; max_rows: number }
export interface LeaveImportRow { line: number; employee: string; type: string; from_date: string | null; to_date: string | null; days: string; status: 'ready' | 'skip' | 'error'; message: string }
export interface LeaveImportResult { rows: LeaveImportRow[]; ready: number; skipped: number; errors: number }
export type ImportFile = { file_name: string; content: string };
export const fetchLeaveImportLookups = () => liveGet<{ data: LeaveImportLookups }>('pbas/leave-import').then((r) => r.data);
export const previewLeaveImport = (file: ImportFile) => livePost<{ data: LeaveImportResult }>('pbas/leave-import/preview', file).then((r) => r.data);
export const runLeaveImport = (file: ImportFile) => livePost<Msg & { data: LeaveImportResult }>('pbas/leave-import', { ...file, confirm: true });

// Institute detail
export interface InstituteDetails { college_name: string; fields: { key: string; label: string; value: string }[] }
export const fetchInstituteDetails = () => liveGet<{ data: InstituteDetails }>('pbas/institute').then((r) => r.data);
export const saveInstituteDetails = (body: Record<string, string>) => livePost<Msg>('pbas/institute', body);

export interface Department { id: number; name: string; parent_id: number | null; parent: string | null; aims: string; calculate_pf_pt: boolean; staff: number }
export interface DepartmentStaff { id: number; employee_no: string | null; name: string; role: string | null }
export const fetchDepartments = () => liveGet<{ data: Department[] }>('pbas/departments').then((r) => r.data);
export const fetchDepartmentStaff = (id: number) => liveGet<{ data: DepartmentStaff[] }>(`pbas/departments/${id}/staff`).then((r) => r.data);
export const saveDepartment = (id: number | null, body: { name: string; parent_id: number; aims: string; calculate_pf_pt: boolean }) =>
  (id ? livePut<Msg>(`pbas/departments/${id}`, body) : livePost<Msg>('pbas/departments', body));
export const deleteDepartment = (id: number) => liveDelete<Msg>(`pbas/departments/${id}`);

export interface ComplianceRow { id: number; name: string; description: string | null; standard_name: string | null; assigned_to: number | null; assigned_name: string | null; duedate: string | null; attachment: string | null; attachment_url: string | null }
export interface ComplianceData { rows: ComplianceRow[]; staff: Named[] }
export interface ComplianceBody { name: string; description: string; standard_name: string; assigned_to: number; duedate: string; file?: ImportFile }
export const fetchCompliance = () => liveGet<{ data: ComplianceData }>('pbas/compliance').then((r) => r.data);
export const saveCompliance = (id: number | null, body: ComplianceBody) => (id ? livePut<Msg>(`pbas/compliance/${id}`, body) : livePost<Msg>('pbas/compliance', body));
export const deleteCompliance = (id: number) => liveDelete<Msg>(`pbas/compliance/${id}`);
