import { c, f, form, k, list, report, tabs } from '@/features/engine/dsl';
import { addDays, hhmm, TODAY, tx } from '@/features/campus/data';

export const AUDIENCES = ['All students', 'All parents', 'All staff', 'Fee defaulters', 'Hostel residents', 'Transport route', 'Single class'] as const;
export const CHANNELS = ['SMS', 'Email', 'Push'] as const;
export const TEMPLATE_BODIES: readonly { name: string; id: string; body: string; channel: string }[] = [
  { name: 'Fee due reminder', id: '1107161234567890123', channel: 'SMS', body: 'Dear {parent_name}, fee of {amount} for {student_name} ({class}) is due on {due_date}. Pay online or at the office. - {institute_name}' },
  { name: 'Absent notification', id: '1107161234567890124', channel: 'SMS', body: 'Dear {parent_name}, {student_name} was absent on {date}. Please contact the class teacher. - {institute_name}' },
  { name: 'Exam schedule', id: '1107161234567890125', channel: 'SMS', body: 'Exam timetable for {exam_name} is published. {student_name}, first paper on {date}. Hall ticket is available on the portal.' },
  { name: 'Holiday notice', id: '1107161234567890126', channel: 'Email', body: 'Dear {parent_name}, the institute will remain closed on {date} on account of {reason}. Classes resume on {resume_date}.' },
  { name: 'PTM invitation', id: '1107161234567890127', channel: 'Push', body: 'Parent-teacher meeting for {class} on {date} at {time}. Please book your slot in the app.' },
  { name: 'Birthday wishes', id: '1107161234567890128', channel: 'SMS', body: 'Happy birthday {student_name}! Wishing you a wonderful year ahead. - {institute_name}' },
];
const MSG_SUBJECTS = ['Revised exam timetable', 'Fee receipt for August', 'Library books overdue', 'Hostel room inspection', 'Placement drive registration', 'Bus route change', 'Holiday on Janmashtami', 'Lab manual submission'];

const messages = list({
  title: 'Messages',
  description: 'Messages sent from the portal to students, parents and staff.',
  kpis: [k.count('Messages'), k.countWhere('Delivered', 'status', 'Delivered'), k.countWhere('Queued', 'status', 'Queued'), k.countWhere('Failed', 'status', 'Failed')],
  segments: { key: 'channel', values: ['Portal', 'SMS', 'Email', 'Push'] },
  cols: [
    c.id('no', 'Message no', 'MSG-'),
    c.faculty('from', 'Sent by'),
    c.pick('audience', 'Audience', AUDIENCES),
    tx('subject', 'Subject', (r) => r.pick(MSG_SUBJECTS)),
    c.pick('channel', 'Channel', ['Portal', 'SMS', 'Email', 'Push'], { gen: (r) => r.weighted(['Portal', 'SMS', 'Email', 'Push'], [2, 4, 3, 2]) }),
    c.num('recipients', 'Recipients', [12, 1800]),
    c.date('date', 'Sent on', ['2026-07-01', TODAY]),
    c.status('status', 'Status', ['Delivered', 'Queued', 'Failed'], [12, 1, 1]),
  ],
  actions: [{ label: 'New message', icon: 'PenSquare', variant: 'primary', href: '/administration/communication/broadcast' }],
  rowActions: [{ label: 'View message' }, { label: 'Resend', message: 'Message queued again (sample)' }],
  exportName: 'messages',
});

const noticeList = list({
  title: 'Notices',
  kpis: [k.count('Notices'), k.countWhere('Published', 'status', 'Published'), k.countWhere('Scheduled', 'status', 'Scheduled'), k.countWhere('Expired', 'status', 'Expired')],
  segments: { key: 'status', values: ['Published', 'Scheduled', 'Draft', 'Expired'] },
  cols: [
    c.id('no', 'Notice no', 'NT-'),
    tx('title', 'Title', (r) => r.pick(['Mid-term exam timetable', 'Fee payment last date', 'Library closed for stock verification', 'Annual sports day', 'NAAC peer team visit', 'Hostel mess menu revision', 'Campus placement orientation', 'Anti-ragging undertaking'])),
    c.tags('audience', 'Audience', ['Students', 'Parents', 'Faculty', 'Staff']),
    c.date('publish', 'Publish on', [addDays(TODAY, -30), addDays(TODAY, 10)]),
    c.date('expiry', 'Expires on', [addDays(TODAY, -5), addDays(TODAY, 60)]),
    c.faculty('by', 'Posted by'),
    c.status('status', 'Status', ['Published', 'Scheduled', 'Draft', 'Expired'], undefined, { gen: (r, _i, row) => (String(row.expiry) < TODAY ? 'Expired' : String(row.publish) > TODAY ? 'Scheduled' : r.weighted(['Published', 'Draft'], [6, 1])) }),
  ],
  rowActions: [{ label: 'View notice' }, { label: 'Edit notice' }, { label: 'Unpublish', message: 'Notice unpublished (sample)' }],
  exportName: 'notices',
});
const newNotice = form({
  title: 'New notice',
  successMessage: 'Notice saved',
  sections: [{ title: 'Notice', columns: 2, fields: [
    f.text('title', 'Title', { required: true, span: 'full' }), f.checks('audience', 'Audience', ['Students', 'Parents', 'Faculty', 'Staff'], { required: true }),
    f.date('publish', 'Publish on', { required: true }), f.date('expiry', 'Expires on'), f.textarea('body', 'Notice text', { required: true }), f.file('attachment', 'Attachment', { accept: 'application/pdf', maxSizeMB: 5, multiple: false }),
    f.switch('push', 'Send a push notification when published'),
  ] }],
});

const templateList = list({
  title: 'Message templates',
  description: 'SMS templates need a DLT template ID and sender ID registered with the operator. Variables are written in braces.',
  kpis: [k.count('Templates'), k.countWhere('Approved', 'status', 'Approved'), k.countWhere('Awaiting approval', 'status', 'Awaiting approval'), k.countWhere('Rejected', 'status', 'Rejected')],
  segments: { key: 'channel', values: ['SMS', 'Email', 'Push'] },
  rows: TEMPLATE_BODIES.map((t, i) => ({ id: `tpl-${i}`, name: t.name, dlt: t.id, sender: 'EDUVNT', channel: t.channel, content: t.body, variables: (t.body.match(/\{[a-z_]+\}/g) ?? []).length, status: i === 4 ? 'Awaiting approval' : i === 5 ? 'Rejected' : 'Approved' })),
  cols: [
    c.text('name', 'Template name'), c.text('channel', 'Channel', undefined, { filter: true }),
    c.text('content', 'Content'), c.num('variables', 'Variables'),
    c.text('dlt', 'DLT template ID'), c.text('sender', 'Sender ID'),
    c.status('status', 'Status', ['Approved', 'Awaiting approval', 'Rejected']),
  ],
  rowActions: [{ label: 'Edit template' }, { label: 'Use in broadcast', href: '/administration/communication/broadcast' }, { label: 'Delete', destructive: true }],
  exportName: 'message-templates',
});
const addTemplate = form({
  title: 'Add template',
  successMessage: 'Template saved for approval',
  sections: [{ title: 'Template', columns: 2, fields: [
    f.text('template_name', 'Template name', { required: true }), f.select('channel', 'Channel', CHANNELS, { required: true, default: 'SMS' }),
    f.text('template_id', 'DLT template ID', { helper: 'Required for SMS in India' }), f.text('sender_id', 'Sender ID', { placeholder: 'EDUVNT', pattern: { re: '^[A-Za-z]{6}$', message: 'Sender ID is 6 letters' } }),
    f.textarea('template_content', 'Content', { required: true, helper: 'Use variables such as {student_name}, {parent_name}, {amount}, {due_date}, {institute_name}' }),
    f.select('result_status', 'Status', ['Approved', 'Awaiting approval'], { default: 'Awaiting approval' }), f.number('sort_order', 'Sort order', { min: 0 }),
  ] }],
});

const REASONS = ['Number not reachable', 'DND registered number', 'Invalid number', 'Template mismatch', 'Mailbox full'];
const deliveryLog = report({
  title: 'Delivery log',
  description: 'Every SMS, email and push notification with its delivery status from the gateway.',
  filters: [{ name: 'channel', label: 'Channel', kind: 'select', options: ['SMS', 'Email', 'Push'] }, { name: 'status', label: 'Status', kind: 'select', options: ['Delivered', 'Failed', 'Queued'] }, { name: 'range', label: 'Sent between', kind: 'daterange' }],
  kpis: [k.count('Messages'), k.share('Delivered', 'status', 'Delivered', 'Delivery rate'), k.countWhere('Failed', 'status', 'Failed'), k.countWhere('Queued', 'status', 'Queued')],
  chart: { kind: 'donut', title: 'Delivery status', groupBy: 'status' },
  count: 60,
  cols: [
    c.id('id', 'Log id', 'DL-'),
    c.date('date', 'Date', [addDays(TODAY, -14), TODAY]),
    tx('time', 'Time', (r) => hhmm(r, 8, 20)),
    c.person('to', 'Recipient', 'phone'),
    c.pick('channel', 'Channel', CHANNELS, { gen: (r) => r.weighted(CHANNELS, [6, 3, 2]) }),
    c.text('template', 'Template', TEMPLATE_BODIES.map((t) => t.name)),
    c.status('status', 'Status', ['Delivered', 'Failed', 'Queued'], [14, 2, 1]),
    tx('reason', 'Reason', (r, _i, row) => (row.status === 'Failed' ? r.pick(REASONS) : '')),
  ],
  exportName: 'delivery-log',
});

export const communication = {
  messages,
  notices: tabs({ description: 'Notices shown on the portal and apps, with publish and expiry dates.', tabs: [{ id: 'list', label: 'Notices', screen: noticeList }, { id: 'new', label: 'New notice', screen: newNotice }] }),
  templates: tabs({ description: 'SMS templates need a DLT template ID and sender ID registered with the operator. Variables are written in braces.', tabs: [{ id: 'list', label: 'Templates', screen: templateList }, { id: 'add', label: 'Add template', screen: addTemplate }] }),
  logs: deliveryLog,
};
