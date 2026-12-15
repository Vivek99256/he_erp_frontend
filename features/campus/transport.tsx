import { c, f, form, k, list, report, tabs } from '@/features/engine/dsl';
import { DRIVER_NAMES, ROUTE_NAMES, STOPS, TODAY, addDays, hhmm, tx, vehicleNo } from './data';

const SHIFTS = ['Morning', 'Afternoon'] as const;
const VEHICLE_TYPES = ['Bus', 'Mini bus', 'Van'] as const;
const CAP: Record<string, number> = { Bus: 52, 'Mini bus': 32, Van: 14 };

const routes = list({
  title: 'Routes',
  description: 'Pick-up routes with shift timings, assigned vehicle and stops.',
  kpis: [k.count('Routes'), k.sum('Students on routes', 'students'), k.sum('Stops', 'stops'), k.countWhere('Active', 'status', 'Active')],
  segments: { key: 'shift', values: SHIFTS },
  cols: [
    c.id('code', 'Route code', 'RT-'),
    c.text('name', 'Route', ROUTE_NAMES, { gen: (_r, i) => ROUTE_NAMES[i % ROUTE_NAMES.length] }),
    c.pick('shift', 'Shift', SHIFTS),
    tx('from', 'Departs campus', (r) => hhmm(r, 7, 7)),
    tx('to', 'Reaches stop', (r) => hhmm(r, 8, 8)),
    c.num('stops', 'Stops', [6, 18]),
    tx('vehicle', 'Vehicle', (r) => vehicleNo(r)),
    c.num('students', 'Students', [14, 52]),
    c.num('distance', 'Distance (km)', [6, 28]),
    c.status('status', 'Status', ['Active', 'Inactive'], [10, 1]),
  ],
  count: 8,
  rowActions: [{ label: 'View stops' }, { label: 'Edit route' }, { label: 'Map vehicle', message: 'Vehicle mapping saved (sample)' }],
  exportName: 'transport-routes',
});
const stops = list({
  title: 'Stops',
  cols: [
    c.text('stop', 'Stop', STOPS, { gen: (_r, i) => STOPS[i % STOPS.length] }),
    c.pick('route', 'Route', ROUTE_NAMES), c.num('seq', 'Stop order', [1, 14]),
    tx('pickup', 'Pick-up time', (r) => hhmm(r, 6, 8)), c.num('students', 'Students', [2, 30]),
    c.num('km', 'Distance from campus (km)', [2, 28]),
    c.money('fee', 'Fee per month', [800, 2800], { gen: (_r, _i, row) => (Number(row.km) <= 8 ? 800 : Number(row.km) <= 15 ? 1400 : Number(row.km) <= 22 ? 2000 : 2800) }),
    c.status('status', 'Status', ['Active', 'Inactive'], [10, 1]),
  ],
  count: 14, selectable: false,
  rowActions: [{ label: 'Edit stop' }, { label: 'Remove from route', destructive: true }],
});
const rates = list({
  title: 'Fee slabs',
  description: 'Monthly transport fee by distance from campus (legacy: transport_rate, with separate bus and van rates).',
  cols: [
    c.text('slab', 'Distance slab', ['0 to 8 km', '8 to 15 km', '15 to 22 km', '22 to 30 km'], { gen: (_r, i) => ['0 to 8 km', '8 to 15 km', '15 to 22 km', '22 to 30 km'][i % 4] }),
    c.money('bus', 'Bus fee per month', [800, 2800], { gen: (_r, i) => [800, 1400, 2000, 2800][i % 4] }),
    c.money('van', 'Van fee per month', [1000, 3400], { gen: (_r, i) => [1000, 1700, 2400, 3400][i % 4] }),
    c.date('from', 'Effective from', ['2026-06-01', '2026-06-01']),
    c.status('status', 'Status', ['Active'], [1]),
  ],
  count: 4, selectable: false,
  rowActions: [{ label: 'Edit slab' }],
});
const addRoute = form({
  title: 'Add route',
  successMessage: 'Route saved',
  sections: [
    { title: 'Route', columns: 2, fields: [f.text('route_name', 'Route name', { required: true, placeholder: 'Navrangpura - Campus' }), f.select('shift', 'Shift', SHIFTS, { required: true }), f.time('from_time', 'Departs campus', { required: true }), f.time('to_time', 'Reaches last stop', { required: true })] },
    { title: 'Vehicle and stops', columns: 2, fields: [f.text('vehicle', 'Vehicle', { helper: 'Search by registration number' }), f.textarea('stops', 'Stops in order', { helper: 'One stop per line, with pick-up time', placeholder: 'Panchvati Circle, 07:10' })] },
  ],
});

const vehicles = list({
  title: 'Vehicles',
  description: 'Fleet register with capacity, crew and compliance dates.',
  kpis: [k.count('Vehicles'), k.sum('Seating capacity', 'capacity'), k.countWhere('Active', 'status', 'Active'), k.countWhere('Needs attention', 'status', 'Needs attention')],
  segments: { key: 'type', values: VEHICLE_TYPES },
  cols: [
    tx('no', 'Registration no', (r) => vehicleNo(r), { }),
    c.pick('type', 'Type', VEHICLE_TYPES, { gen: (r) => r.weighted(VEHICLE_TYPES, [6, 3, 2]) }),
    c.num('capacity', 'Seats', [14, 52], { gen: (_r, _i, row) => CAP[String(row.type)] }),
    c.text('driver', 'Driver', DRIVER_NAMES), c.text('conductor', 'Conductor', DRIVER_NAMES),
    c.pick('shift', 'Shift', SHIFTS),
    c.date('insurance', 'Insurance expiry', ['2026-08-20', '2027-06-30']),
    c.date('fitness', 'Fitness certificate expiry', [addDays(TODAY, -20), '2027-03-31']),
    c.status('status', 'Status', ['Active', 'Needs attention', 'Inactive'], [10, 2, 1], { gen: (r, _i, row) => (String(row.fitness) < TODAY ? 'Needs attention' : r.weighted(['Active', 'Inactive'], [12, 1])) }),
  ],
  rowActions: [{ label: 'View trips' }, { label: 'Edit vehicle' }, { label: 'Record service', message: 'Service record added (sample)' }],
  exportName: 'transport-vehicles',
});
const addVehicle = form({
  title: 'Add vehicle',
  successMessage: 'Vehicle saved',
  sections: [
    { title: 'Vehicle', columns: 2, fields: [f.text('vehicle_number', 'Registration number', { required: true, placeholder: 'GJ-01-AB-1234', pattern: { re: '^[A-Z]{2}-\\d{2}-[A-Z]{1,3}-\\d{4}$', message: 'Use the format GJ-01-AB-1234' } }), f.text('title', 'Vehicle name', { required: true }), f.select('vehicle_type', 'Type', VEHICLE_TYPES, { required: true }), f.number('sitting_capacity', 'Seating capacity', { required: true, min: 1 }), f.text('vehicle_identity_number', 'Chassis number'), f.select('school_shift', 'Shift', SHIFTS)] },
    { title: 'Crew and compliance', columns: 2, fields: [f.select('driver', 'Driver', DRIVER_NAMES), f.select('conductor', 'Conductor', DRIVER_NAMES), f.date('insurance', 'Insurance expiry'), f.date('fitness', 'Fitness certificate expiry')] },
  ],
});

const drivers = list({
  title: 'Drivers',
  description: 'Driver and conductor register with licence validity.',
  kpis: [k.count('Drivers and conductors'), k.countWhere('On duty', 'status', 'Active'), k.countWhere('Licence expiring', 'status', 'Expiring'), k.countWhere('On leave', 'status', 'On leave')],
  cols: [
    c.person('name', 'Name', 'phone'),
    c.pick('role', 'Role', ['Driver', 'Conductor'], { gen: (r) => r.weighted(['Driver', 'Conductor'], [3, 2]) }),
    tx('licence', 'Licence no', (r) => `GJ01${r.int(2010, 2022)}${r.int(1000000, 9999999)}`),
    c.date('expiry', 'Licence valid till', ['2026-09-01', '2030-12-31']),
    tx('vehicle', 'Vehicle', (r) => vehicleNo(r)),
    c.pick('route', 'Route', ROUTE_NAMES),
    c.num('exp', 'Experience (years)', [2, 24]),
    c.status('status', 'Status', ['Active', 'Expiring', 'On leave'], [10, 2, 1], { gen: (r, _i, row) => (String(row.expiry) < '2026-12-31' ? 'Expiring' : r.weighted(['Active', 'On leave'], [10, 1])) }),
  ],
  count: 14,
  rowActions: [{ label: 'View profile' }, { label: 'Edit driver' }, { label: 'Renew licence', message: 'Licence renewed (sample)' }],
  exportName: 'transport-drivers',
});
const addDriver = form({
  title: 'Add driver',
  successMessage: 'Driver saved',
  sections: [{ title: 'Driver details', columns: 2, fields: [f.text('first_name', 'First name', { required: true }), f.text('last_name', 'Last name', { required: true }), f.phone('mobile', 'Mobile', { required: true }), f.select('role', 'Role', ['Driver', 'Conductor'], { required: true }), f.text('licence', 'Licence number'), f.date('expiry', 'Licence valid till'), f.file('icard_icon', 'Photo for ID card', { accept: 'image/png, image/jpeg', maxSizeMB: 2, multiple: false })] }],
});

const allocations = list({
  title: 'Student allocation',
  description: 'Students mapped to a route, stop and shift (legacy: map_student).',
  kpis: [k.count('Students on transport'), k.sumExact('Fee per month', 'fee'), k.countWhere('Pending', 'status', 'Pending'), k.countWhere('Active', 'status', 'Active')],
  segments: { key: 'status', values: ['Active', 'Pending', 'Cancelled'] },
  cols: [
    c.person('student', 'Student'),
    c.pick('route', 'Route', ROUTE_NAMES), c.text('stop', 'Stop', STOPS),
    tx('vehicle', 'Vehicle', (r) => vehicleNo(r)),
    c.pick('shift', 'Shift', SHIFTS),
    c.pick('mode', 'Mode', ['Both ways', 'Pick-up only', 'Drop only'], { gen: (r) => r.weighted(['Both ways', 'Pick-up only', 'Drop only'], [8, 2, 1]) }),
    c.money('fee', 'Fee per month', [800, 2800], { gen: (r) => r.pick([800, 1400, 2000, 2800]) }),
    c.date('from', 'Effective from', ['2026-06-10', '2026-08-10']),
    c.status('status', 'Status', ['Active', 'Pending', 'Cancelled'], [10, 2, 1]),
  ],
  rowActions: [{ label: 'Change stop' }, { label: 'Cancel allocation', destructive: true, message: 'Allocation cancelled (sample)' }],
  exportName: 'transport-allocation',
});
const allocate = form({
  title: 'Allocate student',
  successMessage: 'Student allocated to route',
  submitLabel: 'Allocate',
  sections: [{ title: 'Allocation', columns: 2, fields: [f.text('student', 'Student', { required: true, helper: 'Search by name or enrolment number' }), f.select('route', 'Route', ROUTE_NAMES, { required: true }), f.select('stop', 'Stop', STOPS, { required: true }), f.select('shift', 'Shift', SHIFTS, { required: true }), f.radio('mode', 'Mode', ['Both ways', 'Pick-up only', 'Drop only'], { default: 'Both ways' }), f.date('from', 'Effective from', { required: true })] }],
});
const lateSms = form({
  title: 'Late bus SMS',
  successMessage: 'SMS queued for parents on the route',
  submitLabel: 'Send SMS',
  sections: [{ title: 'Notify parents', description: 'Sends an SMS to parents of students on the chosen route using the approved template.', columns: 2, fields: [f.select('route', 'Route', ROUTE_NAMES, { required: true }), f.select('shift', 'Shift', SHIFTS, { required: true }), f.number('delay', 'Delay (minutes)', { required: true, min: 5, max: 180, default: '15' }), f.textarea('message', 'Message', { required: true, default: 'Dear parent, bus {vehicle_no} on route {route_name} is running {delay} minutes late today.' })] }],
});

const vanReport = report({
  title: 'Transport reports',
  description: 'Van-wise student list and fee dues.',
  filters: [{ name: 'route', label: 'Route', kind: 'select', options: ROUTE_NAMES }, { name: 'shift', label: 'Shift', kind: 'select', options: SHIFTS }, { name: 'feeStatus', label: 'Fee status', kind: 'select', options: ['Paid', 'Due', 'Partial'] }],
  kpis: [k.count('Students'), k.sumExact('Fee billed (month)', 'fee'), k.sumExact('Outstanding', 'due'), k.countWhere('With dues', 'feeStatus', 'Due')],
  chart: { kind: 'hbar', title: 'Students per route', groupBy: 'route' },
  cols: [
    tx('vehicle', 'Vehicle', (r) => vehicleNo(r)), c.pick('route', 'Route', ROUTE_NAMES), c.pick('shift', 'Shift', SHIFTS),
    c.person('student', 'Student'), c.text('stop', 'Stop', STOPS),
    tx('pickup', 'Pick-up time', (r) => hhmm(r, 6, 8)),
    c.money('fee', 'Fee per month', [800, 2800], { gen: (r) => r.pick([800, 1400, 2000, 2800]) }),
    c.money('due', 'Outstanding', [0, 8400], { gen: (r, _i, row) => (r.chance(0.3) ? Number(row.fee) * r.int(1, 3) : 0) }),
    c.status('feeStatus', 'Fee status', ['Paid', 'Due', 'Partial'], undefined, { gen: (r, _i, row) => (Number(row.due) === 0 ? 'Paid' : r.chance(0.8) ? 'Due' : 'Partial') }),
  ],
  exportName: 'van-wise-report',
});

export const transport = {
  routes: tabs({ description: 'Pick-up routes with shift timings, stops and distance-based fee slabs.', tabs: [{ id: 'routes', label: 'Routes', screen: routes }, { id: 'stops', label: 'Stops', screen: stops }, { id: 'rates', label: 'Fee slabs', screen: rates }, { id: 'add', label: 'Add route', screen: addRoute }] }),
  vehicles: tabs({ description: 'Fleet register with capacity, crew and compliance dates.', tabs: [{ id: 'list', label: 'Vehicles', screen: vehicles }, { id: 'add', label: 'Add vehicle', screen: addVehicle }] }),
  drivers: tabs({ description: 'Driver and conductor register with licence validity.', tabs: [{ id: 'list', label: 'Drivers', screen: drivers }, { id: 'add', label: 'Add driver', screen: addDriver }] }),
  allocation: tabs({ description: 'Students mapped to a route, stop and shift.', tabs: [{ id: 'list', label: 'Allocations', screen: allocations }, { id: 'new', label: 'Allocate student', screen: allocate }, { id: 'sms', label: 'Late bus SMS', screen: lateSms }] }),
  reports: vanReport,
};
