import { c, custom, f, form, k, list, report, tabs } from '@/features/engine/dsl';
import { CirculationDesk } from './circulation-desk';
import { BOOKS, TODAY, addDays, daysBetween, tx } from './data';
import { fmtMoney } from '@/lib/mock/gen';

const MATERIALS = ['Book', 'Reference', 'Journal', 'Periodical', 'Thesis', 'CD or DVD'] as const;
const SUBJECTS = ['Computer Science', 'Mechanical', 'Electronics', 'Civil', 'Management', 'Mathematics', 'Sciences', 'General'] as const;
const LANGS = ['English', 'Hindi', 'Gujarati'] as const;

/** Row generator shared by the catalogue columns: pick one title and keep author/subject consistent. */
type BookRow = (typeof BOOKS)[number];
const book = (row: Record<string, unknown>, r: { pick: <T>(a: readonly T[]) => T }) => (row._b ??= r.pick(BOOKS)) as BookRow;
const bk = (row: Record<string, unknown>) => row._b as BookRow | undefined;
const isbn = (r: { int: (a: number, b: number) => number }) => `978-${r.int(80, 93)}-${r.int(100, 999)}-${r.int(1000, 9999)}-${r.int(0, 9)}`;

const catalogue = list({
  title: 'Catalogue',
  description: 'Books, journals and reference material with accession numbers and shelf locations.',
  kpis: [k.sum('Titles', 'copies', 'Copies in sample'), k.countWhere('On the shelf', 'status', 'Active'), k.countWhere('Issued out', 'status', 'Issued out'), k.countWhere('Lost', 'status', 'Lost')],
  segments: { key: 'status', values: ['Active', 'Issued out', 'Lost', 'Retired'] },
  cols: [
    c.id('acc', 'Accession no', 'ACC-', { gen: (r, i) => `ACC-${10200 + i * 7 + r.int(0, 5)}` }),
    tx('title', 'Title', (r, _i, row) => book(row, r)[0]),
    tx('author', 'Author', (r, _i, row) => book(row, r)[1]),
    tx('isbn', 'ISBN', (r) => isbn(r)),
    c.pick('subject', 'Subject', SUBJECTS, { gen: (_r, _i, row) => (bk(row)?.[2] ?? 'General') }),
    c.pick('material', 'Material type', MATERIALS, { gen: (r) => r.weighted(MATERIALS, [10, 2, 2, 2, 1, 1]) }),
    tx('publisher', 'Publisher', (_r, _i, row) => (bk(row)?.[3] ?? 'Pearson')),
    c.num('year', 'Year', [2008, 2025], { gen: (r) => r.int(2008, 2025) }),
    tx('shelf', 'Shelf', (r) => `${r.pick(['CS', 'ME', 'EC', 'CV', 'MG', 'MA'])}-${r.pick(['A', 'B', 'C', 'D'])}${r.int(1, 6)}`),
    c.num('copies', 'Copies', [1, 6]),
    c.money('price', 'Price', [250, 1800]),
    c.status('status', 'Status', ['Active', 'Issued out', 'Lost', 'Retired'], [8, 5, 1, 1]),
  ],
  rowActions: [{ label: 'View copies', message: 'Copies and barcodes' }, { label: 'Print barcode', icon: 'Barcode', message: 'Barcode label queued' }, { label: 'Edit book' }],
  bulkActions: [{ label: 'Print barcodes', message: 'Barcode labels queued' }, { label: 'Retire selected', destructive: true }],
  searchPlaceholder: 'Search title, author, ISBN or accession no',
  exportName: 'library-catalogue',
});

const addBook = form({
  title: 'Add book',
  successMessage: 'Book added to catalogue',
  submitLabel: 'Add book',
  sections: [
    { title: 'Bibliographic details', columns: 2, fields: [
      f.text('title', 'Title', { required: true }), f.text('sub_title', 'Sub title'),
      f.text('author_name', 'Author', { required: true, helper: 'Separate several authors with a comma' }), f.text('publisher_name', 'Publisher', { required: true }),
      f.text('publish_place', 'Place of publication'), f.number('publish_year', 'Year of publication', { min: 1900, max: 2026 }),
      f.text('isbn_issn', 'ISBN or ISSN', { placeholder: '978-81-203-4007-7' }), f.text('edition', 'Edition'),
      f.number('pages', 'Pages', { min: 1 }), f.select('language', 'Language', LANGS, { default: 'English' }),
    ] },
    { title: 'Classification and stock', columns: 2, fields: [
      f.select('material_resource_type', 'Material type', MATERIALS, { required: true, default: 'Book' }), f.select('subject', 'Subject', SUBJECTS, { required: true }),
      f.text('classification', 'Classification scheme', { placeholder: 'DDC 23' }), f.text('call_number', 'Call number', { placeholder: '005.1 COR' }),
      f.number('no_of_items', 'Number of copies', { required: true, min: 1, default: '1', helper: 'One accession number is generated per copy' }), f.money('price', 'Price per copy'),
      f.select('source', 'Source', ['Purchase', 'Donation', 'Gift', 'Exchange']), f.text('tags', 'Tags', { placeholder: 'algorithms, data structures' }),
      f.textarea('notes', 'Notes'),
      f.file('image', 'Cover image', { accept: 'image/png, image/jpeg', maxSizeMB: 2, multiple: false }),
    ] },
  ],
});

const members = list({
  title: 'Members',
  description: 'Library cards for students, faculty and staff with borrowing limits.',
  kpis: [k.count('Members'), k.countWhere('Active', 'status', 'Active'), k.countWhere('Blocked', 'status', 'Blocked'), k.sumExact('Fines due', 'fine')],
  segments: { key: 'type', values: ['Student', 'Faculty', 'Staff'] },
  cols: [
    c.id('card', 'Card no', 'LM-'),
    c.person('member', 'Member'),
    c.pick('type', 'Member type', ['Student', 'Faculty', 'Staff'], { gen: (r) => r.weighted(['Student', 'Faculty', 'Staff'], [8, 2, 1]) }),
    c.pick('dept', 'Department', ['Computer Science', 'Mechanical', 'Electronics', 'Civil', 'Management']),
    c.num('issued', 'Books held', [0, 4]),
    c.num('limit', 'Limit', [4, 10], { gen: (_r, _i, row) => (row.type === 'Student' ? 4 : 10) }),
    c.money('fine', 'Fine due', [0, 300], { gen: (r) => (r.chance(0.25) ? r.int(10, 300) : 0) }),
    c.date('valid', 'Valid till', ['2026-09-30', '2027-06-30']),
    c.status('status', 'Status', ['Active', 'Blocked', 'Expired'], [9, 1, 1]),
  ],
  actions: [{ label: 'Add member', icon: 'UserPlus', variant: 'primary', message: 'Add library member' }],
  rowActions: [{ label: 'View history' }, { label: 'Renew card', message: 'Membership renewed (sample)' }, { label: 'Block member', destructive: true }],
  exportName: 'library-members',
});

const fines = list({
  title: 'Fines',
  description: `Overdue fines are charged at ${fmtMoney(2)} per day after the due date.`,
  kpis: [k.sumExact('Pending fines', 'amount'), k.countWhere('Pending', 'status', 'Pending'), k.countWhere('Paid', 'status', 'Paid'), k.countWhere('Waived', 'status', 'Cancelled')],
  segments: { key: 'status', values: ['Pending', 'Paid', 'Cancelled'] },
  cols: [
    c.id('no', 'Fine no', 'FN-'),
    c.person('member', 'Member'),
    tx('title', 'Book', (r, _i, row) => book(row, r)[0]),
    c.id('acc', 'Accession no', 'ACC-'),
    c.date('due', 'Due date', ['2026-05-20', '2026-08-05']),
    c.num('days', 'Days late', [1, 60], { gen: (_r, _i, row) => Math.max(1, daysBetween(String(row.due), TODAY)) }),
    c.money('amount', 'Fine', [2, 120], { gen: (_r, _i, row) => Number(row.days) * 2 }),
    c.status('status', 'Status', ['Pending', 'Paid', 'Cancelled'], [5, 6, 1]),
    c.date('paidOn', 'Collected on', [addDays(TODAY, -40), TODAY], { gen: (r, _i, row) => (row.status === 'Paid' ? addDays(TODAY, -r.int(0, 30)) : '') }),
  ],
  actions: [{ label: 'Collect fine', icon: 'IndianRupee', variant: 'primary', message: 'Collect fine' }],
  rowActions: [{ label: 'Collect fine', message: 'Fine collected (sample)' }, { label: 'Waive fine', message: 'Fine waived (sample)' }, { label: 'Print receipt', icon: 'Printer' }],
  exportName: 'library-fines',
});

const verification = list({
  title: 'Stock verification',
  description: 'Shelf audit by barcode scan. Books not scanned in the audit window stay Pending.',
  kpis: [k.count('Books in audit'), k.countWhere('Verified', 'status', 'Verified'), k.countWhere('Pending', 'status', 'Pending'), k.countWhere('Missing', 'status', 'Lost')],
  segments: { key: 'status', values: ['Verified', 'Pending', 'Lost'] },
  cols: [
    c.id('acc', 'Accession no', 'ACC-'),
    tx('title', 'Title', (r, _i, row) => book(row, r)[0]),
    tx('shelf', 'Shelf', (r) => `${r.pick(['CS', 'ME', 'EC', 'CV', 'MG'])}-${r.pick(['A', 'B', 'C'])}${r.int(1, 6)}`),
    c.status('status', 'Status', ['Verified', 'Pending', 'Lost'], [12, 5, 1]),
    c.date('scanned', 'Scanned on', ['2026-08-03', TODAY]),
    c.faculty('by', 'Scanned by'),
    tx('remark', 'Remark', (r, _i, row) => (row.status === 'Lost' ? r.pick(['Not on shelf', 'Reported by member', 'Possibly misplaced']) : row.status === 'Pending' ? '' : 'Condition good')),
  ],
  actions: [{ label: 'Start scan session', icon: 'ScanLine', variant: 'primary', message: 'Scan session started (sample)' }],
  rowActions: [{ label: 'Add remark' }, { label: 'Mark verified', message: 'Marked verified (sample)' }, { label: 'Mark lost', destructive: true }],
  exportName: 'stock-verification',
});

const libReport = report({
  title: 'Library reports',
  description: 'Issue and due register, member-wise circulation and fine collection.',
  filters: [
    { name: 'type', label: 'Member type', kind: 'select', options: ['Student', 'Faculty', 'Staff'] },
    { name: 'status', label: 'Status', kind: 'select', options: ['Issued out', 'Returned', 'Overdue'] },
    { name: 'range', label: 'Issue date', kind: 'daterange' },
  ],
  kpis: [k.count('Transactions'), k.countWhere('Overdue', 'status', 'Overdue'), k.countWhere('Returned', 'status', 'Returned'), k.sumExact('Fine', 'fine')],
  chart: { kind: 'donut', title: 'Transactions by status', groupBy: 'status' },
  cols: [
    c.id('acc', 'Accession no', 'ACC-'),
    tx('title', 'Title', (r, _i, row) => book(row, r)[0]),
    c.person('member', 'Member'),
    c.pick('type', 'Member type', ['Student', 'Faculty', 'Staff'], { gen: (r) => r.weighted(['Student', 'Faculty', 'Staff'], [8, 2, 1]) }),
    c.date('issued', 'Issued on', ['2026-06-15', '2026-08-10']),
    c.date('due', 'Due date', ['2026-06-29', '2026-09-10'], { gen: (_r, _i, row) => addDays(String(row.issued), row.type === 'Faculty' ? 30 : 14) }),
    c.status('status', 'Status', ['Issued out', 'Returned', 'Overdue'], [3, 6, 2], { gen: (r, _i, row) => (r.chance(0.55) ? 'Returned' : String(row.due) < TODAY ? 'Overdue' : 'Issued out') }),
    c.money('fine', 'Fine', [0, 120], { gen: (_r, _i, row) => (row.status === 'Overdue' ? daysBetween(String(row.due), TODAY) * 2 : 0) }),
  ],
  exportName: 'library-issue-register',
});

export const library = {
  catalogue: tabs({ description: 'Books, journals and reference material with accession numbers and shelf locations.', tabs: [{ id: 'books', label: 'Books', screen: catalogue }, { id: 'add', label: 'Add book', screen: addBook }] }),
  circulation: custom(CirculationDesk),
  members: members,
  fines: fines,
  verification: verification,
  reports: libReport,
};
