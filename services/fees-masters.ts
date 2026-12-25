import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

export interface FeesMasterLookups {
  quotas: { id: number; title: string }[];
  titles: { id: number; fees_title_id: number; fees_title: string; display_name: string }[];
  other_heads: { id: number; display_name: string; amount: number }[];
  /** Titles the old ERP offers when adding a fee head (id 1 = additional fee). */
  title_masters: { id: number; title: string }[];
  /** Fee months of the year, id is month+year such as "62026". */
  months: { id: string; label: string }[];
  terms: { id: number; title: string }[];
}

export interface FeesConfigRow {
  id: number;
  late_fees_amount: number;
  send_sms: string;
  send_email: string;
  fees_receipt_template: string;
  fees_bank_challan_template: string;
  fees_receipt_note: string | null;
  institute_name: string | null;
  pan_no: string | null;
  account_to_be_credited: string | null;
  cms_client_code: string | null;
  auto_head_counting: string;
  nach_account_type: string | null;
  nach_registration_charge: number | null;
  nach_transaction_charge: number | null;
  nach_failed_charge: number | null;
  show_month: string | null;
}

export interface FeesLateRow {
  id: number;
  standard_id: number;
  standard_name?: string | null;
  term_id: number;
  late_date: string;
}

export interface FeesReceiptBookRow {
  id: number;
  receipt_id: number;
  receipt_line_1: string;
  receipt_line_2: string | null;
  receipt_line_3: string | null;
  receipt_line_4: string | null;
  receipt_prefix: string | null;
  receipt_postfix: string | null;
  account_number: string | null;
  pan: string | null;
  branch: string | null;
  sort_order: number;
  last_receipt_number: number;
  grade_id: number;
  standard_id: number;
  standard_name?: string | null;
  fees_head_id: number;
  fees_head_name?: string | null;
  status: number;
}

export interface FeesTitleRow {
  id: number;
  fees_title_id: number;
  fees_title: string;
  display_name: string;
  cumulative_name: string | null;
  append_name: string | null;
  mandatory: number;
  sort_order: number;
}

export interface OtherFeesTitleRow {
  id: number;
  display_name: string;
  amount: number;
  include_imprest: string;
  status: number;
  sort_order: number;
}

export interface FeesBreakoffRow {
  id: number;
  admission_year: number;
  fee_type_id: number;
  fee_head_name?: string | null;
  fee_head_code?: string | null;
  quota: number;
  quota_name?: string | null;
  grade_id: number;
  standard_id: number;
  standard_name?: string | null;
  month_id: number | string;
  amount: number;
}

export interface FeesMapYearRow {
  id: number;
  from_month: number;
  to_month: number;
  type: string | null;
}

export interface FeesMonthHeaderRow {
  id: number;
  month_id: number | string;
  header: string;
}

export interface OtherFeeMapRow {
  id: number;
  student_id: number;
  enrollment_no: string;
  first_name: string;
  last_name: string | null;
  fee_type_id: number;
  fee_head_name?: string | null;
  month_id: number | string;
  amount: number;
}

export interface BankMasterRow {
  id: number;
  bank_name: string;
}

export interface FeesCircularRow {
  id: number;
  grade_id: number;
  standard_id: number;
  standard_name?: string | null;
  bank_name: string;
  address_line1: string | null;
  address_line2: string | null;
  account_no: string;
  branch: string | null;
  shift: string | null;
  form_no: string | null;
  paid_collection: string | null;
}

export interface PaymentGatewayRow {
  id: number;
  syear: number;
  bank_code: string;
  bank_name: string;
  fees_type: string;
}

const BASE = 'fees/masters';

export const fetchFeesMasterLookups = async () =>
  (await liveGet<{ data: FeesMasterLookups }>(`${BASE}/lookups`)).data;

export const fetchFeesConfigs = async () => (await liveGet<{ data: FeesConfigRow[] }>(`${BASE}/config`)).data;
export const storeFeesConfig = (p: Partial<FeesConfigRow>) => livePost<{ message: string; id: number }>(`${BASE}/config`, p);
export const updateFeesConfig = (id: number, p: Partial<FeesConfigRow>) => livePut<{ message: string }>(`${BASE}/config/${id}`, p);
export const deleteFeesConfig = (id: number) => liveDelete<{ message: string }>(`${BASE}/config/${id}`);

export const fetchFeesLate = async () => (await liveGet<{ data: FeesLateRow[] }>(`${BASE}/late`)).data;
export const storeFeesLate = (p: Partial<FeesLateRow>) => livePost<{ message: string; id: number }>(`${BASE}/late`, p);
export const updateFeesLate = (id: number, p: Partial<FeesLateRow>) => livePut<{ message: string }>(`${BASE}/late/${id}`, p);
export const deleteFeesLate = (id: number) => liveDelete<{ message: string }>(`${BASE}/late/${id}`);

export const fetchReceiptBooks = async () => (await liveGet<{ data: FeesReceiptBookRow[] }>(`${BASE}/receipt-books`)).data;
export const storeReceiptBook = (p: Partial<FeesReceiptBookRow>) => livePost<{ message: string; id: number }>(`${BASE}/receipt-books`, p);
export const updateReceiptBook = (id: number, p: Partial<FeesReceiptBookRow>) => livePut<{ message: string }>(`${BASE}/receipt-books/${id}`, p);
export const deleteReceiptBook = (id: number) => liveDelete<{ message: string }>(`${BASE}/receipt-books/${id}`);

export const fetchFeesTitles = async () => (await liveGet<{ data: FeesTitleRow[] }>(`${BASE}/titles`)).data;
export const storeFeesTitle = (p: Partial<FeesTitleRow>) => livePost<{ message: string; id: number }>(`${BASE}/titles`, p);
export const updateFeesTitle = (id: number, p: Partial<FeesTitleRow>) => livePut<{ message: string }>(`${BASE}/titles/${id}`, p);
export const deleteFeesTitle = (id: number) => liveDelete<{ message: string }>(`${BASE}/titles/${id}`);

export const fetchOtherFeesTitles = async () => (await liveGet<{ data: OtherFeesTitleRow[] }>(`${BASE}/other-titles`)).data;
export const storeOtherFeesTitle = (p: Partial<OtherFeesTitleRow>) => livePost<{ message: string; id: number }>(`${BASE}/other-titles`, p);
export const updateOtherFeesTitle = (id: number, p: Partial<OtherFeesTitleRow>) => livePut<{ message: string }>(`${BASE}/other-titles/${id}`, p);
export const deleteOtherFeesTitle = (id: number) => liveDelete<{ message: string }>(`${BASE}/other-titles/${id}`);

export const fetchFeesBreakoff = async (params: { grade_id?: number; standard_id?: number } = {}) => {
  const sp = new URLSearchParams();
  if (params.grade_id) sp.set('grade_id', String(params.grade_id));
  if (params.standard_id) sp.set('standard_id', String(params.standard_id));
  const qs = sp.toString() ? `?${sp.toString()}` : '';
  return (await liveGet<{ data: FeesBreakoffRow[] }>(`${BASE}/breakoff${qs}`)).data;
};
export const storeFeesBreakoff = (p: Partial<FeesBreakoffRow>) => livePost<{ message: string; id: number }>(`${BASE}/breakoff`, p);
export const updateFeesBreakoff = (id: number, p: Partial<FeesBreakoffRow>) => livePut<{ message: string }>(`${BASE}/breakoff/${id}`, p);
export const deleteFeesBreakoff = (id: number) => liveDelete<{ message: string }>(`${BASE}/breakoff/${id}`);

export const fetchMapYears = async () => (await liveGet<{ data: FeesMapYearRow[] }>(`${BASE}/map-years`)).data;
export const storeMapYear = (p: Partial<FeesMapYearRow>) => livePost<{ message: string; id: number }>(`${BASE}/map-years`, p);
export const deleteMapYear = (id: number) => liveDelete<{ message: string }>(`${BASE}/map-years/${id}`);

export const fetchMonthHeaders = async () => (await liveGet<{ data: FeesMonthHeaderRow[] }>(`${BASE}/month-headers`)).data;
export const saveMonthHeader = (p: { month_id: string; header: string }) => livePost<{ message: string }>(`${BASE}/month-headers`, p);
export const deleteMonthHeader = (id: number) => liveDelete<{ message: string }>(`${BASE}/month-headers/${id}`);

export const fetchOtherFeeMaps = async () => (await liveGet<{ data: OtherFeeMapRow[] }>(`${BASE}/other-fee-map`)).data;
export const storeOtherFeeMap = (p: { student_id: number; fee_type_id: number; month_id: string; amount: number }) =>
  livePost<{ message: string; id: number }>(`${BASE}/other-fee-map`, p);
export const deleteOtherFeeMap = (id: number) => liveDelete<{ message: string }>(`${BASE}/other-fee-map/${id}`);

export const fetchBanks = async (q?: string) => {
  const qs = q ? `?q=${encodeURIComponent(q)}` : '';
  return (await liveGet<{ data: BankMasterRow[] }>(`${BASE}/banks${qs}`)).data;
};
export const storeBank = (p: { bank_name: string }) => livePost<{ message: string; id: number }>(`${BASE}/banks`, p);
export const updateBank = (id: number, p: { bank_name: string }) => livePut<{ message: string }>(`${BASE}/banks/${id}`, p);
export const deleteBank = (id: number) => liveDelete<{ message: string }>(`${BASE}/banks/${id}`);

export const fetchFeesCirculars = async () => (await liveGet<{ data: FeesCircularRow[] }>(`${BASE}/circulars`)).data;
export const storeFeesCircular = (p: Partial<FeesCircularRow>) => livePost<{ message: string; id: number }>(`${BASE}/circulars`, p);
export const updateFeesCircular = (id: number, p: Partial<FeesCircularRow>) => livePut<{ message: string }>(`${BASE}/circulars/${id}`, p);
export const deleteFeesCircular = (id: number) => liveDelete<{ message: string }>(`${BASE}/circulars/${id}`);

export const fetchPaymentGateways = async () => (await liveGet<{ data: PaymentGatewayRow[] }>(`${BASE}/payment-gateway`)).data;
export const storePaymentGateway = (p: Record<string, string>) => livePost<{ message: string; id: number }>(`${BASE}/payment-gateway`, p);
export const deletePaymentGateway = (id: number) => liveDelete<{ message: string }>(`${BASE}/payment-gateway/${id}`);
