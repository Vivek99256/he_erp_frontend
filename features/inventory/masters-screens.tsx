'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { StatusBadge } from '@/components/ui/badge';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useLive } from '@/hooks/use-live';
import { fmtDate, fmtInt } from '@/lib/mock/gen';
import {
  deleteCategory, deleteItem, deleteSetup, deleteSubCategory, deleteTax, deleteVendor, fetchCategories, fetchItems, fetchSetup, fetchSubCategories, fetchTaxes, fetchVendors,
  saveCategory, saveItem, saveSetup, saveSubCategory, saveTax, saveVendor, type CategoryRow, type ItemRow, type SetupRow, type SubCategoryRow, type TaxRow, type VendorRow,
} from '@/services/inventory';
import { ALL, MasterCrud, opts, useInvLookups, type FieldDef } from './common';

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));
const YES_NO = [{ value: 'Yes', label: 'Yes' }, { value: 'No', label: 'No' }];
const dash = (v: unknown) => (v === null || v === undefined || v === '' ? '-' : String(v));
const active = (s: string) => (s === 'Yes' || s === 'Active' || s === 'Y' ? 'Active' : 'Inactive');

/* ───────────── Inventory set-up (one per academic year) ───────────── */
export function InventorySetupScreen() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'inv-setup'], queryFn: fetchSetup, enabled: ready });
  return (
    <MasterCrud<SetupRow>
      noun="set-up" note="Registration numbers, the purchase order prefix and how items are picked on a requisition. One set-up per academic year." addLabel="Add set-up"
      rows={q.data ?? []} loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} keys={['inv-setup']}
      emptyTitle="No set-up yet" emptyText="Add the inventory set-up for this academic year."
      blank={{ item_setting: 'items_without_chain', gst_no: '', gst_date: '', cst_no: '', cst_date: '', po_prefix: '' }}
      toForm={(r) => ({ item_setting: r.item_setting, gst_no: str(r.gst_no), gst_date: str(r.gst_date), cst_no: str(r.cst_no), cst_date: str(r.cst_date), po_prefix: str(r.po_prefix) })}
      fields={[
        { key: 'item_setting', label: 'Picking items on a requisition', kind: 'select', required: true, wide: true, options: [{ value: 'items_without_chain', label: 'Choose the item directly' }, { value: 'items_with_chain', label: 'Choose category, then sub-category, then item' }] },
        { key: 'gst_no', label: 'GST registration no', maxLength: 50 }, { key: 'gst_date', label: 'GST registration date', kind: 'date' },
        { key: 'cst_no', label: 'CST registration no', maxLength: 50 }, { key: 'cst_date', label: 'CST registration date', kind: 'date' },
        { key: 'po_prefix', label: 'Purchase order prefix', maxLength: 20 },
      ]}
      columns={[
        { label: 'Academic year', render: (r) => <span className="font-medium text-navy">{r.syear}-{String((r.syear + 1) % 100).padStart(2, '0')}</span> },
        { label: 'Item picking', render: (r) => (r.item_setting === 'items_with_chain' ? 'Category chain' : 'Direct') },
        { label: 'GST no', render: (r) => dash(r.gst_no) }, { label: 'GST date', render: (r) => (r.gst_date ? fmtDate(r.gst_date) : '-') },
        { label: 'CST no', render: (r) => dash(r.cst_no) }, { label: 'PO prefix', render: (r) => dash(r.po_prefix) },
      ]}
      save={saveSetup} remove={deleteSetup}
    />
  );
}

/* ───────────── Item categories ───────────── */
export function ItemCategoriesScreen() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'inv-categories'], queryFn: fetchCategories, enabled: ready });
  return (
    <MasterCrud<CategoryRow>
      noun="category" note="Top level of the item catalogue, such as Furniture or Stationery." addLabel="Add category"
      rows={q.data ?? []} loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} keys={['inv-categories', 'inv-lookups']}
      emptyTitle="No categories" emptyText="Add a category before adding sub-categories and items."
      blank={{ title: '', description: '', status: 'Yes' }} toForm={(r) => ({ title: r.title, description: r.description, status: r.status })}
      fields={[{ key: 'title', label: 'Category', required: true, maxLength: 150 }, { key: 'status', label: 'Active', kind: 'select', options: YES_NO }, { key: 'description', label: 'Description', kind: 'textarea', maxLength: 255 }]}
      columns={[
        { label: 'Category', render: (r) => <span className="font-medium text-navy">{r.title}</span> }, { label: 'Description', render: (r) => dash(r.description) },
        { label: 'Sub-categories', right: true, render: (r) => fmtInt(r.sub_categories) }, { label: 'Items', right: true, render: (r) => fmtInt(r.items) },
        { label: 'Status', render: (r) => <StatusBadge status={active(r.status)} /> },
      ]}
      save={saveCategory} remove={deleteCategory}
    />
  );
}

/* ───────────── Item sub-categories ───────────── */
export function ItemSubCategoriesScreen() {
  const { ready } = useLive();
  const { lk } = useInvLookups();
  const [cat, setCat] = React.useState(ALL);
  const q = useQuery({ queryKey: ['live', 'inv-subcategories', cat], queryFn: () => fetchSubCategories({ category_id: cat === ALL ? undefined : cat }), enabled: ready });
  return (
    <MasterCrud<SubCategoryRow>
      noun="sub-category" note="Second level of the catalogue, under a category." addLabel="Add sub-category"
      rows={q.data ?? []} loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} keys={['inv-subcategories', 'inv-categories', 'inv-lookups']}
      emptyTitle="No sub-categories" emptyText="Add a sub-category under a category."
      toolbar={<div className="max-w-xs"><Field label="Category">{(a) => <Select {...a} value={cat} onValueChange={setCat} options={[{ value: ALL, label: 'All categories' }, ...opts(lk?.categories, (c) => c.id, (c) => c.title)]} />}</Field></div>}
      blank={{ category_id: cat === ALL ? '' : cat, title: '', description: '', status: 'Yes' }} toForm={(r) => ({ category_id: String(r.category_id), title: r.title, description: r.description, status: r.status })}
      fields={[
        { key: 'category_id', label: 'Category', kind: 'select', required: true, options: opts(lk?.categories, (c) => c.id, (c) => c.title) }, { key: 'title', label: 'Sub-category', required: true, maxLength: 150 },
        { key: 'status', label: 'Active', kind: 'select', options: YES_NO }, { key: 'description', label: 'Description', kind: 'textarea', maxLength: 255 },
      ]}
      columns={[
        { label: 'Category', render: (r) => r.category }, { label: 'Sub-category', render: (r) => <span className="font-medium text-navy">{r.title}</span> },
        { label: 'Description', render: (r) => dash(r.description) }, { label: 'Items', right: true, render: (r) => fmtInt(r.items) }, { label: 'Status', render: (r) => <StatusBadge status={active(r.status)} /> },
      ]}
      save={saveSubCategory} remove={deleteSubCategory}
    />
  );
}

/* ───────────── Items ───────────── */
export function ItemsScreen() {
  const { ready } = useLive();
  const { lk } = useInvLookups();
  const [cat, setCat] = React.useState(ALL);
  const [status, setStatus] = React.useState(ALL);
  const [text, setText] = React.useState('');
  const params = { category_id: cat === ALL ? undefined : cat, status: status === ALL ? undefined : status, q: text.trim() || undefined };
  const q = useQuery({ queryKey: ['live', 'inv-items', params], queryFn: () => fetchItems(params), enabled: ready });
  const subs = (lk?.sub_categories ?? []).map((s) => ({ value: String(s.id), label: `${lk?.categories.find((c) => c.id === s.category_id)?.title ?? ''} › ${s.title}` }));
  const catOf = (subId: unknown) => lk?.sub_categories.find((s) => String(s.id) === String(subId))?.category_id;
  return (
    <MasterCrud<ItemRow>
      noun="item" note="Everything the institute buys or issues. Fixed assets can be allocated and returned; consumables are only issued." addLabel="Add item"
      rows={q.data?.data ?? []} loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} keys={['inv-items', 'inv-categories', 'inv-subcategories', 'inv-lookups']}
      emptyTitle="No items" emptyText="Add an item, or change the filters."
      toolbar={(
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Category">{(a) => <Select {...a} value={cat} onValueChange={setCat} options={[{ value: ALL, label: 'All categories' }, ...opts(lk?.categories, (c) => c.id, (c) => c.title)]} />}</Field>
          <Field label="Status">{(a) => <Select {...a} value={status} onValueChange={setStatus} options={[{ value: ALL, label: 'All' }, { value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }]} />}</Field>
          <Field label="Search" helper={q.data?.meta.truncated ? `Showing 1,000 of ${fmtInt(q.data.meta.total)} items. Narrow the filters.` : undefined}>{(a) => <Input {...a} value={text} onChange={(e) => setText(e.target.value)} placeholder="Item name" />}</Field>
        </div>
      )}
      blank={{ sub_category_id: '', item_type_id: '', title: '', description: '', opening_stock: '0', minimum_stock: '0', status: 'Active' }}
      toForm={(r) => ({ sub_category_id: String(r.sub_category_id), item_type_id: String(r.item_type_id), title: r.title, description: r.description, opening_stock: String(r.opening_stock), minimum_stock: String(r.minimum_stock), status: r.status })}
      transform={(b) => ({ ...b, category_id: catOf(b.sub_category_id) })}
      fields={[
        { key: 'sub_category_id', label: 'Category › sub-category', kind: 'select', required: true, options: subs, wide: true },
        { key: 'title', label: 'Item', required: true, maxLength: 200 }, { key: 'item_type_id', label: 'Type', kind: 'select', required: true, options: opts(lk?.item_types, (t) => t.id, (t) => t.title) },
        { key: 'opening_stock', label: 'Opening stock', kind: 'number', min: 0 }, { key: 'minimum_stock', label: 'Minimum stock', kind: 'number', min: 0, helper: 'The stock report flags the item below this' },
        { key: 'status', label: 'Status', kind: 'select', options: [{ value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }] }, { key: 'description', label: 'Description', kind: 'textarea', maxLength: 255 },
      ]}
      columns={[
        { label: 'Item', render: (r) => <span className="font-medium text-navy">{r.title}</span> }, { label: 'Category', render: (r) => `${r.category} › ${r.sub_category}` }, { label: 'Type', render: (r) => dash(r.item_type) },
        { label: 'Opening', right: true, render: (r) => fmtInt(r.opening_stock) }, { label: 'Minimum', right: true, render: (r) => fmtInt(r.minimum_stock) }, { label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
      ]}
      save={saveItem} remove={deleteItem} minWidth="48rem"
    />
  );
}

/* ───────────── Taxes ───────────── */
export function TaxesScreen() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'inv-taxes'], queryFn: fetchTaxes, enabled: ready });
  return (
    <MasterCrud<TaxRow>
      noun="tax" note="Tax rates offered on quotations and purchase orders." addLabel="Add tax"
      rows={q.data ?? []} loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} keys={['inv-taxes', 'inv-lookups']}
      emptyTitle="No taxes" emptyText="Add a tax rate such as GST 18%."
      blank={{ title: '', percentage: '', description: '', status: 'Y', sort_order: '0' }} toForm={(r) => ({ title: r.title, percentage: r.percentage, description: r.description, status: r.status, sort_order: String(r.sort_order) })}
      fields={[
        { key: 'title', label: 'Tax', required: true, maxLength: 100 }, { key: 'percentage', label: 'Rate (%)', kind: 'number', required: true, min: 0, max: 100, step: '0.01' },
        { key: 'status', label: 'Active', kind: 'select', options: [{ value: 'Y', label: 'Yes' }, { value: 'N', label: 'No' }] }, { key: 'sort_order', label: 'Order', kind: 'number', min: 0 },
        { key: 'description', label: 'Description', kind: 'textarea', maxLength: 500 },
      ]}
      columns={[
        { label: 'Tax', render: (r) => <span className="font-medium text-navy">{r.title}</span> }, { label: 'Rate', right: true, render: (r) => `${Number(r.percentage)}%` },
        { label: 'Description', render: (r) => dash(r.description) }, { label: 'Status', render: (r) => <StatusBadge status={active(r.status)} /> },
      ]}
      save={saveTax} remove={deleteTax}
    />
  );
}

/* ───────────── Vendors ───────────── */
const VENDOR_FIELDS: FieldDef[] = [
  { key: 'vendor_name', label: 'Vendor name', required: true, maxLength: 100 }, { key: 'company_name', label: 'Company', maxLength: 50 },
  { key: 'short_name', label: 'Short name', maxLength: 50 }, { key: 'business_type', label: 'Business type', maxLength: 50 },
  { key: 'contact_number', label: 'Contact number', maxLength: 10 }, { key: 'email', label: 'Email', kind: 'email', maxLength: 50 },
  { key: 'address', label: 'Address', kind: 'textarea', maxLength: 100 },
  { key: 'office_contact_person', label: 'Office contact person', maxLength: 50 }, { key: 'office_number', label: 'Office number', maxLength: 20 },
  { key: 'office_email', label: 'Office email', kind: 'email', maxLength: 50 }, { key: 'sort_order', label: 'Order', kind: 'number', min: 0 },
  { key: 'office_address', label: 'Office address', kind: 'textarea', maxLength: 100 },
  { key: 'pan_no', label: 'PAN', maxLength: 20 }, { key: 'tin_no', label: 'TIN', maxLength: 50 }, { key: 'tin_date', label: 'TIN date', kind: 'date' },
  { key: 'registration_no', label: 'Registration no', maxLength: 50 }, { key: 'registration_date', label: 'Registration date', kind: 'date' },
  { key: 'serivce_tax_no', label: 'Service tax no', maxLength: 50 }, { key: 'serivce_tax_date', label: 'Service tax date', kind: 'date' },
  { key: 'bank_name', label: 'Bank', maxLength: 50 }, { key: 'bank_branch', label: 'Branch', maxLength: 50 },
  { key: 'bank_account_no', label: 'Account no', maxLength: 50 }, { key: 'bank_ifsc_code', label: 'IFSC', maxLength: 20 },
  { key: 'file_number', label: 'File number', maxLength: 50 }, { key: 'file_location', label: 'File location', maxLength: 50 },
];

export function VendorsScreen() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'inv-vendors'], queryFn: fetchVendors, enabled: ready });
  const blank = Object.fromEntries(VENDOR_FIELDS.map((f) => [f.key, f.key === 'sort_order' ? '0' : '']));
  return (
    <MasterCrud<VendorRow>
      noun="vendor" note="Suppliers quotations and purchase orders are raised against." addLabel="Add vendor" size="lg"
      rows={q.data ?? []} loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} keys={['inv-vendors', 'inv-lookups']}
      emptyTitle="No vendors" emptyText="Add a vendor before raising quotations."
      blank={blank} toForm={(r) => Object.fromEntries(VENDOR_FIELDS.map((f) => [f.key, str(r[f.key])]))} fields={VENDOR_FIELDS}
      columns={[
        { label: 'Vendor', render: (r) => <span className="font-medium text-navy">{str(r.vendor_name)}</span> }, { label: 'Company', render: (r) => dash(r.company_name) },
        { label: 'Contact', render: (r) => dash(r.contact_number) }, { label: 'Email', render: (r) => dash(r.email) }, { label: 'PAN', render: (r) => dash(r.pan_no) },
        { label: 'PO lines', right: true, render: (r) => fmtInt(Number(r.purchase_order_lines)) },
      ]}
      save={saveVendor} remove={deleteVendor} minWidth="46rem"
    />
  );
}
