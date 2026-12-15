import { c, cards, f, form, k, list, tabs } from '@/features/engine/dsl';
import { TODAY, addDays, hhmm, tx } from '@/features/campus/data';
import { fmtMoney } from '@/lib/mock/gen';

const CLASSES = ['B.Tech CSE - Sem 3 - A', 'B.Tech CSE - Sem 5 - B', 'B.Tech ME - Sem 1 - A', 'B.Tech EC - Sem 7 - A', 'MBA - Sem 2 - A', 'B.Sc - Sem 4 - A'] as const;
const STANDARDS = ['B.Tech', 'MBA', 'B.Sc', 'M.Tech'] as const;
const DIVS = ['A', 'B', 'C'] as const;

const circularList = list({
  title: 'Circulars',
  description: 'Official circulars to students and parents, with attachment and read count.',
  kpis: [k.count('Circulars'), k.countWhere('Published', 'status', 'Published'), k.countWhere('Draft', 'status', 'Draft'), k.sum('Total reads', 'reads')],
  segments: { key: 'status', values: ['Published', 'Draft', 'Expired'] },
  cols: [
    c.id('no', 'Circular no', 'CIR-'),
    tx('title', 'Title', (r) => r.pick(['Revised academic calendar', 'Fee payment deadline', 'Uniform and ID card policy', 'Anti-ragging committee notice', 'Mid-term exam guidelines', 'Library membership renewal', 'Cultural fest registrations', 'Hostel rules reminder'])),
    c.pick('to', 'Sent to', [...CLASSES, 'All classes']),
    c.date('date', 'Date', ['2026-06-01', TODAY]),
    c.faculty('by', 'Issued by'),
    c.bool('attachment', 'Attachment'),
    c.num('reads', 'Read by', [20, 900]),
    c.status('status', 'Status', ['Published', 'Draft', 'Expired'], [8, 1, 3]),
  ],
  rowActions: [{ label: 'View circular' }, { label: 'Edit circular' }, { label: 'Print', icon: 'Printer' }, { label: 'Withdraw', destructive: true }],
  exportName: 'circulars',
});
const newCircular = form({
  title: 'New circular',
  successMessage: 'Circular published',
  submitLabel: 'Publish',
  sections: [{ title: 'Circular', columns: 2, fields: [f.text('title', 'Title', { required: true, span: 'full' }), f.select('standard', 'Program', STANDARDS), f.select('division', 'Division', DIVS), f.date('date', 'Circular date', { required: true }), f.date('expiry', 'Valid until'), f.textarea('body', 'Text', { required: true }), f.file('attachment', 'Attachment', { accept: 'application/pdf', maxSizeMB: 5, multiple: false }), f.switch('notify', 'Notify parents by SMS')] }],
});

const disciplineList = list({
  title: 'Discipline',
  description: 'Discipline entries per student with action taken and follow-up.',
  kpis: [k.count('Entries'), k.countWhere('Open', 'status', 'Open'), k.countWhere('Under review', 'status', 'Under review'), k.countWhere('Resolved', 'status', 'Resolved')],
  segments: { key: 'status', values: ['Open', 'Under review', 'Resolved'] },
  cols: [
    c.id('no', 'Entry no', 'DSC-'), c.person('student', 'Student'),
    c.pick('cls', 'Class', CLASSES),
    c.pick('type', 'Type', ['Late coming', 'Uniform violation', 'Misbehaviour', 'Bunking class', 'Damage to property', 'Mobile phone use']),
    c.pick('severity', 'Severity', ['Minor', 'Moderate', 'Serious'], { gen: (r) => r.weighted(['Minor', 'Moderate', 'Serious'], [6, 3, 1]) }),
    c.date('date', 'Date', ['2026-06-15', TODAY]),
    c.faculty('by', 'Reported by'),
    c.pick('action', 'Action taken', ['Verbal warning', 'Parent called', 'Written warning', 'Fine', 'Counselling', 'Suspension']),
    c.status('status', 'Status', ['Open', 'Under review', 'Resolved'], [3, 2, 7]),
  ],
  rowActions: [{ label: 'View entry' }, { label: 'Update action', message: 'Action updated (sample)' }, { label: 'Notify parents', message: 'SMS queued for parent (sample)' }],
  exportName: 'discipline',
});
const newDiscipline = form({
  title: 'New discipline entry',
  successMessage: 'Discipline entry recorded',
  sections: [
    { title: 'Student', columns: 3, fields: [f.select('standard', 'Program', STANDARDS, { required: true }), f.select('division', 'Division', DIVS, { required: true }), f.text('student', 'Student', { required: true, helper: 'Search by name or enrolment' })] },
    { title: 'Incident', columns: 2, fields: [f.select('type', 'Type', ['Late coming', 'Uniform violation', 'Misbehaviour', 'Bunking class', 'Damage to property', 'Mobile phone use'], { required: true }), f.radio('severity', 'Severity', ['Minor', 'Moderate', 'Serious'], { default: 'Minor' }), f.date('date', 'Date', { required: true }), f.select('action', 'Action taken', ['Verbal warning', 'Parent called', 'Written warning', 'Fine', 'Counselling', 'Suspension']), f.textarea('details', 'Details'), f.switch('notify', 'Notify parents by SMS')] },
  ],
});

const leave = list({
  title: 'Student leave',
  description: 'Leave applications from parents or students with reply to the applicant.',
  kpis: [k.count('Applications'), k.countWhere('Pending', 'status', 'Pending'), k.countWhere('Approved', 'status', 'Approved'), k.countWhere('Rejected', 'status', 'Rejected')],
  segments: { key: 'status', values: ['Pending', 'Approved', 'Rejected'] },
  cols: [
    c.person('student', 'Student'), c.pick('cls', 'Class', CLASSES),
    c.date('from', 'From', ['2026-08-05', '2026-08-30']),
    c.num('days', 'Days', [1, 6]),
    c.pick('reason', 'Reason', ['Medical', 'Family function', 'Out of station', 'Competition', 'Bereavement', 'Personal']),
    c.pick('by', 'Applied by', ['Parent', 'Student'], { gen: (r) => r.weighted(['Parent', 'Student'], [3, 2]) }),
    c.date('applied', 'Applied on', [addDays(TODAY, -10), TODAY]),
    tx('reply', 'Reply', (r, _i, row) => (row.status === 'Pending' ? '' : row.status === 'Approved' ? 'Approved. Please submit notes after returning.' : r.pick(['Not approved during internal exams', 'Medical certificate required']))),
    c.status('status', 'Status', ['Pending', 'Approved', 'Rejected'], [4, 6, 1]),
  ],
  bulkActions: [{ label: 'Approve selected', message: 'Leave approved' }, { label: 'Reject selected', destructive: true, message: 'Leave rejected' }],
  rowActions: [{ label: 'Approve and reply', message: 'Leave approved, reply sent (sample)' }, { label: 'Reject', destructive: true, message: 'Leave rejected (sample)' }, { label: 'View application' }],
  exportName: 'student-leave',
});

const compose = form({
  title: 'Message to parents',
  successMessage: 'Message sent to parents',
  submitLabel: 'Send to parents',
  sections: [
    { title: 'Audience', columns: 3, fields: [f.select('standard', 'Program', STANDARDS, { required: true }), f.select('division', 'Division', DIVS), f.checkbox('all', 'All students', { placeholder: 'Send to every student of the selection' })] },
    { title: 'Message', columns: 1, fields: [f.textarea('smsText', 'Text', { required: true, helper: 'Up to 160 characters per SMS' }), f.switch('reply', 'Allow parents to reply from the app')] },
  ],
});
const history = list({
  title: 'Sent messages',
  cols: [
    c.id('no', 'Message no', 'PC-'), c.date('date', 'Sent on', ['2026-07-01', TODAY]), c.pick('cls', 'Class', CLASSES),
    tx('text', 'Message', (r) => r.pick(['Parent-teacher meeting on Saturday', 'Fee due date extended to 20 Aug', 'Tomorrow is a holiday', 'Please collect progress reports', 'Bring ID card for exams'])),
    c.num('recipients', 'Recipients', [20, 140]), c.num('replies', 'Replies', [0, 40]), c.faculty('by', 'Sent by'),
    c.status('status', 'Status', ['Delivered', 'Failed', 'Queued'], [12, 1, 1]),
  ],
  count: 16, selectable: false,
  rowActions: [{ label: 'View replies' }, { label: 'Resend', message: 'Message queued again (sample)' }],
});

const slots = list({
  title: 'PTM time slots',
  description: 'Meeting slots per class with booking progress.',
  kpis: [k.count('Slots'), k.sum('Capacity', 'capacity'), k.sum('Booked', 'booked'), k.countWhere('Open for booking', 'status', 'Open')],
  cols: [
    c.text('title', 'Meeting', ['Mid-term PTM', 'Result discussion', 'Orientation PTM', 'Hostel parents meet']),
    c.pick('cls', 'Class', CLASSES), c.date('date', 'Date', [addDays(TODAY, -20), addDays(TODAY, 30)]),
    tx('from', 'From', (r) => hhmm(r, 9, 11)), tx('to', 'To', (r) => hhmm(r, 12, 15)),
    c.num('capacity', 'Slots', [18, 40]), c.num('booked', 'Booked', [0, 40], { gen: (r, _i, row) => r.int(0, Number(row.capacity)) }),
    c.pct('fill', 'Booked', [0, 100], undefined, { gen: (_r, _i, row) => Math.round((Number(row.booked) / Number(row.capacity)) * 100) }),
    c.status('status', 'Status', ['Open', 'Completed', 'Closed'], undefined, { gen: (_r, _i, row) => (String(row.date) < TODAY ? 'Completed' : 'Open') }),
  ],
  count: 10,
  rowActions: [{ label: 'Edit slot' }, { label: 'Send reminder', message: 'Reminder sent to parents (sample)' }, { label: 'Close booking', destructive: true }],
  exportName: 'ptm-slots',
});
const newSlot = form({
  title: 'Create PTM slot',
  successMessage: 'PTM slot created',
  sections: [{ title: 'Slot', columns: 2, fields: [f.text('title', 'Title', { required: true }), f.date('ptm_date', 'Date', { required: true }), f.select('standard_id', 'Program', STANDARDS, { required: true }), f.select('division_id', 'Division', DIVS), f.time('from_time', 'From', { required: true }), f.time('to_time', 'To', { required: true }), f.number('duration', 'Minutes per parent', { default: '10', min: 5 })] }],
});
const ptmAttendance = list({
  title: 'PTM attendance',
  cols: [
    c.person('student', 'Student'), c.person('parent', 'Parent', 'phone'), c.pick('cls', 'Class', CLASSES), c.date('date', 'Meeting date', [addDays(TODAY, -40), addDays(TODAY, -2)]),
    tx('slot', 'Slot', (r) => hhmm(r, 9, 14)), c.faculty('teacher', 'Met with'),
    c.status('status', 'Status', ['Present', 'Absent'], [7, 3]),
  ],
  count: 20,
  segments: { key: 'status', values: ['Present', 'Absent'] },
  rowActions: [{ label: 'Add remark' }, { label: 'Notify parent', message: 'Parent notified (sample)' }],
});

const gallery = cards({
  columns: 3,
  kpis: [k.text('Albums', '24'), k.text('Photos', '1,486'), k.text('Videos', '37'), k.text('Storage used', '3.2 GB', 'Of 20 GB')],
  actions: [{ label: 'Create album', icon: 'FolderPlus', variant: 'primary', message: 'Create album' }],
  items: [
    { title: 'Independence Day celebration', subtitle: '12 Aug 2026', status: 'Published', meta: [['Photos', '86'], ['Videos', '3'], ['Visibility', 'Parents and students'], ['Added by', 'Prof. Rohan Joshi']], actionLabel: 'Open album' },
    { title: 'Annual sports day 2025-26', subtitle: '18 Feb 2026', status: 'Published', meta: [['Photos', '214'], ['Videos', '9'], ['Visibility', 'Everyone'], ['Added by', 'Ms. Pooja Das']], actionLabel: 'Open album' },
    { title: 'Orientation week', subtitle: '3 Aug 2026', status: 'Published', meta: [['Photos', '58'], ['Videos', '1'], ['Visibility', 'Parents and students'], ['Added by', 'Dr. Meera Iyer']], actionLabel: 'Open album' },
    { title: 'Technical fest Vihaan', subtitle: '28 Mar 2026', status: 'Published', meta: [['Photos', '172'], ['Videos', '6'], ['Visibility', 'Everyone'], ['Added by', 'Mr. Karan Singh']], actionLabel: 'Open album' },
    { title: 'Convocation preview', subtitle: 'Draft', status: 'Draft', meta: [['Photos', '12'], ['Videos', '0'], ['Visibility', 'Staff only'], ['Added by', 'Dr. Arjun Patel']], actionLabel: 'Continue editing' },
    { title: 'Campus tour video', subtitle: '14 Jun 2026', status: 'Published', meta: [['Photos', '0'], ['Videos', '1'], ['Visibility', 'Public'], ['Added by', 'Ms. Kavya Nair']], actionLabel: 'Open album' },
  ],
});

const pettyCash = list({
  title: 'Petty cash vouchers',
  description: 'Small expense vouchers against heads, approved before payment.',
  kpis: [k.sumExact('Vouchers this month', 'amount'), k.countWhere('Pending approval', 'status', 'Pending'), k.countWhere('Approved', 'status', 'Approved'), k.countWhere('Paid', 'status', 'Paid')],
  segments: { key: 'status', values: ['Pending', 'Approved', 'Paid', 'Rejected'] },
  cols: [
    c.id('no', 'Voucher no', 'PCV-'), c.date('date', 'Date', ['2026-07-01', TODAY]),
    c.pick('head', 'Head', ['Tea and refreshments', 'Courier and postage', 'Stationery', 'Local conveyance', 'Repairs and maintenance', 'Printing', 'Cleaning supplies']),
    c.person('paidTo', 'Paid to', 'none'), c.money('amount', 'Amount', [80, 4800]),
    c.faculty('by', 'Requested by'),
    c.pick('mode', 'Mode', ['Cash', 'UPI']),
    c.status('status', 'Status', ['Pending', 'Approved', 'Paid', 'Rejected'], [2, 3, 8, 1]),
  ],
  rowActions: [{ label: 'View voucher' }, { label: 'Approve', message: 'Voucher approved (sample)' }, { label: 'Print voucher', icon: 'Printer' }],
  exportName: 'petty-cash',
});
const newVoucher = form({
  title: 'New petty cash voucher',
  successMessage: 'Voucher saved',
  sections: [{ title: 'Voucher', description: `Vouchers above ${fmtMoney(5000)} need principal approval.`, columns: 2, fields: [f.date('date', 'Date', { required: true }), f.select('head', 'Head', ['Tea and refreshments', 'Courier and postage', 'Stationery', 'Local conveyance', 'Repairs and maintenance', 'Printing', 'Cleaning supplies'], { required: true }), f.text('paidTo', 'Paid to', { required: true }), f.money('amount', 'Amount', { required: true }), f.radio('mode', 'Mode', ['Cash', 'UPI'], { default: 'Cash' }), f.textarea('narration', 'Narration'), f.file('bill', 'Bill or receipt', { accept: 'application/pdf, image/jpeg, image/png', maxSizeMB: 3, multiple: false })] }],
});

export const frontdesk = {
  circulars: tabs({ description: 'Official circulars to students and parents, with attachment and read count.', tabs: [{ id: 'list', label: 'Circulars', screen: circularList }, { id: 'new', label: 'New circular', screen: newCircular }] }),
  discipline: tabs({ description: 'Discipline entries per student with action taken and follow-up.', tabs: [{ id: 'list', label: 'Entries', screen: disciplineList }, { id: 'new', label: 'New entry', screen: newDiscipline }] }),
  leave,
  parents: tabs({ description: 'Send SMS to parents of a class and see the replies.', tabs: [{ id: 'compose', label: 'Compose', screen: compose }, { id: 'sent', label: 'Sent messages', screen: history }] }),
  ptm: tabs({ description: 'Meeting slots per class, bookings and parent attendance.', tabs: [{ id: 'slots', label: 'Time slots', screen: slots }, { id: 'new', label: 'Create slot', screen: newSlot }, { id: 'att', label: 'Attendance', screen: ptmAttendance }] }),
  gallery,
  pettycash: tabs({ description: 'Small expense vouchers against heads, approved before payment.', tabs: [{ id: 'list', label: 'Vouchers', screen: pettyCash }, { id: 'new', label: 'New voucher', screen: newVoucher }] }),
};
