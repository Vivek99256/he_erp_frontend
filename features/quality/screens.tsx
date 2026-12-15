import { c, custom, f, k, list, report } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';
import { NaacCriteria, SsrProgress } from './naac';
import { SkillMatrix } from './skill-matrix';

const DEPTS = ['Computer Science', 'Mechanical', 'Electronics', 'Civil', 'Management', 'Sciences'];
const CRITERIA = ['Criterion 1', 'Criterion 2', 'Criterion 3', 'Criterion 4', 'Criterion 5', 'Criterion 6', 'Criterion 7'];
const DESIGNATIONS = ['Assistant professor', 'Associate professor', 'Professor'];
const PBAS_YEARS = ['2026-27', '2025-26', '2024-25'];

/** quality screens. Keys are operation ids from config/navigation.ts. */
export const qualityScreens: ScreenMap = {
  // ───────── NAAC and SQAA (legacy: sqaa/ sqaaPartsController, sqaaReportController, sqaaScoreReportController) ─────────
  'quality.sqaa.criteria': custom(NaacCriteria),

  'quality.sqaa.evidence': list({
    title: 'Evidence documents',
    description: 'Policies, minutes, reports and data sheets uploaded against NAAC metrics, with verification status.',
    kpis: [k.count('Documents'), k.countWhere('Verified', 'status', 'Verified'), k.countWhere('Pending verification', 'status', 'Pending'), k.countWhere('Rejected', 'status', 'Rejected')],
    segments: { key: 'criterion', values: CRITERIA },
    searchPlaceholder: 'Search title or metric',
    actions: [{ label: 'Upload evidence', icon: 'Upload', variant: 'primary', message: 'Upload evidence document (sample)' }, { label: 'Bulk upload', icon: 'FileSpreadsheet', message: 'Bulk upload (sample)' }],
    rowActions: [{ label: 'Open document', icon: 'ExternalLink' }, { label: 'Verify', icon: 'BadgeCheck' }, { label: 'Replace file', icon: 'Replace' }, { label: 'Delete', icon: 'Trash2', destructive: true }],
    bulkActions: [{ label: 'Verify selected', message: 'Selected documents verified' }, { label: 'Export selected' }],
    count: 42,
    cols: [
      c.id('no', 'Document', 'EV-'),
      c.text('title', 'Title', ['Curriculum revision minutes', 'Student feedback analysis', 'Faculty development policy', 'Library usage statistics', 'Alumni meet report', 'Research publication list', 'Green campus audit', 'Anti-ragging committee minutes', 'Placement summary', 'Best practice note']),
      c.pick('criterion', 'Criterion', CRITERIA),
      c.pick('metric', 'Metric', ['1.1.1', '1.4.2', '2.3.1', '2.6.3', '3.4.1', '4.2.2', '5.2.1', '6.2.3', '7.1.9', '7.2.1']),
      c.pick('type', 'Type', ['Policy', 'Minutes', 'Report', 'Data sheet', 'Circular', 'Photographs']),
      c.pick('year', 'Academic year', ['2022-23', '2023-24', '2024-25', '2025-26']),
      c.faculty('by', 'Uploaded by'),
      c.date('date', 'Uploaded on', ['2026-04-01', '2026-12-10']),
      c.status('status', 'Status', ['Verified', 'Pending', 'Rejected'], [7, 3, 1]),
    ],
  }),

  'quality.sqaa.ssr': custom(SsrProgress),

  // ───────── Faculty appraisal (legacy: pbas/ PbasEntry, PbasHod, PbasPrincipal, PbasProfile, PbasReport) ─────────
  'quality.pbas.forms': list({
    title: 'Appraisal forms',
    description: 'Performance based appraisal forms. Category I covers teaching and evaluation, II professional development and extension, III research and academic contribution.',
    kpis: [k.count('Forms'), k.countWhere('Draft', 'status', 'Draft'), k.countWhere('Awaiting HoD', 'status', 'Pending'), k.avg('Average total score', 'total')],
    segments: { key: 'status', values: ['Draft', 'Pending', 'Under review', 'Approved'] },
    searchPlaceholder: 'Search faculty or department',
    actions: [{ label: 'Start appraisal', icon: 'Plus', variant: 'primary', message: 'Start appraisal form (sample)' }],
    rowActions: [{ label: 'Open form', icon: 'Eye' }, { label: 'Download PDF', icon: 'FileDown' }, { label: 'Send reminder', icon: 'Bell' }],
    count: 34,
    cols: [
      c.id('no', 'Form', 'PBAS-'),
      c.faculty('faculty', 'Faculty'),
      c.pick('dept', 'Department', DEPTS),
      c.pick('designation', 'Designation', DESIGNATIONS, { weights: [5, 3, 2] }),
      c.pick('year', 'Academic year', PBAS_YEARS, { weights: [4, 2, 1] }),
      c.num('cat1', 'Category I (of 100)', [55, 100]),
      c.num('cat2', 'Category II (of 50)', [18, 50]),
      c.num('cat3', 'Category III (of 100)', [10, 95]),
      c.num('total', 'Total score', [90, 240], { gen: (_r, _i, row) => Number(row.cat1) + Number(row.cat2) + Number(row.cat3) }),
      c.status('status', 'Status', ['Draft', 'Pending', 'Under review', 'Approved'], [2, 3, 3, 6]),
    ],
  }),

  'quality.pbas.review': list({
    title: 'Review queue',
    description: 'Forms waiting for a head of department or principal review, with the self score against the reviewer score.',
    kpis: [k.count('In queue'), k.countWhere('Head of department stage', 'stage', 'Head of department'), k.countWhere('Principal stage', 'stage', 'Principal'), k.countWhere('Approved', 'status', 'Approved')],
    segments: { key: 'stage', values: ['Head of department', 'Principal'] },
    actions: [{ label: 'Approve selected', icon: 'CheckCheck', variant: 'primary', message: 'Selected forms approved (sample)' }],
    rowActions: [{ label: 'Review form', icon: 'ClipboardCheck' }, { label: 'Approve', icon: 'Check' }, { label: 'Return with comments', icon: 'MessageSquareWarning' }],
    bulkActions: [{ label: 'Approve selected', message: 'Selected forms approved' }, { label: 'Return selected', destructive: true, message: 'Selected forms returned' }],
    count: 26,
    cols: [
      c.faculty('faculty', 'Faculty'),
      c.pick('dept', 'Department', DEPTS),
      c.pick('stage', 'Stage', ['Head of department', 'Principal'], { weights: [3, 2] }),
      c.num('self', 'Self score', [120, 240]),
      c.num('reviewer', 'Reviewer score', [100, 235], { gen: (r, _i, row) => Math.max(90, Number(row.self) - r.int(0, 25)) }),
      c.num('gap', 'Difference', [0, 25], { gen: (_r, _i, row) => Number(row.self) - Number(row.reviewer) }),
      c.date('submitted', 'Submitted on', ['2026-11-15', '2026-12-12']),
      c.faculty('reviewer_name', 'Reviewer'),
      c.status('status', 'Status', ['Pending', 'Under review', 'Approved', 'Rejected'], [4, 3, 3, 1]),
    ],
  }),

  'quality.pbas.reports': report({
    title: 'Appraisal reports',
    description: 'Category wise and department wise appraisal scores for career advancement eligibility.',
    filters: [f.select('dept', 'Department', DEPTS), f.select('year', 'Academic year', PBAS_YEARS), f.select('designation', 'Designation', DESIGNATIONS)],
    kpis: [k.count('Faculty appraised'), k.avg('Average total score', 'total'), k.countWhere('Outstanding', 'band', 'Outstanding'), k.countWhere('Eligible for advancement', 'eligible', 'Yes')],
    chart: { kind: 'bar', title: 'Average total score by department', groupBy: 'dept', value: { agg: 'avg', key: 'total' }, label: 'Average score' },
    exportName: 'pbas-report',
    count: 40,
    cols: [
      c.faculty('faculty', 'Faculty'),
      c.pick('dept', 'Department', DEPTS),
      c.pick('designation', 'Designation', DESIGNATIONS, { weights: [5, 3, 2] }),
      c.pick('year', 'Academic year', PBAS_YEARS, { weights: [4, 2, 1] }),
      c.num('cat1', 'Category I', [55, 100]),
      c.num('cat2', 'Category II', [18, 50]),
      c.num('cat3', 'Category III', [10, 95]),
      c.num('total', 'Total', [90, 240], { gen: (_r, _i, row) => Number(row.cat1) + Number(row.cat2) + Number(row.cat3) }),
      c.pick('band', 'Band', ['Outstanding', 'Very good', 'Good', 'Satisfactory'], { gen: (_r, _i, row) => (Number(row.total) >= 200 ? 'Outstanding' : Number(row.total) >= 170 ? 'Very good' : Number(row.total) >= 140 ? 'Good' : 'Satisfactory') }),
      c.pick('eligible', 'Eligible for advancement', ['Yes', 'No'], { weights: [3, 2] }),
    ],
  }),

  // ───────── Skill development (legacy: skill/ SkillMatrixController, jobrole, assessment) ─────────
  'quality.skill.matrix': custom(SkillMatrix),

  'quality.skill.programs': list({
    title: 'Skill programs',
    description: 'Short courses, certifications and bootcamps that build the skills tracked in the skill matrix.',
    kpis: [k.count('Programs'), k.countWhere('Ongoing', 'status', 'Ongoing'), k.sum('Students enrolled', 'enrolled'), k.avg('Average completion', 'completion', '%')],
    segments: { key: 'category', values: ['Technical', 'Soft skill', 'Certification', 'Industry'] },
    actions: [{ label: 'New program', icon: 'Plus', variant: 'primary', message: 'New skill program (sample)' }],
    rowActions: [{ label: 'View enrolments', icon: 'Users' }, { label: 'Edit program', icon: 'Pencil' }, { label: 'Close enrolment', icon: 'Lock', destructive: true }],
    count: 24,
    cols: [
      c.id('code', 'Program', 'SK-'),
      c.text('title', 'Title', ['Full stack web development', 'Data analysis with Python', 'Aptitude and reasoning', 'Business communication', 'AutoCAD and SolidWorks', 'Cloud practitioner preparation', 'Interview skills', 'Industrial IoT basics']),
      c.pick('category', 'Category', ['Technical', 'Soft skill', 'Certification', 'Industry']),
      c.pick('provider', 'Provider', ['In-house faculty', 'NPTEL', 'Industry partner', 'Skill India', 'Coursera for campus']),
      c.num('hours', 'Duration (hours)', [16, 120]),
      c.num('enrolled', 'Enrolled', [20, 180]),
      c.pct('completion', 'Completion', [10, 100], 30),
      c.date('start', 'Start date', ['2026-08-01', '2027-01-15']),
      c.status('status', 'Status', ['Ongoing', 'Scheduled', 'Completed', 'Draft'], [4, 3, 4, 1]),
    ],
  }),

  // ───────── Consent (legacy: consent/ consent_master, report_consent_master) ─────────
  'quality.consent.forms': list({
    title: 'Consent forms',
    description: 'Consent requests sent to students and parents for trips, medical care, media use and data privacy.',
    kpis: [k.count('Forms'), k.countWhere('Active', 'status', 'Active'), k.sum('Responses received', 'responses'), k.countWhere('Expired', 'status', 'Expired')],
    segments: { key: 'status', values: ['Active', 'Draft', 'Expired', 'Closed'] },
    actions: [{ label: 'New consent form', icon: 'Plus', variant: 'primary', message: 'New consent form (sample)' }],
    rowActions: [{ label: 'View responses', icon: 'Inbox' }, { label: 'Send reminder', icon: 'Bell' }, { label: 'Edit form', icon: 'Pencil' }, { label: 'Close form', icon: 'Lock', destructive: true }],
    count: 20,
    cols: [
      c.id('no', 'Form', 'CF-'),
      c.text('title', 'Title', ['Industrial visit to Pune plant', 'Photograph and video release', 'Annual medical check-up', 'Hostel rules acknowledgement', 'Data privacy notice', 'Educational tour to Jaipur', 'Blood donation camp', 'Sports meet participation']),
      c.pick('purpose', 'Purpose', ['Trip', 'Medical', 'Media', 'Privacy', 'Event']),
      c.pick('audience', 'Sent to', ['Students', 'Parents', 'Students and parents', 'Faculty']),
      c.money('amount', 'Amount', [0, 6500], { filter: false }),
      c.date('date', 'Issued on', ['2026-07-10', '2026-12-10']),
      c.date('valid', 'Valid till', ['2026-12-20', '2027-03-31']),
      c.num('responses', 'Responses', [0, 420]),
      c.status('status', 'Status', ['Active', 'Draft', 'Expired', 'Closed'], [5, 1, 2, 3]),
    ],
  }),

  'quality.consent.responses': list({
    title: 'Responses',
    description: 'Who accepted or declined each consent form, and through which channel.',
    kpis: [k.count('Responses'), k.countWhere('Accepted', 'status', 'Accepted'), k.countWhere('Declined', 'status', 'Declined'), k.countWhere('Awaiting response', 'status', 'Pending')],
    segments: { key: 'status', values: ['Accepted', 'Declined', 'Pending'] },
    searchPlaceholder: 'Search student or guardian',
    bulkActions: [{ label: 'Send reminder', message: 'Reminders sent to selected guardians' }, { label: 'Export selected' }],
    rowActions: [{ label: 'View response', icon: 'Eye' }, { label: 'Send reminder', icon: 'Bell' }, { label: 'Record paper response', icon: 'FilePenLine' }],
    count: 44,
    cols: [
      c.person('student', 'Student'),
      c.text('form', 'Consent form', ['Industrial visit to Pune plant', 'Photograph and video release', 'Annual medical check-up', 'Educational tour to Jaipur', 'Data privacy notice']),
      c.person('guardian', 'Guardian', 'phone'),
      c.pick('channel', 'Channel', ['Parent portal', 'Mobile app', 'Paper form', 'SMS link'], { weights: [5, 4, 2, 2] }),
      c.date('date', 'Responded on', ['2026-11-01', '2026-12-14']),
      c.money('amount', 'Amount paid', [0, 6500], { filter: false }),
      c.status('status', 'Response', ['Accepted', 'Declined', 'Pending'], [8, 1, 3]),
    ],
  }),
};
