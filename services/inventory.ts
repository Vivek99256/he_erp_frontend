import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

type Msg = { message: string };
type Params = Record<string, string | number | undefined>;

export interface InvLookups {
  categories: { id: number; title: string; status: string }[];
  sub_categories: { id: number; category_id: number; title: string; status: string }[];
  item_types: { id: number; title: string }[];
  items: { id: number; title: string; category_id: number; sub_category_id: number; item_type: string | null }[];
  vendors: { id: number; name: string; company_name: string | null }[];
  taxes: { id: number; title: string; percentage: string; status: string }[];
  statuses: { id: number; title: string }[];
  users: { id: number; name: string }[];
  is_admin: boolean;
  me: number;
}
export interface SetupRow { id: number; syear: number; gst_no: string | null; gst_date: string | null; cst_no: string | null; cst_date: string | null; po_prefix: string | null; item_setting: string }
export interface CategoryRow { id: number; title: string; description: string; status: string; sub_categories: number; items: number }
export interface SubCategoryRow { id: number; category_id: number; category: string; title: string; description: string; status: string; items: number }
export interface ItemRow {
  id: number; title: string; description: string; category_id: number; category: string; sub_category_id: number; sub_category: string; item_type_id: number; item_type: string | null;
  opening_stock: number; minimum_stock: number; status: string;
}
export interface TaxRow { id: number; title: string; percentage: string; description: string; status: string; sort_order: number }
export type VendorRow = { id: number; purchase_order_lines: number } & Record<string, string | number | null>;

export interface ReqLine {
  id: number; requisition_no: string; requisition_by: number; requested_by: string; requisition_date: string | null; item_id: number; item: string; category_id: number; item_type: string | null;
  item_qty: number; item_unit: string; approved_qty: number; item_qty_in_stock: number; expected_delivery_time: string | null; status_id: number; status: string | null; remarks: string;
  approved_by: string | null; approval_remarks: string | null; approved_date: string | null;
}
export interface AllocLine extends ReqLine { allocation_id: number | null; location: string | null; person_id: number | null; person: string | null }
export interface ReturnLine extends ReqLine { location: string | null; person: string | null; returned_qty: number }
export interface ReturnEntry { id: number; return_date: string | null; return_qty: string; remarks: string }
export interface QuoteRow {
  id: number; item_id: number; item: string; vendor_id: number; vendor: string | null; qty: number; unit: string; price: string; total: string; tax: string;
  transportation_charge: string; installation_charge: string; remarks: string; approved: boolean; approved_date: string | null; approved_remarks: string | null;
}
export interface PoSummary { po_number: string; vendor_id: number; vendor: string | null; status_id: number; status: string | null; line_count: number; qty: string; total: number; delivery_time: string | null; approved_date: string | null; receipts: number }
export interface PoLine {
  id: number; item_id: number; item: string; vendor_id: number; price: string; qty: number; amount: string; dis_per: string; dis_amount_value: string; after_dis_amount: string; tax_per: string;
  tax_amount_value: string; after_tax_amount: string;
}
export interface PoDetail {
  po_number: string; vendor_id: number; vendor: string | null; delivery_date: string | null; place_of_delivery: string; payment_terms: string; remarks: string;
  transportation_charge: number; installation_charge: number; status_id: number; approval_remark: string | null; lines: PoLine[]; negotiated: PoLine[]; receipts: number;
}
export interface ReceiptPo { po_number: string; vendor: string | null; line_count: number; ordered: number; received: number; pending: number; delivery_time: string | null }
export interface ReceiptLines {
  po_number: string; lines: { item_id: number; item: string; category_id: number; item_type: string | null; ordered: number; received: number; pending: number }[];
  history: { id: number; item: string; qty: number; item_code: string; received_date: string | null; bill_no: string; challan_no: string; remarks: string }[];
}
export interface DirectPurchase { id: number; vendor_id: number; vendor: string | null; item_id: number; item: string; qty: number; price: string; amount: string; challan_no: string; challan_date: string | null; bill_no: string; bill_date: string | null; remarks: string }
export interface Defective {
  id: number; item_id: number; item: string | null; item_name: string; item_code: string; warranty_start: string | null; warranty_end: string | null; defect: string; given_to: string;
  expected_back: string | null; received_back: string | null; remarks: string;
}

const list = <T,>(path: string, p?: Params) => liveGet<{ data: T[] }>(`inventory/${path}`, p).then((r) => r.data);
const save = (path: string, id: number | null, body: Record<string, unknown>) => (id ? livePut<Msg>(`inventory/${path}/${id}`, body) : livePost<Msg>(`inventory/${path}`, body));
const remove = (path: string, id: number) => liveDelete<Msg>(`inventory/${path}/${id}`);

export const fetchInvLookups = () => liveGet<{ data: InvLookups }>('inventory/lookups').then((r) => r.data);

export const fetchSetup = () => list<SetupRow>('setup');
export const saveSetup = (id: number | null, b: Record<string, unknown>) => save('setup', id, b);
export const deleteSetup = (id: number) => remove('setup', id);
export const fetchCategories = () => list<CategoryRow>('categories');
export const saveCategory = (id: number | null, b: Record<string, unknown>) => save('categories', id, b);
export const deleteCategory = (id: number) => remove('categories', id);
export const fetchSubCategories = (p?: Params) => list<SubCategoryRow>('sub-categories', p);
export const saveSubCategory = (id: number | null, b: Record<string, unknown>) => save('sub-categories', id, b);
export const deleteSubCategory = (id: number) => remove('sub-categories', id);
export const fetchItems = (p?: Params) => liveGet<{ data: ItemRow[]; meta: { total: number; truncated: boolean } }>('inventory/items', p);
export const saveItem = (id: number | null, b: Record<string, unknown>) => save('items', id, b);
export const deleteItem = (id: number) => remove('items', id);
export const fetchTaxes = () => list<TaxRow>('taxes');
export const saveTax = (id: number | null, b: Record<string, unknown>) => save('taxes', id, b);
export const deleteTax = (id: number) => remove('taxes', id);
export const fetchVendors = () => list<VendorRow>('vendors');
export const saveVendor = (id: number | null, b: Record<string, unknown>) => save('vendors', id, b);
export const deleteVendor = (id: number) => remove('vendors', id);

export const fetchRequisitions = (p?: Params) => liveGet<{ data: ReqLine[]; meta: { total: number; truncated: boolean; is_admin: boolean } }>('inventory/requisitions', p);
export const createRequisition = (b: Record<string, unknown>) => livePost<Msg & { data: { requisition_no: string } }>('inventory/requisitions', b);
export const updateRequisition = (id: number, b: Record<string, unknown>) => livePut<Msg>(`inventory/requisitions/${id}`, b);
export const deleteRequisition = (id: number) => remove('requisitions', id);
export const fetchApprovals = (p?: Params) => list<ReqLine>('approvals', p);
export const saveApprovals = (items: { id: number; requisition_status: number; approved_qty?: number; remarks?: string }[]) => livePut<Msg>('inventory/approvals', { items });
export const fetchAllocations = (done: boolean) => list<AllocLine>('allocations', { done: done ? 1 : 0 });
export const allocate = (b: { requisition_detail_id: number; location: string; person_id: number }) => livePost<Msg>('inventory/allocations', b);
export const deallocate = (id: number) => remove('allocations', id);
export const fetchReturns = () => list<ReturnLine>('returns');
export const fetchReturnHistory = (id: number) => list<ReturnEntry>(`returns/${id}`);
export const giveBack = (b: Record<string, unknown>) => livePost<Msg>('inventory/returns', b);
export const undoReturn = (id: number) => liveDelete<Msg>(`inventory/returns/entry/${id}`);

export const fetchQuotes = (p?: Params) => list<QuoteRow>('quotations', p);
export const saveQuote = (id: number | null, b: Record<string, unknown>) => save('quotations', id, b);
export const approveQuote = (id: number, approved: boolean, remarks = '') => livePut<Msg>(`inventory/quotations/${id}/approval`, { approved, remarks });
export const deleteQuote = (id: number) => remove('quotations', id);
export const fetchPOs = (p?: Params) => list<PoSummary>('purchase-orders', p);
export const fetchPoDetail = (po_number: string) => liveGet<{ data: PoDetail }>('inventory/purchase-orders/detail', { po_number }).then((r) => r.data);
export const createPO = (b: Record<string, unknown>) => livePost<Msg & { data: { po_number: string } }>('inventory/purchase-orders', b);
export const updatePO = (b: Record<string, unknown>) => livePut<Msg>('inventory/purchase-orders', b);
export const deletePO = (po_number: string) => liveDelete<Msg>('inventory/purchase-orders', { po_number });
export const decidePO = (b: Record<string, unknown>) => livePut<Msg>('inventory/purchase-orders/approval', b);
export const fetchReceiptPOs = () => list<ReceiptPo>('receipts');
export const fetchReceiptLines = (po_number: string) => liveGet<{ data: ReceiptLines }>('inventory/receipts/lines', { po_number }).then((r) => r.data);
export const receiveGoods = (b: Record<string, unknown>) => livePost<Msg>('inventory/receipts', b);
export const deleteReceipt = (id: number) => remove('receipts', id);
export const fetchDirectPurchases = () => list<DirectPurchase>('direct-purchases');
export const saveDirectPurchase = (id: number | null, b: Record<string, unknown>) => save('direct-purchases', id, b);
export const deleteDirectPurchase = (id: number) => remove('direct-purchases', id);
export const fetchDefectives = () => list<Defective>('defectives');
export const saveDefective = (id: number | null, b: Record<string, unknown>) => save('defectives', id, b);
export const deleteDefective = (id: number) => remove('defectives', id);
