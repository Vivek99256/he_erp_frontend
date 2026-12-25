import { liveGet, livePost } from '@/lib/api/live';

type Msg = { message: string; data?: { count: number } };

export type ChequeStatus = 'pending' | 'cleared' | 'bounced';
export interface ChequeRow {
  id: number; student_id: number; name: string; enrollment_no: string | null; standard: string | null; receipt_no: string; receipt_date: string | null;
  cheque_no: string | null; bank: string | null; branch: string | null; cheque_date: string | null; amount: number;
  status: 'Pending' | 'Cleared' | 'Bounced'; status_date: string | null; cleared_date: string | null; remarks: string | null;
  post_dated: boolean; days_late: number; receipt_cancelled: boolean;
}
export interface ChequeSummary {
  pending_count: number; pending_amount: number; post_dated_count: number; due_count: number;
  cleared_count: number; cleared_amount: number; bounced_count: number; bounced_amount: number;
}
export interface ChequeList { data: ChequeRow[]; truncated: boolean; summary: ChequeSummary }

export const fetchCheques = (p: { status: ChequeStatus; from_date?: string; to_date?: string; search?: string }) =>
  liveGet<ChequeList>('fees/cheque-reconciliation', p);
export const clearCheques = (b: { ids: number[]; date: string; remarks?: string }) => livePost<Msg>('fees/cheque-reconciliation/clear', b);
export const bounceCheques = (b: { ids: number[]; date: string; reason: string }) => livePost<Msg>('fees/cheque-reconciliation/bounce', b);
