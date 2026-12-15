import { c, cards, f, form, k, list, report, tabs } from '@/features/engine/dsl';
import { fmtMoney } from '@/lib/mock/gen';
import { TODAY, hhmm, tx } from './data';

const HOSTELS = ['Aryabhatta Boys Hostel', 'Gargi Girls Hostel', 'Visvesvaraya Boys Hostel', 'Sarojini Girls Hostel'] as const;
const ROOM_TYPES = ['Single', 'Double sharing', 'Triple sharing', 'Dormitory'] as const;
const BEDS: Record<string, number> = { Single: 1, 'Double sharing': 2, 'Triple sharing': 3, Dormitory: 6 };
const CATEGORIES = ['General', 'Scholarship', 'Management quota', 'Out-station', 'NRI'] as const;
const hostelGender = (name: string) => (name.includes('Girls') ? 'Girls' : 'Boys');

const rooms = list({
  title: 'Rooms',
  description: 'Rooms by hostel building, floor and type with live bed occupancy.',
  kpis: [k.sum('Total beds', 'beds'), k.sum('Occupied beds', 'occupied'), k.countWhere('Rooms needing attention', 'status', 'Needs attention'), k.avg('Average occupancy', 'occupancy', '%')],
  segments: { key: 'hostel', values: HOSTELS },
  cols: [
    c.id('room', 'Room no', '', { gen: (r, i) => `${r.pick(['A', 'B', 'C'])}-${100 + (i % 4) * 100 + r.int(1, 24)}` }),
    c.pick('hostel', 'Hostel', HOSTELS),
    c.pick('floor', 'Floor', ['Ground', 'First', 'Second', 'Third']),
    c.pick('type', 'Room type', ROOM_TYPES, { gen: (r) => r.weighted(ROOM_TYPES, [1, 6, 4, 1]) }),
    c.num('beds', 'Beds', [1, 6], { gen: (_r, _i, row) => BEDS[String(row.type)] }),
    c.num('occupied', 'Occupied', [0, 6], { gen: (r, _i, row) => r.int(0, Number(row.beds)) }),
    c.pct('occupancy', 'Occupancy', [0, 100], undefined, { gen: (_r, _i, row) => Math.round((Number(row.occupied) / Number(row.beds)) * 100) }),
    c.money('rent', 'Rent per bed (month)', [3500, 9000], { gen: (_r, _i, row) => ({ Single: 9000, 'Double sharing': 6000, 'Triple sharing': 4500, Dormitory: 3500 })[String(row.type)] }),
    c.status('status', 'Status', ['Active', 'Needs attention', 'Inactive'], [14, 2, 1]),
  ],
  actions: [{ label: 'Add room', icon: 'Plus', variant: 'primary', message: 'Add room' }],
  rowActions: [{ label: 'View occupants' }, { label: 'Edit room' }, { label: 'Mark for maintenance', message: 'Maintenance ticket raised (sample)' }],
  exportName: 'hostel-rooms',
});

const buildings = list({
  title: 'Buildings and floors',
  cols: [
    c.pick('hostel', 'Hostel', HOSTELS, { gen: (_r, i) => HOSTELS[i % HOSTELS.length] }),
    tx('building', 'Building', (r) => `Block ${r.pick(['A', 'B', 'C'])}`),
    c.pick('gender', 'Hostel type', ['Boys', 'Girls'], { gen: (_r, _i, row) => hostelGender(String(row.hostel)) }),
    c.num('floors', 'Floors', [2, 4]),
    c.num('rooms', 'Rooms', [18, 64]),
    c.num('beds', 'Beds', [40, 180]),
    c.faculty('warden', 'Warden'),
    c.status('status', 'Status', ['Active', 'Inactive'], [9, 1]),
  ],
  count: 8, selectable: false,
  rowActions: [{ label: 'Edit building' }, { label: 'Manage floors' }],
});

const roomTypes = list({
  title: 'Room types and fees',
  cols: [
    c.text('type', 'Room type', ROOM_TYPES, { gen: (_r, i) => ROOM_TYPES[i % 4] }),
    c.num('beds', 'Beds per room', [1, 6], { gen: (_r, i) => BEDS[ROOM_TYPES[i % 4]] }),
    c.money('rent', 'Rent per bed (month)', [3500, 9000], { gen: (_r, i) => [9000, 6000, 4500, 3500][i % 4] }),
    c.money('deposit', 'Security deposit', [10000, 25000], { gen: (_r, i) => [25000, 15000, 15000, 10000][i % 4] }),
    c.text('amen', 'Amenities', ['Attached bath, AC', 'Attached bath', 'Common bath, cooler', 'Common bath, fan']),
    c.status('status', 'Status', ['Active', 'Inactive'], [9, 1]),
  ],
  count: 4, selectable: false,
  rowActions: [{ label: 'Edit room type' }],
});

const allocations = list({
  title: 'Allocations',
  description: 'Bed allocation with linen, locker and study table numbers (legacy: tblhostelRoomAllocation).',
  kpis: [k.count('Allocations'), k.countWhere('Allotted', 'status', 'Allotted'), k.countWhere('Pending', 'status', 'Pending'), k.sumExact('Rent per month', 'rent')],
  segments: { key: 'status', values: ['Allotted', 'Pending', 'Cancelled'] },
  cols: [
    c.person('student', 'Student'),
    c.pick('hostel', 'Hostel', HOSTELS),
    c.id('room', 'Room', '', { gen: (r) => `${r.pick(['A', 'B', 'C'])}-${r.int(101, 324)}` }),
    c.num('bed', 'Bed no', [1, 6]),
    tx('bedsheet', 'Bedsheet no', (r) => `BS-${r.int(100, 999)}`),
    tx('locker', 'Locker no', (r) => `L-${r.int(1, 240)}`),
    tx('table', 'Table no', (r) => `T-${r.int(1, 240)}`),
    c.pick('category', 'Admission category', CATEGORIES),
    c.money('rent', 'Rent per month', [3500, 9000]),
    c.date('from', 'Allotted from', ['2026-06-20', '2026-08-10']),
    c.status('status', 'Status', ['Allotted', 'Pending', 'Cancelled'], [10, 2, 1]),
  ],
  rowActions: [{ label: 'Change room' }, { label: 'Vacate bed', destructive: true, message: 'Bed vacated (sample)' }, { label: 'Print allotment letter', icon: 'Printer' }],
  exportName: 'hostel-allocations',
});

const allocate = form({
  title: 'Allocate bed',
  successMessage: 'Bed allotted',
  submitLabel: 'Allot bed',
  sections: [
    { title: 'Student', columns: 2, fields: [
      f.select('admission_category', 'Admission category', CATEGORIES, { required: true }), f.radio('gender', 'Gender', ['Boys', 'Girls'], { required: true }),
      f.text('student', 'Student', { required: true, helper: 'Search by name or enrolment number' }), f.date('from', 'Allotted from', { required: true }),
    ] },
    { title: 'Bed', columns: 3, fields: [
      f.select('hostelno', 'Hostel', HOSTELS, { required: true }), f.text('roomno', 'Room no', { required: true, placeholder: 'B-204' }), f.number('bedno', 'Bed no', { required: true, min: 1, max: 6 }),
      f.text('bedsheetno', 'Bedsheet no'), f.text('lockerno', 'Locker no'), f.text('tableno', 'Study table no'),
    ] },
  ],
});

const messPlans = cards({
  columns: 3,
  kpis: [k.text('Mess subscribers', '684', 'Across four hostels'), k.text('Meals served today', '1,902', 'Breakfast, lunch, dinner'), k.text('Monthly mess revenue', '₹29.9 L'), k.text('Menu rating', '4.1 / 5', 'Last 30 days')],
  items: [
    { title: 'Vegetarian monthly', subtitle: 'Breakfast, lunch and dinner', status: 'Active', progress: 62, meta: [['Charge', `${fmtMoney(4200)} per month`], ['Subscribers', '424'], ['Meals', '3 per day'], ['Extra items', 'Paid at counter']], actionLabel: 'Edit plan' },
    { title: 'Non-vegetarian monthly', subtitle: 'Non-veg on Wed, Sat and Sun', status: 'Active', progress: 31, meta: [['Charge', `${fmtMoney(4900)} per month`], ['Subscribers', '212'], ['Meals', '3 per day'], ['Extra items', 'Paid at counter']], actionLabel: 'Edit plan' },
    { title: 'Jain monthly', subtitle: 'No root vegetables', status: 'Active', progress: 7, meta: [['Charge', `${fmtMoney(4400)} per month`], ['Subscribers', '48'], ['Meals', '3 per day'], ['Extra items', 'Paid at counter']], actionLabel: 'Edit plan' },
    { title: 'Lunch and dinner only', subtitle: 'For students who skip breakfast', status: 'Active', progress: 12, meta: [['Charge', `${fmtMoney(3300)} per month`], ['Subscribers', '88'], ['Meals', '2 per day'], ['Extra items', 'Paid at counter']], actionLabel: 'Edit plan' },
    { title: 'Weekend add-on', subtitle: 'Saturday and Sunday meals', status: 'Inactive', progress: 0, meta: [['Charge', `${fmtMoney(900)} per month`], ['Subscribers', '0'], ['Meals', '6 per week'], ['Extra items', 'Not offered']], actionLabel: 'Enable plan' },
  ],
});
const messBilling = list({
  title: 'Mess billing',
  kpis: [k.sumExact('Billed this month', 'amount'), k.countWhere('Paid', 'status', 'Paid'), k.countWhere('Pending', 'status', 'Pending'), k.countWhere('Overdue', 'status', 'Overdue')],
  segments: { key: 'status', values: ['Paid', 'Pending', 'Overdue'] },
  cols: [
    c.id('bill', 'Bill no', 'MS-'), c.person('student', 'Student'), c.pick('hostel', 'Hostel', HOSTELS),
    c.pick('plan', 'Plan', ['Vegetarian monthly', 'Non-vegetarian monthly', 'Jain monthly', 'Lunch and dinner only'], { gen: (r) => r.weighted(['Vegetarian monthly', 'Non-vegetarian monthly', 'Jain monthly', 'Lunch and dinner only'], [6, 3, 1, 1]) }),
    c.pick('month', 'Month', ['Jun 2026', 'Jul 2026', 'Aug 2026']),
    c.num('absent', 'Meals skipped', [0, 18]),
    c.money('amount', 'Amount', [3000, 4900], { gen: (_r, _i, row) => ({ 'Vegetarian monthly': 4200, 'Non-vegetarian monthly': 4900, 'Jain monthly': 4400, 'Lunch and dinner only': 3300 })[String(row.plan)]! - Number(row.absent) * 40 }),
    c.status('status', 'Status', ['Paid', 'Pending', 'Overdue'], [7, 3, 1]),
  ],
  rowActions: [{ label: 'View bill' }, { label: 'Record payment', message: 'Payment recorded (sample)' }],
  exportName: 'mess-billing',
});

const hostelAttendance = report({
  title: 'Hostel attendance',
  description: 'Night roll call by hostel and date.',
  filters: [
    { name: 'hostel', label: 'Hostel', kind: 'select', options: HOSTELS },
    { name: 'date', label: 'Date', kind: 'date' },
    { name: 'status', label: 'Status', kind: 'select', options: ['Present', 'Absent', 'On leave', 'Late'] },
  ],
  kpis: [k.count('Residents'), k.countWhere('Present', 'status', 'Present'), k.countWhere('Absent', 'status', 'Absent'), k.countWhere('On leave', 'status', 'On leave')],
  chart: { kind: 'donut', title: 'Roll call today', groupBy: 'status' },
  cols: [
    c.person('student', 'Student'), c.pick('hostel', 'Hostel', HOSTELS),
    c.id('room', 'Room', '', { gen: (r) => `${r.pick(['A', 'B', 'C'])}-${r.int(101, 324)}` }),
    c.status('status', 'Status', ['Present', 'Absent', 'On leave', 'Late'], [32, 3, 4, 3]),
    tx('in', 'In time', (r, _i, row) => (row.status === 'Absent' || row.status === 'On leave' ? '' : hhmm(r, 18, 22))),
    c.date('date', 'Date', [TODAY, TODAY]),
    c.faculty('warden', 'Marked by'),
    tx('remark', 'Remark', (r, _i, row) => (row.status === 'Absent' ? r.pick(['Not informed', 'Parents called']) : row.status === 'On leave' ? 'Approved home leave' : row.status === 'Late' ? 'Entered after 22:00' : '')),
  ],
  exportName: 'hostel-attendance',
});

const visitors = list({
  title: 'Hostel visitors',
  description: 'Visitors to residents, with in and out times and ID proof.',
  kpis: [k.count('Visits'), k.countWhere('Inside now', 'status', 'Ongoing'), k.countWhere('Completed', 'status', 'Completed'), k.countWhere('Visiting a girls hostel', 'hostel', HOSTELS[1])],
  segments: { key: 'status', values: ['Ongoing', 'Completed'] },
  cols: [
    c.person('visitor', 'Visitor', 'phone'),
    c.pick('relation', 'Relation', ['Father', 'Mother', 'Brother', 'Sister', 'Guardian', 'Friend']),
    c.person('student', 'Visiting'), c.pick('hostel', 'Hostel', HOSTELS),
    c.date('date', 'Date', ['2026-08-01', TODAY]),
    tx('in', 'In time', (r) => hhmm(r, 9, 17)), tx('out', 'Out time', (r, _i, row) => (row.status === 'Ongoing' ? '' : hhmm(r, 17, 19))),
    c.pick('idProof', 'ID proof', ['Aadhaar', 'Driving licence', 'Voter ID', 'College ID']),
    c.status('status', 'Status', ['Ongoing', 'Completed'], [1, 6]),
  ],
  actions: [{ label: 'Log visitor', icon: 'Plus', variant: 'primary', message: 'Visitor logged in (sample)' }],
  rowActions: [{ label: 'Mark exit', message: 'Exit time recorded (sample)' }, { label: 'View details' }],
  exportName: 'hostel-visitors',
});

const hostelReport = report({
  title: 'Hostel reports',
  description: 'Occupancy, fee dues and room-wise resident lists.',
  filters: [
    { name: 'hostel', label: 'Hostel', kind: 'select', options: HOSTELS },
    { name: 'type', label: 'Room type', kind: 'select', options: ROOM_TYPES },
    { name: 'category', label: 'Admission category', kind: 'select', options: CATEGORIES },
  ],
  kpis: [k.count('Residents'), k.sumExact('Rent billed (month)', 'rent'), k.sumExact('Outstanding', 'due'), k.countWhere('With dues', 'feeStatus', 'Due')],
  chart: { kind: 'stacked', title: 'Residents by hostel and category', groupBy: 'hostel', splitBy: 'category' },
  cols: [
    c.person('student', 'Student'), c.pick('hostel', 'Hostel', HOSTELS),
    c.id('room', 'Room', '', { gen: (r) => `${r.pick(['A', 'B', 'C'])}-${r.int(101, 324)}` }),
    c.pick('type', 'Room type', ROOM_TYPES), c.num('bed', 'Bed', [1, 6]),
    c.pick('category', 'Admission category', CATEGORIES),
    c.money('rent', 'Rent per month', [3500, 9000], { gen: (_r, _i, row) => ({ Single: 9000, 'Double sharing': 6000, 'Triple sharing': 4500, Dormitory: 3500 })[String(row.type)] }),
    c.money('due', 'Outstanding', [0, 27000], { gen: (r, _i, row) => (r.chance(0.3) ? Number(row.rent) * r.int(1, 3) : 0) }),
    c.status('feeStatus', 'Fee status', ['Paid', 'Due', 'Partial'], undefined, { gen: (r, _i, row) => (Number(row.due) === 0 ? 'Paid' : r.chance(0.8) ? 'Due' : 'Partial') }),
  ],
  exportName: 'hostel-report',
});

export const hostel = {
  rooms: tabs({ description: 'Rooms by hostel building, floor and type with live bed occupancy.', tabs: [{ id: 'rooms', label: 'Rooms', screen: rooms }, { id: 'buildings', label: 'Buildings and floors', screen: buildings }, { id: 'types', label: 'Room types and fees', screen: roomTypes }] }),
  allocation: tabs({ description: 'Bed allocation with linen, locker and study table numbers.', tabs: [{ id: 'list', label: 'Allocations', screen: allocations }, { id: 'new', label: 'Allocate bed', screen: allocate }] }),
  mess: tabs({ description: 'Mess plans, subscribers and monthly billing.', tabs: [{ id: 'plans', label: 'Mess plans', screen: messPlans }, { id: 'billing', label: 'Mess billing', screen: messBilling }] }),
  attendance: hostelAttendance,
  visitors: visitors,
  reports: hostelReport,
};
