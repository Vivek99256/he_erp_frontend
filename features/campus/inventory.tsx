import { c, f, form, k, list, tabs } from '@/features/engine/dsl';
import { DRIVER_NAMES, ITEMS, TODAY, VENDORS, addDays, gstin, tx } from './data';

const CATEGORIES = ['Stationery', 'IT equipment', 'Furniture', 'Electrical', 'Housekeeping', 'Laboratory', 'Safety'] as const;
const item = (row: Record<string, unknown>, r: { pick: <T>(a: readonly T[]) => T }) => (row._i ??= r.pick(ITEMS)) as (typeof ITEMS)[number];
const ii = (row: Record<string, unknown>) => row._i as (typeof ITEMS)[number] | undefined;
const DEPTS = ['Computer Science', 'Mechanical', 'Electronics', 'Civil', 'Management', 'Library', 'Hostel', 'Administration'] as const;

const items = list({
  title: 'Items and stock',
  description: 'Item master with opening stock, current stock and re-order level.',
  kpis: [k.count('Items'), k.sum('Units in stock', 'stock'), k.countWhere('Low stock', 'status', 'Needs attention'), k.countWhere('Active', 'status', 'Active')],
  segments: { key: 'category', values: CATEGORIES },
  cols: [
    c.id('code', 'Item code', 'ITM-'),
    tx('title', 'Item', (r, _i, row) => item(row, r)[0]),
    c.pick('category', 'Category', CATEGORIES, { gen: (_r, _i, row) => ii(row)?.[1] ?? 'Stationery' }),
    tx('unit', 'Unit', (_r, _i, row) => ii(row)?.[2] ?? 'Nos'),
    c.num('opening', 'Opening stock', [20, 400]),
    c.num('stock', 'Current stock', [0, 400], { gen: (r, _i, row) => Math.max(0, Number(row.opening) - r.int(0, Number(row.opening))) }),
    c.num('min', 'Re-order level', [5, 40]),
    c.money('rate', 'Last rate', [40, 52000]),
    c.status('status', 'Status', ['Active', 'Needs attention', 'Inactive'], undefined, { gen: (r, _i, row) => (Number(row.stock) < Number(row.min) ? 'Needs attention' : r.weighted(['Active', 'Inactive'], [20, 1])) }),
  ],
  actions: [{ label: 'Raise requisition', icon: 'FilePlus2', variant: 'outline', message: 'Requisition drafted (sample)' }],
  rowActions: [{ label: 'View stock ledger' }, { label: 'Edit item' }, { label: 'Raise requisition', message: 'Requisition drafted (sample)' }],
  exportName: 'inventory-items',
});
const addItem = form({
  title: 'Add item',
  successMessage: 'Item saved',
  sections: [{ title: 'Item', columns: 2, fields: [
    f.text('title', 'Item name', { required: true }), f.select('item_type_id', 'Item type', ['Consumable', 'Non-consumable', 'Asset'], { required: true }),
    f.select('category_id', 'Category', CATEGORIES, { required: true }), f.text('sub_category_id', 'Sub category'),
    f.number('opening_stock', 'Opening stock', { min: 0, default: '0' }), f.number('minimum_stock', 'Re-order level', { min: 0 }),
    f.radio('item_status', 'Status', ['Active', 'Inactive'], { default: 'Active' }), f.file('item_attachment', 'Attachment', { maxSizeMB: 5, multiple: false }), f.textarea('description', 'Description'),
  ] }],
});

const vendors = list({
  title: 'Vendors',
  description: 'Approved suppliers with statutory and bank details.',
  kpis: [k.count('Vendors'), k.countWhere('Active', 'status', 'Active'), k.countWhere('Under review', 'status', 'Under review'), k.countWhere('Blocked', 'status', 'Blocked')],
  cols: [
    c.id('code', 'Vendor code', 'VND-'),
    c.text('name', 'Vendor', VENDORS, { gen: (_r, i) => VENDORS[i % VENDORS.length] }),
    c.pick('type', 'Business type', ['Proprietorship', 'Partnership', 'Private limited', 'LLP']),
    c.text('contact', 'Contact person', DRIVER_NAMES), c.phone('mobile', 'Mobile'), c.email('email', 'Email'),
    tx('gst', 'GSTIN', (r) => gstin(r)),
    tx('pan', 'PAN', (r) => `${r.pick(['AAACR', 'AABCT', 'AAGCS', 'AAHFM'])}${r.int(1000, 9999)}${r.pick(['A', 'K', 'M'])}`),
    c.status('status', 'Status', ['Active', 'Under review', 'Blocked'], [12, 2, 1]),
  ],
  count: 16,
  rowActions: [{ label: 'View profile' }, { label: 'Request quotation', message: 'Quotation request drafted (sample)' }, { label: 'Block vendor', destructive: true }],
  exportName: 'inventory-vendors',
});
const addVendor = form({
  title: 'Add vendor',
  successMessage: 'Vendor saved',
  sections: [
    { title: 'Company', columns: 2, fields: [f.text('vendor_name', 'Vendor name', { required: true }), f.text('short_name', 'Short name'), f.select('business_type', 'Business type', ['Proprietorship', 'Partnership', 'Private limited', 'LLP']), f.date('registration_date', 'Registration date'), f.text('registration_no', 'Registration number'), f.text('pan_no', 'PAN', { pattern: { re: '^[A-Z]{5}\\d{4}[A-Z]$', message: 'Enter a valid PAN, e.g. AAACR1234K' } }), f.text('gstin', 'GSTIN'), f.textarea('address', 'Address')] },
    { title: 'Contact', columns: 2, fields: [f.text('office_contact_person', 'Contact person', { required: true }), f.phone('contact_number', 'Mobile', { required: true }), f.email('email', 'Email')] },
    { title: 'Bank', columns: 2, fields: [f.text('bank_name', 'Bank'), f.text('bank_branch', 'Branch'), f.text('bank_account_no', 'Account number'), f.text('bank_ifsc_code', 'IFSC', { pattern: { re: '^[A-Z]{4}0[A-Z0-9]{6}$', message: 'Enter a valid IFSC, e.g. SBIN0001234' } })] },
  ],
});

const quotations = list({
  title: 'Quotations',
  description: 'Vendor quotations compared per requisition before a purchase order is raised.',
  kpis: [k.count('Quotations'), k.countWhere('Pending', 'status', 'Pending'), k.countWhere('Approved', 'status', 'Approved'), k.sumExact('Value of approved', 'approvedValue')],
  segments: { key: 'status', values: ['Pending', 'Approved', 'Rejected'] },
  cols: [
    c.id('no', 'Quotation no', 'QT-'), c.text('vendor', 'Vendor', VENDORS),
    tx('title', 'Item', (r, _i, row) => item(row, r)[0]),
    c.num('qty', 'Qty', [2, 200]), c.money('price', 'Unit price', [40, 52000]),
    c.pick('tax', 'GST', ['5%', '12%', '18%', '28%'], { gen: (r) => r.weighted(['5%', '12%', '18%', '28%'], [1, 3, 8, 1]) }),
    c.money('total', 'Total with tax', [1000, 900000], { gen: (_r, _i, row) => Math.round(Number(row.qty) * Number(row.price) * (1 + parseInt(String(row.tax)) / 100)) }),
    c.money('approvedValue', 'Approved value', [0, 900000], { gen: (_r, _i, row) => (row.status === 'Approved' ? Number(row.total) : 0) }),
    c.date('valid', 'Valid till', [addDays(TODAY, -10), addDays(TODAY, 40)]),
    c.status('status', 'Status', ['Pending', 'Approved', 'Rejected'], [5, 3, 2]),
  ],
  rowActions: [{ label: 'Compare quotations' }, { label: 'Approve', message: 'Quotation approved (sample)' }, { label: 'Reject', destructive: true }],
  exportName: 'quotations',
});
const addQuotation = form({
  title: 'New quotation',
  successMessage: 'Quotation recorded',
  sections: [{ title: 'Quotation', columns: 2, fields: [f.select('vendor_id', 'Vendor', VENDORS, { required: true }), f.select('item', 'Item', ITEMS.map((i) => i[0]), { required: true }), f.number('qty', 'Quantity', { required: true, min: 1 }), f.text('unit', 'Unit'), f.money('price', 'Unit price', { required: true }), f.select('tax', 'GST', ['5%', '12%', '18%', '28%'], { default: '18%' }), f.money('transportation_charge', 'Transportation charge'), f.money('installation_charge', 'Installation charge'), f.textarea('remarks', 'Remarks')] }],
});

const orders = list({
  title: 'Purchase orders',
  description: 'Orders raised from approved quotations, with delivery and goods-received status.',
  kpis: [k.count('Purchase orders'), k.sumExact('Order value', 'amount'), k.countWhere('Awaiting delivery', 'status', 'Approved'), k.countWhere('Delivered', 'status', 'Delivered')],
  segments: { key: 'status', values: ['Draft', 'Approved', 'Partial', 'Delivered', 'Cancelled'] },
  cols: [
    c.id('po', 'PO number', 'PO-'), c.text('vendor', 'Vendor', VENDORS),
    c.date('date', 'PO date', ['2026-06-15', TODAY]),
    c.num('lines', 'Items', [1, 8]),
    c.money('amount', 'Amount (incl. GST)', [5000, 1200000]),
    c.date('delivery', 'Delivery by', ['2026-08-15', '2026-09-30']),
    c.pick('terms', 'Payment terms', ['Advance', '15 days', '30 days', 'On delivery']),
    c.status('status', 'Status', ['Draft', 'Approved', 'Partial', 'Delivered', 'Cancelled'], [1, 4, 2, 5, 1]),
  ],
  actions: [{ label: 'Generate PO', icon: 'FilePlus2', variant: 'primary', message: 'Purchase order drafted (sample)' }],
  rowActions: [{ label: 'View PO' }, { label: 'Record goods received', message: 'GRN recorded (sample)' }, { label: 'Print PO', icon: 'Printer' }, { label: 'Cancel PO', destructive: true }],
  exportName: 'purchase-orders',
});
const grn = list({
  title: 'Goods received',
  cols: [
    c.id('grn', 'GRN no', 'GRN-'), c.id('po', 'PO number', 'PO-'), c.text('vendor', 'Vendor', VENDORS),
    c.date('date', 'Received on', ['2026-07-01', TODAY]),
    c.num('ordered', 'Ordered qty', [10, 300]), c.num('received', 'Received qty', [0, 300], { gen: (r, _i, row) => Math.max(0, Number(row.ordered) - r.pick([0, 0, 0, 5, 12])) }),
    c.faculty('by', 'Received by'),
    c.status('status', 'Status', ['Completed', 'Partial'], undefined, { gen: (_r, _i, row) => (Number(row.received) >= Number(row.ordered) ? 'Completed' : 'Partial') }),
  ],
  count: 14,
  rowActions: [{ label: 'View GRN' }, { label: 'Print GRN', icon: 'Printer' }],
});
const genPo = form({
  title: 'Generate purchase order',
  successMessage: 'Purchase order generated',
  submitLabel: 'Generate PO',
  sections: [
    { title: 'Order', columns: 2, fields: [f.select('vendor_id', 'Vendor', VENDORS, { required: true }), f.text('po_number', 'PO number', { helper: 'Leave empty to auto-generate' }), f.text('po_place_of_delivery', 'Place of delivery', { required: true }), f.date('delivery_time', 'Delivery by', { required: true }), f.select('payment_terms', 'Payment terms', ['Advance', '15 days', '30 days', 'On delivery'])] },
    { title: 'Charges', columns: 3, fields: [f.number('dis_per', 'Discount %', { min: 0, max: 100 }), f.number('tax_per', 'GST %', { min: 0, max: 28, default: '18' }), f.money('transportation_charge', 'Transportation'), f.money('installation_charge', 'Installation'), f.textarea('remarks', 'Remarks')] },
  ],
});

const allocations = list({
  title: 'Issue and allocation',
  description: 'Items issued to departments or staff against approved requisitions.',
  kpis: [k.count('Issues'), k.countWhere('Issued', 'status', 'Issued'), k.countWhere('Returned', 'status', 'Returned'), k.countWhere('Lost', 'status', 'Lost')],
  segments: { key: 'status', values: ['Issued', 'Returned', 'Lost'] },
  cols: [
    c.id('no', 'Issue no', 'ISS-'), tx('title', 'Item', (r, _i, row) => item(row, r)[0]),
    c.num('qty', 'Qty', [1, 40]),
    c.pick('dept', 'Department', DEPTS), c.faculty('staff', 'Issued to'),
    c.date('date', 'Issued on', ['2026-06-10', TODAY]),
    c.pick('req', 'Requisition', ['REQ-2041', 'REQ-2057', 'REQ-2066', 'REQ-2072', 'REQ-2080']),
    c.status('status', 'Status', ['Issued', 'Returned', 'Lost'], [10, 4, 1]),
  ],
  rowActions: [{ label: 'View issue note' }, { label: 'Record return', message: 'Item return recorded (sample)' }, { label: 'Report lost or defective', destructive: true }],
  exportName: 'inventory-issues',
});
const requisitions = list({
  title: 'Requisitions',
  segments: { key: 'status', values: ['Pending', 'Approved', 'Rejected'] },
  cols: [
    c.id('no', 'Requisition no', 'REQ-'), c.pick('dept', 'Department', DEPTS), c.faculty('by', 'Raised by'),
    tx('title', 'Item', (r, _i, row) => item(row, r)[0]), c.num('qty', 'Qty', [1, 100]),
    c.date('date', 'Raised on', ['2026-07-01', TODAY]),
    c.status('status', 'Status', ['Pending', 'Approved', 'Rejected'], [4, 6, 1]),
  ],
  count: 20,
  rowActions: [{ label: 'View requisition' }, { label: 'Approve', message: 'Requisition approved (sample)' }, { label: 'Reject', destructive: true }],
});
const issueItem = form({
  title: 'Issue item',
  successMessage: 'Item issued',
  submitLabel: 'Issue item',
  sections: [{ title: 'Issue', columns: 2, fields: [f.select('item', 'Item', ITEMS.map((i) => i[0]), { required: true }), f.number('qty', 'Quantity', { required: true, min: 1 }), f.select('dept', 'Department', DEPTS, { required: true }), f.text('staff', 'Issued to', { required: true }), f.text('requisition', 'Requisition no'), f.date('date', 'Issue date', { required: true }), f.textarea('remarks', 'Remarks')] }],
});

export const inventory = {
  items: tabs({ description: 'Item master with opening stock, current stock and re-order level.', tabs: [{ id: 'list', label: 'Items and stock', screen: items }, { id: 'add', label: 'Add item', screen: addItem }] }),
  vendors: tabs({ description: 'Approved suppliers with statutory and bank details.', tabs: [{ id: 'list', label: 'Vendors', screen: vendors }, { id: 'add', label: 'Add vendor', screen: addVendor }] }),
  quotations: tabs({ description: 'Vendor quotations compared before a purchase order is raised.', tabs: [{ id: 'list', label: 'Quotations', screen: quotations }, { id: 'add', label: 'New quotation', screen: addQuotation }] }),
  orders: tabs({ description: 'Purchase orders, goods received notes and PO generation.', tabs: [{ id: 'po', label: 'Purchase orders', screen: orders }, { id: 'grn', label: 'Goods received', screen: grn }, { id: 'gen', label: 'Generate PO', screen: genPo }] }),
  allocation: tabs({ description: 'Items issued to departments or staff against approved requisitions.', tabs: [{ id: 'list', label: 'Issues', screen: allocations }, { id: 'req', label: 'Requisitions', screen: requisitions }, { id: 'new', label: 'Issue item', screen: issueItem }] }),
};
