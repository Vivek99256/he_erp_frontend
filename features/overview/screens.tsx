import { Dashboard } from '@/components/dashboard/dashboard';
import { c, custom, f, form, k, list } from '@/features/engine/dsl';
import type { CustomProps, ScreenMap } from '@/features/engine/types';
import { CalendarScreen, CALENDAR_EVENTS } from './calendar-screen';
import { GroupOverview } from './group-overview';

/** The dashboard carries its own greeting header, so no PageHeader here. */
const view = (v: 'executive' | 'academic' | 'financial') =>
  function DashboardScreen(_: CustomProps) { return <Dashboard view={v} />; };

const AUDIENCE = ['All students', 'All faculty', 'Parents', 'Department heads', 'Hostel residents', 'Final-year students'] as const;
const CATEGORY = ['Academic', 'Finance', 'Placement', 'Examination', 'Campus', 'Holiday'] as const;

/** Overview module: dashboards, announcements (front_desk/circular), calendar (calendar/), group overview (new, g2gv0 pattern). */
export const overviewScreens: ScreenMap = {
  'overview.dashboard.executive': custom(view('executive')),
  'overview.dashboard.academic': custom(view('academic')),
  'overview.dashboard.financial': custom(view('financial')),

  'overview.announcements.all': list({
    title: 'All announcements', description: 'Circulars and notices published to students, parents and staff.',
    kpis: [k.count('Announcements'), k.countWhere('Published', 'status', 'Published'), k.countWhere('Drafts', 'status', 'Draft'), k.countWhere('Scheduled', 'status', 'Scheduled')],
    segments: { key: 'status', values: ['Published', 'Draft', 'Scheduled'] },
    create: { label: 'Create announcement', to: 'overview.announcements.create' },
    cols: [c.id('no', 'Circular no', 'CIR-'), c.text('title', 'Title', ['Winter break schedule released', 'Fee payment deadline', 'Campus placement drive', 'Mid-term timetable', 'Library timing change', 'Hostel mess menu update', 'Sports day registration', 'Holiday notice']), c.pick('category', 'Category', CATEGORY), c.pick('audience', 'Audience', AUDIENCE), c.faculty('author', 'Published by'), c.date('date', 'Date', ['2026-11-15', '2026-12-14']), c.status('status', 'Status', ['Published', 'Draft', 'Scheduled'], [6, 2, 2])],
    rowActions: [{ label: 'View', icon: 'Eye' }, { label: 'Edit', icon: 'Pencil' }, { label: 'Withdraw', icon: 'Trash2', destructive: true }],
  }),
  'overview.announcements.create': form({
    title: 'Create announcement', description: 'Publish a circular to a chosen audience. Delivery uses the communication templates.',
    successMessage: 'Announcement saved',
    sections: [
      { title: 'Announcement', fields: [f.text('title', 'Title', { required: true, span: 'full' }), f.select('category', 'Category', CATEGORY, { required: true }), f.select('audience', 'Audience', AUDIENCE, { required: true }), f.textarea('body', 'Message', { required: true, helper: 'Up to 1,000 characters.' }), f.file('attachment', 'Attachment', { accept: '.pdf,.jpg,.png', helper: 'Optional. PDF or image, up to 5 MB.' })] },
      { title: 'Delivery', fields: [f.date('publishOn', 'Publish on', { required: true }), f.date('expiresOn', 'Expires on'), f.checks('channels', 'Send through', ['App notification', 'SMS', 'Email'], { required: true }), f.switch('pin', 'Pin to dashboard')] },
    ],
  }),

  'overview.calendar.month': custom(CalendarScreen),
  'overview.calendar.events': list({
    title: 'Events', description: 'Everything scheduled on the academic calendar.',
    kpis: [k.count('Events'), k.countWhere('Exams', 'type', 'Exam'), k.countWhere('Holidays', 'type', 'Holiday'), k.countWhere('Meetings', 'type', 'Meeting')],
    segments: { key: 'type', values: ['Exam', 'Holiday', 'Meeting', 'Placement', 'Academic', 'Finance'] },
    rows: CALENDAR_EVENTS.map((e, i) => ({ id: `ev-${i}`, title: e.title, type: e.type, date: e.date, owner: ['Exam cell', 'Registrar', 'Placement cell', 'Accounts'][i % 4], status: e.date < '2026-12-15' ? 'Completed' : 'Scheduled' })),
    cols: [c.text('title', 'Event'), c.pick('type', 'Type', ['Exam', 'Holiday', 'Meeting', 'Placement', 'Academic', 'Finance']), c.date('date', 'Date'), c.pick('owner', 'Owner', ['Exam cell', 'Registrar', 'Placement cell', 'Accounts']), c.status('status', 'Status', ['Completed', 'Scheduled'])],
    actions: [{ label: 'Add event', icon: 'Plus', variant: 'primary' }],
  }),
  'overview.calendar.holidays': list({
    title: 'Holidays', description: 'Gazetted and institute holidays for the academic year.',
    kpis: [k.count('Holidays'), k.text('Next holiday', '25 Dec 2026', 'Christmas')],
    rows: [['Christmas', '2026-12-25', 'Gazetted'], ['Winter break', '2026-12-28', 'Institute'], ['Makar Sankranti', '2027-01-14', 'Gazetted'], ['Republic Day', '2027-01-26', 'Gazetted'], ['Maha Shivratri', '2027-03-06', 'Gazetted'], ['Holi', '2027-03-22', 'Gazetted'], ['Founders day', '2027-02-10', 'Institute']].map(([name, date, kind], i) => ({ id: `h-${i}`, name, date, kind, applies: kind === 'Gazetted' ? 'All institutes' : 'This institute' })),
    cols: [c.text('name', 'Holiday'), c.date('date', 'Date'), c.pick('kind', 'Type', ['Gazetted', 'Institute']), c.text('applies', 'Applies to')],
    actions: [{ label: 'Add holiday', icon: 'Plus', variant: 'primary' }],
  }),

  'overview.group.summary': custom(GroupOverview),
  'overview.group.institutes': list({
    title: 'Institutes and terms', description: 'Branches in the group and whether their academic term is open. Closed terms are greyed out in the institute switcher.',
    kpis: [k.count('Institutes'), k.countWhere('Term open', 'term', 'Open'), k.countWhere('Term closed', 'term', 'Closed')],
    rows: [['inst-1', 'Eduvanta Institute of Technology', 'EIT', 'Open'], ['inst-2', 'Eduvanta College of Management', 'ECM', 'Open'], ['inst-3', 'Eduvanta School of Sciences', 'ESS', 'Open'], ['inst-4', 'Eduvanta Polytechnic', 'EPT', 'Closed']].map(([id, name, code, term], i) => ({ id, name, code, term, year: '2026-27', students: 900 + i * 260, principal: ['Dr. Rao', 'Dr. Iyer', 'Prof. Nair', 'Dr. Mehta'][i] })),
    cols: [c.text('name', 'Institute'), c.id('code', 'Code'), c.text('year', 'Academic year'), c.status('term', 'Term', ['Open', 'Closed']), c.num('students', 'Students', [800, 1800]), c.text('principal', 'Principal')],
  }),
};
