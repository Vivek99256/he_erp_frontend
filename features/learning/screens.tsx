import { c, cards, custom, f, k, list, report, tabs } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';
import { Attainment } from './attainment';
import { CoPoMapping } from './co-po-mapping';
import { OBE_COURSES, POS } from './obe-data';

const COURSES = ['Operating Systems', 'Database Systems', 'Machine Learning', 'Computer Networks', 'Software Engineering', 'Engineering Mathematics', 'Fluid Mechanics', 'Business Law'];
const PROGRAMS = ['B.Tech Computer Science', 'B.Tech Mechanical', 'B.Tech Electronics', 'MBA'];

/** learning screens. Keys are operation ids from config/navigation.ts. */
export const learningScreens: ScreenMap = {
  // ───────── Learning management (legacy: lms/ 49 controllers) ─────────
  'learning.lms.content': list({
    title: 'Content library',
    description: 'Lecture videos, notes, slides and links organised by course, chapter and topic.',
    kpis: [k.count('Content items'), k.countWhere('Published', 'status', 'Published'), k.sum('Total views', 'views'), k.countWhere('Drafts', 'status', 'Draft')],
    segments: { key: 'type', values: ['Video', 'PDF notes', 'Slides', 'Link', 'Interactive'] },
    searchPlaceholder: 'Search title, course or chapter',
    actions: [{ label: 'Upload content', icon: 'Upload', variant: 'primary', message: 'Upload content (sample)' }, { label: 'Bulk chapter upload', icon: 'FileSpreadsheet', message: 'Bulk chapter upload (sample)' }],
    rowActions: [{ label: 'Open', icon: 'ExternalLink' }, { label: 'Edit details', icon: 'Pencil' }, { label: 'Archive', icon: 'Archive', destructive: true }],
    count: 40,
    cols: [
      c.text('title', 'Title', ['Process scheduling explained', 'ER diagrams in 20 minutes', 'Gradient descent walkthrough', 'TCP congestion control notes', 'Agile and Scrum slides', 'Laplace transforms revision', 'Bernoulli equation problems', 'Contract formation case notes']),
      c.pick('type', 'Type', ['Video', 'PDF notes', 'Slides', 'Link', 'Interactive'], { weights: [4, 4, 3, 1, 1] }),
      c.pick('course', 'Course', COURSES),
      c.text('chapter', 'Chapter', ['Unit 1 Introduction', 'Unit 2 Core concepts', 'Unit 3 Algorithms', 'Unit 4 Applications', 'Unit 5 Case studies']),
      c.faculty('faculty', 'Uploaded by'),
      c.num('views', 'Views', [0, 1800]),
      c.date('published', 'Published on', ['2026-07-15', '2026-12-05']),
      c.status('status', 'Status', ['Published', 'Draft', 'Archived'], [8, 2, 1]),
    ],
  }),

  'learning.lms.assignments': list({
    title: 'Assignments',
    description: 'Assignments set by faculty with due dates, submission rate and evaluation progress.',
    kpis: [k.count('Assignments'), k.countWhere('Open', 'status', 'Open'), k.avg('Average submission rate', 'submitted', '%'), k.countWhere('Closed', 'status', 'Closed')],
    segments: { key: 'status', values: ['Open', 'Closed', 'Draft'] },
    actions: [{ label: 'New assignment', icon: 'Plus', variant: 'primary', message: 'New assignment (sample)' }],
    rowActions: [{ label: 'View submissions', icon: 'Inbox' }, { label: 'Extend due date', icon: 'CalendarPlus' }, { label: 'Close assignment', icon: 'Lock', destructive: true }],
    count: 30,
    cols: [
      c.id('no', 'Assignment', 'AS-'),
      c.text('title', 'Title', ['Scheduling simulator', 'Library database design', 'Linear regression lab', 'Subnetting worksheet', 'SRS document', 'Differential equations set', 'Pipe flow problems', 'Moot court brief']),
      c.pick('course', 'Course', COURSES),
      c.faculty('faculty', 'Set by'),
      c.date('due', 'Due date', ['2026-12-10', '2027-01-15']),
      c.num('marks', 'Max marks', [10, 50]),
      c.pct('submitted', 'Submitted', [30, 100], 50),
      c.pct('evaluated', 'Evaluated', [0, 100]),
      c.status('status', 'Status', ['Open', 'Closed', 'Draft'], [5, 4, 1]),
    ],
  }),

  'learning.lms.tests': list({
    title: 'Online tests',
    description: 'Timed objective and mixed tests with auto evaluation, built from the question bank.',
    kpis: [k.count('Tests'), k.countWhere('Scheduled', 'status', 'Scheduled'), k.countWhere('Ongoing', 'status', 'Ongoing'), k.avg('Average score', 'avg', '%')],
    segments: { key: 'status', values: ['Scheduled', 'Ongoing', 'Completed', 'Draft'] },
    actions: [{ label: 'Create test', icon: 'Plus', variant: 'primary', message: 'Create online test (sample)' }, { label: 'Question bank', icon: 'Library', message: 'Open question bank (sample)' }],
    rowActions: [{ label: 'View results', icon: 'BarChart3' }, { label: 'Question-wise report', icon: 'ListChecks' }, { label: 'Duplicate', icon: 'Copy' }],
    count: 28,
    cols: [
      c.id('no', 'Test', 'OT-'),
      c.text('title', 'Title', ['Unit test 1', 'Quiz: Normalisation', 'Mock end-semester', 'Weekly quiz', 'Lab viva test', 'Practice set']),
      c.pick('course', 'Course', COURSES),
      c.pick('kind', 'Question types', ['Multiple choice', 'Mixed', 'Descriptive']),
      c.num('questions', 'Questions', [10, 60]),
      c.num('duration', 'Duration (min)', [20, 120]),
      c.date('date', 'Date', ['2026-11-20', '2027-01-20']),
      c.num('attempts', 'Attempts', [0, 190]),
      c.pct('avg', 'Average score', [38, 86], 45),
      c.status('status', 'Status', ['Scheduled', 'Ongoing', 'Completed', 'Draft'], [3, 1, 6, 2]),
    ],
  }),

  'learning.lms.flashcards': cards({
    title: 'Flashcards',
    description: 'Revision decks published by faculty. Students study cards and mark the ones they know.',
    kpis: [k.text('Decks', '6'), k.text('Cards', '284'), k.text('Active learners', '241'), k.text('Average mastery', '63%')],
    actions: [{ label: 'New deck', icon: 'Plus', variant: 'primary', message: 'New flashcard deck (sample)' }],
    columns: 3,
    items: [
      { title: 'Operating systems key terms', subtitle: 'CS501, Dr. Meera Iyer', status: 'Published', progress: 72, meta: [['Cards', '54'], ['Learners', '112']], actionLabel: 'Open deck', message: 'Open deck (sample)' },
      { title: 'SQL commands quick recall', subtitle: 'CS502, Prof. Arjun Reddy', status: 'Published', progress: 81, meta: [['Cards', '40'], ['Learners', '98']], actionLabel: 'Open deck' },
      { title: 'Machine learning metrics', subtitle: 'CS503, Dr. Isha Menon', status: 'Published', progress: 49, meta: [['Cards', '36'], ['Learners', '77']], actionLabel: 'Open deck' },
      { title: 'Network protocols', subtitle: 'CS504, Prof. Karan Das', status: 'Draft', progress: 0, meta: [['Cards', '48'], ['Learners', '0']], actionLabel: 'Edit deck' },
      { title: 'Thermodynamics laws and formulas', subtitle: 'ME301, Dr. Rahul Joshi', status: 'Published', progress: 66, meta: [['Cards', '62'], ['Learners', '84']], actionLabel: 'Open deck' },
      { title: 'Business law landmark cases', subtitle: 'MBA204, Prof. Nisha Shah', status: 'Published', progress: 58, meta: [['Cards', '44'], ['Learners', '51']], actionLabel: 'Open deck' },
    ],
  }),

  'learning.lms.counselling': list({
    title: 'Counselling',
    description: 'Academic and career counselling sessions between students and counsellors, with follow-ups.',
    kpis: [k.count('Sessions'), k.countWhere('Scheduled', 'status', 'Scheduled'), k.countWhere('Completed', 'status', 'Completed'), k.countWhere('Follow-up needed', 'followup', 'Yes')],
    segments: { key: 'status', values: ['Scheduled', 'Completed', 'Cancelled'] },
    searchPlaceholder: 'Search student or counsellor',
    actions: [{ label: 'Book session', icon: 'CalendarPlus', variant: 'primary', message: 'Book counselling session (sample)' }],
    rowActions: [{ label: 'View notes', icon: 'FileText' }, { label: 'Reschedule', icon: 'CalendarClock' }, { label: 'Cancel session', icon: 'Ban', destructive: true }],
    count: 30,
    cols: [
      c.person('student', 'Student'),
      c.faculty('counsellor', 'Counsellor'),
      c.pick('topic', 'Topic', ['Low attendance', 'Exam stress', 'Career guidance', 'Higher studies', 'Backlog planning', 'Personal concern']),
      c.pick('mode', 'Mode', ['In person', 'Online', 'Phone'], { weights: [5, 3, 1] }),
      c.date('date', 'Session date', ['2026-11-25', '2027-01-10']),
      c.pick('followup', 'Follow-up needed', ['No', 'Yes'], { weights: [3, 2] }),
      c.status('status', 'Status', ['Scheduled', 'Completed', 'Cancelled'], [3, 6, 1]),
    ],
  }),

  'learning.lms.reports': report({
    title: 'Learning reports',
    description: 'Engagement and performance across content, assignments and online tests.',
    filters: [f.select('program', 'Program', PROGRAMS), f.select('course', 'Course', COURSES.slice(0, 5)), f.daterange('range', 'Period')],
    kpis: [k.count('Students'), k.avg('Average content completion', 'completion', '%'), k.avg('Average test score', 'score', '%'), k.countWhere('Inactive for 14 days', 'activity', 'Inactive')],
    chart: { kind: 'bar', title: 'Average content completion by course', groupBy: 'course', value: { agg: 'avg', key: 'completion' }, label: 'Completion (%)' },
    count: 44,
    cols: [
      c.person('student', 'Student'),
      c.pick('program', 'Program', PROGRAMS),
      c.pick('course', 'Course', COURSES.slice(0, 5)),
      c.num('logins', 'Logins', [2, 60]),
      c.pct('completion', 'Content completed', [10, 100], 40),
      c.pct('assign', 'Assignments submitted', [20, 100], 50),
      c.num('score', 'Average test score (%)', [30, 96]),
      c.date('last', 'Last active', ['2026-11-20', '2026-12-14']),
      c.status('activity', 'Activity', ['Active', 'Inactive'], [6, 1]),
    ],
  }),

  // ───────── Outcome-based education (legacy: OBE/ CoPoMapping, addCourseCO, coPOView) ─────────
  'learning.obe.outcomes': tabs({
    title: 'Program outcomes',
    description: 'Program outcomes and program specific outcomes, with the course outcomes defined under each course.',
    tabs: [
      {
        id: 'po', label: 'Program outcomes', screen: list({
          selectable: false, exportName: 'program-outcomes', searchPlaceholder: 'Search outcome',
          kpis: [k.text('Program outcomes', '12', 'NBA graduate attributes'), k.text('Specific outcomes', '3', 'B.Tech Computer Science'), k.text('Attainment target', '60%'), k.text('Last reviewed', '12 Aug 2026')],
          actions: [{ label: 'Add outcome', icon: 'Plus', variant: 'primary', message: 'Add program outcome (sample)' }],
          rowActions: [{ label: 'Edit outcome', icon: 'Pencil' }, { label: 'View mapped courses', icon: 'Link2' }],
          cols: [c.text('code', 'Code'), c.text('title', 'Outcome'), c.text('text', 'Statement'), c.num('courses', 'Courses mapped'), c.num('target', 'Target (%)'), c.status('status', 'Status', ['Active', 'Draft'])],
          rows: POS.map((p, i) => ({ id: `po-${i}`, code: p.code, title: p.title, text: p.text, courses: 6 + ((i * 7) % 14), target: 60, status: 'Active' })),
        }),
      },
      {
        id: 'co', label: 'Course outcomes', screen: list({
          exportName: 'course-outcomes', count: 24, searchPlaceholder: 'Search course or coordinator',
          kpis: [k.count('Course outcome sets'), k.sum('Students', 'students'), k.countWhere('Lecture', 'type', 'Lecture'), k.countWhere('Lab', 'type', 'Lab')],
          actions: [{ label: 'Add course outcomes', icon: 'Plus', variant: 'primary', message: 'Add course outcomes (sample)' }],
          rowActions: [{ label: 'Edit outcomes', icon: 'Pencil' }, { label: 'Open CO-PO mapping', icon: 'Grid3x3' }],
          cols: [
            c.text('code', 'Course code', OBE_COURSES.map((x) => x.code).concat(['CS504', 'CS505', 'ME301', 'EC302', 'MB204'])),
            c.pick('course', 'Course', COURSES),
            c.pick('program', 'Program', PROGRAMS),
            c.pick('sem', 'Semester', ['3', '4', '5', '6']),
            c.faculty('coordinator', 'Course coordinator'),
            c.pick('type', 'Type', ['Lecture', 'Lab', 'Tutorial'], { weights: [5, 2, 1] }),
            c.num('cos', 'Course outcomes', [4, 6]),
            c.num('students', 'Students', [48, 190]),
            c.status('status', 'Status', ['Active', 'Draft'], [5, 1]),
          ],
        }),
      },
    ],
  }),

  'learning.obe.mapping': custom(CoPoMapping),
  'learning.obe.attainment': custom(Attainment),

  // ───────── Campus bazar (legacy: bazar/ bulk upload of position, margin and P&L sheets) ─────────
  'learning.bazar.catalogue': list({
    title: 'Catalogue',
    description: 'Items students and staff can buy on campus: stationery, lab wear, books and merchandise.',
    banner: { variant: 'info', title: 'Reference app note', text: 'In he_erp the bazar module only uploads trading position, margin and profit and loss sheets in bulk. This catalogue is a proposed campus store design.' },
    kpis: [k.count('Items'), k.countWhere('Active', 'status', 'Active'), k.countWhere('Low stock', 'status', 'Needs attention'), k.sumMoney('Stock value', 'value')],
    segments: { key: 'category', values: ['Stationery', 'Lab wear', 'Books', 'Merchandise', 'Uniform'] },
    searchPlaceholder: 'Search item or SKU',
    actions: [{ label: 'Add item', icon: 'Plus', variant: 'primary', message: 'Add catalogue item (sample)' }],
    rowActions: [{ label: 'Edit item', icon: 'Pencil' }, { label: 'Update stock', icon: 'PackagePlus' }, { label: 'Deactivate', icon: 'Ban', destructive: true }],
    count: 30,
    cols: [
      c.id('sku', 'SKU', 'BZ-'),
      c.text('name', 'Item', ['Engineering drawing kit', 'Lab coat', 'Record book', 'Campus hoodie', 'Scientific calculator', 'ID card holder', 'Workshop apron', 'Notebook pack of 6', 'College tie', 'Reference textbook']),
      c.pick('category', 'Category', ['Stationery', 'Lab wear', 'Books', 'Merchandise', 'Uniform']),
      c.money('price', 'Price', [40, 2400]),
      c.num('stock', 'In stock', [0, 400]),
      c.money('value', 'Stock value', [2000, 90000], { filter: false }),
      c.text('vendor', 'Vendor', ['Shree Stationers', 'Campus Textiles', 'Orient Books', 'Casio distributor', 'Universal Uniforms']),
      c.status('status', 'Status', ['Active', 'Needs attention', 'Inactive'], [8, 2, 1]),
    ],
  }),

  'learning.bazar.orders': list({
    title: 'Orders',
    description: 'Orders placed at the campus store, with payment mode and pick-up status.',
    banner: { variant: 'info', title: 'Reference app note', text: 'This is a proposed design. The reference app has no order flow for the bazar module.' },
    kpis: [k.count('Orders'), k.countWhere('Processing', 'status', 'Processing'), k.countWhere('Delivered', 'status', 'Delivered'), k.sumExact('Sales value', 'amount')],
    segments: { key: 'status', values: ['Pending', 'Processing', 'Delivered', 'Cancelled'] },
    rowActions: [{ label: 'View order', icon: 'Eye' }, { label: 'Mark delivered', icon: 'PackageCheck' }, { label: 'Cancel order', icon: 'Ban', destructive: true }],
    count: 36,
    cols: [
      c.id('no', 'Order', 'ORD-'),
      c.person('buyer', 'Placed by'),
      c.num('items', 'Items', [1, 6]),
      c.money('amount', 'Amount', [120, 6400]),
      c.pick('mode', 'Payment', ['UPI', 'Cash', 'Card', 'Wallet'], { weights: [5, 3, 1, 1] }),
      c.date('date', 'Ordered on', ['2026-12-01', '2026-12-14']),
      c.status('status', 'Status', ['Pending', 'Processing', 'Delivered', 'Cancelled'], [2, 2, 8, 1]),
    ],
  }),
};
