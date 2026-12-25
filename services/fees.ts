import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

export interface FeeStudentRow {
  id: number;
  enrollment_no: string | null;
  roll_no: string;
  name: string;
  mobile: string | null;
  standard_id: number;
  standard_name: string | null;
  division_name: string | null;
  billed: number;
  paid: number;
  discount: number;
  waived: number;
  balance: number;
  status: string;
}

export interface FeeReceiptRow {
  id: number;
  receipt_no: string;
  student_id: number;
  standard_id: number;
  student_name: string;
  enrollment_no: string | null;
  standard_name: string | null;
  amount: number;
  fine: number;
  discount: number;
  payment_mode: string;
  receiptdate: string;
  remarks: string | null;
  is_deleted: string;
}

export async function fetchFeeStudents(params: {
  standard_id?: number;
  division_id?: number;
  q?: string;
  status?: string;
}): Promise<FeeStudentRow[]> {
  const res = await liveGet<{ data: FeeStudentRow[] }>('fees/students', params);
  return res.data;
}

export interface FeeReceiptPrintData {
  id: number;
  receipt_no: string;
  student_name: string;
  enrollment_no: string | null;
  standard_name: string | null;
  division_name?: string | null;
  edu_year: string;
  receiptdate: string;
  payment_mode: string;
  bank_name?: string | null;
  cheque_no?: string | null;
  remarks?: string | null;
  amount: number;
  fine: number;
  discount: number;
  net_total: number;
  in_words: string;
  receipt_css?: string;
  receipt_html?: string;
  header: {
    line_1: string;
    line_2: string;
    line_3: string;
    line_4: string;
    logo?: string | null;
  };
}

/** What a student owes, from the same engine as the legacy collect page. */
export interface FeeDues {
  /** One row per fee month with the billed amount, what is already paid and what remains. */
  total_fees: Record<string, { month: string; month_id: number | string; bk: number | string; paid: number; remain: number; discount: number }>;
  stu_data: {
    student_id: number; name: string; enrollment: string; stddiv: string; std_id: number; grade_id: number;
    pending: number; previous_fees: number; father_name?: string; mobile?: string;
  };
  /** Remaining amount per fee head, month by month. */
  heads_by_month: Record<string, { key: string; title: string; due: number; paid: number; mandatory: boolean }[]>;
  /** Display title -> column key (regular heads, additional fees and "previous_fees"). */
  final_fee_name: Record<string, string>;
  /** Display title -> total still to pay for additional fees / previous fees. */
  final_fee: Record<string, number>;
  payment_modes?: Record<string, string>;
  bank_data?: { id: number; bank_name: string }[];
  fees_waiver?: { amount: number | string; remarks?: string | null } | null;
  config_late_fine?: number | string;
}

export async function fetchFeeDues(studentId: number): Promise<FeeDues> {
  const res = await liveGet<{ data: FeeDues }>(`fees/student/${studentId}/dues`);
  return res.data;
}

export async function collectFee(payload: {
  student_id: number;
  /** Month ids the payment is for, e.g. "62026". */
  months: string[];
  /** Amount per fee head key (column name), e.g. { tution_fee: 40150 }. */
  fees_data: Record<string, number>;
  fine?: number;
  discount?: number;
  payment_mode: string;
  receiptdate: string;
  cheque_no?: string;
  bank_name?: string;
  bank_branch?: string;
  cheque_date?: string;
  remarks?: string;
}): Promise<{
  message: string;
  data: {
    id: number;
    receipt_no: string;
    receipt_nos: string[];
    edu_year: string;
    in_words: string;
    net_total: number;
    fine: number;
    discount: number;
    receipt_css?: string;
    receipt_html?: string;
    header: FeeReceiptPrintData['header'];
  };
}> {
  return livePost('fees/collect', payload);
}

export async function fetchFeeReceiptDetail(id: number): Promise<FeeReceiptPrintData> {
  const res = await liveGet<{ data: FeeReceiptPrintData }>(`fees/receipt/${id}`);
  return res.data;
}

export async function fetchFeeReceipts(params: {
  payment_mode?: string;
  q?: string;
  include_deleted?: string;
} = {}): Promise<FeeReceiptRow[]> {
  const res = await liveGet<{ data: FeeReceiptRow[] }>('fees/receipts', params);
  return res.data;
}

export async function cancelFeeReceipt(payload: {
  receipt_id: number;
  cancel_type?: string;
  cancel_remark: string;
}): Promise<{ message: string }> {
  return livePost('fees/cancel', payload);
}

export async function fetchFeeRefunds(): Promise<any[]> {
  const res = await liveGet<{ data: any[] }>('fees/refunds');
  return res.data;
}

export async function storeFeeRefund(payload: {
  student_id: number;
  standard_id: number;
  amount: number;
  payment_mode: string;
  receipt_date: string;
  account_no?: string;
  ifsc_code?: string;
  bank_name?: string;
  cheque_no?: string;
  remarks?: string;
}): Promise<{ message: string }> {
  return livePost('fees/refunds', payload);
}

export async function fetchOtherFees(): Promise<{ heads: any[]; receipts: any[] }> {
  const res = await liveGet<{ data: { heads: any[]; receipts: any[] } }>('fees/other');
  return res.data;
}

export async function collectOtherFee(payload: {
  student_id: number;
  standard_id: number;
  deduction_head_id: number;
  deduction_amount: number;
  payment_mode: string;
  deduction_date: string;
  deduction_remarks?: string;
}): Promise<{ message: string }> {
  return livePost('fees/other/collect', payload);
}

export async function cancelOtherFee(id: number, cancel_remark: string): Promise<{ message: string }> {
  return livePost('fees/other/cancel', { id, cancel_remark });
}

export interface FeeWaiverRow {
  id: number;
  student_id: number;
  student_name: string;
  enrollment_no: string | null;
  standard_name?: string | null;
  division_name?: string | null;
  amount: number;
  remarks: string;
  applied_at: string | null;
}

export async function fetchFeeWaivers(q = ''): Promise<FeeWaiverRow[]> {
  const res = await liveGet<{ data: FeeWaiverRow[] }>('fees/waivers', q ? { q } : {});
  return res.data;
}

export async function storeFeeWaiver(payload: {
  student_id: number;
  amount: number;
  remarks?: string;
}): Promise<{ message: string }> {
  return livePost('fees/waivers', payload);
}

export interface GovtScholarshipRow {
  id: number;
  syear: number;
  semester: string;
  scholarship_type: string;
  student_name: string;
  enrollment_no: string;
  amount: number;
  approval_status: 'Pending' | 'Approved' | 'Rejected';
}

export async function fetchScholarships(params: { q?: string; approval_status?: string } = {}): Promise<GovtScholarshipRow[]> {
  const res = await liveGet<{ data: GovtScholarshipRow[] }>('fees/scholarships', params);
  return res.data;
}

export async function storeScholarship(payload: Omit<GovtScholarshipRow, 'id' | 'syear'>): Promise<{ message: string }> {
  return livePost('fees/scholarships', payload);
}

export async function updateScholarship(id: number, payload: Partial<Omit<GovtScholarshipRow, 'id' | 'syear'>>): Promise<{ message: string }> {
  return livePut(`fees/scholarships/${id}`, payload);
}

export async function deleteScholarship(id: number): Promise<{ message: string }> {
  return liveDelete(`fees/scholarships/${id}`);
}

export async function fetchFeeReport(params: {
  type: string;
  grade_id?: number;
  standard_id?: number;
  division_id?: number;
  from_date?: string;
  to_date?: string;
  payment_mode?: string;
  q?: string;
}): Promise<{
  title: string;
  headings: string[];
  rows: (string | number)[][];
  totals?: Record<string, string | number>;
}> {
  const res = await liveGet<{ data: any }>('fees/reports', params);
  return res.data;
}
