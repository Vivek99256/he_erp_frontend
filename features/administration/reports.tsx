import { c, f, form, k, list, tabs } from '@/features/engine/dsl';
import { TODAY, addDays } from '@/features/campus/data';

/** Curated report catalogue. Legacy sources: report/StudentsMarksReport, LogReport, dynamic_report, plus module reports. */
const CATALOGUE: readonly [name: string, category: string, source: string, formats: string[]][] = [
  ['Student marks report', 'Examination', 'report/StudentsMarksReportController', ['PDF', 'Excel']],
  ['Result analysis by division', 'Examination', 'result/ result analysis', ['PDF', 'Excel']],
  ['Attendance register', 'Academics', 'attendance/', ['PDF', 'Excel']],
  ['Attendance shortage list', 'Academics', 'attendance/', ['Excel', 'CSV']],
  ['Fee collection summary', 'Finance', 'fees/ reports', ['PDF', 'Excel']],
  ['Outstanding dues by class', 'Finance', 'fees/ reports', ['Excel', 'CSV']],
  ['Library issue and due register', 'Campus', 'library/LibraryReportController', ['PDF', 'Excel']],
  ['Hostel occupancy', 'Campus', 'hostel_management/hostel_reportController', ['PDF', 'Excel']],
  ['Van-wise student list', 'Campus', 'transportation/van_wise_report', ['PDF', 'Excel']],
  ['Inventory requisition report', 'Campus', 'inventory/inventory_requisition_reportController', ['Excel']],
  ['Inward and outward register', 'Campus', 'inward_outward/*_reportController', ['PDF', 'Excel']],
  ['User activity log', 'Administration', 'report/LogReportController', ['CSV']],
  ['SMS delivery report', 'Administration', 'easy_com/send_sms_report', ['Excel', 'CSV']],
  ['Discipline report', 'Front desk', 'front_desk/dicipline_report', ['PDF']],
  ['Petty cash report', 'Front desk', 'frontdesk/PettyCashReportController', ['PDF', 'Excel']],
  ['Dynamic report (saved)', 'Custom', 'report/dynamic_report', ['PDF', 'Excel', 'CSV']],
];

const library = list({
  title: 'Report library',
  description: 'Standard reports from every module in one place. Open a report to set its filters and run it.',
  kpis: [k.count('Reports'), k.text('Categories', '7'), k.text('Run this month', '312'), k.text('Scheduled', '9')],
  segments: { key: 'category', values: ['Examination', 'Academics', 'Finance', 'Campus', 'Administration', 'Front desk', 'Custom'] },
  rows: CATALOGUE.map(([name, category, source, formats], i) => ({ id: `rep-${i}`, name, category, source, formats, lastRun: addDays(TODAY, -((i * 3) % 25)), runs: 12 + ((i * 37) % 140) })),
  cols: [
    c.text('name', 'Report'),
    c.text('category', 'Category', undefined, { filter: true }),
    c.tags('formats', 'Formats', ['PDF', 'Excel', 'CSV']),
    c.date('lastRun', 'Last run'),
    c.num('runs', 'Runs this year'),
    c.text('source', 'Legacy source'),
  ],
  rowActions: [{ label: 'Run report', icon: 'Play', message: 'Opening report filters (sample)' }, { label: 'Schedule', icon: 'CalendarClock', message: 'Schedule dialog (sample)' }, { label: 'Add to favourites' }],
  exportName: 'report-library',
});

const SOURCES = ['Students', 'Attendance', 'Fees', 'Examination results', 'Library', 'Hostel', 'Transport', 'Inventory', 'Faculty'] as const;
const builder = form({
  title: 'Custom report',
  description: 'Build a report from a data source, choose the columns and filters, then run or save it.',
  successMessage: 'Report saved to the library',
  submitLabel: 'Save report',
  width: 'wide',
  sections: [
    { title: 'Data', columns: 2, fields: [f.text('name', 'Report name', { required: true }), f.select('source', 'Data source', SOURCES, { required: true }), f.checks('columns', 'Columns', ['Name', 'Enrolment no', 'Program', 'Division', 'Mobile', 'Category', 'Status', 'Amount', 'Date'], { required: true, default: ['Name', 'Enrolment no', 'Program'] })] },
    { title: 'Filters and layout', columns: 2, fields: [f.select('program', 'Program', ['All', 'B.Tech', 'MBA', 'B.Sc', 'M.Tech'], { default: 'All' }), f.select('year', 'Academic year', ['2026-27', '2025-26', '2024-25'], { default: '2026-27' }), f.daterange('range', 'Date range'), f.select('group', 'Group by', ['None', 'Program', 'Division', 'Status']), f.select('sort', 'Sort by', ['Name', 'Enrolment no', 'Date']), f.radio('format', 'Output', ['On screen', 'PDF', 'Excel', 'CSV'], { default: 'On screen' })] },
    { title: 'Sharing', columns: 2, fields: [f.select('visible', 'Visible to', ['Only me', 'My department', 'All staff']), f.switch('favourite', 'Add to favourites')] },
  ],
});

const scheduled = list({
  title: 'Scheduled reports',
  description: 'Reports emailed automatically to a list of recipients.',
  kpis: [k.count('Schedules'), k.countWhere('Active', 'status', 'Active'), k.countWhere('Paused', 'status', 'Inactive'), k.countWhere('Last run failed', 'lastResult', 'Failed')],
  cols: [
    c.text('name', 'Report', CATALOGUE.map((x) => x[0])),
    c.pick('freq', 'Frequency', ['Daily', 'Weekly', 'Monthly'], { gen: (r) => r.weighted(['Daily', 'Weekly', 'Monthly'], [2, 4, 3]) }),
    c.pick('at', 'Runs at', ['06:00', '07:30', '18:00', '22:00']),
    c.date('next', 'Next run', [TODAY, addDays(TODAY, 30)]),
    c.num('recipients', 'Recipients', [1, 12]),
    c.pick('format', 'Format', ['PDF', 'Excel', 'CSV']),
    c.status('lastResult', 'Last run', ['Success', 'Failed'], [12, 1]),
    c.status('status', 'Schedule', ['Active', 'Inactive'], [8, 2]),
  ],
  count: 12,
  rowActions: [{ label: 'Edit schedule' }, { label: 'Run now', icon: 'Play', message: 'Report queued (sample)' }, { label: 'Pause', message: 'Schedule paused (sample)' }, { label: 'Delete', destructive: true }],
  exportName: 'scheduled-reports',
});
const schedule = form({
  title: 'Schedule a report',
  successMessage: 'Schedule saved',
  sections: [{ title: 'Schedule', columns: 2, fields: [f.select('report', 'Report', CATALOGUE.map((x) => x[0]), { required: true }), f.radio('freq', 'Frequency', ['Daily', 'Weekly', 'Monthly'], { default: 'Weekly' }), f.select('weekday', 'Day', ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']), f.time('at', 'Time', { required: true }), f.radio('format', 'Format', ['PDF', 'Excel', 'CSV'], { default: 'PDF' }), f.textarea('recipients', 'Recipients', { required: true, helper: 'Email addresses separated by commas' })] }],
});

export const reports = {
  library,
  custom: builder,
  scheduled: tabs({ description: 'Reports emailed automatically to a list of recipients.', tabs: [{ id: 'list', label: 'Schedules', screen: scheduled }, { id: 'new', label: 'New schedule', screen: schedule }] }),
};
