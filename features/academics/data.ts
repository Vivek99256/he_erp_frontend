import { facultyName, personName, rngFor, SUBJECTS } from '@/lib/mock/gen';

/** Shared sample vocab for the Academics module. Deterministic: every generator takes a seed. */

export const PROGRAM_LIST = ['B.Tech Computer Science', 'B.Tech Mechanical', 'B.Tech Electronics', 'B.Tech Civil', 'BBA', 'MBA', 'B.Sc Physics', 'M.Sc Chemistry'] as const;
export const PROGRAM_CODES: Record<string, string> = { 'B.Tech Computer Science': 'BTCS', 'B.Tech Mechanical': 'BTME', 'B.Tech Electronics': 'BTEC', 'B.Tech Civil': 'BTCE', BBA: 'BBA', MBA: 'MBA', 'B.Sc Physics': 'BSPH', 'M.Sc Chemistry': 'MSCH' };
export const SEM_LIST = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;
export const SEM_LABELS = SEM_LIST.map((s) => `Semester ${s}`);
export const DIV_LIST = ['A', 'B', 'C'] as const;
export const CATEGORIES = ['General', 'OBC', 'SC', 'ST', 'EWS'] as const;
export const QUOTAS = ['Merit', 'Management', 'NRI', 'TFWS', 'Minority'] as const;
export const HOUSES = ['Aryabhata', 'Bhaskara', 'Chanakya', 'Dhanvantari'] as const;
export const GENDERS = ['Female', 'Male', 'Other'] as const;
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'] as const;
export const DEPT_NAMES = ['Computer Science', 'Mechanical', 'Electronics', 'Civil', 'Management', 'Sciences'] as const;
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
export const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const ROOM_LIST = ['Block A - 101', 'Block A - 204', 'Block B - 12', 'Block B - 31', 'Block C - 3', 'Lab 4', 'Seminar Hall'] as const;
export const DOC_TYPES = ['Class 10 marksheet', 'Class 12 marksheet', 'Leaving certificate', 'Aadhaar card', 'Passport photo', 'Caste certificate', 'Migration certificate', 'Gap certificate'] as const;
export const ENQUIRY_SOURCES = ['Website', 'Walk-in', 'Social media', 'Education fair', 'Referral', 'Newspaper', 'Alumni'] as const;

export interface Period { id: string; title: string; start: string; end: string; kind: 'lecture' | 'break' }
/** Lecture periods and recess, as configured in the period master (legacy: period table, used_for_attendance). */
export const PERIODS: Period[] = [
  { id: 'P1', title: 'Period 1', start: '09:00', end: '09:55', kind: 'lecture' },
  { id: 'P2', title: 'Period 2', start: '09:55', end: '10:50', kind: 'lecture' },
  { id: 'R1', title: 'Recess', start: '10:50', end: '11:10', kind: 'break' },
  { id: 'P3', title: 'Period 3', start: '11:10', end: '12:05', kind: 'lecture' },
  { id: 'P4', title: 'Period 4', start: '12:05', end: '13:00', kind: 'lecture' },
  { id: 'R2', title: 'Lunch', start: '13:00', end: '13:45', kind: 'break' },
  { id: 'P5', title: 'Period 5', start: '13:45', end: '14:40', kind: 'lecture' },
  { id: 'P6', title: 'Period 6', start: '14:40', end: '15:35', kind: 'lecture' },
];
export const LECTURE_PERIODS = PERIODS.filter((p) => p.kind === 'lecture');

export const opts = (a: readonly string[]) => a.map((v) => ({ value: v, label: v }));

export interface RosterStudent { id: string; name: string; enrollment: string; roll: number; attendance: number }

/** A deterministic class roster, sorted by roll number. */
export function makeRoster(seed: string, n = 24): RosterStudent[] {
  const r = rngFor(`roster|${seed}`);
  const names = new Set<string>();
  const out: RosterStudent[] = [];
  while (out.length < n) {
    const name = personName(r);
    if (names.has(name)) continue;
    names.add(name);
    out.push({ id: `${seed}-${out.length + 1}`, name, enrollment: `EIT26${r.int(1000, 9999)}`, roll: 0, attendance: r.chance(0.18) ? r.int(52, 74) : r.int(75, 98) });
  }
  out.sort((a, b) => a.name.localeCompare(b.name));
  out.forEach((s, i) => { s.roll = i + 1; });
  return out;
}

export interface Slot { subject: string; faculty: string; room: string; type: 'Theory' | 'Practical' }
/** Weekly grid for one class or faculty: grid[day][periodId]. Practicals take the form of a lab room. */
export function makeWeek(seed: string, fill = 0.88): Record<string, Record<string, Slot | null>> {
  const r = rngFor(`week|${seed}`);
  const subs = [...SUBJECTS].sort(() => r.next() - 0.5).slice(0, 6);
  const facs = subs.map(() => facultyName(r));
  const grid: Record<string, Record<string, Slot | null>> = {};
  for (const day of WEEKDAY_SHORT) {
    grid[day] = {};
    for (const p of LECTURE_PERIODS) {
      if (!r.chance(day === 'Sat' && p.id > 'P4' ? 0 : fill)) { grid[day][p.id] = null; continue; }
      const i = r.int(0, subs.length - 1);
      const practical = r.chance(0.16);
      grid[day][p.id] = { subject: practical ? `${subs[i]} lab` : subs[i], faculty: facs[i], room: practical ? 'Lab 4' : r.pick(ROOM_LIST.filter((x) => x !== 'Lab 4')), type: practical ? 'Practical' : 'Theory' };
    }
  }
  return grid;
}
