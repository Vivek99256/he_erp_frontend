import { c, cards, custom, f, form, k, list, report, tabs } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';
import { CITIES, COMPANIES, PROGRAMS } from '@/lib/mock/gen';
import { PlacementDrivesScreen } from './placement-drives';

const COMPANY_LIST = [...COMPANIES];
const PROGS = [...PROGRAMS];
const CITY_LIST = [...CITIES];
const ROLES = ['Software engineer', 'Graduate engineer trainee', 'Business analyst', 'Associate consultant', 'Management trainee', 'Design engineer', 'Data analyst'];
const INDUSTRIES = ['IT services', 'Engineering and construction', 'Banking and finance', 'Manufacturing', 'Consulting', 'Automotive', 'Product and software'];
/** CTC in lakh per annum with one decimal, e.g. 7.4. */
const ctcGen = (lo: number, hi: number) => ({ gen: (r: { int(a: number, b: number): number }) => r.int(lo * 10, hi * 10) / 10 });
const avgLpa = (key: string) => (rows: { [k: string]: any }[]) => `${rows.length ? (rows.reduce((a, r) => a + Number(r[key]), 0) / rows.length).toFixed(1) : '0'} LPA`;
const maxLpa = (key: string) => (rows: { [k: string]: any }[]) => `${rows.length ? Math.max(...rows.map((r) => Number(r[key]))).toFixed(1) : '0'} LPA`;

/** career screens. Keys are operation ids from config/navigation.ts. */
export const careerScreens: ScreenMap = {
  // ───────────────────────────── Placements ─────────────────────────────
  'career.placements.drives': custom(PlacementDrivesScreen),

  'career.placements.companies': list({
    title: 'Companies', description: 'Recruiters, MoU status and engagement history for the 2026-27 season.',
    cols: [
      c.text('name', 'Company', COMPANY_LIST), c.pick('industry', 'Industry', INDUSTRIES), c.pick('hq', 'Head office', CITY_LIST), c.person('contact', 'Placement contact', 'email'),
      c.pick('mou', 'MoU', ['Signed', 'In progress', 'Expired', 'None'], { weights: [5, 2, 1, 2] }), c.date('mouValid', 'MoU valid till', ['2026-12-31', '2029-03-31']),
      c.num('drives', 'Drives hosted', [0, 9]), c.num('offers', 'Offers made', [0, 60]), c.num('highest', 'Highest CTC (LPA)', [0, 0], ctcGen(4, 24)),
      c.status('status', 'Relationship', ['Confirmed', 'Invited', 'New', 'Completed', 'Blocked'], [5, 3, 3, 4, 1]),
    ],
    count: 30, segments: { key: 'status', values: ['New', 'Invited', 'Confirmed', 'Completed', 'Blocked'] },
    kpis: [k.count('Companies'), k.countWhere('MoU signed', 'mou', 'Signed'), k.sum('Offers made', 'offers'), { label: 'Highest CTC', value: maxLpa('highest') }],
    actions: [{ label: 'Add company', icon: 'Plus', variant: 'primary', message: 'Company form (sample)' }],
    rowActions: [{ label: 'View profile' }, { label: 'Create drive', icon: 'Plus', href: '/career/placements/drives' }, { label: 'Block company', destructive: true, message: 'A reason is required to block a company (sample)' }], exportName: 'placement-companies',
  }),

  'career.placements.registrations': list({
    title: 'Student registrations', description: 'Students who registered for placement drives. Eligibility is checked when they register.',
    cols: [
      c.person('student', 'Student'), c.pick('program', 'Programme', PROGS), c.num('cgpa', 'CGPA', [0, 0], { gen: (r) => r.int(60, 98) / 10 }), c.num('backlogs', 'Active backlogs', [0, 3]),
      c.text('drive', 'Drive', ['Infosys - Systems engineer', 'TCS - Digital engineer', 'L&T - Graduate engineer trainee', 'Deloitte - Analyst', 'Bosch - Design engineer']), c.date('registeredOn', 'Registered on', ['2026-07-20', '2026-08-12']),
      c.bool('resume', 'Resume verified'), c.status('status', 'Status', ['Registered', 'Shortlisted', 'Selected', 'Rejected', 'Withdrawn'], [6, 4, 2, 3, 1]),
    ],
    count: 48, segments: { key: 'status', values: ['Registered', 'Shortlisted', 'Selected', 'Rejected', 'Withdrawn'] },
    kpis: [k.count('Registrations'), k.countWhere('Shortlisted', 'status', 'Shortlisted'), k.countWhere('Selected', 'status', 'Selected'), k.avg('Average CGPA', 'cgpa')],
    rowActions: [{ label: 'View profile' }, { label: 'Shortlist', icon: 'Check', message: 'Student shortlisted (sample)' }, { label: 'Remove from drive', destructive: true, message: 'Student removed (sample)' }],
    bulkActions: [{ label: 'Shortlist selected', message: 'Students shortlisted' }, { label: 'Export selected' }], exportName: 'placement-registrations', searchPlaceholder: 'Search student or drive',
  }),

  'career.placements.offers': list({
    title: 'Offers', description: 'Offers received by students. CTC is in lakh per annum. The placement office verifies each acceptance.',
    cols: [
      c.person('student', 'Student'), c.pick('program', 'Programme', PROGS), c.pick('company', 'Company', COMPANY_LIST), c.pick('role', 'Role', ROLES),
      c.num('fixed', 'Fixed CTC (LPA)', [0, 0], ctcGen(3.5, 18)), c.num('variable', 'Variable (LPA)', [0, 0], ctcGen(0, 3)), c.num('ctc', 'Total CTC (LPA)', [0, 0], { gen: (_r, _i, row) => Math.round((Number(row.fixed) + Number(row.variable)) * 10) / 10 }),
      c.pick('location', 'Location', CITY_LIST), c.date('offerDate', 'Offer date', ['2026-07-01', '2026-08-12']), c.bool('ppo', 'From internship'), c.status('status', 'Status', ['Pending', 'Accepted', 'Declined', 'Cancelled', 'Joined'], [3, 8, 1, 1, 2]),
    ],
    count: 44, segments: { key: 'status', values: ['Pending', 'Accepted', 'Declined', 'Cancelled', 'Joined'] },
    kpis: [k.count('Offers'), { label: 'Highest CTC', value: maxLpa('ctc') }, { label: 'Average CTC', value: avgLpa('ctc') }, k.countWhere('From internships', 'ppo', 'true')],
    chart: { kind: 'hbar', title: 'Offers by company', groupBy: 'company', label: 'Offers' },
    actions: [{ label: 'Record offer', icon: 'Plus', variant: 'primary', message: 'Offer entry form (sample)' }],
    rowActions: [{ label: 'View offer letter' }, { label: 'Verify acceptance', icon: 'Check', message: 'Acceptance verified (sample)' }, { label: 'Cancel offer', destructive: true, message: 'A reason is required to cancel an offer (sample)' }], exportName: 'placement-offers',
  }),

  'career.placements.reports': tabs({
    title: 'Placement reports',
    tabs: [
      { id: 'programme', label: 'Programme-wise', screen: report({
        filters: [f.select('season', 'Season', ['2026-27', '2025-26', '2024-25']), f.select('program', 'Programme', PROGS)],
        cols: [
          c.pick('program', 'Programme', PROGS), c.pick('season', 'Season', ['2026-27', '2025-26', '2024-25']), c.num('eligible', 'Eligible', [40, 260]), c.num('registered', 'Registered', [0, 0], { gen: (r, _i, row) => Math.round(Number(row.eligible) * r.int(70, 98) / 100) }),
          c.num('placed', 'Placed', [0, 0], { gen: (r, _i, row) => Math.round(Number(row.registered) * r.int(45, 95) / 100) }), c.pct('rate', 'Placement rate', [0, 100], 60, { gen: (_r, _i, row) => Math.round((Number(row.placed) / Math.max(1, Number(row.eligible))) * 100) }),
          c.num('highest', 'Highest CTC (LPA)', [0, 0], ctcGen(8, 26)), c.num('average', 'Average CTC (LPA)', [0, 0], ctcGen(4, 9)),
        ],
        count: 18, kpis: [k.sum('Placed', 'placed'), k.sum('Eligible', 'eligible'), k.avg('Average rate', 'rate', '%'), { label: 'Highest CTC', value: maxLpa('highest') }],
        chart: { kind: 'stacked', title: 'Placed students by programme', groupBy: 'program', splitBy: 'season', value: { agg: 'sum', key: 'placed' } }, exportName: 'placement-programme-wise', selectable: false,
      }) },
      { id: 'company', label: 'Company-wise', screen: report({
        filters: [f.select('season', 'Season', ['2026-27', '2025-26', '2024-25']), f.select('industry', 'Industry', INDUSTRIES)],
        cols: [
          c.pick('company', 'Company', COMPANY_LIST), c.pick('industry', 'Industry', INDUSTRIES), c.pick('season', 'Season', ['2026-27', '2025-26', '2024-25']), c.num('offers', 'Offers', [2, 70]), c.num('joined', 'Joined', [0, 40]),
          c.num('average', 'Average CTC (LPA)', [0, 0], ctcGen(3.6, 14)), c.num('highest', 'Highest CTC (LPA)', [0, 0], ctcGen(6, 26)),
        ],
        count: 24, kpis: [k.sum('Offers', 'offers'), k.sum('Joined', 'joined'), { label: 'Average CTC', value: avgLpa('average') }],
        chart: { kind: 'hbar', title: 'Offers by company', groupBy: 'company', value: { agg: 'sum', key: 'offers' }, label: 'Offers' }, exportName: 'placement-company-wise', selectable: false,
      }) },
      { id: 'bands', label: 'CTC bands', screen: report({
        filters: [f.select('season', 'Season', ['2026-27', '2025-26', '2024-25'])],
        cols: [
          c.pick('band', 'CTC band', ['Below 4 LPA', '4 to 6 LPA', '6 to 10 LPA', '10 to 15 LPA', 'Above 15 LPA']), c.pick('season', 'Season', ['2026-27', '2025-26', '2024-25']), c.num('offers', 'Offers', [4, 150]), c.pct('share', 'Share of offers', [3, 40]),
        ],
        count: 15, kpis: [k.sum('Offers', 'offers')], chart: { kind: 'donut', title: 'Offers by CTC band', groupBy: 'band', value: { agg: 'sum', key: 'offers' } }, exportName: 'placement-ctc-bands', selectable: false,
      }) },
    ],
  }),

  // ───────────────────────────── Internships ─────────────────────────────
  'career.internships.openings': list({
    title: 'Internship openings', description: 'Open positions from partner companies. Students apply from their portal.',
    cols: [
      c.id('ref', 'Reference', 'INT-'), c.text('title', 'Title', ['Software development intern', 'Data analytics intern', 'Mechanical design intern', 'Marketing intern', 'Embedded systems intern', 'Finance intern', 'Civil site intern']),
      c.pick('company', 'Company', COMPANY_LIST), c.pick('mode', 'Mode', ['On-site', 'Remote', 'Hybrid']), c.money('stipend', 'Stipend per month', [0, 35000]), c.num('weeks', 'Duration (weeks)', [6, 24]),
      c.date('start', 'Start date', ['2026-09-01', '2026-12-15']), c.num('seats', 'Seats', [2, 20]), c.num('applications', 'Applications', [3, 90]), c.status('status', 'Status', ['Open', 'Ongoing', 'Closed', 'Planned'], [5, 3, 3, 1]),
    ],
    count: 24, segments: { key: 'status', values: ['Open', 'Ongoing', 'Closed', 'Planned'] }, kpis: [k.countWhere('Open', 'status', 'Open'), k.sum('Seats', 'seats'), k.sum('Applications', 'applications'), k.avg('Average stipend', 'stipend')],
    actions: [{ label: 'Add opening', icon: 'Plus', variant: 'primary', message: 'Opening form (sample)' }],
    rowActions: [{ label: 'View applications', href: '/career/internships/applications' }, { label: 'Edit', icon: 'Pencil' }, { label: 'Close opening', destructive: true, message: 'Opening closed (sample)' }], exportName: 'internship-openings',
  }),

  'career.internships.applications': list({
    title: 'Internship applications', description: 'Applications from students, with faculty mentor assignment.',
    cols: [
      c.person('student', 'Student'), c.pick('program', 'Programme', PROGS), c.pick('company', 'Company', COMPANY_LIST), c.text('title', 'Internship', ['Software development intern', 'Data analytics intern', 'Mechanical design intern', 'Finance intern']),
      c.date('applied', 'Applied on', ['2026-07-15', '2026-08-12']), c.faculty('mentor', 'Faculty mentor'), c.status('status', 'Status', ['Applied', 'Shortlisted', 'Selected', 'Rejected', 'Completed', 'Withdrawn'], [5, 3, 3, 2, 2, 1]),
    ],
    count: 40, segments: { key: 'status', values: ['Applied', 'Shortlisted', 'Selected', 'Rejected', 'Completed', 'Withdrawn'] }, kpis: [k.count('Applications'), k.countWhere('Selected', 'status', 'Selected'), k.countWhere('Completed', 'status', 'Completed')],
    rowActions: [{ label: 'View application' }, { label: 'Shortlist', icon: 'Check', message: 'Application shortlisted (sample)' }, { label: 'Assign mentor', icon: 'UserCheck', message: 'Mentor assigned (sample)' }, { label: 'Reject', icon: 'X', destructive: true, message: 'Application rejected (sample)' }],
    bulkActions: [{ label: 'Shortlist selected', message: 'Applications shortlisted' }], exportName: 'internship-applications',
  }),

  'career.internships.reports': tabs({
    title: 'Internship reports',
    tabs: [
      { id: 'participation', label: 'Participation', screen: report({
        filters: [f.select('program', 'Programme', PROGS), f.select('semester', 'Semester', ['5', '6', '7', '8'])],
        cols: [c.pick('program', 'Programme', PROGS), c.pick('semester', 'Semester', ['5', '6', '7', '8']), c.num('students', 'Students', [30, 180]), c.num('placed', 'In internship', [0, 0], { gen: (r, _i, row) => Math.round(Number(row.students) * r.int(30, 85) / 100) }), c.pct('rate', 'Participation', [0, 100], 50, { gen: (_r, _i, row) => Math.round((Number(row.placed) / Math.max(1, Number(row.students))) * 100) }), c.num('ppo', 'Pre-placement offers', [0, 15])],
        count: 16, kpis: [k.sum('In internship', 'placed'), k.avg('Average participation', 'rate', '%'), k.sum('Pre-placement offers', 'ppo')],
        chart: { kind: 'stacked', title: 'Interns by programme and semester', groupBy: 'program', splitBy: 'semester', value: { agg: 'sum', key: 'placed' } }, exportName: 'internship-participation', selectable: false,
      }) },
      { id: 'attendance', label: 'Attendance', screen: report({
        filters: [f.select('company', 'Company', COMPANY_LIST)],
        cols: [c.person('student', 'Student'), c.pick('company', 'Company', COMPANY_LIST), c.pick('shift', 'Shift', ['09:00 to 17:30', '10:00 to 18:30', 'Flexible']), c.num('days', 'Days worked', [10, 60]), c.pct('attendance', 'Attendance', [58, 100], 75), c.num('holidays', 'Holidays', [0, 6])],
        count: 30, kpis: [k.avg('Average attendance', 'attendance', '%'), k.count('Interns')], exportName: 'internship-attendance', selectable: false,
      }) },
      { id: 'marks', label: 'Marks and feedback', screen: report({
        filters: [f.select('company', 'Company', COMPANY_LIST), f.select('grade', 'Grade', ['A', 'B', 'C', 'D'])],
        cols: [
          c.person('student', 'Student'), c.pick('company', 'Company', COMPANY_LIST), c.num('industry', 'Industry mentor (of 50)', [28, 50]), c.num('faculty', 'Faculty mentor (of 50)', [26, 50]),
          c.num('total', 'Total (of 100)', [0, 0], { gen: (_r, _i, row) => Number(row.industry) + Number(row.faculty) }), c.pick('grade', 'Grade', ['A', 'B', 'C', 'D'], { weights: [4, 5, 2, 1] }), c.status('status', 'Report', ['Completed', 'Pending'], [6, 1]),
        ],
        count: 30, kpis: [k.avg('Average total', 'total'), k.countWhere('Reports pending', 'status', 'Pending')], exportName: 'internship-marks', selectable: false,
      }) },
    ],
  }),

  // ───────────────────────────── Alumni (proposed design) ─────────────────────────────
  'career.alumni.directory': list({
    title: 'Alumni directory', description: 'Graduates, where they work now and whether they can mentor current students.',
    cols: [
      c.person('name', 'Alumnus', 'email'), c.pick('batch', 'Batch', ['2018', '2019', '2020', '2021', '2022', '2023', '2024', '2025']), c.pick('program', 'Programme', PROGS), c.pick('company', 'Employer', COMPANY_LIST),
      c.pick('role', 'Role', ROLES), c.pick('city', 'City', CITY_LIST), c.bool('mentor', 'Open to mentoring'), c.date('lastContact', 'Last contacted', ['2025-08-01', '2026-08-10']), c.status('status', 'Status', ['Connected', 'Not connected'], [3, 2]),
    ],
    count: 40, segments: { key: 'status', values: ['Connected', 'Not connected'] }, kpis: [k.count('Alumni'), k.countWhere('Open to mentoring', 'mentor', 'true'), k.countWhere('Not connected', 'status', 'Not connected')],
    actions: [{ label: 'Invite alumni', icon: 'Send', variant: 'primary', message: 'Invitation emails queued (sample)' }],
    rowActions: [{ label: 'View profile' }, { label: 'Request mentoring', icon: 'Handshake', message: 'Request sent (sample)' }], exportName: 'alumni-directory', searchPlaceholder: 'Search name, employer or batch',
  }),

  'career.alumni.events': tabs({
    title: 'Alumni events',
    tabs: [
      { id: 'list', label: 'Events', screen: list({
        cols: [
          c.text('title', 'Event', ['Annual alumni meet 2026', 'Guest lecture: careers in data', 'Mentoring circle', 'Career fair', 'Bengaluru chapter meet', 'Pune chapter meet', 'Entrepreneurs panel']), c.pick('type', 'Type', ['Reunion', 'Guest lecture', 'Mentoring', 'Career fair', 'Chapter meet']),
          c.date('date', 'Date', ['2026-08-20', '2027-02-28']), c.pick('venue', 'Venue', ['Campus auditorium', 'Online', 'Bengaluru', 'Pune', 'Seminar hall']), c.num('registered', 'Registered', [8, 260]), c.num('capacity', 'Capacity', [60, 300]), c.status('status', 'Status', ['Scheduled', 'Open', 'Completed', 'Cancelled'], [4, 3, 3, 1]),
        ],
        count: 12, kpis: [k.count('Events'), k.sum('Registrations', 'registered'), k.countWhere('Upcoming', 'status', ['Scheduled', 'Open'])], rowActions: [{ label: 'View registrations' }, { label: 'Edit', icon: 'Pencil' }, { label: 'Cancel event', destructive: true, message: 'Event cancelled (sample)' }], exportName: 'alumni-events',
      }) },
      { id: 'create', label: 'Create event', screen: form({
        sections: [{ title: 'Event', columns: 2, fields: [
          f.text('title', 'Event name', { required: true }), f.select('type', 'Type', ['Reunion', 'Guest lecture', 'Mentoring', 'Career fair', 'Chapter meet'], { required: true }), f.date('date', 'Date', { required: true }), f.time('time', 'Start time', { required: true }),
          f.text('venue', 'Venue or link', { required: true }), f.number('capacity', 'Capacity', { min: 1 }), f.checks('batches', 'Invite batches', ['2018', '2019', '2020', '2021', '2022', '2023', '2024', '2025'], { default: ['2024', '2025'] }), f.textarea('about', 'About the event'),
        ] }],
        submitLabel: 'Create event', successMessage: 'Event created. Invitations are queued.',
      }) },
    ],
  }),

  'career.alumni.contributions': tabs({
    title: 'Alumni contributions', description: 'Gifts from alumni to funds and campus projects. 80G certificates are issued after the receipt.',
    tabs: [
      { id: 'list', label: 'Contributions', screen: list({
        cols: [
          c.id('ref', 'Receipt', 'DON-'), c.person('donor', 'Alumnus', 'email'), c.pick('batch', 'Batch', ['2018', '2019', '2020', '2021', '2022', '2023']), c.money('amount', 'Amount', [2000, 500000]), c.pick('purpose', 'Purpose', ['Scholarship fund', 'Lab equipment', 'Library', 'Placement training', 'Sports']),
          c.pick('mode', 'Mode', ['UPI', 'Net banking', 'Cheque']), c.date('date', 'Date', ['2026-04-01', '2026-08-12']), c.bool('cert80g', '80G certificate'), c.status('status', 'Status', ['Confirmed', 'Pending', 'Failed'], [8, 2, 1]),
        ],
        count: 28, kpis: [k.sumMoney('Raised this year', 'amount'), k.count('Contributions'), k.countWhere('Certificates pending', 'cert80g', 'false')],
        chart: { kind: 'donut', title: 'Contributions by purpose', groupBy: 'purpose', value: { agg: 'sum', key: 'amount' } }, rowActions: [{ label: 'View receipt' }, { label: 'Issue 80G certificate', icon: 'FileText', message: '80G certificate issued (sample)' }], exportName: 'alumni-contributions',
      }) },
      { id: 'funds', label: 'Funds', screen: cards({
        columns: 3,
        items: [
          { title: 'Scholarship fund', subtitle: 'Merit and need-based awards', progress: 72, meta: [['Raised', '₹18.0 L'], ['Target', '₹25 L']], status: 'Active' },
          { title: 'Lab equipment', subtitle: 'Electronics and robotics labs', progress: 45, meta: [['Raised', '₹9.0 L'], ['Target', '₹20 L']], status: 'Active' },
          { title: 'Placement training', subtitle: 'Aptitude and interview workshops', progress: 100, meta: [['Raised', '₹5.0 L'], ['Target', '₹5 L']], status: 'Completed' },
        ],
      }) },
    ],
  }),
};
