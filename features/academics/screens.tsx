import type { Row, ScreenMap } from '@/features/engine/types';
import { c, f, form, k, lazyCustom, list, report, tabs } from '@/features/engine/dsl';
import { PAYMENT_MODES, SUBJECTS, facultyName, rngFor } from '@/lib/mock/gen';
import { BLOOD_GROUPS, CATEGORIES, DEPT_NAMES, DIV_LIST, DOC_TYPES, ENQUIRY_SOURCES, GENDERS, HOUSES, LECTURE_PERIODS, PROGRAM_LIST, QUOTAS, ROOM_LIST, SEM_LIST, WEEKDAYS } from './data';

// ───────── shared column and field pieces ─────────
const semLabel = (s: string) => `Semester ${s}`;
const periodLabels = LECTURE_PERIODS.map((p) => `${p.title} (${p.start} - ${p.end})`);
const classCols = () => [c.pick('program', 'Program', PROGRAM_LIST), c.pick('semester', 'Sem', SEM_LIST), c.pick('division', 'Div', DIV_LIST)];
const classFilters = () => [f.select('program', 'Program', PROGRAM_LIST), f.select('semester', 'Semester', SEM_LIST), f.select('division', 'Division', DIV_LIST)];
const classFields = () => [f.select('program', 'Program', PROGRAM_LIST, { required: true }), f.select('semester', 'Semester', SEM_LIST.map(semLabel), { required: true }), f.select('division', 'Division', DIV_LIST, { required: true })];
const facultyPool = Array.from({ length: 10 }, (_, i) => facultyName(rngFor(`acad-faculty|${i}`)));
const PROFILE = '/academics/students/profile';
const CERT_TYPES = ['Bonafide', 'Character certificate', 'Transfer certificate', 'Leaving certificate', 'Migration certificate', 'Fee certificate'] as const;
const INACTIVE_REASONS = ['Transfer certificate issued', 'Discontinued studies', 'Course completed', 'Migrated'] as const;

// ───────── students ─────────
const studentCols = () => [
  c.person('name', 'Student', 'enrollment'), c.id('gr', 'GR no', 'GR-'), ...classCols(), c.num('roll', 'Roll no', [1, 72]),
  c.pick('category', 'Category', CATEGORIES), c.pick('house', 'House', HOUSES),
  c.status('fees', 'Fees', ['Paid', 'Partial', 'Due'], [5, 3, 2]),
];
const studentRowActions = [{ label: 'View profile', icon: 'Eye', href: PROFILE }, { label: 'Issue certificate', icon: 'FileText', href: '/academics/students/certificates' }, { label: 'Edit details', icon: 'Pencil', message: 'Edit student' }];
const studentKpis = [k.count('Students listed'), k.countWhere('Fees due', 'fees', 'Due'), k.countWhere('General category', 'category', 'General'), k.countWhere('Fees paid', 'fees', 'Paid')];

const enrolmentRegister = list({
  title: 'Enrolment register', description: 'Class placement for the academic year (2026-27).',
  cols: [c.person('name', 'Student', 'enrollment'), c.id('code', 'Enrolment code', 'ENR-'), ...classCols(), c.pick('quota', 'Admission quota', QUOTAS), c.pick('house', 'House', HOUSES), c.date('start', 'Start date', ['2026-06-15', '2026-08-10']), c.status('status', 'Status', ['Enrolled', 'Pending', 'Withdrawn'], [8, 2, 1])],
  segments: { key: 'status', values: ['Enrolled', 'Pending', 'Withdrawn'] }, kpis: [k.count('Enrolments'), k.countWhere('Enrolled', 'status', 'Enrolled'), k.countWhere('Pending', 'status', 'Pending'), k.countWhere('Withdrawn', 'status', 'Withdrawn')],
  rowActions: [{ label: 'View profile', icon: 'Eye', href: PROFILE }, { label: 'Change class', icon: 'ArrowRightLeft', message: 'Change class' }, { label: 'Withdraw', icon: 'UserMinus', destructive: true, message: 'Withdraw student' }],
});

const documentsList = list({
  title: 'Student documents', description: 'Uploaded documents and their verification status.',
  cols: [c.person('name', 'Student', 'enrollment'), c.pick('doc', 'Document', DOC_TYPES), c.text('file', 'File', ['marksheet-12.pdf', 'lc-scan.pdf', 'aadhaar.jpg', 'photo.png', 'caste-cert.pdf', 'migration.pdf']), c.num('size', 'Size (KB)', [120, 2400]), c.date('uploaded', 'Uploaded on', ['2026-06-01', '2026-08-12']), c.faculty('verifier', 'Verified by'), c.status('status', 'Status', ['Verified', 'Pending', 'Rejected'], [7, 3, 1])],
  segments: { key: 'status', values: ['Verified', 'Pending', 'Rejected'] }, kpis: [k.count('Documents'), k.countWhere('Verified', 'status', 'Verified'), k.countWhere('Pending', 'status', 'Pending'), k.countWhere('Rejected', 'status', 'Rejected')],
  rowActions: [{ label: 'Preview', icon: 'Eye', message: 'Open preview' }, { label: 'Verify', icon: 'BadgeCheck', message: 'Document verified' }, { label: 'Reject', icon: 'XCircle', destructive: true, message: 'Document rejected' }],
});
const missingDocs = report({
  title: 'Missing documents', description: 'Students with mandatory documents still to submit.',
  filters: [...classFilters().slice(0, 2), f.select('status', 'Reminder status', ['Pending', 'Overdue'])],
  cols: [c.person('name', 'Student', 'enrollment'), ...classCols().slice(0, 2), c.tags('missing', 'Missing documents', DOC_TYPES), c.num('count', 'Count', [1, 4]), c.date('reminded', 'Last reminder', ['2026-07-20', '2026-08-12']), c.status('status', 'Reminder status', ['Pending', 'Overdue'], [3, 2])],
  kpis: [k.count('Students with gaps'), k.countWhere('Overdue', 'status', 'Overdue'), k.sum('Documents missing', 'count')], bulkActions: [{ label: 'Send reminder to guardians', message: 'Reminders queued' }],
});

const certificatesList = list({
  title: 'Issued certificates', description: 'Bonafide, character, transfer and other certificates.',
  cols: [c.id('no', 'Certificate no', 'CRT-'), c.person('name', 'Student', 'enrollment'), c.pick('type', 'Type', CERT_TYPES), c.pick('purpose', 'Purpose', ['Bank loan', 'Passport', 'Scholarship', 'Higher studies', 'Visa']), c.date('requested', 'Requested', ['2026-07-01', '2026-08-12']), c.date('issued', 'Issued on', ['2026-07-02', '2026-08-12']), c.faculty('by', 'Issued by'), c.status('status', 'Status', ['Issued', 'Pending', 'Approved', 'Rejected'], [6, 3, 2, 1])],
  segments: { key: 'status', values: ['Issued', 'Pending', 'Approved', 'Rejected'] }, kpis: [k.count('Requests'), k.countWhere('Issued', 'status', 'Issued'), k.countWhere('Pending', 'status', 'Pending'), k.countWhere('Rejected', 'status', 'Rejected')],
  chart: { kind: 'donut', title: 'Certificates by type', groupBy: 'type' },
  rowActions: [{ label: 'Download PDF', icon: 'Download', message: 'Download certificate' }, { label: 'Approve', icon: 'BadgeCheck', message: 'Approved' }, { label: 'Cancel certificate', icon: 'XCircle', destructive: true, message: 'Certificate cancelled' }],
});
const tcRegister = list({
  title: 'Transfer certificate register', description: 'Leaving record kept for every transfer certificate.',
  cols: [c.id('tc', 'TC no', 'TC-'), c.person('name', 'Student', 'enrollment'), c.date('admitted', 'Date of admission', ['2022-06-01', '2024-08-01']), c.date('left', 'Date of leaving', ['2026-06-01', '2026-08-12']), c.pick('last', 'Last class attended', PROGRAM_LIST), c.pick('conduct', 'General conduct', ['Excellent', 'Very good', 'Good', 'Satisfactory']), c.pick('reason', 'Reason for leaving', ['Transferred to another college', 'Course completed', 'Family relocation', 'Personal reasons', 'Migration']), c.bool('dues', 'Dues cleared'), c.status('status', 'Status', ['Issued', 'Pending'], [4, 1])],
  rowActions: [{ label: 'Download PDF', icon: 'Download', message: 'Download TC' }, { label: 'Duplicate copy', icon: 'Copy', message: 'Duplicate TC requested' }],
});
const issueCertificate = form({
  title: 'Issue certificate', description: 'Create a certificate or transfer certificate for a student.', successMessage: 'Certificate request saved', submitLabel: 'Save request',
  sections: [
    { title: 'Request', fields: [f.text('student', 'Enrolment number or name', { required: true, placeholder: 'e.g. EIT261042' }), f.select('type', 'Certificate type', CERT_TYPES, { required: true }), f.select('purpose', 'Purpose', ['Bank loan', 'Passport', 'Scholarship', 'Higher studies', 'Visa', 'Other'], { required: true }), f.number('copies', 'Number of copies', { default: '1', min: 1, max: 10 }), f.date('applied', 'Date of application', { required: true }), f.date('issue', 'Date of issue')] },
    { title: 'Transfer certificate details', description: 'Only needed for transfer and leaving certificates.', fields: [f.select('last', 'Last class attended', SEM_LIST.map(semLabel)), f.select('conduct', 'General conduct', ['Excellent', 'Very good', 'Good', 'Satisfactory']), f.date('left', 'Date of leaving'), f.select('qualified', 'Qualified for promotion', ['Yes', 'No', 'Not applicable']), f.checkbox('dues', 'Dues cleared', { placeholder: 'All fees and library dues are cleared' }), f.textarea('reason', 'Reason for leaving'), f.textarea('remarks', 'Remarks')] },
  ],
});

const healthRecords = list({
  title: 'Health records', description: 'Health profile captured at admission and updated at the yearly check-up.',
  cols: [c.person('name', 'Student', 'enrollment'), ...classCols().slice(0, 2), c.pick('blood', 'Blood group', BLOOD_GROUPS), c.num('height', 'Height (cm)', [148, 192]), c.num('weight', 'Weight (kg)', [42, 98]), c.pick('vision', 'Vision', ['Normal', 'Glasses', 'Contact lenses']), c.pick('condition', 'Known condition', ['None', 'None', 'None', 'Asthma', 'Diabetes', 'Allergy', 'Epilepsy']), c.date('checkup', 'Last check-up', ['2025-08-01', '2026-08-10']), c.status('status', 'Status', ['Healthy', 'Needs attention'], [8, 1])],
  kpis: [k.count('Records'), k.countWhere('Needs attention', 'status', 'Needs attention'), k.avg('Average height', 'height', ' cm'), k.avg('Average weight', 'weight', ' kg')], rowActions: [{ label: 'View record', icon: 'Eye', message: 'Open health record' }, { label: 'Add check-up', icon: 'Plus', message: 'Add check-up' }],
});
const infirmaryVisits = list({
  title: 'Infirmary visits', description: 'Students attended at the campus infirmary.',
  cols: [c.id('no', 'Visit no', 'INF-'), c.person('name', 'Student', 'enrollment'), c.date('date', 'Date', ['2026-06-15', '2026-08-12']), c.pick('complaint', 'Complaint', ['Fever', 'Headache', 'Stomach ache', 'Sports injury', 'Allergic reaction', 'Cold and cough']), c.pick('treatment', 'Treatment', ['Medication given', 'Rest advised', 'First aid', 'Referred to hospital']), c.person('nurse', 'Attended by', 'none'), c.bool('parent', 'Guardian informed'), c.status('status', 'Status', ['Completed', 'Open'], [6, 1])],
  kpis: [k.count('Visits'), k.countWhere('Open cases', 'status', 'Open'), k.countWhere('Sports injury', 'complaint', 'Sports injury')], chart: { kind: 'donut', title: 'Visits by complaint', groupBy: 'complaint' },
});
const vaccinations = list({
  title: 'Vaccination register', description: 'Vaccination history and upcoming doses.',
  cols: [c.person('name', 'Student', 'enrollment'), c.pick('vaccine', 'Vaccine', ['Hepatitis B', 'Tetanus', 'COVID-19 booster', 'Typhoid', 'MMR']), c.pick('dose', 'Dose', ['Dose 1', 'Dose 2', 'Booster']), c.date('given', 'Given on', ['2024-01-01', '2026-08-01']), c.date('next', 'Next due', ['2026-08-15', '2027-08-01']), c.status('status', 'Status', ['Completed', 'Due soon', 'Overdue'], [6, 2, 1])],
  segments: { key: 'status', values: ['Completed', 'Due soon', 'Overdue'] },
});
const addHealth = form({
  title: 'Add health record', successMessage: 'Health record saved', submitLabel: 'Save record',
  sections: [
    { title: 'Student', fields: [f.text('student', 'Enrolment number', { required: true }), f.date('date', 'Check-up date', { required: true })] },
    { title: 'Measurements', columns: 3, fields: [f.select('blood', 'Blood group', BLOOD_GROUPS, { required: true }), f.number('height', 'Height (cm)', { min: 100, max: 220 }), f.number('weight', 'Weight (kg)', { min: 25, max: 200 }), f.select('vision', 'Vision', ['Normal', 'Glasses', 'Contact lenses']), f.text('bp', 'Blood pressure', { placeholder: '120/80' }), f.select('dental', 'Dental', ['Normal', 'Needs treatment'])] },
    { title: 'History', fields: [f.textarea('allergies', 'Allergies'), f.textarea('conditions', 'Known conditions and medication'), f.phone('emergency', 'Emergency contact', { required: true }), f.checkbox('consent', 'Consent', { placeholder: 'Guardian has consented to share this record with the infirmary', required: true })] },
  ],
});

const strengthReport = report({
  title: 'Class strength', description: 'Sanctioned seats, boys, girls and vacancy by class.',
  filters: classFilters(), exportName: 'student-strength',
  cols: [...classCols(), c.num('boys', 'Boys', [18, 40]), c.num('girls', 'Girls', [12, 34]), c.num('total', 'Total', [0, 0], { gen: (_r, _i, row) => Number(row.boys) + Number(row.girls) }), c.num('capacity', 'Capacity', [60, 72]), c.num('vacancy', 'Vacancy', [0, 0], { gen: (_r, _i, row) => Math.max(0, Number(row.capacity) - Number(row.total)) }), c.pct('fill', 'Seat fill', [70, 100], 75, { gen: (_r, _i, row) => Math.min(100, Math.round((Number(row.total) / Number(row.capacity)) * 100)) })],
  count: 24, kpis: [k.sum('Total students', 'total'), k.sum('Boys', 'boys'), k.sum('Girls', 'girls'), k.sum('Vacant seats', 'vacancy')], chart: { kind: 'hbar', title: 'Students by program', groupBy: 'program', value: { agg: 'sum', key: 'total' } },
});
const categoryReport = report({
  title: 'Category-wise count', description: 'Students by reservation category.',
  filters: classFilters().slice(0, 2), exportName: 'category-wise-students',
  cols: [c.pick('program', 'Program', PROGRAM_LIST), c.pick('semester', 'Sem', SEM_LIST), c.num('general', 'General', [20, 48]), c.num('obc', 'OBC', [8, 24]), c.num('sc', 'SC', [2, 12]), c.num('st', 'ST', [1, 8]), c.num('ews', 'EWS', [2, 10]), c.num('total', 'Total', [0, 0], { gen: (_r, _i, row) => ['general', 'obc', 'sc', 'st', 'ews'].reduce((a, key) => a + Number(row[key]), 0) })],
  count: 16, kpis: [k.sum('General', 'general'), k.sum('OBC', 'obc'), k.sum('SC', 'sc'), k.sum('EWS', 'ews')],
});
const inactiveReport = report({
  title: 'Inactive students', description: 'Students who left, were withdrawn or are on a long break.',
  filters: [f.select('program', 'Program', PROGRAM_LIST), f.select('reason', 'Reason', INACTIVE_REASONS)], exportName: 'inactive-students',
  cols: [c.person('name', 'Student', 'enrollment'), c.pick('program', 'Program', PROGRAM_LIST), c.pick('semester', 'Last sem', SEM_LIST), c.pick('reason', 'Reason', INACTIVE_REASONS), c.date('date', 'Inactive since', ['2025-08-01', '2026-08-10']), c.status('tc', 'TC status', ['Issued', 'Pending', 'Not started'], [5, 2, 3])],
  kpis: [k.count('Inactive students'), k.countWhere('TC issued', 'tc', 'Issued'), k.countWhere('TC pending', 'tc', 'Pending')],
});

// ───────── admissions ─────────
const enquiryStages = ['New', 'Open', 'Registered', 'Applied', 'Admitted', 'Lost'] as const;
const admissionStages = ['Draft', 'Applied', 'Under review', 'Shortlisted', 'Selected', 'Waitlisted', 'Rejected', 'Admitted'] as const;
const counsellors = ['Dr. Kavita Rao', 'Prof. Sandeep Joshi', 'Ms. Nisha Verma', 'Mr. Harsh Desai'];
const outcomes = ['Interested', 'Call back', 'Not reachable', 'Not interested', 'Visit scheduled'] as const;

const funnelReport = report({
  title: 'Admission funnel', description: 'Enquiry to admission conversion by program and source.',
  filters: [f.select('program', 'Program', PROGRAM_LIST), f.select('source', 'Source', ENQUIRY_SOURCES), f.daterange('range', 'Enquiry period')], exportName: 'admission-funnel',
  cols: [c.pick('program', 'Program', PROGRAM_LIST), c.pick('source', 'Source', ENQUIRY_SOURCES), c.num('enquiries', 'Enquiries', [30, 260]), c.num('applications', 'Applications', [0, 0], { gen: (r, _i, row) => Math.round(Number(row.enquiries) * (r.int(35, 60) / 100)) }), c.num('selected', 'Selected', [0, 0], { gen: (r, _i, row) => Math.round(Number(row.applications) * (r.int(45, 75) / 100)) }), c.num('admitted', 'Admitted', [0, 0], { gen: (r, _i, row) => Math.round(Number(row.selected) * (r.int(60, 92) / 100)) }), c.pct('conv', 'Conversion', [0, 100], 10, { gen: (_r, _i, row) => Math.round((Number(row.admitted) / Number(row.enquiries)) * 100) }), c.money('fees', 'Admission fees collected', [100000, 4200000])],
  count: 20, kpis: [k.sum('Enquiries', 'enquiries'), k.sum('Applications', 'applications'), k.sum('Admitted', 'admitted'), k.sumMoney('Fees collected', 'fees')], chart: { kind: 'hbar', title: 'Admitted by program', groupBy: 'program', value: { agg: 'sum', key: 'admitted' } },
});
const followUpReport = report({
  title: 'Enquiry follow-up', description: 'Follow-up calls and outcomes by counsellor.',
  filters: [f.select('counsellor', 'Counsellor', counsellors), f.select('outcome', 'Outcome', outcomes), f.daterange('range', 'Follow-up period')], exportName: 'enquiry-followup',
  cols: [c.id('no', 'Enquiry no', 'ENQ-'), c.person('name', 'Applicant', 'phone'), c.text('counsellor', 'Counsellor', counsellors), c.date('last', 'Last contact', ['2026-07-25', '2026-08-12']), c.date('next', 'Next follow-up', ['2026-08-12', '2026-09-05']), c.pick('outcome', 'Outcome', outcomes), c.num('calls', 'Calls made', [1, 7]), c.status('status', 'Status', ['Open', 'Scheduled', 'Lost'], [4, 3, 1])],
  kpis: [k.count('Follow-ups'), k.countWhere('Visit scheduled', 'outcome', 'Visit scheduled'), k.countWhere('Not reachable', 'outcome', 'Not reachable'), k.avg('Calls per enquiry', 'calls')], chart: { kind: 'donut', title: 'Outcomes', groupBy: 'outcome' },
});
const registrationReport = report({
  title: 'Registration and fees', description: 'Registration fees received during admission.',
  filters: [f.select('program', 'Program', PROGRAM_LIST), f.select('mode', 'Payment mode', PAYMENT_MODES), f.daterange('range', 'Payment period')], exportName: 'registration-fees',
  cols: [c.id('reg', 'Registration no', 'REG-'), c.person('name', 'Applicant', 'none'), c.pick('program', 'Program', PROGRAM_LIST), c.money('amount', 'Amount', [2000, 5000]), c.pick('mode', 'Mode', PAYMENT_MODES), c.date('date', 'Paid on', ['2026-05-01', '2026-08-12']), c.status('status', 'Status', ['Paid', 'Pending', 'Bounced'], [8, 2, 1])],
  kpis: [k.count('Registrations'), k.sumExact('Fees received', 'amount'), k.countWhere('Pending', 'status', 'Pending'), k.countWhere('Bounced cheques', 'status', 'Bounced')], chart: { kind: 'bar', title: 'Fees by payment mode', groupBy: 'mode', value: { agg: 'sum', key: 'amount' } },
});

// ───────── programs ─────────
const programRows: Row[] = [
  ['BTCS', 'B.Tech Computer Science', 'Computer Science', 'Undergraduate', 4, 180, 702], ['BTME', 'B.Tech Mechanical', 'Mechanical', 'Undergraduate', 4, 120, 455], ['BTEC', 'B.Tech Electronics', 'Electronics', 'Undergraduate', 4, 120, 431], ['BTCE', 'B.Tech Civil', 'Civil', 'Undergraduate', 4, 60, 214],
  ['BBA', 'BBA', 'Management', 'Undergraduate', 3, 120, 338], ['MBA', 'MBA', 'Management', 'Postgraduate', 2, 120, 226], ['BSPH', 'B.Sc Physics', 'Sciences', 'Undergraduate', 3, 60, 142], ['MSCH', 'M.Sc Chemistry', 'Sciences', 'Postgraduate', 2, 30, 51],
].map(([code, name, dept, level, years, intake, enrolled], i) => ({ id: `prog-${i}`, code, name, dept, level, years: `${years} years`, semesters: Number(years) * 2, intake, enrolled, fill: Math.min(100, Math.round((Number(enrolled) / (Number(intake) * Number(years))) * 100)), body: i < 4 ? 'AICTE' : 'UGC', status: i === 7 ? 'Inactive' : 'Active' }));
const topicPool = ['Introduction and fundamentals', 'Core concepts and notation', 'Problem solving techniques', 'Applications and case studies', 'Advanced topics', 'Revision and assessment'];

const divisionsList = list({
  title: 'Divisions', description: 'Class divisions with capacity, strength and class teacher.',
  cols: [...classCols(), c.faculty('teacher', 'Class teacher'), c.num('capacity', 'Capacity', [60, 72]), c.num('enrolled', 'Enrolled', [48, 72]), c.num('vacancy', 'Vacancy', [0, 0], { gen: (_r, _i, row) => Math.max(0, Number(row.capacity) - Number(row.enrolled)) }), c.pct('fill', 'Fill', [0, 0], 70, { gen: (_r, _i, row) => Math.min(100, Math.round((Number(row.enrolled) / Number(row.capacity)) * 100)) })],
  count: 20, kpis: [k.count('Divisions'), k.sum('Students enrolled', 'enrolled'), k.sum('Vacant seats', 'vacancy')], rowActions: [{ label: 'View timetable', icon: 'CalendarClock', href: '/academics/timetable/class' }, { label: 'Change class teacher', icon: 'UserCog', message: 'Change class teacher' }],
});
const practicalBatches = list({
  title: 'Practical batches', description: 'Lab batches split from a division.',
  cols: [c.text('batch', 'Batch', ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2']), ...classCols(), c.text('lab', 'Lab', ['Lab 4', 'Lab 2', 'Physics lab', 'Workshop', 'Language lab']), c.faculty('coordinator', 'Batch coordinator'), c.num('size', 'Batch size', [18, 26]), c.status('status', 'Status', ['Active', 'Inactive'], [9, 1])],
  count: 18, rowActions: [{ label: 'Edit batch', icon: 'Pencil', message: 'Edit batch' }, { label: 'Move students', icon: 'ArrowRightLeft', message: 'Move students' }],
});
const addBatch = form({
  title: 'Add batch or division', successMessage: 'Batch saved', submitLabel: 'Save batch',
  sections: [{ title: 'Class', fields: classFields() }, { title: 'Batch', fields: [f.radio('kind', 'Create', ['Division', 'Practical batch'], { default: 'Division' }), f.text('title', 'Division or batch name', { required: true, placeholder: 'e.g. D or A1' }), f.number('capacity', 'Capacity', { required: true, min: 10, max: 200 }), f.select('teacher', 'Class teacher or coordinator', facultyPool), f.select('lab', 'Lab or room', ROOM_LIST)] }],
});

// ───────── departments ─────────
const deptHods = ['Dr. Meera Iyer', 'Prof. Rajesh Kulkarni', 'Dr. Anita Menon', 'Prof. Suresh Patel', 'Dr. Priya Nair', 'Dr. Vikram Shah'];
const deptFaculty = [48, 36, 34, 22, 28, 31];
const deptRows: Row[] = DEPT_NAMES.map((d, i) => ({ id: `dept-${i}`, code: ['CSE', 'MEC', 'ECE', 'CIV', 'MGT', 'SCI'][i], name: d, hod: deptHods[i], faculty: deptFaculty[i], students: [702, 455, 431, 214, 564, 193][i], programs: [2, 1, 1, 1, 2, 2][i], labs: [9, 7, 8, 5, 0, 6][i], since: ['1998-07-01', '1998-07-01', '2001-07-01', '2004-07-01', '2008-07-01', '1998-07-01'][i], status: 'Active' }));

const hodList = list({
  title: 'Current HODs', description: 'Head of department for every department.',
  rows: DEPT_NAMES.map((d, i) => ({ id: `hod-${i}`, dept: d, hod: deptHods[i], designation: i % 2 ? 'Professor' : 'Associate professor', since: ['2022-07-01', '2024-06-15', '2023-07-01', '2021-08-01', '2025-01-10', '2022-06-01'][i], term: ['2026-06-30', '2027-06-14', '2026-06-30', '2026-07-31', '2028-01-09', '2026-09-30'][i], faculty: deptFaculty[i], status: i === 5 ? 'Expiring' : 'Active' })),
  cols: [c.text('dept', 'Department'), c.faculty('hod', 'Head of department'), c.text('designation', 'Designation'), c.date('since', 'Since'), c.date('term', 'Term ends'), c.num('faculty', 'Faculty'), c.status('status', 'Status', ['Active', 'Expiring'])],
  rowActions: [{ label: 'Reassign HOD', icon: 'UserCog', message: 'Use the Assign HOD tab' }, { label: 'View faculty', icon: 'Users', message: 'Open faculty list' }], selectable: false,
});
const hodHistory = list({
  title: 'HOD history', description: 'Previous heads of department.',
  cols: [c.pick('dept', 'Department', DEPT_NAMES), c.faculty('hod', 'Head of department'), c.date('from', 'From', ['2014-07-01', '2020-07-01']), c.date('to', 'To', ['2020-07-02', '2024-06-30']), c.pick('reason', 'Reason for change', ['Term completed', 'Retirement', 'Transfer to another role', 'Resigned'])], count: 12,
});
const assignHod = form({
  title: 'Assign HOD', successMessage: 'HOD assignment saved', submitLabel: 'Assign HOD',
  sections: [{ title: 'Assignment', fields: [f.select('dept', 'Department', DEPT_NAMES, { required: true }), f.select('hod', 'New head of department', facultyPool, { required: true }), f.date('from', 'Effective from', { required: true }), f.select('term', 'Term', ['1 year', '2 years', '3 years'], { default: '3 years' }), f.textarea('handover', 'Handover note', { helper: 'Visible to the outgoing and incoming HOD.' }), f.switch('notify', 'Notify department faculty', { default: true })] }],
});

// ───────── timetable ─────────
const roomTypes = ['Lecture hall', 'Laboratory', 'Seminar hall', 'Tutorial room'] as const;
const roomsList = list({
  title: 'Room allocation', description: 'Rooms, capacity and how much of the week they are used.',
  cols: [c.text('room', 'Room', ROOM_LIST), c.pick('type', 'Type', roomTypes), c.pick('building', 'Building', ['Block A', 'Block B', 'Block C', 'Annexe']), c.num('capacity', 'Capacity', [30, 180]), c.text('assigned', 'Home class', ['B.Tech CSE Sem 5 A', 'B.Tech Mech Sem 3 B', 'MBA Sem 1 A', 'BBA Sem 3 C', 'Shared']), c.pct('usage', 'Weekly usage', [30, 98], 40), c.bool('projector', 'Projector'), c.status('status', 'Status', ['Active', 'Needs attention', 'Inactive'], [8, 1, 1])],
  count: 14, kpis: [k.count('Rooms'), k.avg('Average usage', 'usage', '%'), k.sum('Total seats', 'capacity'), k.countWhere('Needs attention', 'status', 'Needs attention')], chart: { kind: 'hbar', title: 'Usage by building', groupBy: 'building', value: { agg: 'avg', key: 'usage' } },
  rowActions: [{ label: 'View room schedule', icon: 'CalendarClock', message: 'Open room schedule' }, { label: 'Edit room', icon: 'Pencil', message: 'Edit room' }],
});
const allocateRoom = form({
  title: 'Allocate room', successMessage: 'Room allocated', submitLabel: 'Allocate room',
  sections: [{ title: 'Room', fields: [f.select('room', 'Room', ROOM_LIST, { required: true }), f.select('purpose', 'Purpose', ['Regular lectures', 'Practical sessions', 'Exam preparation', 'Event'], { required: true })] }, { title: 'Class', fields: classFields() }, { title: 'Slots', fields: [f.checks('days', 'Days', WEEKDAYS, { required: true }), f.checks('periods', 'Periods', LECTURE_PERIODS.map((p) => p.title), { required: true }), f.date('from', 'From', { required: true }), f.date('to', 'To')] }],
});
const extraReasons = ['Syllabus completion', 'Make-up for holiday', 'Doubt clearing', 'Revision', 'Guest lecture'] as const;
const extraList = list({
  title: 'Extra lectures', description: 'Lectures added outside the regular timetable.',
  cols: [c.id('no', 'Reference', 'XL-'), c.date('date', 'Date', ['2026-08-05', '2026-09-05']), c.pick('period', 'Period', periodLabels), c.text('subject', 'Subject', SUBJECTS), c.faculty('faculty', 'Faculty'), ...classCols().slice(0, 2), c.pick('room', 'Room', ROOM_LIST), c.pick('reason', 'Reason', extraReasons), c.status('status', 'Status', ['Scheduled', 'Completed', 'Cancelled'], [5, 4, 1])],
  segments: { key: 'status', values: ['Scheduled', 'Completed', 'Cancelled'] }, kpis: [k.count('Extra lectures'), k.countWhere('Scheduled', 'status', 'Scheduled'), k.countWhere('Completed', 'status', 'Completed'), k.countWhere('Cancelled', 'status', 'Cancelled')],
  rowActions: [{ label: 'Reschedule', icon: 'CalendarClock', message: 'Reschedule' }, { label: 'Cancel lecture', icon: 'XCircle', destructive: true, message: 'Lecture cancelled' }],
});
const extraForm = form({
  title: 'Assign extra lecture', successMessage: 'Extra lecture scheduled', submitLabel: 'Schedule lecture',
  sections: [{ title: 'Class', fields: classFields() }, { title: 'Lecture', fields: [f.date('date', 'Date', { required: true }), f.select('period', 'Period', periodLabels, { required: true }), f.select('subject', 'Subject', SUBJECTS, { required: true }), f.select('faculty', 'Faculty', facultyPool, { required: true }), f.select('room', 'Room', ROOM_LIST, { required: true }), f.select('reason', 'Reason', extraReasons, { required: true }), f.switch('notify', 'Notify students and faculty', { default: true })] }],
});
const ttClassReport = report({
  title: 'Class-wise', description: 'Lectures, practicals and free periods per class.', filters: classFilters(), exportName: 'timetable-class-wise',
  cols: [...classCols(), c.num('lectures', 'Theory lectures', [20, 30]), c.num('practical', 'Practical sessions', [2, 8]), c.num('free', 'Free periods', [0, 8]), c.num('clashes', 'Open clashes', [0, 3]), c.pct('coverage', 'Slots filled', [78, 100], 85), c.status('status', 'Status', ['Published', 'Draft'], [4, 1])],
  count: 24, kpis: [k.count('Classes'), k.countWhere('Published', 'status', 'Published'), k.countWhere('Draft', 'status', 'Draft'), k.sum('Open clashes', 'clashes')],
});
const ttFacultyReport = report({
  title: 'Faculty workload', description: 'Teaching hours per week against the sanctioned load.', filters: [f.select('dept', 'Department', DEPT_NAMES)], exportName: 'timetable-faculty-workload',
  cols: [c.faculty('faculty', 'Faculty'), c.pick('dept', 'Department', DEPT_NAMES), c.num('theory', 'Theory hours', [6, 16]), c.num('practical', 'Practical hours', [0, 8]), c.num('total', 'Total hours', [0, 0], { gen: (_r, _i, row) => Number(row.theory) + Number(row.practical) }), c.num('sanctioned', 'Sanctioned', [16, 20]), c.pct('load', 'Load', [0, 0], undefined, { gen: (_r, _i, row) => Math.min(120, Math.round((Number(row.total) / Number(row.sanctioned)) * 100)) }), c.status('status', 'Status', ['Healthy', 'Needs attention'], [4, 1])],
  count: 24, kpis: [k.count('Faculty'), k.avg('Average hours', 'total'), k.countWhere('Needs attention', 'status', 'Needs attention')], chart: { kind: 'hbar', title: 'Average weekly hours by department', groupBy: 'dept', value: { agg: 'avg', key: 'total' } },
});
const ttRoomReport = report({
  title: 'Room utilisation', description: 'Hours used per week by room.', filters: [f.select('type', 'Room type', roomTypes)], exportName: 'timetable-room-utilisation',
  cols: [c.pick('room', 'Room', ROOM_LIST), c.pick('type', 'Type', roomTypes), c.num('available', 'Available hours', [36, 36]), c.num('used', 'Hours used', [8, 36]), c.pct('usage', 'Utilisation', [0, 0], 40, { gen: (_r, _i, row) => Math.round((Number(row.used) / Number(row.available)) * 100) }), c.num('clashes', 'Clashes', [0, 2])],
  count: 14, kpis: [k.count('Rooms'), k.avg('Average utilisation', 'usage', '%'), k.sum('Clashes', 'clashes')], chart: { kind: 'bar', title: 'Utilisation by room type', groupBy: 'type', value: { agg: 'avg', key: 'usage' } },
});

// ───────── attendance ─────────
const shortageList = list({
  title: 'Shortage list', description: 'Students below the 75% attendance requirement.',
  cols: [c.person('name', 'Student', 'enrollment'), ...classCols(), c.num('held', 'Lectures held', [60, 96]), c.num('attended', 'Attended', [0, 0], { gen: (r, _i, row) => Math.round(Number(row.held) * (r.int(42, 74) / 100)) }), c.pct('pct', 'Attendance', [0, 0], 75, { gen: (_r, _i, row) => Math.round((Number(row.attended) / Number(row.held)) * 100) }), c.num('needed', 'Lectures to reach 75%', [0, 0], { gen: (_r, _i, row) => Math.max(0, 3 * Number(row.held) - 4 * Number(row.attended)) }), c.bool('notified', 'Guardian notified'), c.status('status', 'Status', ['Shortage', 'Due soon'], undefined, { gen: (_r, _i, row) => (Number(row.pct) < 65 ? 'Shortage' : 'Due soon') })],
  count: 30, segments: { key: 'status', values: ['Shortage', 'Due soon'] }, kpis: [k.count('Students below 75%'), k.countWhere('Below 65%', 'status', 'Shortage'), k.countWhere('Guardian notified', 'notified', 'true'), k.avg('Average attendance', 'pct', '%')],
  chart: { kind: 'hbar', title: 'Shortage by program', groupBy: 'program' }, bulkActions: [{ label: 'Notify guardians', message: 'Notices queued' }, { label: 'Export selected' }],
  actions: [{ label: 'Notify all guardians', icon: 'MessageSquare', message: 'Notices queued for all listed students' }],
  rowActions: [{ label: 'View profile', icon: 'Eye', href: PROFILE }, { label: 'Notify guardian', icon: 'MessageSquare', message: 'Guardian notified' }],
});
const subjectReport = report({
  title: 'Subject-wise', description: 'Attendance by subject and faculty.', filters: classFilters(), exportName: 'attendance-subject-wise',
  cols: [c.text('subject', 'Subject', SUBJECTS), c.faculty('faculty', 'Faculty'), ...classCols(), c.num('held', 'Lectures held', [28, 64]), c.pct('avg', 'Average attendance', [62, 96], 75), c.num('below', 'Students below 75%', [0, 14]), c.num('best', 'Highest %', [92, 100]), c.num('worst', 'Lowest %', [32, 70])],
  count: 30, kpis: [k.count('Subjects'), k.avg('Average attendance', 'avg', '%'), k.sum('Students below 75%', 'below')], chart: { kind: 'hbar', title: 'Average attendance by program', groupBy: 'program', value: { agg: 'avg', key: 'avg' } },
});
const dayReport = report({
  title: 'Day-wise', description: 'Daily attendance for every class.', filters: [...classFilters().slice(0, 2), f.daterange('range', 'Date range')], exportName: 'attendance-day-wise',
  cols: [c.date('date', 'Date', ['2026-06-01', '2026-08-12']), ...classCols(), c.num('present', 'Present', [34, 70]), c.num('absent', 'Absent', [0, 18]), c.num('late', 'Late', [0, 6]), c.pct('pct', 'Attendance', [64, 99], 75)],
  count: 60, kpis: [k.count('Class days'), k.avg('Average attendance', 'pct', '%'), k.sum('Absences', 'absent')], chart: { kind: 'bar', title: 'Average attendance by month', groupBy: 'date', value: { agg: 'avg', key: 'pct' } },
});
const complianceReport = report({
  title: 'Marking compliance', description: 'Lectures where attendance was not marked on time.', filters: [f.select('dept', 'Department', DEPT_NAMES)], exportName: 'attendance-compliance',
  cols: [c.faculty('faculty', 'Faculty'), c.pick('dept', 'Department', DEPT_NAMES), c.num('scheduled', 'Lectures scheduled', [40, 90]), c.num('marked', 'Attendance marked', [0, 0], { gen: (r, _i, row) => Math.round(Number(row.scheduled) * (r.int(70, 100) / 100)) }), c.num('pending', 'Not marked', [0, 0], { gen: (_r, _i, row) => Number(row.scheduled) - Number(row.marked) }), c.pct('rate', 'Compliance', [0, 0], 90, { gen: (_r, _i, row) => Math.round((Number(row.marked) / Number(row.scheduled)) * 100) }), c.status('status', 'Status', ['Healthy', 'Needs attention'], undefined, { gen: (_r, _i, row) => (Number(row.rate) >= 90 ? 'Healthy' : 'Needs attention') })],
  count: 24, kpis: [k.count('Faculty'), k.sum('Lectures not marked', 'pending'), k.countWhere('Needs attention', 'status', 'Needs attention')],
  bulkActions: [{ label: 'Send reminder', message: 'Reminders queued' }],
});

/** Academics screens. Keys are operation ids from config/navigation.ts. */
export const academicsScreens: ScreenMap = {
  // ── students ──
  'academics.students.directory': lazyCustom(() => import('@/features/students/live-directory').then((m) => m.StudentDirectoryScreen)),
  'academics.students.add': lazyCustom(() => import('@/features/students/add-student-screen').then((m) => m.AddStudentScreen)),
  'academics.students.bulkUpdate': lazyCustom(() => import('@/features/students/bulk-update-screen').then((m) => m.BulkStudentUpdateScreen)),
  'academics.students.transfer': lazyCustom(() => import('@/features/students/transfer-screen').then((m) => m.TransferStudentScreen)),
  'academics.students.bulkBatch': lazyCustom(() => import('@/features/students/bulk-batch-screen').then((m) => m.BulkBatchScreen)),
  'academics.students.optionalSubjects': lazyCustom(() => import('@/features/students/optional-subject-screen').then((m) => m.OptionalSubjectScreen)),
  'academics.students.quotas': lazyCustom(() => import('@/features/students/master-crud-screens').then((m) => m.StudentQuotaScreen)),
  'academics.students.houses': lazyCustom(() => import('@/features/students/master-crud-screens').then((m) => m.StudentHouseScreen)),
  'academics.students.healthRecords': lazyCustom(() => import('@/features/students/health-screen').then((m) => m.StudentHealthScreen)),
  'academics.students.infirmary': lazyCustom(() => import('@/features/students/infirmary-screen').then((m) => m.StudentInfirmaryScreen)),
  'academics.students.reportRegister': list({
    title: 'Student register report',
    description: 'Enrolled students across standards and divisions.',
    searchPlaceholder: 'Search by name, enrolment or mobile',
    exportName: 'student-register-report',
    cols: [c.text('enrollment_no', 'Enrolment'), c.text('name', 'Student'), c.text('standard', 'Standard'), c.text('division', 'Div'), c.text('roll_no', 'Roll'), c.text('gender', 'Gender'), c.phone('mobile', 'Mobile'), c.text('quota', 'Quota')],
    live: {
      path: 'students/reports/register',
      totalLabel: 'Enrolled students',
      cols: [c.text('enrollment_no', 'Enrolment'), c.text('name', 'Student'), c.text('standard', 'Standard'), c.text('division', 'Div'), c.text('roll_no', 'Roll'), c.text('gender', 'Gender'), c.phone('mobile', 'Mobile'), c.text('quota', 'Quota'), c.text('city', 'City')],
      map: (r) => ({ id: String(r.id), enrollment_no: r.enrollment_no, name: r.name, standard: r.standard, division: r.division, roll_no: r.roll_no, gender: r.gender, mobile: r.mobile, quota: r.quota, city: r.city }),
    },
  }),
  'academics.students.reportStrength': list({
    title: 'Student strength report',
    description: 'Class and division-wise boys, girls and total count.',
    searchPlaceholder: 'Filter by standard or division',
    exportName: 'student-strength-report',
    cols: [c.text('standard', 'Standard'), c.text('division', 'Division'), c.num('boys', 'Boys'), c.num('girls', 'Girls'), c.num('total', 'Total')],
    live: {
      path: 'students/reports/strength',
      totalLabel: 'Class divisions',
      cols: [c.text('standard', 'Standard'), c.text('division', 'Division'), c.num('boys', 'Boys'), c.num('girls', 'Girls'), c.num('other', 'Other'), c.num('total', 'Total')],
      map: (r) => ({ id: String(r.id), standard: r.standard, division: r.division, boys: r.boys, girls: r.girls, other: r.other, total: r.total }),
    },
  }),
  'academics.students.reportInactive': list({
    title: 'Inactive students report',
    description: 'Students marked inactive or withdrawn in the current academic year.',
    searchPlaceholder: 'Search by student name or enrolment no',
    exportName: 'inactive-students-report',
    cols: [c.text('enrollment_no', 'Enrolment'), c.text('name', 'Student'), c.text('standard', 'Standard'), c.text('division', 'Div'), c.text('end_date', 'Inactive date'), c.text('remarks', 'Remarks')],
    live: {
      path: 'students/reports/inactive',
      totalLabel: 'Inactive students',
      cols: [c.text('enrollment_no', 'Enrolment'), c.text('name', 'Student'), c.text('standard', 'Standard'), c.text('division', 'Div'), c.phone('mobile', 'Mobile'), c.text('end_date', 'Inactive date'), c.text('remarks', 'Remarks')],
      map: (r) => ({ id: String(r.id), enrollment_no: r.enrollment_no, name: r.name, standard: r.standard, division: r.division, mobile: r.mobile, end_date: r.end_date, remarks: r.remarks }),
    },
  }),
  'academics.students.reportCertificates': list({
    title: 'Student certificate report',
    description: 'History of issued certificates in the current academic year.',
    searchPlaceholder: 'Search by student, enrolment or certificate type',
    exportName: 'student-certificate-report',
    cols: [c.text('certificate_number', 'Cert no'), c.text('certificate_type', 'Type'), c.text('enrollment_no', 'Enrolment'), c.text('name', 'Student'), c.text('standard', 'Standard'), c.text('created_at', 'Issued on')],
    live: {
      path: 'students/reports/certificates',
      totalLabel: 'Certificates issued',
      cols: [c.text('certificate_number', 'Cert no'), c.text('certificate_type', 'Type'), c.text('enrollment_no', 'Enrolment'), c.text('name', 'Student'), c.text('standard', 'Standard'), c.text('division', 'Div'), c.text('created_at', 'Issued on')],
      map: (r) => ({ id: String(r.id), certificate_number: r.certificate_number, certificate_type: r.certificate_type, enrollment_no: r.enrollment_no, name: r.name, standard: r.standard, division: r.division, created_at: r.created_at }),
    },
  }),
  'academics.students.reportHealth': list({
    title: 'Student health report',
    description: 'Student health check-ups and medical notes.',
    searchPlaceholder: 'Search by student, enrolment or doctor name',
    exportName: 'student-health-report',
    cols: [c.text('enrollment_no', 'Enrolment'), c.text('name', 'Student'), c.text('standard', 'Standard'), c.text('blood_group', 'Blood group'), c.text('doctor_name', 'Doctor'), c.text('date', 'Check-up date')],
    live: {
      path: 'students/reports/health',
      totalLabel: 'Health records',
      cols: [c.text('enrollment_no', 'Enrolment'), c.text('name', 'Student'), c.text('standard', 'Standard'), c.text('blood_group', 'Blood group'), c.text('doctor_name', 'Doctor'), c.phone('doctor_contact', 'Doctor contact'), c.text('date', 'Check-up date')],
      map: (r) => ({ id: String(r.id), enrollment_no: r.enrollment_no, name: r.name, standard: r.standard, blood_group: r.blood_group, doctor_name: r.doctor_name, doctor_contact: r.doctor_contact, date: r.date }),
    },
  }),
  'academics.students.reportRequests': list({
    title: 'Student request report',
    description: 'Student change and placement requests.',
    searchPlaceholder: 'Search by student, enrolment or reason',
    exportName: 'student-request-report',
    cols: [c.text('enrollment_no', 'Enrolment'), c.text('name', 'Student'), c.text('standard', 'Standard'), c.text('request_type', 'Request type'), c.text('reason', 'Reason'), c.text('created_on', 'Requested on')],
    live: {
      path: 'students/reports/requests',
      totalLabel: 'Requests',
      cols: [c.text('enrollment_no', 'Enrolment'), c.text('name', 'Student'), c.text('standard', 'Standard'), c.text('division', 'Div'), c.text('request_type', 'Request type'), c.text('reason', 'Reason'), c.text('created_on', 'Requested on')],
      map: (r) => ({ id: String(r.id), enrollment_no: r.enrollment_no, name: r.name, standard: r.standard, division: r.division, request_type: r.request_type, reason: r.reason, created_on: r.created_on }),
    },
  }),
  'academics.students.reportHomework': list({
    title: 'Student homework report',
    description: 'Assigned homework and submission status.',
    searchPlaceholder: 'Search by title, subject or student',
    exportName: 'student-homework-report',
    cols: [c.text('title', 'Title'), c.text('subject', 'Subject'), c.text('standard', 'Standard'), c.text('student', 'Student'), c.text('submission_date', 'Due date'), c.text('status', 'Status')],
    live: {
      path: 'students/reports/homework',
      totalLabel: 'Homework entries',
      cols: [c.text('title', 'Title'), c.text('subject', 'Subject'), c.text('standard', 'Standard'), c.text('division', 'Div'), c.text('student', 'Student'), c.text('date', 'Assigned'), c.text('submission_date', 'Due date'), c.text('status', 'Status')],
      map: (r) => ({ id: String(r.id), title: r.title, subject: r.subject, standard: r.standard, division: r.division, student: r.student, date: r.date, submission_date: r.submission_date, status: r.status }),
    },
  }),
  'academics.students.reportDiscipline': list({
    title: 'Student discipline report',
    description: 'Recorded discipline incidents and remarks.',
    searchPlaceholder: 'Search by student, enrolment or title',
    exportName: 'student-discipline-report',
    cols: [c.text('enrollment_no', 'Enrolment'), c.text('name', 'Student'), c.text('standard', 'Standard'), c.text('title', 'Incident'), c.text('message', 'Remarks'), c.text('date', 'Date')],
    live: {
      path: 'students/reports/discipline',
      totalLabel: 'Discipline records',
      cols: [c.text('enrollment_no', 'Enrolment'), c.text('name', 'Student'), c.text('standard', 'Standard'), c.text('title', 'Incident'), c.text('message', 'Remarks'), c.text('date', 'Date')],
      map: (r) => ({ id: String(r.id), enrollment_no: r.enrollment_no, name: r.name, standard: r.standard, title: r.title, message: r.message, date: r.date }),
    },
  }),
  'academics.students.profile': lazyCustom(() => import('@/features/students/profile-screen').then((m) => m.StudentProfile)),
  'academics.students.active': list({
    title: 'Active students', description: 'Students currently enrolled for 2026-27.', searchPlaceholder: 'Search active students',
    cols: [...studentCols(), c.pct('attendance', 'Attendance', [58, 99], 75), c.phone('mobile', 'Guardian mobile')],
    count: 48, create: { label: 'Add student', to: 'academics.students.add' }, kpis: [k.count('Active students'), k.avg('Average attendance', 'attendance', '%'), k.countWhere('Fees due', 'fees', 'Due'), k.countWhere('Fees paid', 'fees', 'Paid')], rowActions: studentRowActions, exportName: 'active-students',
    chart: { kind: 'hbar', title: 'Active students by program', groupBy: 'program' },
  }),
  'academics.students.inactive': list({
    title: 'Inactive students', description: 'Students who have left, completed or been withdrawn.',
    cols: [c.person('name', 'Student', 'enrollment'), c.id('gr', 'GR no', 'GR-'), c.pick('program', 'Program', PROGRAM_LIST), c.pick('semester', 'Last sem', SEM_LIST), c.pick('reason', 'Reason', INACTIVE_REASONS), c.date('since', 'Inactive since', ['2025-08-01', '2026-08-10']), c.status('tc', 'TC status', ['Issued', 'Pending', 'Not started'], [5, 2, 3]), c.status('status', 'Status', ['Inactive', 'Withdrawn'], [3, 1])],
    count: 24, kpis: [k.count('Inactive students'), k.countWhere('TC issued', 'tc', 'Issued'), k.countWhere('TC pending', 'tc', 'Pending'), k.countWhere('Withdrawn', 'status', 'Withdrawn')],
    rowActions: [{ label: 'View profile', icon: 'Eye', href: PROFILE }, { label: 'Reactivate', icon: 'UserCheck', message: 'Student reactivated' }, { label: 'Issue TC', icon: 'FileText', href: '/academics/students/certificates' }],
    bulkActions: [{ label: 'Reactivate selected', message: 'Students reactivated' }],
  }),
  'academics.students.enrollment': tabs({ title: 'Enrolment', description: 'Place students into a class for the academic year.', tabs: [
    { id: 'register', label: 'Enrolment register', screen: enrolmentRegister },
    { id: 'enrol', label: 'Enrol a student', screen: form({ successMessage: 'Student enrolled', submitLabel: 'Enrol student', sections: [{ title: 'Student', fields: [f.text('student', 'Enrolment number or name', { required: true }), f.select('year', 'Academic year', ['2026-27', '2025-26'], { default: '2026-27', required: true })] }, { title: 'Placement', fields: [...classFields(), f.select('quota', 'Admission quota', QUOTAS, { required: true }), f.select('house', 'House', HOUSES), f.date('start', 'Start date', { required: true }), f.money('fees', 'Admission fees'), f.textarea('remarks', 'Remarks')] }] }) },
  ] }),
  'academics.students.documents': tabs({ title: 'Documents', description: 'Collect, verify and chase student documents.', tabs: [
    { id: 'docs', label: 'Student documents', screen: documentsList }, { id: 'missing', label: 'Missing documents', screen: missingDocs },
    { id: 'upload', label: 'Upload document', screen: form({ successMessage: 'Document uploaded', submitLabel: 'Upload', sections: [{ title: 'Document', fields: [f.text('student', 'Enrolment number', { required: true }), f.select('doc', 'Document type', DOC_TYPES, { required: true }), f.file('file', 'File', { required: true, accept: '.pdf,.jpg,.jpeg,.png', maxSizeMB: 5, multiple: false }), f.textarea('remarks', 'Remarks')] }] }) },
  ] }),
  'academics.students.certificates': tabs({ title: 'Certificates and TC', description: 'Issue and track certificates and transfer certificates.', tabs: [
    { id: 'issued', label: 'Certificates', screen: certificatesList }, { id: 'tc', label: 'TC register', screen: tcRegister }, { id: 'issue', label: 'Issue certificate', screen: issueCertificate },
  ] }),
  'academics.students.idcards': lazyCustom(() => import('@/features/students/idcards-screen').then((m) => m.IdCardsScreen)),
  'academics.students.health': tabs({ title: 'Health records', description: 'Health profile, infirmary visits and vaccinations.', tabs: [
    { id: 'records', label: 'Health records', screen: healthRecords }, { id: 'infirmary', label: 'Infirmary visits', screen: infirmaryVisits }, { id: 'vaccines', label: 'Vaccinations', screen: vaccinations }, { id: 'add', label: 'Add record', screen: addHealth },
  ] }),
  'academics.students.promotion': lazyCustom(() => import('@/features/students/promotion-screen').then((m) => m.PromotionScreen)),
  'academics.students.import': lazyCustom(() => import('@/features/students/import-screen').then((m) => m.ImportScreen)),
  'academics.students.reports': tabs({ title: 'Student reports', description: 'Strength, category and inactive student reports.', tabs: [
    { id: 'strength', label: 'Class strength', screen: strengthReport }, { id: 'category', label: 'Category-wise', screen: categoryReport }, { id: 'inactive', label: 'Inactive students', screen: inactiveReport },
  ] }),

  // ── admissions ──
  'academics.admissions.enquiries': list({
    title: 'Enquiries', description: 'Walk-in, phone and online enquiries with the next follow-up.', searchPlaceholder: 'Search by name, phone or enquiry number',
    cols: [c.id('no', 'Enquiry no', 'ENQ-'), c.person('name', 'Applicant', 'phone'), c.pick('program', 'Program applied', PROGRAM_LIST), c.pick('source', 'Source', ENQUIRY_SOURCES), c.text('counsellor', 'Counsellor', counsellors), c.date('date', 'Enquiry date', ['2026-05-01', '2026-08-12']), c.date('followup', 'Next follow-up', ['2026-08-12', '2026-09-10']), c.num('calls', 'Follow-ups done', [0, 6]), c.status('stage', 'Stage', enquiryStages, [3, 5, 3, 3, 2, 2])],
    count: 48, create: { label: 'New enquiry', to: 'academics.admissions.new' }, segments: { key: 'stage', values: enquiryStages }, kpis: [k.count('Enquiries'), k.countWhere('New', 'stage', 'New'), k.countWhere('Admitted', 'stage', 'Admitted'), k.countWhere('Lost', 'stage', 'Lost')],
    chart: { kind: 'donut', title: 'Enquiries by source', groupBy: 'source' }, exportName: 'enquiries',
    actions: [{ label: 'Send follow-up SMS', icon: 'MessageSquare', message: 'Follow-up SMS queued' }],
    rowActions: [{ label: 'Log follow-up', icon: 'Phone', message: 'Follow-up logged' }, { label: 'Convert to registration', icon: 'ArrowRight', href: '/academics/admissions/registration' }, { label: 'Mark as lost', icon: 'XCircle', destructive: true, message: 'Enquiry marked as lost' }],
  }),
  'academics.admissions.applications': list({
    title: 'Applications', description: 'Applications moving through eligibility, selection and confirmation.', searchPlaceholder: 'Search by applicant or application number',
    cols: [c.id('no', 'Application no', 'APP-'), c.person('name', 'Applicant', 'email'), c.pick('program', 'Program', PROGRAM_LIST), c.date('submitted', 'Submitted', ['2026-05-10', '2026-08-12']), c.num('score', 'Entrance score', [42, 99]), c.pct('docs', 'Documents', [40, 100], 70), c.status('eligibility', 'Eligibility', ['Verified', 'Pending', 'Rejected'], [6, 3, 1]), c.bool('waiver', 'Fee waiver'), c.status('stage', 'Application status', admissionStages, [1, 3, 3, 2, 2, 1, 1, 2])],
    count: 50, create: { label: 'New application', to: 'academics.admissions.new' }, segments: { key: 'stage', values: admissionStages }, kpis: [k.count('Applications'), k.countWhere('Under review', 'stage', 'Under review'), k.countWhere('Selected', 'stage', 'Selected'), k.countWhere('Admitted', 'stage', 'Admitted')],
    rowActions: [{ label: 'Open application', icon: 'Eye', message: 'Open application' }, { label: 'Verify eligibility', icon: 'BadgeCheck', message: 'Eligibility verified' }, { label: 'Record registration', icon: 'ClipboardCheck', href: '/academics/admissions/registration' }, { label: 'Reject', icon: 'XCircle', destructive: true, message: 'Application rejected' }],
    bulkActions: [{ label: 'Shortlist selected', message: 'Applications shortlisted' }, { label: 'Send reminder', message: 'Reminders queued' }], exportName: 'applications',
  }),
  'academics.admissions.new': form({
    title: 'New application', description: 'Record an applicant in five steps.', wizard: true, successMessage: 'Application submitted', submitLabel: 'Submit application',
    sections: [
      { title: 'Applicant', description: 'Identity and contact details.', fields: [f.text('first', 'First name', { required: true }), f.text('middle', 'Middle name'), f.text('last', 'Last name', { required: true }), f.select('gender', 'Gender', GENDERS, { required: true }), f.date('dob', 'Date of birth', { required: true }), f.phone('mobile', 'Mobile number', { required: true }), f.email('email', 'Email'), f.text('aadhaar', 'Aadhaar number', { pattern: { re: '^\\d{12}$', message: 'Enter 12 digits' }, placeholder: '12 digits' })] },
      { title: 'Family', description: 'Parents and annual income.', fields: [f.text('father', 'Father name', { required: true }), f.text('mother', 'Mother name', { required: true }), f.text('foccupation', 'Father occupation'), f.money('income', 'Annual family income'), f.phone('pmobile', 'Parent mobile', { required: true }), f.text('guardian', 'Guardian name (if different)')] },
      { title: 'Address', fields: [f.textarea('address', 'Address', { required: true }), f.text('city', 'City', { required: true }), f.select('state', 'State', ['Gujarat', 'Maharashtra', 'Rajasthan', 'Madhya Pradesh', 'Karnataka', 'Tamil Nadu', 'Delhi'], { required: true }), f.text('pin', 'PIN code', { required: true, pattern: { re: '^\\d{6}$', message: 'Enter a 6-digit PIN code' } })] },
      { title: 'Academic background', description: 'Program choice and previous qualification.', fields: [f.select('program', 'Program applied', PROGRAM_LIST, { required: true }), f.select('program2', 'Second preference', PROGRAM_LIST), f.select('qualification', 'Previous qualification', ['Class 12 Science', 'Class 12 Commerce', 'Diploma', 'Bachelor degree'], { required: true }), f.text('board', 'Board or university', { required: true }), f.number('percentage', 'Percentage', { required: true, min: 0, max: 100 }), f.number('year', 'Year of passing', { required: true, min: 2015, max: 2026 }), f.select('exam', 'Entrance exam', ['JEE Main', 'GUJCET', 'CAT', 'MAT', 'None']), f.number('escore', 'Entrance score', { min: 0, max: 100 }), f.select('category', 'Category', CATEGORIES, { required: true }), f.select('quota', 'Admission quota', QUOTAS)] },
      { title: 'Source and documents', fields: [f.select('source', 'Source of enquiry', ENQUIRY_SOURCES, { required: true }), f.select('counsellor', 'Counsellor', counsellors), f.file('docs', 'Documents', { accept: '.pdf,.jpg,.jpeg,.png', maxSizeMB: 5, helper: 'Marksheet, leaving certificate, Aadhaar, photograph.' }), f.checkbox('consent', 'Declaration', { required: true, placeholder: 'I confirm the information provided is correct' })] },
    ],
  }),
  'academics.admissions.registration': list({
    title: 'Registration', description: 'Registration fee and seat confirmation after selection.', searchPlaceholder: 'Search by name or registration number',
    cols: [c.id('reg', 'Registration no', 'REG-'), c.person('name', 'Applicant', 'phone'), c.pick('program', 'Program', PROGRAM_LIST), c.pick('quota', 'Quota', QUOTAS), c.date('date', 'Registered on', ['2026-06-01', '2026-08-12']), c.money('amount', 'Fee paid', [2000, 25000]), c.pick('mode', 'Payment mode', PAYMENT_MODES), c.status('payment', 'Payment', ['Paid', 'Pending', 'Bounced'], [8, 2, 1]), c.status('status', 'Admission status', ['Registered', 'Admitted', 'Waitlisted', 'Withdrawn'], [4, 5, 1, 1])],
    count: 40, create: { label: 'New application', to: 'academics.admissions.new' }, segments: { key: 'status', values: ['Registered', 'Admitted', 'Waitlisted', 'Withdrawn'] }, kpis: [k.count('Registrations'), k.sumMoney('Fees received', 'amount'), k.countWhere('Payment pending', 'payment', 'Pending'), k.countWhere('Admitted', 'status', 'Admitted')],
    rowActions: [{ label: 'Print receipt', icon: 'Printer', message: 'Receipt ready to print' }, { label: 'Confirm admission', icon: 'BadgeCheck', message: 'Admission confirmed' }, { label: 'Withdraw', icon: 'UserMinus', destructive: true, message: 'Registration withdrawn' }], exportName: 'registrations',
  }),
  'academics.admissions.merit': lazyCustom(() => import('./merit-screen').then((m) => m.MeritList)),
  'academics.admissions.reports': tabs({ title: 'Admission reports', description: 'Funnel, follow-up and registration fee reports.', tabs: [
    { id: 'funnel', label: 'Admission funnel', screen: funnelReport }, { id: 'followup', label: 'Enquiry follow-up', screen: followUpReport }, { id: 'fees', label: 'Registration and fees', screen: registrationReport },
  ] }),

  // ── programs ──
  'academics.programs.programs': list({
    title: 'Programs', description: 'Degree programs offered, with intake and current strength.', searchPlaceholder: 'Search programs',
    rows: programRows, cols: [c.text('code', 'Code'), c.text('name', 'Program'), c.text('dept', 'Department'), c.pick('level', 'Level', ['Undergraduate', 'Postgraduate']), c.text('years', 'Duration'), c.num('semesters', 'Semesters'), c.num('intake', 'Intake per year'), c.num('enrolled', 'Enrolled'), c.pct('fill', 'Seat fill', [0, 100], 70), c.text('body', 'Approved by'), c.status('status', 'Status', ['Active', 'Inactive'])],
    create: { label: 'Add program', to: 'academics.programs.add' }, kpis: [k.count('Programs'), k.sum('Total intake', 'intake'), k.sum('Students enrolled', 'enrolled'), k.avg('Average seat fill', 'fill', '%')],
    rowActions: [{ label: 'Batches and divisions', icon: 'Layers', href: '/academics/programs/batches' }, { label: 'Courses', icon: 'BookOpen', href: '/academics/programs/courses' }, { label: 'Edit program', icon: 'Pencil', message: 'Edit program' }], selectable: false,
  }),
  'academics.programs.courses': list({
    title: 'Courses and subjects', description: 'Subject master with credits and teaching hours.', searchPlaceholder: 'Search by subject name or code',
    cols: [c.id('code', 'Subject code', 'SUB-'), c.text('name', 'Subject', SUBJECTS), ...classCols().slice(0, 2), c.pick('type', 'Type', ['Theory', 'Practical', 'Elective', 'Project']), c.num('credits', 'Credits', [1, 5]), c.text('ltp', 'L-T-P hours', ['3-1-0', '3-0-0', '2-0-2', '0-0-4', '3-0-2', '4-0-0']), c.faculty('faculty', 'Faculty'), c.status('status', 'Status', ['Active', 'Inactive'], [9, 1])],
    count: 40, segments: { key: 'type', values: ['Theory', 'Practical', 'Elective', 'Project'] }, kpis: [k.count('Subjects'), k.sum('Total credits', 'credits'), k.countWhere('Electives', 'type', 'Elective'), k.countWhere('Inactive', 'status', 'Inactive')],
    actions: [{ label: 'Add subject', icon: 'Plus', message: 'Add subject' }], chart: { kind: 'donut', title: 'Subjects by type', groupBy: 'type' },
    rowActions: [{ label: 'View syllabus', icon: 'BookOpen', href: '/academics/programs/syllabus' }, { label: 'Edit subject', icon: 'Pencil', message: 'Edit subject' }],
  }),
  'academics.programs.syllabus': list({
    title: 'Syllabus and topics', description: 'Units and topics by subject, with teaching progress.', searchPlaceholder: 'Search by subject or unit',
    cols: [c.text('subject', 'Subject', SUBJECTS), ...classCols().slice(0, 2), c.num('unit', 'Unit', [1, 6]), c.text('title', 'Unit title', topicPool), c.num('topics', 'Topics', [3, 12]), c.num('hours', 'Planned hours', [6, 16]), c.pct('covered', 'Covered', [0, 100], undefined, { gen: (r) => r.pick([0, 0, 20, 40, 60, 80, 100, 100]) }), c.status('status', 'Status', ['Completed', 'In progress', 'Not started'], undefined, { gen: (_r, _i, row) => (Number(row.covered) === 100 ? 'Completed' : Number(row.covered) === 0 ? 'Not started' : 'In progress') })],
    count: 40, segments: { key: 'status', values: ['Completed', 'In progress', 'Not started'] }, kpis: [k.count('Units'), k.sum('Planned hours', 'hours'), k.countWhere('Completed', 'status', 'Completed'), k.avg('Average coverage', 'covered', '%')],
    actions: [{ label: 'Add unit', icon: 'Plus', message: 'Add unit' }], rowActions: [{ label: 'View topics', icon: 'Eye', message: 'Open topics' }, { label: 'Edit unit', icon: 'Pencil', message: 'Edit unit' }],
  }),
  'academics.programs.batches': tabs({ title: 'Batches and divisions', description: 'Divisions, practical batches and class teachers.', tabs: [
    { id: 'divisions', label: 'Divisions', screen: divisionsList }, { id: 'batches', label: 'Practical batches', screen: practicalBatches }, { id: 'add', label: 'Add batch', screen: addBatch },
  ] }),
  'academics.programs.lessonplans': list({
    title: 'Lesson planning', description: 'Planned lectures against what was actually taught.', searchPlaceholder: 'Search by subject, faculty or topic',
    cols: [c.date('date', 'Planned for', ['2026-08-03', '2026-08-28']), c.faculty('faculty', 'Faculty'), c.text('subject', 'Subject', SUBJECTS), c.text('class', 'Class', ['Sem 5 - A', 'Sem 5 - B', 'Sem 3 - A', 'Sem 7 - C', 'Sem 1 - B']), c.text('topic', 'Topic', topicPool), c.num('hours', 'Hours', [1, 3]), c.status('status', 'Status', ['Planned', 'In progress', 'Completed', 'Pending'], [4, 2, 5, 1])],
    count: 40, segments: { key: 'status', values: ['Planned', 'In progress', 'Completed', 'Pending'] }, kpis: [k.count('Lesson plans'), k.countWhere('Completed', 'status', 'Completed'), k.countWhere('Pending', 'status', 'Pending'), k.sum('Planned hours', 'hours')],
    actions: [{ label: 'Add lesson plan', icon: 'Plus', message: 'Add lesson plan' }], rowActions: [{ label: 'Mark as completed', icon: 'CheckCircle2', message: 'Marked as completed' }, { label: 'Edit plan', icon: 'Pencil', message: 'Edit lesson plan' }],
  }),
  'academics.programs.add': form({
    title: 'Add program', description: 'Create a degree program and its duration, intake and promotion path.', successMessage: 'Program saved', submitLabel: 'Save program',
    sections: [
      { title: 'Program', fields: [f.text('name', 'Program name', { required: true, placeholder: 'e.g. B.Tech Artificial Intelligence' }), f.text('code', 'Short code', { required: true, placeholder: 'e.g. BTAI' }), f.select('dept', 'Department', DEPT_NAMES, { required: true }), f.select('level', 'Level', ['Undergraduate', 'Postgraduate', 'Diploma'], { required: true }), f.select('medium', 'Medium of instruction', ['English', 'Gujarati', 'Hindi'], { default: 'English' }), f.select('stream', 'Stream', ['Engineering', 'Management', 'Science', 'Commerce'])] },
      { title: 'Structure', fields: [f.number('years', 'Duration (years)', { required: true, min: 1, max: 6 }), f.number('semesters', 'Number of semesters', { required: true, min: 1, max: 12 }), f.number('intake', 'Intake per year', { required: true, min: 1 }), f.select('next', 'Next program after completion', ['None', ...PROGRAM_LIST], { helper: 'Used by roll-over to move passed-out students.' })] },
      { title: 'Approvals', fields: [f.select('body', 'Approving body', ['AICTE', 'UGC', 'State university']), f.text('affiliation', 'Affiliation number'), f.date('start', 'Starting from', { required: true }), f.switch('active', 'Active', { default: true }), f.textarea('description', 'Description')] },
    ],
  }),

  // ── departments ──
  'academics.departments.directory': list({
    title: 'Department directory', description: 'Departments with their head, faculty and student strength.',
    rows: deptRows, cols: [c.text('code', 'Code'), c.text('name', 'Department'), c.faculty('hod', 'Head of department'), c.num('faculty', 'Faculty'), c.num('students', 'Students'), c.num('programs', 'Programs'), c.num('labs', 'Labs'), c.date('since', 'Established'), c.status('status', 'Status', ['Active', 'Inactive'])],
    create: { label: 'Add department', to: 'academics.departments.add' }, kpis: [k.count('Departments'), k.sum('Faculty', 'faculty'), k.sum('Students', 'students'), k.sum('Labs', 'labs')],
    chart: { kind: 'hbar', title: 'Students by department', groupBy: 'name', value: { agg: 'sum', key: 'students' } }, selectable: false,
    rowActions: [{ label: 'Assign HOD', icon: 'UserCog', href: '/academics/departments/hod' }, { label: 'View faculty', icon: 'Users', message: 'Open faculty list' }, { label: 'Edit department', icon: 'Pencil', message: 'Edit department' }],
  }),
  'academics.departments.add': form({
    title: 'Add department', successMessage: 'Department saved', submitLabel: 'Save department',
    sections: [
      { title: 'Department', fields: [f.text('name', 'Department name', { required: true, placeholder: 'e.g. Information Technology' }), f.text('code', 'Short code', { required: true, placeholder: 'e.g. IT' }), f.select('hod', 'Head of department', facultyPool), f.number('year', 'Year established', { min: 1950, max: 2026 }), f.switch('active', 'Active', { default: true })] },
      { title: 'Contact', fields: [f.email('email', 'Department email'), f.phone('phone', 'Contact number'), f.text('location', 'Location', { placeholder: 'e.g. Block B, floor 2' }), f.textarea('description', 'Description')] },
    ],
  }),
  'academics.departments.hod': tabs({ title: 'HOD assignment', description: 'See and change who heads each department.', tabs: [
    { id: 'current', label: 'Current HODs', screen: hodList }, { id: 'assign', label: 'Assign HOD', screen: assignHod }, { id: 'history', label: 'HOD history', screen: hodHistory },
  ] }),

  // ── timetable ──
  'academics.timetable.class': lazyCustom(() => import('./timetable-screens').then((m) => m.ClassTimetable)),
  'academics.timetable.faculty': lazyCustom(() => import('./timetable-screens').then((m) => m.FacultyTimetable)),
  'academics.timetable.rooms': tabs({ title: 'Room allocation', description: 'Assign rooms to classes and see how busy each room is.', tabs: [{ id: 'rooms', label: 'Rooms', screen: roomsList }, { id: 'allocate', label: 'Allocate room', screen: allocateRoom }] }),
  'academics.timetable.generate': lazyCustom(() => import('./timetable-screens').then((m) => m.GenerateTimetable)),
  'academics.timetable.extra': tabs({ title: 'Extra lectures', description: 'Schedule lectures outside the regular timetable.', tabs: [{ id: 'list', label: 'Extra lectures', screen: extraList }, { id: 'assign', label: 'Assign extra lecture', screen: extraForm }] }),
  'academics.timetable.reports': tabs({ title: 'Timetable reports', description: 'Class, faculty and room reports.', tabs: [{ id: 'class', label: 'Class-wise', screen: ttClassReport }, { id: 'faculty', label: 'Faculty workload', screen: ttFacultyReport }, { id: 'rooms', label: 'Room utilisation', screen: ttRoomReport }] }),

  // ── attendance ──
  'academics.attendance.mark': lazyCustom(() => import('./attendance-screens').then((m) => m.AttendanceMark)),
  'academics.attendance.register': lazyCustom(() => import('./attendance-screens').then((m) => m.AttendanceRegister)),
  'academics.attendance.yearly': lazyCustom(() => import('./attendance-reports').then((m) => m.YearlyAttendanceReportScreen)),
  'academics.attendance.semwise': lazyCustom(() => import('./attendance-reports').then((m) => m.SemwiseAllSubjectReportScreen)),
  'academics.attendance.monthToMonth': lazyCustom(() => import('./attendance-reports').then((m) => m.MonthToMonthAttendanceReportScreen)),
  'academics.attendance.overall': lazyCustom(() => import('./attendance-reports').then((m) => m.OverallAttendanceReportScreen)),
  'hrms.attendance.report': lazyCustom(() => import('./hrms-attendance-reports').then((m) => m.HrmsAttendanceReportScreen)),
  'hrms.attendance.earlyGoing': lazyCustom(() => import('./hrms-attendance-reports').then((m) => m.EarlyGoingReportScreen)),
  'academics.attendance.shortage': shortageList,
  'academics.attendance.reports': tabs({ title: 'Attendance reports', description: 'Subject-wise, day-wise and marking compliance reports.', tabs: [{ id: 'subject', label: 'Subject-wise', screen: subjectReport }, { id: 'day', label: 'Day-wise', screen: dayReport }, { id: 'compliance', label: 'Marking compliance', screen: complianceReport }] }),
};
