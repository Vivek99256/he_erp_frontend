import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** Sales & Marketing Intelligence: quotes, sales orders, invoices and overview figures. */
type Saved = { message: string };
export type Kind = 'quotes' | 'orders' | 'invoices';
export type Line = { product_id: number | null; description: string; quantity: string; unit_price: string; discount_percent: string; tax_percent: string };
export type Doc = {
  id: number; number: string; subject: string; stage: string; organization_id: number | null; contact_id: number | null; opportunity_id: number | null; issue_date: string; due_date: string | null;
  billing_address: string | null; terms: string | null; description: string | null; discount: string; shipping: string; adjustment: string; subtotal: string; tax_total: string; total: string; paid: string;
  lines: (Line & { total: string })[]; payments: { id: number; amount: string; method: string | null; reference: string | null; paid_on: string }[];
};
type Named = { id: number; name: string };
export type SalesList = { stages: string[]; rows: Doc[]; organizations: Named[]; contacts: (Named & { first_name: string | null })[]; opportunities: Named[]; products: (Named & { unit_price: string | null })[] };
type Group = { label: string | null; n: number; amount: string | number | null };
export type Overview = { organizations: number; contacts: number; without_contact: number; won_30_days: number; stages: Group[]; leads: Group[]; signals: Group[]; invoices: { total: number; paid: number } };

export const fetchSales = (kind: Kind) => liveGet<{ data: SalesList }>(`sales/${kind}`).then((r) => r.data);
export const fetchOverview = () => liveGet<{ data: Overview }>('sales/overview').then((r) => r.data);
export const saveDoc = (kind: Kind, id: number | null, body: unknown) => (id ? livePut<Saved>(`sales/${kind}/${id}`, body) : livePost<Saved>(`sales/${kind}`, body));
export const deleteDoc = (kind: Kind, id: number) => liveDelete<Saved>(`sales/${kind}/${id}`);
export const convertDoc = (kind: Kind, id: number) => livePost<Saved>(`sales/${kind}/${id}/convert`, {});
export const payInvoice = (id: number, body: unknown) => livePost<Saved>(`sales/invoices/${id}/payments`, body);
