import { liveGet, livePost } from '@/lib/api/live';

type Msg = { message: string };
type Params = Record<string, string | number | undefined>;
const BASE = 'fees/deposit-refund';

export interface DepositLookups { banks: string[]; payment_modes: string[]; statuses: { id: number; title: string }[] }
export interface DepositStudent {
  id: string; is_legacy: boolean; student_name: string; enrollment_no: string | null; mobile: string | null;
  grade: string | null; standard_name: string | null; division_name: string | null; deposit: number;
}
export interface Ledger { collected: number; returned: number; refunded: number; deducted: number; balance: number }
export interface AccountHistory { id: number; request_no: string; voucher_no: string | null; requested_date: string | null; paid_date: string | null; final_refund_amount: number; deduction_total: number; status: number; status_title: string }
export interface DepositAccount {
  student: { student_id: string; is_legacy: boolean; name: string; father_name: string | null; enrollment_no: string | null; mobile: string | null; admission: string | number | null; stddiv: string | null };
  ledger: Ledger; history: AccountHistory[]; has_active_request: boolean; unpaid_fees?: number;
  receipts?: { receipt_no: string; receiptdate: string; deposit: string | number; syear: number }[];
  legacy?: { receipt_no: string | null; payment_mode: string | null; bank_name: string | null; bank_branch: string | null; cheque_no: string | null; cheque_date: string | null; received_date: string | null; quota: string | null };
}

export interface RefundRequest {
  id: number; request_no: string; voucher_no: string | null; status: number; status_title: string; student_key: string; student_name: string; enrollment_no: string | null; stddiv: string | null;
  deposit_balance: number; deduction_total: number; final_refund_amount: number; unpaid_fees: number; reason: string | null; receiver_name: string | null; receiver_relation: string | null;
  payment_mode: string | null; requested_by: number | null; requested_by_name: string | null; requested_date: string | null; days_pending: number | null;
  accounts_head_remarks: string | null; principal_remarks: string | null; paid_date: string | null;
}
export interface RefundDetail extends RefundRequest {
  cheque_no: string | null; cheque_date: string | null; bank_name: string | null; bank_branch: string | null; bank_account_number: string | null; ifsc_code: string | null;
  clerk_remarks: string | null; cancellation_reason: string | null; payment_reference: string | null; deposit_collected: string | number; deposit_returned_before: string | number;
  document_url: string | null; deductions: { title: string; amount: number; remarks: string | null }[];
  log: { action: string; remarks: string | null; action_date: string; to_status: string | null; by_name: string | null }[];
}
export interface Voucher {
  id: number; institute: string | null; voucher_no: string; date: string; request_no: string; enrollment_no: string | null; student_name: string;
  receiver_name: string | null; receiver_relation: string | null; deposit_collected: number; deposit_returned_before: number; deposit_balance: number;
  deductions: { title: string; amount: number }[]; final_refund_amount: number; in_words: string; payment_mode: string | null;
  cheque_no: string | null; cheque_date: string | null; bank_name: string | null; bank_branch: string | null; bank_account_number: string | null; ifsc_code: string | null;
  payment_reference: string | null; issued_by: string | null;
}

export interface NewRefund {
  student_id: string; reason: string; receiver_name: string; receiver_relation?: string; payment_mode: string;
  cheque_no?: string; cheque_date?: string; bank_name?: string; bank_branch?: string; bank_account_number?: string; ifsc_code?: string; clerk_remarks?: string;
  deductions: { title: string; amount: number; remarks?: string }[]; document?: { name: string; content: string };
}

export const fetchDepositLookups = () => liveGet<{ data: DepositLookups }>(`${BASE}/lookups`).then((r) => r.data);
export const searchDepositStudents = (p: Params) => liveGet<{ data: DepositStudent[]; truncated: boolean }>(`${BASE}/students`, p);
export const fetchDepositAccount = (student: string, withDues = false) => liveGet<{ data: DepositAccount }>(`${BASE}/account/${student}`, withDues ? { with_dues: 1 } : {}).then((r) => r.data);
export const createRefundRequest = (body: NewRefund) => livePost<Msg & { data: { id: number; request_no: string } }>(`${BASE}/requests`, body);

export const fetchRefundRequests = (p: Params = {}) => liveGet<{ data: RefundRequest[]; counts: Record<string, number> }>(`${BASE}/requests`, p);
export const fetchRefundRequest = (id: number) => liveGet<{ data: RefundDetail }>(`${BASE}/requests/${id}`).then((r) => r.data);
export const resubmitRefund = (id: number, remarks: string) => livePost<Msg>(`${BASE}/requests/${id}/resubmit`, { remarks });
export const cancelRefund = (id: number, cancellation_reason: string) => livePost<Msg>(`${BASE}/requests/${id}/cancel`, { cancellation_reason });

export type Stage = 'accounts-head' | 'principal';
export const fetchRefundQueue = (stage: Stage | 'payment') => liveGet<{ data: RefundRequest[] }>(`${BASE}/${stage}`).then((r) => r.data);
export const decideRefunds = (stage: Stage, body: { ids: number[]; decision: 'approve' | 'return'; remarks: string }) => livePost<Msg & { processed: number; skipped: number }>(`${BASE}/${stage}/decide`, body);
export const payRefund = (id: number, payment_reference: string) => livePost<Msg & { data: Voucher }>(`${BASE}/payment/${id}/pay`, { payment_reference });
export const fetchVoucher = (id: number) => liveGet<{ data: Voucher }>(`${BASE}/payment/${id}/voucher`).then((r) => r.data);

// ── Reports ──
export interface InHandRow { standard_name: string; collected: number; returned: number; in_hand: number }
export interface RefundsGivenRow {
  id: number; request_no: string; voucher_no: string | null; paid_date: string | null; final_refund_amount: number; deduction_total: number; payment_mode: string | null; receiver_name: string | null;
  student_name: string; enrollment_no: string | null; grade: string | null; standard_name: string | null; division_name: string | null; admission_year: number | null;
  accounts_head_name: string | null; principal_name: string | null; document_url: string | null;
}
export interface PendingRow { id: number; request_no: string; status: number; status_title: string; requested_date: string | null; final_refund_amount: number; payment_mode: string | null; student_name: string; enrollment_no: string | null; days_pending: number }
export interface UnclaimedRow { student_key: string; student_name: string; enrollment_no: string | null; standard_name: string | null; division_name: string | null; mobile: string | null; left_on: string | null; collected: number; returned: number; balance: number; is_legacy: boolean }
export interface DeductionRow { title: string; amount: number; remarks: string | null; voucher_no: string | null; paid_date: string | null; student_name: string; enrollment_no: string | null }
export interface Statement {
  student: { name: string; enrollment_no: string | null; mobile: string | null; is_legacy: boolean };
  lines: { type: 'receipt' | 'refund'; ref: string | null; date: string | null; collected: number; returned: number; deducted?: number; balance: number }[];
  collected: number; returned: number; deducted: number; balance: number;
}
export const fetchInHand = () => liveGet<{ data: InHandRow[]; totals: { collected: number; returned: number; in_hand: number } }>(`${BASE}/reports/deposit-in-hand`);
export const fetchRefundsGiven = (p: Params) => liveGet<{ data: RefundsGivenRow[]; totals: { refunded: number; count: number } }>(`${BASE}/reports/refunds-given`, p);
export const fetchPending = (p: Params) => liveGet<{ data: PendingRow[]; totals: { amount: number; count: number } }>(`${BASE}/reports/pending-approvals`, p);
export const fetchUnclaimed = (p: Params) => liveGet<{ data: UnclaimedRow[]; totals: { balance: number; count: number } }>(`${BASE}/reports/unclaimed`, p);
export const fetchDeductions = (p: Params) => liveGet<{ data: DeductionRow[]; by_title: { title: string; amount: number }[]; totals: { amount: number; count: number } }>(`${BASE}/reports/deductions`, p);
export const fetchStatement = (student: string) => liveGet<{ data: Statement }>(`${BASE}/reports/statement/${student}`).then((r) => r.data);
