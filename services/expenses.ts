import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** HRIT Management > Expense Management. */
type Saved = { message: string };
export type Category = { id: number; name: string; code: string | null; description: string | null; max_amount: string | null; requires_receipt: number; status: number };
export type Line = { category_id: number; expense_date: string; amount: string; description: string | null; receipt_ref: string | null };
export type Claim = {
  id: number; employee_id: number; employee?: string; own?: boolean; title: string; description: string | null; total_amount: string; status: string; items: Line[];
  created_at: string; submitted_at: string | null; decided_at: string | null; decision_note: string | null; payment_reference: string | null; advance_id: number | null; advance_adjusted: string;
};
export type Advance = {
  id: number; employee_id: number; employee?: string; own?: boolean; purpose: string; needed_by: string | null; note: string | null; advance_amount: string; claimed_amount: string;
  status: string; created_at: string; decision_note: string | null;
};
export type Expenses = { claims: Claim[]; advances: Advance[]; categories: Category[] };

export const fetchMyExpenses = () => liveGet<{ data: Expenses }>('expenses/mine').then((r) => r.data);
export const fetchAllExpenses = () => liveGet<{ data: Expenses }>('expenses/all').then((r) => r.data);
export const expensePost = (path: string, body: unknown = {}) => livePost<Saved>(`expenses/${path}`, body);
export const expenseSave = (path: string, id: number | null, body: unknown) => (id ? livePut<Saved>(`expenses/${path}/${id}`, body) : livePost<Saved>(`expenses/${path}`, body));
export const expenseDelete = (path: string) => liveDelete<Saved>(`expenses/${path}`);
