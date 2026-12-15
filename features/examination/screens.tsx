import { c, custom, f, form, k, list, report, tabs } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';
import { ROOMS } from '@/lib/mock/gen';
import { ExamCalendar } from './exam-calendar';
import { HallTicketGenerator } from './hall-ticket';
import { MarksEntry } from './marks-entry';
import { MarksheetPreview } from './marksheet';
import { OutcomeEntry } from './outcome-entry';
import { ResultAnalysis } from './result-analysis';
import { SeatingPlan } from './seating';
import { EXAM_OPTIONS, GRADE_BANDS, PROGRAM_OPTIONS, SEM5_COURSES, withIds } from './shared';

const PROGRAMS = PROGRAM_OPTIONS;
const COURSES = SEM5_COURSES.map((x) => x.name);
const EXAM_TYPES = ['Internal assessment', 'Mid-semester', 'End-semester', 'Practical', 'Viva voce', 'Supplementary'] as const;
const CO_AREAS = ['NSS and community service', 'NCC', 'Sports and games', 'Cultural activities', 'Technical club', 'Communication skills', 'Leadership', 'Punctuality and discipline', 'Ethics and values', 'Internship diary'];

/** examination screens. Keys are operation ids from config/navigation.ts. */
export const examinationScreens: ScreenMap = {
  // ───────── Exam setup (legacy: result/ExamMaster, ExamTypeMaster, GradeMaster, co_scholastic, template_result) ─────────
  'examination.setup.exams': list({
    title: 'Exam master',
    description: 'Exam titles, types and weightage used across schedules, marks entry and result sheets.',
    kpis: [k.count('Exam definitions'), k.countWhere('Active', 'status', 'Active'), k.countWhere('Inactive', 'status', 'Inactive'), k.text('Terms', '2', 'Odd and even semester')],
    searchPlaceholder: 'Search exam code or title',
    actions: [{ label: 'Add exam', icon: 'Plus', variant: 'primary', message: 'Add exam (sample)' }],
    rowActions: [{ label: 'Edit exam', icon: 'Pencil' }, { label: 'Deactivate', icon: 'Ban', destructive: true }],
    cols: [c.text('code', 'Code'), c.text('title', 'Exam title'), c.pick('type', 'Exam type', EXAM_TYPES), c.pick('term', 'Term', ['Odd semester', 'Even semester']), c.num('max', 'Max marks'), c.num('weight', 'Weightage (%)'), c.num('sort', 'Sort order'), c.status('status', 'Status', ['Active', 'Inactive'])],
    rows: withIds('em', [
      { code: 'IA', title: 'Internal assessment', type: 'Internal assessment', term: 'Odd semester', max: 20, weight: 20, sort: 1, status: 'Active' },
      { code: 'MSE', title: 'Mid-semester examination', type: 'Mid-semester', term: 'Odd semester', max: 20, weight: 20, sort: 2, status: 'Active' },
      { code: 'ESE', title: 'End-semester examination', type: 'End-semester', term: 'Odd semester', max: 60, weight: 60, sort: 3, status: 'Active' },
      { code: 'PRAC', title: 'Practical examination', type: 'Practical', term: 'Odd semester', max: 50, weight: 100, sort: 4, status: 'Active' },
      { code: 'VIVA', title: 'Viva voce', type: 'Viva voce', term: 'Even semester', max: 25, weight: 50, sort: 5, status: 'Active' },
      { code: 'SUPP', title: 'Supplementary examination', type: 'Supplementary', term: 'Even semester', max: 60, weight: 60, sort: 6, status: 'Active' },
      { code: 'UT1', title: 'Unit test 1', type: 'Internal assessment', term: 'Odd semester', max: 10, weight: 10, sort: 7, status: 'Inactive' },
    ]),
  }),

  'examination.setup.grades': tabs({
    title: 'Grade master',
    description: 'Grade bands with minimum and maximum marks and grade points. Used to convert marks into grades on every result.',
    tabs: [
      {
        id: 'bands', label: 'Grade bands (10-point CBCS)', screen: list({
          selectable: false, exportName: 'grade-bands', searchPlaceholder: 'Search grade',
          kpis: [k.text('Grade scale', '10-point CBCS', 'Applied to all UG programs'), k.text('Pass mark', '40%', 'Grade P and above'), k.text('Highest grade', 'O', '90 to 100 marks'), k.text('Bands defined', String(GRADE_BANDS.length))],
          actions: [{ label: 'Add grade band', icon: 'Plus', variant: 'primary', message: 'Add grade band (sample)' }],
          rowActions: [{ label: 'Edit band', icon: 'Pencil' }],
          cols: [c.text('grade', 'Grade'), c.text('label', 'Description'), c.num('min', 'Minimum marks (%)'), c.num('max', 'Maximum marks (%)'), c.num('gp', 'Grade point'), c.status('result', 'Result', ['Passed', 'Failed'])],
          rows: GRADE_BANDS.map((b, i) => ({ id: `gb-${i}`, grade: b.grade, label: b.label, min: b.min, max: b.max, gp: b.gp, result: b.grade === 'F' ? 'Failed' : 'Passed' })),
        }),
      },
      {
        id: 'scales', label: 'Grade scales', screen: list({
          exportName: 'grade-scales', count: 6,
          cols: [c.text('name', 'Scale name', ['10-point CBCS', '4-point semester scale', 'Percentage with class', 'Postgraduate 7-point', 'Diploma grading', 'Practical pass or fail']), c.pick('applies', 'Applies to', ['UG programs', 'PG programs', 'Diploma', 'Practical papers']), c.num('bands', 'Bands', [2, 10]), c.pct('pass', 'Pass mark (%)', [35, 50]), c.date('updated', 'Last updated'), c.status('status', 'Status', ['Active', 'Inactive'], [5, 1])],
        }),
      },
    ],
  }),

  'examination.setup.coscholastic': list({
    title: 'Co-scholastic areas',
    description: 'Co-curricular and personal development areas graded alongside academic marks.',
    kpis: [k.count('Areas'), k.countWhere('Graded', 'markType', 'Grade'), k.countWhere('Marked', 'markType', 'Marks'), k.countWhere('Active', 'status', 'Active')],
    actions: [{ label: 'Add area', icon: 'Plus', variant: 'primary', message: 'Add co-scholastic area (sample)' }],
    rowActions: [{ label: 'Edit area', icon: 'Pencil' }, { label: 'Deactivate', icon: 'Ban', destructive: true }],
    count: CO_AREAS.length,
    cols: [
      c.text('title', 'Area', undefined, { gen: (_r, i) => CO_AREAS[i % CO_AREAS.length] }),
      c.pick('parent', 'Group', ['Co-curricular', 'Personality', 'Skills', 'Attitude and values']),
      c.pick('term', 'Term', ['Odd semester', 'Even semester', 'Both']),
      c.pick('markType', 'Mark type', ['Grade', 'Marks'], { weights: [3, 1] }),
      c.num('max', 'Max marks', [10, 25]),
      c.text('grades', 'Grades', ['A to E', 'A+ to C', 'O, A, B, C']),
      c.num('sort', 'Sort order', [1, 20]),
      c.status('status', 'Status', ['Active', 'Inactive'], [6, 1]),
    ],
  }),

  'examination.setup.templates': list({
    title: 'Result templates',
    description: 'Print layouts for marksheets, grade cards and progress reports, with header, footer and signature blocks.',
    kpis: [k.count('Templates'), k.countWhere('Active', 'status', 'Active'), k.countWhere('Draft', 'status', 'Draft'), k.text('Default format', 'CBCS grade card')],
    actions: [{ label: 'New template', icon: 'Plus', variant: 'primary', message: 'New result template (sample)' }],
    rowActions: [{ label: 'Preview', icon: 'Eye' }, { label: 'Edit template', icon: 'Pencil' }, { label: 'Archive', icon: 'Archive', destructive: true }],
    count: 8,
    cols: [
      c.text('title', 'Template', ['Semester grade card (CBCS)', 'Consolidated marksheet', 'Progress report', 'Provisional result sheet', 'Practical mark list', 'Transcript', 'CBSE style term report', 'Backlog result sheet']),
      c.pick('module', 'Module', ['Marksheet', 'Grade card', 'Progress report', 'Transcript']),
      c.pick('program', 'Program', ['All programs', ...PROGRAMS.slice(0, 4)]),
      c.pick('orient', 'Layout', ['Portrait A4', 'Landscape A4']),
      c.num('sort', 'Sort order', [1, 10]),
      c.date('updated', 'Last updated'),
      c.status('status', 'Status', ['Active', 'Draft', 'Archived'], [5, 2, 1]),
    ],
  }),

  // ───────── Exam schedule (legacy: front_desk/exam_schedule, result/exam_creation) ─────────
  'examination.schedule.calendar': custom(ExamCalendar),

  'examination.schedule.create': form({
    title: 'Create exam',
    description: 'Schedule a paper for a program, semester and division. Marks entry opens after the exam date.',
    submitLabel: 'Create exam',
    successMessage: 'Exam created',
    sections: [
      {
        title: 'Exam details', columns: 2, fields: [
          f.select('exam', 'Exam master', EXAM_OPTIONS, { required: true }),
          f.select('program', 'Program', PROGRAMS, { required: true }),
          f.select('sem', 'Semester', ['1', '2', '3', '4', '5', '6', '7', '8'], { required: true }),
          f.checks('divisions', 'Divisions', ['A', 'B', 'C'], { required: true, default: ['A'] }),
          f.select('course', 'Course', SEM5_COURSES.map((x) => `${x.code} ${x.name}`), { required: true }),
          f.select('type', 'Paper type', ['Theory', 'Practical', 'Viva voce', 'Project'], { required: true }),
        ],
      },
      {
        title: 'Date and venue', columns: 2, fields: [
          f.date('date', 'Exam date', { required: true }),
          f.time('start', 'Start time', { required: true }),
          f.time('end', 'End time', { required: true }),
          f.select('room', 'Venue', ROOMS, { helper: 'Seats are allotted later in Seating plan' }),
        ],
      },
      {
        title: 'Marks and notices', columns: 3, fields: [
          f.number('max', 'Maximum marks', { required: true, min: 1, max: 200, default: '60' }),
          f.number('pass', 'Passing marks', { required: true, min: 0, max: 200, default: '24' }),
          f.number('duration', 'Duration (minutes)', { min: 15, max: 360, default: '180' }),
          f.switch('hallticket', 'Issue hall tickets for this exam', { default: true }),
          f.switch('notify', 'Notify students and parents', { default: true }),
          f.textarea('instructions', 'Instructions to candidates', { placeholder: 'For example, scientific calculators are permitted.' }),
        ],
      },
    ],
  }),

  'examination.schedule.seating': custom(SeatingPlan),

  'examination.schedule.invigilation': list({
    title: 'Invigilation duty',
    description: 'Faculty duty roster for each exam session, with reporting time and confirmation.',
    kpis: [k.count('Duties assigned'), k.countWhere('Confirmed', 'status', 'Confirmed'), k.countWhere('Pending', 'status', 'Pending'), k.countWhere('Declined', 'status', 'Declined')],
    segments: { key: 'status', values: ['Confirmed', 'Pending', 'Declined'] },
    actions: [{ label: 'Auto-assign duties', icon: 'Wand2', variant: 'primary', message: 'Duties assigned by workload (sample)' }, { label: 'Send duty letters', icon: 'Mail', message: 'Duty letters sent (sample)' }],
    rowActions: [{ label: 'Reassign', icon: 'Repeat' }, { label: 'Send reminder', icon: 'Bell' }],
    bulkActions: [{ label: 'Send duty letters' }, { label: 'Export selected' }],
    count: 30,
    cols: [
      c.date('date', 'Exam date', ['2026-12-01', '2026-12-19']),
      c.pick('session', 'Session', ['10:00 am to 1:00 pm', '2:00 pm to 5:00 pm']),
      c.pick('course', 'Course', COURSES),
      c.pick('room', 'Room', ROOMS),
      c.faculty('invigilator', 'Invigilator'),
      c.pick('role', 'Role', ['Chief invigilator', 'Hall invigilator', 'Flying squad', 'Relief'], { weights: [1, 5, 1, 2] }),
      c.pick('report', 'Reporting time', ['9:30 am', '1:30 pm']),
      c.status('status', 'Status', ['Confirmed', 'Pending', 'Declined'], [6, 3, 1]),
    ],
  }),

  // ───────── Hall tickets (no legacy module; proposed) ─────────
  'examination.hall-tickets.generate': custom(HallTicketGenerator),

  'examination.hall-tickets.issued': list({
    title: 'Issued tickets',
    description: 'Hall tickets already generated, with how each student received it.',
    kpis: [k.count('Tickets issued'), k.countWhere('Cancelled', 'status', 'Cancelled'), k.countWhere('Reissued', 'reissued', 'Yes'), k.share('Downloaded by student', 'channel', 'Student portal')],
    segments: { key: 'status', values: ['Issued', 'Pending', 'Cancelled'] },
    rowActions: [{ label: 'View ticket', icon: 'Eye' }, { label: 'Reprint', icon: 'Printer' }, { label: 'Cancel ticket', icon: 'Ban', destructive: true }],
    bulkActions: [{ label: 'Print selected' }, { label: 'Cancel selected', destructive: true }],
    count: 40,
    cols: [
      c.id('no', 'Ticket no', 'HT-26-'),
      c.person('student', 'Student'),
      c.pick('program', 'Program', PROGRAMS.slice(0, 4)),
      c.pick('exam', 'Exam', EXAM_OPTIONS.slice(0, 2)),
      c.date('issued', 'Issued on', ['2026-11-20', '2026-11-30']),
      c.pick('channel', 'Received via', ['Student portal', 'Printed at office', 'Email'], { weights: [5, 2, 2] }),
      c.pick('reissued', 'Reissued', ['No', 'Yes'], { weights: [8, 1] }),
      c.status('status', 'Status', ['Issued', 'Pending', 'Cancelled'], [10, 2, 1]),
    ],
  }),

  // ───────── Results (legacy: result/marks_entry, new_result, cbse_result, result_remark_master) ─────────
  'examination.results.marks': custom(MarksEntry),

  'examination.results.publish': list({
    title: 'Publish results',
    description: 'Result batches move from draft to approved and then published to the student and parent portals.',
    kpis: [k.count('Result batches'), k.countWhere('Ready to publish', 'status', 'Approved'), k.countWhere('Published', 'status', 'Published'), k.countWhere('Under review', 'status', 'Under review')],
    segments: { key: 'status', values: ['Draft', 'Under review', 'Approved', 'Published'] },
    actions: [{ label: 'Publish approved', icon: 'Send', variant: 'primary', message: 'Approved batches published (sample)' }],
    rowActions: [{ label: 'Preview results', icon: 'Eye' }, { label: 'Publish', icon: 'Send' }, { label: 'Withdraw', icon: 'Undo2', destructive: true }],
    bulkActions: [{ label: 'Publish selected', message: 'Selected batches published' }, { label: 'Send for approval' }],
    count: 24,
    cols: [
      c.id('batch', 'Batch', 'RB-'),
      c.pick('program', 'Program', PROGRAMS.slice(0, 5)),
      c.pick('sem', 'Semester', ['1', '3', '5', '7']),
      c.pick('exam', 'Exam', ['End-semester', 'Mid-semester', 'Practical', 'Supplementary']),
      c.num('students', 'Students', [48, 190]),
      c.pct('pass', 'Pass percentage', [62, 98], 70),
      c.num('absent', 'Absent', [0, 6]),
      c.faculty('approver', 'Approved by'),
      c.date('date', 'Last updated', ['2026-12-10', '2026-12-28']),
      c.status('status', 'Status', ['Draft', 'Under review', 'Approved', 'Published'], [2, 3, 3, 6]),
    ],
  }),

  'examination.results.marksheets': custom(MarksheetPreview),

  'examination.results.revaluation': list({
    title: 'Re-evaluation requests',
    description: 'Students can ask for a photocopy of the answer book, re-totalling or re-evaluation within 7 days of the result.',
    kpis: [k.count('Requests'), k.countWhere('Pending', 'status', 'Pending'), k.countWhere('Marks changed', 'changed', 'Yes'), k.sumMoney('Fee collected', 'fee')],
    segments: { key: 'status', values: ['Pending', 'Under review', 'Approved', 'Rejected', 'Completed'] },
    searchPlaceholder: 'Search student or course',
    rowActions: [{ label: 'View request', icon: 'Eye' }, { label: 'Assign evaluator', icon: 'UserCheck' }, { label: 'Update marks', icon: 'PenLine' }],
    count: 36,
    cols: [
      c.id('no', 'Request no', 'RV-'),
      c.person('student', 'Student'),
      c.pick('course', 'Course', COURSES),
      c.pick('kind', 'Request type', ['Photocopy of answer book', 'Re-totalling', 'Re-evaluation'], { weights: [3, 2, 4] }),
      c.num('before', 'Original marks', [18, 52]),
      c.num('after', 'Revised marks', [18, 58], { gen: (r, _i, row) => (r.chance(0.55) ? Number(row.before) : Number(row.before) + r.int(1, 7)) }),
      c.pick('changed', 'Marks changed', ['No', 'Yes'], { gen: (_r, _i, row) => (Number(row.after) !== Number(row.before) ? 'Yes' : 'No'), filter: false }),
      c.money('fee', 'Fee', [500, 1500]),
      c.date('applied', 'Applied on', ['2026-12-29', '2027-01-06']),
      c.status('status', 'Status', ['Pending', 'Under review', 'Approved', 'Rejected', 'Completed'], [4, 3, 2, 1, 5]),
    ],
  }),

  'examination.results.analysis': custom(ResultAnalysis),

  // ───────── Learning outcomes (legacy: learning_outcome/) ─────────
  'examination.outcomes.indicators': list({
    title: 'Outcome indicators',
    description: 'Measurable indicators under each learning outcome category, mapped to a subject and exam type.',
    kpis: [k.count('Indicators'), k.countWhere('Active', 'status', 'Active'), k.countWhere('Mapped to questions', 'mapped', 'Yes'), k.avg('Average weight', 'weight', '%')],
    searchPlaceholder: 'Search indicator',
    actions: [{ label: 'Add indicator', icon: 'Plus', variant: 'primary', message: 'Add outcome indicator (sample)' }],
    rowActions: [{ label: 'Edit indicator', icon: 'Pencil' }, { label: 'Map to questions', icon: 'Link2' }],
    count: 28,
    cols: [
      c.id('code', 'Code', 'LO-'),
      c.text('title', 'Indicator', ['Explains process scheduling algorithms', 'Writes normalised relational schemas', 'Evaluates a classification model', 'Designs a combinational circuit', 'Analyses a statically determinate beam', 'Interprets a balance sheet', 'Applies contract law to a case', 'Solves a first order differential equation']),
      c.pick('category', 'Category', ['Knowledge', 'Comprehension', 'Application', 'Analysis', 'Evaluation', 'Creation']),
      c.pick('course', 'Course', COURSES),
      c.pick('program', 'Program', PROGRAMS.slice(0, 4)),
      c.pick('exam', 'Exam type', ['Internal assessment', 'Mid-semester', 'End-semester', 'Practical']),
      c.num('weight', 'Weight (%)', [5, 40]),
      c.pick('mapped', 'Mapped to questions', ['Yes', 'No'], { weights: [4, 1] }),
      c.status('status', 'Status', ['Active', 'Draft', 'Inactive'], [6, 2, 1]),
    ],
  }),

  'examination.outcomes.entry': custom(OutcomeEntry),

  'examination.outcomes.reports': report({
    title: 'Outcome reports',
    description: 'Student wise and class wise attainment against learning outcome indicators.',
    filters: [f.select('program', 'Program', PROGRAMS.slice(0, 4)), f.select('course', 'Course', COURSES.slice(0, 4)), f.select('exam', 'Exam type', ['Internal assessment', 'Mid-semester', 'End-semester'])],
    kpis: [k.count('Students'), k.avg('Average attainment', 'attain', '%'), k.countWhere('Exceeds', 'level', 'Exceeds'), k.countWhere('Beginning', 'level', 'Beginning')],
    chart: { kind: 'stacked', title: 'Attainment level by course', description: 'Number of students at each level', groupBy: 'course', splitBy: 'level' },
    count: 40,
    cols: [
      c.person('student', 'Student'),
      c.pick('program', 'Program', PROGRAMS.slice(0, 4)),
      c.pick('course', 'Course', COURSES.slice(0, 4)),
      c.pick('exam', 'Exam type', ['Internal assessment', 'Mid-semester', 'End-semester']),
      c.pct('lo1', 'Indicator 1', [30, 100], 40),
      c.pct('lo2', 'Indicator 2', [30, 100], 40),
      c.pct('lo3', 'Indicator 3', [30, 100], 40),
      c.num('attain', 'Attainment (%)', [35, 98]),
      c.pick('level', 'Level', ['Exceeds', 'Meets', 'Developing', 'Beginning'], { weights: [2, 5, 3, 1] }),
    ],
  }),
};
