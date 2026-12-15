// MOCK DATA - clearly labelled sample data used where real APIs are unavailable.
export { MOCK_NOTICE } from './gen';

const first = ['Aarav','Diya','Vihaan','Isha','Arjun','Meera','Rohan','Kavya','Aditya','Sneha','Karan','Ananya','Rahul','Pooja','Siddharth','Nisha','Varun','Riya','Manav','Tara'];
const last = ['Sharma','Patel','Reddy','Iyer','Nair','Gupta','Mehta','Singh','Das','Joshi'];
const depts = ['Computer Science','Mechanical','Electronics','Civil','Management','Sciences'];
const statuses = ['Active', 'Active', 'Active', 'Pending', 'Inactive'] as const;

export interface StudentRow { id: string; name: string; enrollment: string; department: string; semester: number; attendance: number; feeStatus: 'Paid' | 'Partial' | 'Due'; status: 'Active' | 'Pending' | 'Inactive'; joined: string }

export const students: StudentRow[] = Array.from({ length: 86 }, (_, i) => ({
  id: `s-${i + 1}`,
  name: `${first[i % first.length]} ${last[(i * 3) % last.length]}`,
  enrollment: `EIT25${String(1000 + i)}`,
  department: depts[i % depts.length],
  semester: (i % 8) + 1,
  attendance: 62 + ((i * 7) % 38),
  feeStatus: (['Paid', 'Paid', 'Partial', 'Due'] as const)[i % 4],
  status: statuses[i % statuses.length],
  joined: new Date(2021 + (i % 4), (i * 5) % 12, 1 + (i % 27)).toISOString().slice(0, 10),
}));

export const enrollmentTrend = [
  { month: 'Jun', students: 3820, target: 3800 }, { month: 'Jul', students: 4010, target: 3950 }, { month: 'Aug', students: 4380, target: 4200 },
  { month: 'Sep', students: 4520, target: 4400 }, { month: 'Oct', students: 4610, target: 4550 }, { month: 'Nov', students: 4690, target: 4650 },
  { month: 'Dec', students: 4730, target: 4700 },
];
export const attendanceByDept = depts.map((d, i) => ({ dept: d.split(' ')[0], present: 78 + ((i * 5) % 17), absent: 22 - ((i * 5) % 17) }));
export const feeCollection = [
  { month: 'Jul', collected: 4.2, pending: 1.1 }, { month: 'Aug', collected: 6.8, pending: 1.9 }, { month: 'Sep', collected: 5.1, pending: 1.4 },
  { month: 'Oct', collected: 5.9, pending: 1.2 }, { month: 'Nov', collected: 6.3, pending: 0.9 }, { month: 'Dec', collected: 4.7, pending: 1.6 },
];
export const deptPerformance = depts.map((d, i) => ({ dept: d, passRate: 82 + ((i * 4) % 15), avgScore: 66 + ((i * 3) % 14) }));
export const feeSplit = [{ name: 'Tuition', value: 62 }, { name: 'Hostel', value: 14 }, { name: 'Transport', value: 9 }, { name: 'Exam', value: 8 }, { name: 'Other', value: 7 }];
export const sparkline = (seed: number) => Array.from({ length: 12 }, (_, i) => ({ v: 40 + ((i * seed * 13 + seed * 3) % 17) + i * 1.5 }));

export const upcomingExams = [
  { id: 1, title: 'Data Structures - Mid Term', date: '2026-12-15', hall: 'Block A, Hall 2', dept: 'Computer Science' },
  { id: 2, title: 'Thermodynamics - Mid Term', date: '2026-12-16', hall: 'Block C, Hall 1', dept: 'Mechanical' },
  { id: 3, title: 'Digital Electronics - Practical', date: '2026-12-18', hall: 'Lab 4', dept: 'Electronics' },
  { id: 4, title: 'Business Law - Mid Term', date: '2026-12-19', hall: 'Block B, Hall 3', dept: 'Management' },
];
export const recentActivities = [
  { id: 1, title: 'Admission approved', detail: 'Riya Mehta - B.Tech CSE', time: '10 min ago', tone: 'success' },
  { id: 2, title: 'Fee receipt generated', detail: 'EIT251042 - Rs 48,500', time: '32 min ago', tone: 'info' },
  { id: 3, title: 'Timetable updated', detail: 'Sem 5 - Mechanical', time: '1 hr ago', tone: 'info' },
  { id: 4, title: 'Attendance shortage flagged', detail: '14 students below 75%', time: '2 hr ago', tone: 'warning' },
  { id: 5, title: 'Result published', detail: 'Sem 3 - Civil', time: 'Yesterday', tone: 'success' },
];
export const announcements = [
  { id: 1, title: 'Winter break schedule released', date: '09 Dec', tag: 'Academic' },
  { id: 2, title: 'Fee payment deadline: 20 Dec', date: '08 Dec', tag: 'Finance' },
  { id: 3, title: 'Campus placement drive - Infosys', date: '06 Dec', tag: 'Placement' },
];
