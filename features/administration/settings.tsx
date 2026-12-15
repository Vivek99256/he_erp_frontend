import { c, f, form, k, list, tabs } from '@/features/engine/dsl';
import { fmtMoney } from '@/lib/mock/gen';
import { TODAY } from '@/features/campus/data';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const institute = form({
  title: 'Institute profile',
  description: 'Shown on receipts, hall tickets, marksheets and the login page.',
  successMessage: 'Institute profile saved',
  submitLabel: 'Save profile',
  sections: [
    { title: 'Identity', columns: 2, fields: [
      f.text('SchoolName', 'Institute name', { required: true, default: 'EduVanta Institute of Technology' }), f.text('ShortCode', 'Institute code', { required: true, default: 'EIT', pattern: { re: '^[A-Z0-9]{2,8}$', message: 'Use 2 to 8 capital letters or digits' }, helper: 'Prefix for enrolment and receipt numbers' }),
      f.select('institute_type', 'Institute type', ['Engineering college', 'Management institute', 'Arts and science college', 'University department', 'School'], { required: true, default: 'Engineering college' }), f.number('sort_order', 'Sort order in the group', { min: 0 }),
      f.file('Logo', 'Logo', { accept: 'image/png, image/jpeg, image/svg+xml', maxSizeMB: 1, multiple: false, helper: 'Square PNG or SVG, at least 256 by 256 pixels' }),
    ] },
    { title: 'Affiliation', columns: 2, fields: [
      f.select('board', 'Board or university', ['Gujarat Technological University', 'Gujarat University', 'Savitribai Phule Pune University', 'AICTE (autonomous)', 'CBSE', 'State board'], { required: true, default: 'Gujarat Technological University' }), f.text('affiliation_no', 'Affiliation number', { default: 'GTU/AFF/2026/0412' }),
      f.date('affiliation_valid', 'Affiliation valid until'), f.text('aishe', 'AISHE code', { placeholder: 'C-12345' }),
    ] },
    { title: 'Academic calendar', columns: 2, fields: [
      f.select('year_start', 'Academic year starts in', MONTHS, { required: true, default: 'June', helper: 'Drives the 2026-27 label and term dates' }), f.select('terms', 'Terms per year', ['2 semesters', '3 trimesters', '4 quarters'], { default: '2 semesters' }),
    ] },
    { title: 'Contact and receipts', columns: 2, fields: [
      f.text('ContactPerson', 'Contact person', { required: true }), f.phone('Mobile', 'Mobile', { required: true }),
      f.email('Email', 'Office email', { required: true }), f.email('FeeEmail', 'Fee office email'),
      f.text('ReceiptHeader', 'Receipt header', { default: 'EduVanta Institute of Technology' }), f.text('ReceiptContact', 'Receipt contact line', { placeholder: '079 1234 5678, fees@eduvanta.edu' }),
      f.textarea('ReceiptAddress', 'Address on receipts', { default: 'Campus Road, Near Vastrapur Lake, Ahmedabad, Gujarat 380015' }), f.money('cheque_return_charges', 'Cheque return charge', { default: '500', helper: `Charged to the payer when a cheque bounces, for example ${fmtMoney(500)}` }),
    ] },
  ],
});

const years = list({
  title: 'Academic years',
  description: 'Open years accept data entry. Closed years are read-only.',
  kpis: [k.count('Years'), k.countWhere('Open', 'status', 'Open'), k.countWhere('Closed', 'status', 'Closed'), k.text('Current year', '2026-27')],
  rows: [
    { id: 'ay-2627', year: '2026-27', start: '2026-06-01', end: '2027-05-31', terms: 2, students: 4820, current: true, status: 'Open' },
    { id: 'ay-2526', year: '2025-26', start: '2025-06-01', end: '2026-05-31', terms: 2, students: 4612, current: false, status: 'Closed' },
    { id: 'ay-2425', year: '2024-25', start: '2024-06-01', end: '2025-05-31', terms: 2, students: 4390, current: false, status: 'Closed' },
    { id: 'ay-2324', year: '2023-24', start: '2023-06-01', end: '2024-05-31', terms: 2, students: 4108, current: false, status: 'Closed' },
  ],
  cols: [c.text('year', 'Academic year'), c.date('start', 'Starts'), c.date('end', 'Ends'), c.num('terms', 'Terms'), c.num('students', 'Students'), c.bool('current', 'Current year'), c.status('status', 'Status', ['Open', 'Closed'])],
  selectable: false, searchPlaceholder: 'Search academic year',
  actions: [{ label: 'Add academic year', icon: 'Plus', variant: 'primary', message: 'Add academic year' }],
  rowActions: [{ label: 'Make current year', message: 'Current year changed (sample)' }, { label: 'Close year', destructive: true, message: 'Year closed, entries are now read-only (sample)' }, { label: 'Reopen year', message: 'Year reopened (sample)' }],
});
const terms = list({
  title: 'Terms',
  banner: { variant: 'warning', title: 'Closing a term', text: 'Closing locks attendance, marks and fee entries for that term. Reopening needs the Super Admin role.' },
  rows: [
    { id: 't1', year: '2026-27', term: 'Odd semester', start: '2026-06-01', end: '2026-11-30', status: 'Open', locked: false },
    { id: 't2', year: '2026-27', term: 'Even semester', start: '2026-12-01', end: '2027-05-31', status: 'Scheduled', locked: false },
    { id: 't3', year: '2025-26', term: 'Odd semester', start: '2025-06-01', end: '2025-11-30', status: 'Closed', locked: true },
    { id: 't4', year: '2025-26', term: 'Even semester', start: '2025-12-01', end: '2026-05-31', status: 'Closed', locked: true },
    { id: 't5', year: '2024-25', term: 'Odd semester', start: '2024-06-01', end: '2024-11-30', status: 'Closed', locked: true },
    { id: 't6', year: '2024-25', term: 'Even semester', start: '2024-12-01', end: '2025-05-31', status: 'Closed', locked: true },
  ],
  cols: [c.text('year', 'Academic year', undefined, { filter: true }), c.text('term', 'Term'), c.date('start', 'Starts'), c.date('end', 'Ends'), c.bool('locked', 'Entries locked'), c.status('status', 'Status', ['Open', 'Scheduled', 'Closed'])],
  selectable: false,
  rowActions: [{ label: 'Close term', destructive: true, message: `Term closed. The branch is greyed out in the switcher once all terms are closed (sample, ${TODAY})` }, { label: 'Reopen term', message: 'Term reopened (sample)' }, { label: 'Edit dates' }],
});

const FIELD_TABLES = ['Student', 'Faculty', 'Admission', 'Visitor'] as const;
const fields = list({
  title: 'Custom fields',
  description: 'Extra fields added to forms without code (legacy: tblcustomfields). They appear on the add and edit screens of the chosen module.',
  kpis: [k.count('Fields'), k.countWhere('Required', 'required', 'true'), k.countWhere('Shared by all institutes', 'common', 'true'), k.countWhere('File fields', 'type', 'File')],
  segments: { key: 'table', values: FIELD_TABLES },
  cols: [
    c.text('label', 'Field label', ['Blood group', 'Aadhaar number', 'Caste certificate', 'Hobbies', 'Previous institute', 'Emergency contact', 'Scholarship ID', 'PAN number', 'Vehicle number', 'Passport no']),
    c.pick('table', 'Module', FIELD_TABLES), c.pick('type', 'Type', ['Text', 'Number', 'Date', 'Dropdown', 'Checkbox', 'File']),
    c.bool('required', 'Required'), c.bool('common', 'Shared by all institutes'),
    c.num('max', 'Max file size (MB)', [1, 5], { gen: (r, _i, row) => (row.type === 'File' ? r.int(1, 5) : 0) }),
    c.num('sort', 'Sort order', [1, 20]), c.status('status', 'Status', ['Active', 'Inactive'], [9, 1]),
  ],
  count: 14,
  rowActions: [{ label: 'Edit field' }, { label: 'Deactivate', message: 'Field deactivated (sample)' }, { label: 'Delete', destructive: true }],
  exportName: 'custom-fields',
});
const addField = form({
  title: 'Add custom field',
  successMessage: 'Field added',
  sections: [{ title: 'Field', columns: 2, fields: [f.select('table_name', 'Module', FIELD_TABLES, { required: true }), f.text('field_label', 'Field label', { required: true }), f.text('field_name', 'Field key', { required: true, helper: 'Lowercase with underscores', pattern: { re: '^[a-z][a-z0-9_]*$', message: 'Use lowercase letters, digits and underscores' } }), f.select('field_type', 'Type', ['Text', 'Number', 'Date', 'Dropdown', 'Checkbox', 'File'], { required: true }), f.text('f_value', 'Dropdown options', { helper: 'Comma separated, for dropdown only' }), f.number('file_size_max', 'Max file size (MB)', { min: 1, max: 10 }), f.text('field_message', 'Help text'), f.number('field_sort_order', 'Sort order'), f.switch('required', 'Required'), f.switch('common_to_all', 'Share with all institutes')] }],
});

const CAT: [string, string, number][] = [
  ['Subject', 'Library', 42], ['Language', 'Library', 6], ['Material type', 'Library', 6], ['Publisher', 'Library', 118], ['Author', 'Library', 640], ['Publishing place', 'Library', 37],
  ['Item category', 'Inventory', 7], ['Item sub category', 'Inventory', 26], ['Tax master', 'Inventory', 4],
  ['Hostel type', 'Hostel', 3], ['Room type', 'Hostel', 4], ['Admission category', 'Hostel', 5],
  ['Place master', 'Inward and outward', 22], ['Physical file location', 'Inward and outward', 14], ['Discipline type', 'Front desk', 8],
];
const categories = list({
  title: 'Module categories',
  description: 'Lookup lists that feed dropdowns across campus and front desk modules.',
  kpis: [k.count('Lists'), k.sum('Entries', 'entries'), k.countWhere('Inactive', 'status', 'Inactive'), k.text('Modules', '5')],
  segments: { key: 'module', values: ['Library', 'Inventory', 'Hostel', 'Inward and outward', 'Front desk'] },
  rows: CAT.map(([name, module, entries], i) => ({ id: `cat-${i}`, name, module, entries, sort: i + 1, status: i === 5 ? 'Inactive' : 'Active' })),
  cols: [c.text('name', 'List'), c.text('module', 'Module', undefined, { filter: true }), c.num('entries', 'Entries'), c.num('sort', 'Sort order'), c.status('status', 'Status', ['Active', 'Inactive'])],
  rowActions: [{ label: 'Manage entries' }, { label: 'Add entry' }, { label: 'Deactivate', message: 'List deactivated (sample)' }],
  exportName: 'module-categories',
});

export const settings = {
  institute,
  years: tabs({ description: 'Open years and terms accept data entry. Closed ones are read-only.', banner: { variant: 'info', title: 'Closed terms and the institute switcher', text: 'When the current term of a branch is closed, that branch is greyed out in the institute switcher and its data becomes read-only until a term is opened again.' }, tabs: [{ id: 'years', label: 'Academic years', screen: years }, { id: 'terms', label: 'Terms', screen: terms }] }),
  fields: tabs({ description: 'Extra fields added to forms without code. They appear on the add and edit screens of the chosen module.', tabs: [{ id: 'list', label: 'Fields', screen: fields }, { id: 'add', label: 'Add field', screen: addField }] }),
  categories,
};
