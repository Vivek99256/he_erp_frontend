import { c, f, form, k, list, report, tabs } from '@/features/engine/dsl';
import { TODAY, addDays, hhmm, tx } from './data';

const TYPES = ['Parent', 'Vendor', 'Guest', 'Official', 'Alumni', 'Interviewee'] as const;
const PURPOSES = ['Meet principal', 'Fee enquiry', 'Admission enquiry', 'Vendor meeting', 'Parent-teacher meeting', 'Document collection', 'Interview', 'Delivery'] as const;

const log = list({
  title: 'Visitor log',
  description: 'Gate log with in and out times. Visitors still inside show as Ongoing.',
  kpis: [k.count('Visitors'), k.countWhere('Inside now', 'status', 'Ongoing'), k.countWhere('Completed', 'status', 'Completed'), k.countWhere('Pre-registered', 'appointment', 'Pre-registered')],
  segments: { key: 'status', values: ['Ongoing', 'Completed'] },
  cols: [
    c.id('no', 'Entry no', 'VIS-'),
    c.person('visitor', 'Visitor', 'phone'),
    c.pick('type', 'Visitor type', TYPES, { gen: (r) => r.weighted(TYPES, [5, 4, 3, 2, 1, 2]) }),
    c.faculty('meet', 'To meet'),
    c.pick('purpose', 'Purpose', PURPOSES),
    c.pick('appointment', 'Appointment', ['Pre-registered', 'Walk-in'], { gen: (r) => r.weighted(['Pre-registered', 'Walk-in'], [2, 3]) }),
    c.date('date', 'Date', [addDays(TODAY, -6), TODAY]),
    tx('in', 'In time', (r) => hhmm(r, 9, 16)), tx('out', 'Out time', (r, _i, row) => (row.status === 'Ongoing' ? '' : hhmm(r, 16, 18))),
    c.status('status', 'Status', ['Ongoing', 'Completed'], [1, 7]),
  ],
  actions: [{ label: 'Check in visitor', icon: 'LogIn', variant: 'primary', message: 'Visitor checked in (sample)' }],
  rowActions: [{ label: 'Check out', icon: 'LogOut', message: 'Out time recorded (sample)' }, { label: 'Print pass', icon: 'Printer' }, { label: 'View details' }],
  exportName: 'visitor-log',
});

const preregister = form({
  title: 'Pre-register visitor',
  successMessage: 'Visitor pre-registered, pass will be ready at the gate',
  submitLabel: 'Pre-register',
  sections: [
    { title: 'Visitor', columns: 2, fields: [f.text('name', 'Visitor name', { required: true }), f.phone('contact', 'Mobile', { required: true }), f.email('email', 'Email'), f.select('visitor_type', 'Visitor type', TYPES, { required: true }), f.text('coming_from', 'Coming from', { placeholder: 'Organisation or city' }), f.text('relation', 'Relation with student', { helper: 'Only for parents and guardians' })] },
    { title: 'Appointment', columns: 2, fields: [f.text('to_meet', 'Person to meet', { required: true, helper: 'Search faculty or staff' }), f.select('purpose', 'Purpose', PURPOSES, { required: true }), f.date('meet_date', 'Meeting date', { required: true }), f.time('in_time', 'Expected arrival', { required: true }), f.switch('visitor_idcard', 'Issue ID card at the gate'), f.textarea('notes', 'Notes for security')] },
  ],
});

const passes = list({
  title: 'Visitor passes',
  description: 'Gate passes issued to visitors. Expired passes cannot be used to enter.',
  kpis: [k.count('Passes'), k.countWhere('Issued today', 'issuedOn', TODAY), k.countWhere('Expired', 'status', 'Expired'), k.countWhere('Cancelled', 'status', 'Cancelled')],
  segments: { key: 'status', values: ['Issued', 'Expired', 'Cancelled'] },
  cols: [
    c.id('pass', 'Pass no', 'GP-'), c.person('visitor', 'Visitor', 'phone'),
    c.pick('type', 'Visitor type', TYPES), c.faculty('meet', 'To meet'),
    c.date('issuedOn', 'Issued on', [addDays(TODAY, -5), TODAY]),
    tx('validTo', 'Valid until', (r) => hhmm(r, 14, 19)),
    c.pick('card', 'Photo and ID', ['Captured', 'Not captured']),
    c.status('status', 'Status', ['Issued', 'Expired', 'Cancelled'], [3, 6, 1]),
  ],
  rowActions: [{ label: 'Print pass', icon: 'Printer', message: 'Pass sent to printer (sample)' }, { label: 'Cancel pass', destructive: true }],
  exportName: 'visitor-passes',
});

const inwardCols = (kind: 'Inward' | 'Outward') => [
  c.id('no', `${kind} no`, kind === 'Inward' ? 'IN-' : 'OUT-'),
  c.date('date', `${kind} date`, ['2026-04-01', TODAY]),
  tx('title', 'Subject', (r) => r.pick(kind === 'Inward' ? ['University circular on exam schedule', 'AICTE approval letter', 'Fee demand notice from vendor', 'RTI application', 'Affiliation inspection notice', 'Scholarship sanction order', 'Audit query from AG office'] : ['Reply to university circular', 'Affiliation renewal application', 'Fee refund cheque to parent', 'Bonafide letters batch', 'NAAC data submission', 'Purchase order dispatch', 'Convocation invitations'])),
  c.pick('place', kind === 'Inward' ? 'Received from' : 'Sent to', ['University office', 'AICTE regional office', 'Education department', 'Vendor', 'Parent or student', 'Bank', 'Accounts office']),
  c.pick('mode', 'Mode', ['Post', 'Courier', 'By hand', 'Email']),
  tx('location', 'File location', (r) => `Room ${r.int(1, 6)} - Cabinet ${r.pick(['A', 'B', 'C'])} - Shelf ${r.int(1, 5)}`),
  c.pick('year', 'Academic year', ['2026-27', '2025-26']),
  c.bool('attachment', 'Attachment'),
  c.status('status', 'Status', ['Open', 'Closed'], [2, 5]),
];
const inwardForm = (kind: 'Inward' | 'Outward') => form({
  title: `Add ${kind.toLowerCase()} entry`,
  successMessage: `${kind} entry saved`,
  sections: [{ title: `${kind} details`, columns: 2, fields: [
    f.text(kind === 'Inward' ? 'inward_number' : 'outward_number', `${kind} number`, { helper: 'Leave empty to auto-generate' }), f.date(kind === 'Inward' ? 'inward_date' : 'outward_date', `${kind} date`, { required: true }),
    f.text('title', 'Subject', { required: true }), f.select('place_id', kind === 'Inward' ? 'Received from' : 'Sent to', ['University office', 'AICTE regional office', 'Education department', 'Vendor', 'Parent or student', 'Bank', 'Accounts office'], { required: true }),
    f.select('file_location_id', 'Physical file location', ['Room 1 - Cabinet A', 'Room 2 - Cabinet B', 'Room 3 - Cabinet C']), f.select('acedemic_year', 'Academic year', ['2026-27', '2025-26'], { default: '2026-27' }),
    f.textarea('description', 'Description'), f.file('attachment', 'Attachment', { accept: 'application/pdf, image/png, image/jpeg', maxSizeMB: 10 }),
  ] }],
});
const register = (kind: 'Inward' | 'Outward') => list({
  title: `${kind} register`,
  kpis: [k.count('Entries'), k.countWhere('Open', 'status', 'Open'), k.countWhere('Closed', 'status', 'Closed'), k.countWhere('With attachment', 'attachment', 'true')],
  segments: { key: 'status', values: ['Open', 'Closed'] },
  cols: inwardCols(kind),
  rowActions: [{ label: 'View entry' }, { label: 'Edit entry' }, { label: 'Close entry', message: 'Entry closed (sample)' }],
  exportName: `${kind.toLowerCase()}-register`,
});

const dispatch = report({
  title: 'Dispatch reports',
  description: 'Combined inward and outward register by date range, place and file location.',
  filters: [{ name: 'kind', label: 'Register', kind: 'select', options: ['Inward', 'Outward'] }, { name: 'place', label: 'Place', kind: 'select', options: ['University office', 'AICTE regional office', 'Education department', 'Vendor', 'Parent or student', 'Bank', 'Accounts office'] }, { name: 'range', label: 'Date', kind: 'daterange' }],
  kpis: [k.count('Entries'), k.countWhere('Inward', 'kind', 'Inward'), k.countWhere('Outward', 'kind', 'Outward'), k.countWhere('Open', 'status', 'Open')],
  chart: { kind: 'stacked', title: 'Entries by month', groupBy: 'date', splitBy: 'kind' },
  cols: [
    c.id('no', 'Entry no', '', { gen: (r, i, row) => `${row.kind === 'Inward' ? 'IN' : 'OUT'}-${2600 + i}` }),
    c.pick('kind', 'Register', ['Inward', 'Outward']),
    c.date('date', 'Date', ['2026-04-01', TODAY]),
    tx('title', 'Subject', (r) => r.pick(['University circular', 'AICTE letter', 'Fee refund cheque', 'Bonafide letters', 'Purchase order', 'Audit reply', 'Affiliation application'])),
    c.pick('place', 'Place', ['University office', 'AICTE regional office', 'Education department', 'Vendor', 'Parent or student', 'Bank', 'Accounts office']),
    tx('location', 'File location', (r) => `Room ${r.int(1, 6)} - Cabinet ${r.pick(['A', 'B', 'C'])}`),
    c.status('status', 'Status', ['Open', 'Closed'], [2, 5]),
  ],
  exportName: 'dispatch-report',
});

export const visitors = {
  log, preregister, passes,
  inward: tabs({ description: 'Letters and parcels received, with physical file location.', tabs: [{ id: 'list', label: 'Register', screen: register('Inward') }, { id: 'add', label: 'Add entry', screen: inwardForm('Inward') }] }),
  outward: tabs({ description: 'Letters and parcels dispatched, with physical file location.', tabs: [{ id: 'list', label: 'Register', screen: register('Outward') }, { id: 'add', label: 'Add entry', screen: inwardForm('Outward') }] }),
  dispatch,
};
