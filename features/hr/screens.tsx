import { c, custom, f, form, k, list, report, tabs } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';
import { DEPARTMENTS } from './payroll-data';
import { PayrollRunScreen } from './payroll-run';
import { PayslipsScreen } from './payslips-screen';

const DEPTS = [...DEPARTMENTS.slice(0, 6)];
const DESIGNATIONS = ['Professor', 'Associate professor', 'Assistant professor', 'Lecturer', 'Lab technician'];
const LEAVE_TYPES = ['Casual leave', 'Earned leave', 'Medical leave', 'Compensatory off', 'Maternity leave', 'Loss of pay'];
const STAFF_MONTHS = ['Jun 2026', 'Jul 2026', 'Aug 2026'];
const time = (h: number, m: number) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

/** hr screens. Keys are operation ids from config/navigation.ts. */
export const hrScreens: ScreenMap = {
  // ───────────────────────────── Faculty ─────────────────────────────
  'hr.faculty.directory': list({
    title: 'Faculty directory', description: 'Teaching and non-teaching staff on the rolls for 2026-27.',
    cols: [
      c.faculty('name', 'Name'), c.pick('designation', 'Designation', DESIGNATIONS, { weights: [1, 2, 4, 3, 2] }), c.pick('department', 'Department', DEPTS),
      c.pick('type', 'Employment type', ['Permanent', 'Contract', 'Visiting']), c.pick('qualification', 'Highest qualification', ['Ph.D.', 'M.Tech', 'M.E.', 'MBA', 'M.Sc']), c.num('experience', 'Experience (years)', [1, 28]),
      c.date('joined', 'Joining date', ['2008-06-15', '2026-07-01']), c.phone('phone', 'Mobile'), c.status('status', 'Status', ['Active', 'On leave', 'Inactive'], [14, 2, 1]),
    ],
    count: 40, segments: { key: 'status', values: ['Active', 'On leave', 'Inactive'] }, create: { label: 'Add faculty', to: 'hr.faculty.add' },
    kpis: [k.count('Staff'), k.countWhere('Permanent', 'type', 'Permanent'), k.avg('Average experience (years)', 'experience'), k.countWhere('On leave today', 'status', 'On leave')],
    rowActions: [{ label: 'View profile' }, { label: 'Edit', icon: 'Pencil' }, { label: 'Deactivate', destructive: true, message: 'Staff member deactivated (sample)' }], exportName: 'faculty-directory', searchPlaceholder: 'Search name, department or designation',
  }),

  'hr.faculty.add': form({
    title: 'Add faculty', wizard: true, width: 'wide',
    sections: [
      { title: 'Personal details', columns: 2, fields: [
        f.select('title', 'Title', ['Dr.', 'Prof.', 'Mr.', 'Ms.', 'Mrs.'], { required: true }), f.text('firstName', 'First name', { required: true }), f.text('lastName', 'Last name', { required: true }),
        f.date('dob', 'Date of birth', { required: true }), f.radio('gender', 'Gender', ['Female', 'Male', 'Other'], { required: true }), f.phone('mobile', 'Mobile number', { required: true }), f.email('email', 'Official email', { required: true }),
        f.text('pan', 'PAN', { required: true, placeholder: 'ABCDE1234F', pattern: { re: '^[A-Z]{5}[0-9]{4}[A-Z]$', message: 'Enter a valid 10-character PAN' }, helper: 'Used for TDS. Stored encrypted.' }),
      ] },
      { title: 'Employment', columns: 2, fields: [
        f.select('department', 'Department', DEPTS, { required: true }), f.select('designation', 'Designation', DESIGNATIONS, { required: true }), f.select('type', 'Employment type', ['Permanent', 'Contract', 'Visiting'], { required: true }),
        f.date('joining', 'Date of joining', { required: true }), f.select('payGroup', 'Pay group', ['Teaching', 'Non-teaching'], { required: true }), f.select('reporting', 'Reporting to', ['Head of department', 'Dean', 'Registrar'], { required: true }),
      ] },
      { title: 'Qualifications and documents', columns: 2, fields: [
        f.select('qualification', 'Highest qualification', ['Ph.D.', 'M.Tech', 'M.E.', 'MBA', 'M.Sc'], { required: true }), f.number('experience', 'Total experience (years)', { min: 0, max: 45 }), f.text('specialisation', 'Specialisation'),
        f.file('docs', 'Appointment letter and certificates', { accept: '.pdf,.jpg,.png', maxSizeMB: 10, multiple: true }),
      ] },
    ],
    submitLabel: 'Add faculty', successMessage: 'Faculty member added',
  }),

  'hr.faculty.workload': report({
    title: 'Faculty workload', description: 'Weekly teaching hours against the 16-hour norm for 2026-27, semester 1.',
    filters: [f.select('department', 'Department', DEPTS), f.select('designation', 'Designation', DESIGNATIONS.slice(0, 4))],
    cols: [
      c.faculty('name', 'Faculty'), c.pick('department', 'Department', DEPTS), c.pick('designation', 'Designation', DESIGNATIONS.slice(0, 4)),
      c.num('theory', 'Theory hours', [4, 12]), c.num('practical', 'Practical hours', [0, 8]), c.num('tutorial', 'Tutorial hours', [0, 4]), c.num('subjects', 'Subjects', [1, 5]),
      c.num('total', 'Total hours per week', [0, 0], { gen: (_r, _i, row) => Number(row.theory) + Number(row.practical) + Number(row.tutorial) }),
      c.pct('load', 'Load against norm', [0, 130], undefined, { gen: (_r, _i, row) => Math.min(130, Math.round(((Number(row.theory) + Number(row.practical) + Number(row.tutorial)) / 16) * 100)) }),
      c.status('status', 'Status', ['Healthy', 'Needs attention', 'Due soon'], [6, 2, 2]),
    ],
    count: 32, kpis: [k.avg('Average hours per week', 'total'), k.count('Faculty'), k.countWhere('Overloaded', 'status', 'Needs attention')],
    chart: { kind: 'hbar', title: 'Average hours by department', groupBy: 'department', value: { agg: 'avg', key: 'total' }, label: 'Hours per week' }, exportName: 'faculty-workload', selectable: false,
  }),

  'hr.faculty.attendance': report({
    title: 'Staff attendance', description: 'Biometric punches for staff, month to date.',
    filters: [f.date('date', 'Date'), f.select('department', 'Department', DEPTS), f.select('status', 'Status', ['Present', 'Absent', 'Late', 'Half day', 'On leave'])],
    cols: [
      c.faculty('name', 'Staff member'), c.pick('department', 'Department', DEPTS), c.date('date', 'Date', ['2026-08-03', '2026-08-12']),
      c.text('inTime', 'In time', undefined, { gen: (r) => time(r.int(8, 10), r.int(0, 59)) }), c.text('outTime', 'Out time', undefined, { gen: (r) => time(r.int(16, 18), r.int(0, 59)) }),
      c.num('hours', 'Hours worked', [4, 9]), c.status('status', 'Status', ['Present', 'Late', 'Half day', 'On leave', 'Absent'], [14, 3, 1, 2, 1]),
    ],
    count: 60, kpis: [k.share('Present', 'status', 'Present'), k.countWhere('Late arrivals', 'status', 'Late'), k.countWhere('On leave', 'status', 'On leave'), k.countWhere('Absent', 'status', 'Absent')],
    actions: [{ label: 'Regularise punch', icon: 'Pencil', message: 'Regularisation request form (sample)' }], exportName: 'staff-attendance',
  }),

  // ───────────────────────────── Leave ─────────────────────────────
  'hr.leave.apply': tabs({
    title: 'Apply for leave', description: 'Your leave balance and requests for 2026-27.',
    tabs: [
      { id: 'form', label: 'New request', screen: form({
        sections: [
          { title: 'Leave details', columns: 2, fields: [
            f.select('type', 'Leave type', LEAVE_TYPES.slice(0, 5), { required: true }), f.radio('dayType', 'Day type', ['Full day', 'First half', 'Second half'], { default: 'Full day', required: true }),
            f.daterange('period', 'From and to', { required: true, span: 'full' }), f.textarea('reason', 'Reason', { required: true }), f.phone('contact', 'Contact number during leave'),
            f.select('alternate', 'Substitute for classes', ['Dr. Rohan Mehta', 'Prof. Isha Patel', 'Ms. Kavya Nair', 'No substitute needed'], { required: true, helper: 'The HOD sees the substitute when approving.' }),
            f.file('document', 'Medical certificate', { accept: '.pdf,.jpg,.png', maxSizeMB: 5, helper: 'Required for medical leave over 3 days.' }),
          ] },
        ],
        submitLabel: 'Submit request', successMessage: 'Leave request sent to your head of department',
      }) },
      { id: 'mine', label: 'My requests', screen: list({
        cols: [
          c.id('ref', 'Request', 'LV-'), c.pick('type', 'Leave type', LEAVE_TYPES.slice(0, 5)), c.date('from', 'From', ['2026-06-01', '2026-09-10']), c.date('to', 'To', ['2026-06-02', '2026-09-12']), c.num('days', 'Days', [1, 6]),
          c.text('hod', 'HOD remark', ['Approved. Classes covered.', 'Please share the substitute plan.', 'Approved', 'Not during exam week']), c.status('status', 'Status', ['Approved', 'Pending', 'Rejected', 'Cancelled'], [6, 2, 1, 1]),
        ],
        count: 8, selectable: false, rowActions: [{ label: 'View details' }, { label: 'Cancel request', destructive: true, message: 'Request cancelled (sample)' }], exportName: 'my-leave',
      }) },
    ],
  }),

  'hr.leave.approvals': list({
    title: 'Leave approvals', description: 'Requests move from the head of department to HR. Approving without pay marks the days as loss of pay.',
    cols: [
      c.faculty('applicant', 'Applicant'), c.pick('department', 'Department', DEPTS), c.pick('type', 'Leave type', LEAVE_TYPES.slice(0, 5)), c.date('from', 'From', ['2026-08-10', '2026-09-15']), c.date('to', 'To', ['2026-08-11', '2026-09-20']),
      c.num('days', 'Days', [1, 8]), c.date('applied', 'Applied on', ['2026-08-01', '2026-08-12']), c.pick('stage', 'Stage', ['Head of department', 'HR']), c.status('status', 'Status', ['Pending', 'Approved', 'Rejected', 'Cancelled'], [5, 6, 1, 1]),
    ],
    count: 30, segments: { key: 'status', values: ['Pending', 'Approved', 'Rejected', 'Cancelled'] },
    kpis: [k.countWhere('Awaiting action', 'status', 'Pending'), k.countWhere('Approved', 'status', 'Approved'), k.sum('Leave days requested', 'days')],
    rowActions: [{ label: 'Approve', icon: 'Check', message: 'Leave approved (sample)' }, { label: 'Approve without pay', icon: 'Check', message: 'Approved as loss of pay (sample)' }, { label: 'Reject', icon: 'X', destructive: true, message: 'Leave rejected (sample)' }],
    bulkActions: [{ label: 'Approve selected', message: 'Leave approved' }, { label: 'Reject selected', destructive: true, message: 'Leave rejected' }], exportName: 'leave-approvals',
  }),

  'hr.leave.balances': report({
    title: 'Leave balances', description: 'Days remaining for the leave year starting 1 Apr 2026.',
    filters: [f.select('department', 'Department', DEPTS), f.select('group', 'Group', ['Teaching', 'Non-teaching'])],
    cols: [
      c.faculty('name', 'Staff member'), c.pick('department', 'Department', DEPTS), c.pick('group', 'Group', ['Teaching', 'Non-teaching']),
      c.num('casual', 'Casual leave', [0, 12]), c.num('earned', 'Earned leave', [0, 30]), c.num('medical', 'Medical leave', [0, 10]), c.num('compoff', 'Compensatory off', [0, 4]), c.num('used', 'Taken this year', [0, 18]), c.num('lwp', 'Loss of pay days', [0, 4]),
    ],
    count: 36, kpis: [k.avg('Average casual leave left', 'casual'), k.avg('Average earned leave left', 'earned'), k.sum('Loss of pay days', 'lwp')], exportName: 'leave-balances', selectable: false,
  }),

  'hr.leave.policies': tabs({
    title: 'Leave policies',
    tabs: [
      { id: 'types', label: 'Leave types', screen: list({
        cols: [
          c.pick('name', 'Leave type', LEAVE_TYPES), c.id('code', 'Code', 'LT-'), c.num('quota', 'Days per year', [6, 30]), c.bool('carry', 'Carry forward'), c.num('maxCarry', 'Maximum carry', [0, 60]), c.bool('encash', 'Encashable'),
          c.bool('document', 'Document needed'), c.pick('applies', 'Applies to', ['Teaching', 'Non-teaching', 'All staff']), c.status('status', 'Status', ['Active', 'Inactive'], [5, 1]),
        ],
        count: 6, actions: [{ label: 'Add leave type', icon: 'Plus', message: 'Leave type form (sample)' }], exportName: 'leave-types', selectable: false,
      }) },
      { id: 'holidays', label: 'Holidays 2026', screen: list({
        rows: [
          ['Independence Day', '2026-08-15', 'Public holiday'], ['Janmashtami', '2026-09-04', 'Public holiday'], ['Ganesh Chaturthi', '2026-09-14', 'Public holiday'], ['Gandhi Jayanti', '2026-10-02', 'Public holiday'],
          ['Dussehra', '2026-10-20', 'Public holiday'], ['Diwali break begins', '2026-11-08', 'Institute holiday'], ['Gujarati New Year', '2026-11-10', 'Public holiday'], ['Christmas', '2026-12-25', 'Public holiday'],
        ].map(([name, date, type], i) => ({ id: `hol-${i}`, name, date, type, status: 'Scheduled' })),
        cols: [c.text('name', 'Holiday'), c.date('date', 'Date'), c.pick('type', 'Type', ['Public holiday', 'Institute holiday']), c.status('status', 'Status', ['Scheduled'])],
        actions: [{ label: 'Add holiday', icon: 'Plus', message: 'Holiday form (sample)' }], exportName: 'holidays', selectable: false,
      }) },
      { id: 'new', label: 'Add leave type', screen: form({
        sections: [{ title: 'Leave type', columns: 2, fields: [
          f.text('name', 'Name', { required: true }), f.text('code', 'Code', { required: true }), f.number('quota', 'Days per year', { required: true, min: 0 }), f.select('applies', 'Applies to', ['Teaching', 'Non-teaching', 'All staff'], { required: true }),
          f.switch('carry', 'Carry forward unused days'), f.switch('encash', 'Encashable'), f.switch('document', 'Needs a supporting document'),
        ] }],
        submitLabel: 'Save leave type', successMessage: 'Leave type saved',
      }) },
    ],
  }),

  // ───────────────────────────── HRMS and payroll ─────────────────────────────
  'hr.payroll.structure': tabs({
    title: 'Salary structure', description: 'Earning and deduction components and the pay structure per grade.',
    tabs: [
      { id: 'components', label: 'Components', screen: list({
        rows: ([
          ['Basic pay', 'Earning', 'Fixed amount', '-', true, true, true], ['House rent allowance', 'Earning', 'Percent of basic', '40%', true, false, true], ['Conveyance allowance', 'Earning', 'Fixed amount', '₹1,600', false, false, true],
          ['Special allowance', 'Earning', 'Percent of basic', '15 to 30%', true, false, true], ['Provident fund (employee)', 'Deduction', 'Percent of basic, wage ceiling ₹15,000', '12%', false, false, true], ['ESI (employee)', 'Deduction', 'Percent of gross, gross up to ₹21,000', '0.75%', false, false, true],
          ['Professional tax', 'Deduction', 'Slab by gross', '₹200', false, false, true], ['Income tax (TDS)', 'Deduction', 'Computed monthly from projected income', '-', false, false, true], ['Loss of pay', 'Deduction', 'Gross divided by days in month', '-', false, false, true],
        ] as [string, string, string, string, boolean, boolean, boolean][]).map(([name, type, basis, value, taxable, pf, active], i) => ({ id: `cmp-${i}`, name, type, basis, value, taxable, pf, status: active ? 'Active' : 'Inactive' })),
        cols: [c.text('name', 'Component'), c.pick('type', 'Type', ['Earning', 'Deduction']), c.text('basis', 'Calculation'), c.text('value', 'Default value'), c.bool('taxable', 'Taxable'), c.bool('pf', 'Counts for PF'), c.status('status', 'Status', ['Active', 'Inactive'])],
        actions: [{ label: 'Add component', icon: 'Plus', message: 'Component form (sample)' }], exportName: 'salary-components', selectable: false,
      }) },
      { id: 'grades', label: 'Pay structures', screen: list({
        cols: [
          c.pick('grade', 'Pay structure', ['Professor', 'Associate professor', 'Assistant professor', 'Lecturer', 'Lab technician', 'Administrative staff']), c.money('basicMin', 'Basic minimum', [18000, 120000]), c.money('basicMax', 'Basic maximum', [30000, 170000]),
          c.pick('increment', 'Annual increment', ['3%', '4%', '5%']), c.pick('hra', 'HRA', ['40% of basic']), c.num('staff', 'Staff', [2, 40]), c.status('status', 'Status', ['Active', 'Draft'], [4, 1]),
        ],
        count: 6, actions: [{ label: 'Revise structure', icon: 'Pencil', message: 'Revision wizard (sample)' }], exportName: 'pay-structures', selectable: false,
      }) },
      { id: 'new', label: 'Add component', screen: form({
        sections: [{ title: 'Component', columns: 2, fields: [
          f.text('name', 'Component name', { required: true }), f.radio('type', 'Type', ['Earning', 'Deduction'], { required: true, default: 'Earning' }), f.select('basis', 'Calculation basis', ['Fixed amount', 'Percent of basic', 'Percent of gross'], { required: true }),
          f.number('value', 'Default value', { required: true, min: 0 }), f.switch('taxable', 'Taxable'), f.switch('pf', 'Counts towards PF wages'),
        ] }],
        submitLabel: 'Save component', successMessage: 'Component saved',
      }) },
    ],
  }),

  'hr.payroll.run': custom(PayrollRunScreen),
  'hr.payroll.payslips': custom(PayslipsScreen),

  'hr.payroll.statutory': tabs({
    title: 'Statutory reports', description: 'Returns and challans for Aug 2026.',
    tabs: [
      { id: 'pf', label: 'Provident fund', screen: report({
        filters: [f.select('month', 'Month', STAFF_MONTHS)],
        cols: [
          c.person('name', 'Employee', 'employee'), c.id('uan', 'UAN', '1012'), c.money('wages', 'PF wages', [8500, 15000]), c.money('employee', 'Employee share 12%', [1000, 1800]), c.money('eps', 'Employer EPS 8.33%', [700, 1250]),
          c.money('epf', 'Employer EPF 3.67%', [300, 550]), c.num('ncp', 'Non-contributing days', [0, 3]), c.status('status', 'Status', ['Verified', 'Pending'], [9, 1]),
        ],
        count: 24, kpis: [k.sumMoney('Employee share', 'employee'), k.sumMoney('Employer share', 'eps'), k.countWhere('Not verified', 'status', 'Pending')],
        actions: [{ label: 'Generate ECR file', icon: 'Download', message: 'ECR text file generated (sample)' }], exportName: 'pf-ecr', selectable: false,
      }) },
      { id: 'esi', label: 'ESI', screen: report({
        filters: [f.select('month', 'Month', STAFF_MONTHS)],
        cols: [
          c.person('name', 'Employee', 'employee'), c.id('ip', 'IP number', '3100'), c.money('gross', 'ESI wages', [14000, 21000]), c.money('employee', 'Employee 0.75%', [100, 160]), c.money('employer', 'Employer 3.25%', [450, 690]), c.num('days', 'Days worked', [24, 31]),
        ],
        count: 8, kpis: [k.sumMoney('Employee share', 'employee'), k.sumMoney('Employer share', 'employer'), k.count('Covered employees')],
        actions: [{ label: 'Generate monthly file', icon: 'Download', message: 'ESI file generated (sample)' }], exportName: 'esi-contribution', selectable: false,
      }) },
      { id: 'tds', label: 'Income tax (TDS)', screen: report({
        filters: [f.select('month', 'Month', STAFF_MONTHS), f.select('regime', 'Tax regime', ['New regime', 'Old regime'])],
        cols: [
          c.person('name', 'Employee', 'employee'), c.text('pan', 'PAN', undefined, { gen: (r) => `XXXXX${r.int(1000, 9999)}${String.fromCharCode(65 + r.int(0, 25))}` }), c.pick('regime', 'Tax regime', ['New regime', 'Old regime']), c.money('annual', 'Projected annual income', [600000, 2400000]),
          c.money('taxYear', 'Tax for the year', [0, 450000]), c.money('deducted', 'Deducted so far', [0, 150000]), c.money('thisMonth', 'This month', [0, 38000]),
        ],
        count: 24, kpis: [k.sumMoney('Deducted this month', 'thisMonth', 'Deposit by 7 Sep 2026'), k.sumMoney('Deducted so far', 'deducted'), k.count('Employees')],
        actions: [{ label: 'Prepare Form 24Q data', icon: 'Download', message: 'Quarterly return data prepared (sample)' }], exportName: 'tds-summary', selectable: false,
      }) },
      { id: 'pt', label: 'Professional tax', screen: report({
        filters: [f.select('month', 'Month', STAFF_MONTHS)],
        cols: [c.pick('slab', 'Gross salary slab', ['Up to ₹12,000', 'Above ₹12,000']), c.num('employees', 'Employees', [1, 90]), c.money('rate', 'Tax per employee', [0, 200]), c.money('total', 'Total payable', [0, 18000]), c.date('due', 'Due date', ['2026-09-30', '2026-09-30'])],
        count: 2, kpis: [k.sumMoney('Payable', 'total'), k.sum('Employees', 'employees')], exportName: 'professional-tax', selectable: false,
      }) },
    ],
  }),

  'hr.payroll.recruitment': tabs({
    title: 'Recruitment', description: 'Open positions and the candidate pipeline.',
    tabs: [
      { id: 'openings', label: 'Openings', screen: list({
        cols: [
          c.id('ref', 'Requisition', 'REQ-'), c.pick('title', 'Position', ['Assistant professor', 'Associate professor', 'Lab technician', 'Accountant', 'Placement officer', 'Librarian']), c.pick('department', 'Department', [...DEPTS, 'Administration']),
          c.num('vacancies', 'Vacancies', [1, 4]), c.num('applicants', 'Applicants', [4, 120]), c.date('posted', 'Posted on', ['2026-06-15', '2026-08-10']), c.date('closing', 'Closing date', ['2026-08-15', '2026-09-30']), c.status('status', 'Status', ['Open', 'On hold', 'Closed'], [6, 1, 2]),
        ],
        count: 12, segments: { key: 'status', values: ['Open', 'On hold', 'Closed'] }, kpis: [k.countWhere('Open positions', 'status', 'Open'), k.sum('Vacancies', 'vacancies'), k.sum('Applicants', 'applicants')],
        actions: [{ label: 'Post opening', icon: 'Plus', variant: 'primary', message: 'Requisition form (sample)' }], exportName: 'openings',
      }) },
      { id: 'candidates', label: 'Candidates', screen: list({
        cols: [
          c.person('name', 'Candidate', 'email'), c.pick('position', 'Applied for', ['Assistant professor', 'Associate professor', 'Lab technician', 'Accountant', 'Librarian']), c.pick('qualification', 'Qualification', ['Ph.D.', 'M.Tech', 'M.E.', 'MBA', 'M.Sc']),
          c.num('experience', 'Experience (years)', [0, 18]), c.date('applied', 'Applied on', ['2026-07-01', '2026-08-12']), c.pick('stage', 'Stage', ['Screening', 'Demo lecture', 'Interview', 'Offer', 'Joined']),
          c.status('status', 'Status', ['Applied', 'Shortlisted', 'Under review', 'Selected', 'Rejected', 'Joined'], [4, 3, 2, 2, 3, 1]),
        ],
        count: 36, segments: { key: 'status', values: ['Applied', 'Shortlisted', 'Under review', 'Selected', 'Rejected', 'Joined'] }, kpis: [k.count('Candidates'), k.countWhere('Shortlisted', 'status', 'Shortlisted'), k.countWhere('Selected', 'status', 'Selected')],
        rowActions: [{ label: 'View resume' }, { label: 'Shortlist', icon: 'Check', message: 'Candidate shortlisted (sample)' }, { label: 'Schedule interview', icon: 'CalendarClock', message: 'Interview scheduled (sample)' }, { label: 'Reject', icon: 'X', destructive: true, message: 'Candidate rejected (sample)' }], exportName: 'candidates',
      }) },
    ],
  }),
};
