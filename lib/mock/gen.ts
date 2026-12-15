// MOCK DATA GENERATORS - deterministic sample data so every screen is stable between renders.
// Nothing here talks to a server. Replace with API responses module by module (see README "Going live").

export interface Rng {
  next(): number;
  int(min: number, max: number): number;
  pick<T>(arr: readonly T[]): T;
  /** Weighted pick: higher weight = more likely. */
  weighted<T>(arr: readonly T[], weights: readonly number[]): T;
  chance(p: number): boolean;
}

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Seeded PRNG (mulberry32). Same seed -> same sequence. */
export function rngFor(seed: string): Rng {
  let a = hash(seed) || 1;
  const next = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return {
    next,
    int: (min, max) => Math.floor(next() * (max - min + 1)) + min,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    weighted: (arr, weights) => { const total = weights.reduce((x, y) => x + y, 0); let r = next() * total; for (let i = 0; i < arr.length; i++) { r -= weights[i]; if (r <= 0) return arr[i]; } return arr[arr.length - 1]; },
    chance: (p) => next() < p,
  };
}

export const FIRST_NAMES = ['Aarav', 'Diya', 'Vihaan', 'Isha', 'Arjun', 'Meera', 'Rohan', 'Kavya', 'Aditya', 'Sneha', 'Karan', 'Ananya', 'Rahul', 'Pooja', 'Siddharth', 'Nisha', 'Varun', 'Riya', 'Manav', 'Tara', 'Harsh', 'Priya', 'Dev', 'Anjali', 'Yash', 'Neha', 'Kabir', 'Simran', 'Ishaan', 'Divya'];
export const LAST_NAMES = ['Sharma', 'Patel', 'Reddy', 'Iyer', 'Nair', 'Gupta', 'Mehta', 'Singh', 'Das', 'Joshi', 'Desai', 'Kulkarni', 'Verma', 'Bose', 'Menon', 'Shah', 'Rao', 'Pillai'];
export const FACULTY_TITLES = ['Dr.', 'Prof.', 'Ms.', 'Mr.'];
export const DEPARTMENTS = ['Computer Science', 'Mechanical', 'Electronics', 'Civil', 'Management', 'Sciences'] as const;
export const PROGRAMS = ['B.Tech', 'M.Tech', 'MBA', 'B.Sc', 'M.Sc', 'BBA'] as const;
export const SEMESTERS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;
export const DIVISIONS = ['A', 'B', 'C'] as const;
export const SUBJECTS = ['Data Structures', 'Thermodynamics', 'Digital Electronics', 'Business Law', 'Engineering Mathematics', 'Operating Systems', 'Fluid Mechanics', 'Microeconomics', 'Machine Learning', 'Structural Analysis', 'Organic Chemistry', 'Database Systems'] as const;
export const COMPANIES = ['Infosys', 'TCS', 'Wipro', 'Accenture', 'L&T', 'Tata Motors', 'Deloitte', 'HDFC Bank', 'Bosch', 'Capgemini', 'Zoho', 'Mahindra'] as const;
export const CITIES = ['Ahmedabad', 'Pune', 'Bengaluru', 'Hyderabad', 'Chennai', 'Jaipur', 'Surat', 'Mumbai', 'Indore', 'Nagpur'] as const;
export const ROOMS = ['Block A - 101', 'Block A - 204', 'Block B - 12', 'Block C - 3', 'Lab 4', 'Seminar Hall', 'Block B - 31', 'Auditorium'] as const;
export const PAYMENT_MODES = ['Cash', 'UPI', 'Cheque', 'Net banking', 'Card', 'Demand draft'] as const;

export const ACADEMIC_YEARS = ['2026-27', '2025-26', '2024-25', '2023-24'] as const;
export const CURRENT_YEAR = '2026-27';

export const personName = (r: Rng) => `${r.pick(FIRST_NAMES)} ${r.pick(LAST_NAMES)}`;
export const facultyName = (r: Rng) => `${r.pick(FACULTY_TITLES)} ${personName(r)}`;
export const phone = (r: Rng) => `${r.pick([6, 7, 8, 9])}${String(r.int(0, 999999999)).padStart(9, '0')}`;
export const emailFor = (name: string, domain = 'eduvanta.edu') => `${name.toLowerCase().replace(/^(dr|prof|ms|mr)\.\s*/, '').replace(/[^a-z]+/g, '.')}@${domain}`;

const pad2 = (n: number) => String(n).padStart(2, '0');
/** ISO date (yyyy-mm-dd) between two ISO dates, inclusive. */
export function dateBetween(r: Rng, from: string, to: string): string {
  const a = new Date(from).getTime(); const b = new Date(to).getTime();
  const d = new Date(a + Math.floor(r.next() * (b - a + 1)));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/** 12 Aug 2026 - the EduVanta date format. */
export function fmtDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
/** Indian grouping: 320000 -> ₹3,20,000 */
export const fmtMoney = (n: number) => `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(n))}`;
export const fmtInt = (n: number) => new Intl.NumberFormat('en-IN').format(n);
/** 32000000 -> ₹3.2 Cr, 450000 -> ₹4.5 L */
export function fmtLakh(n: number): string {
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(2).replace(/\.?0+$/, '')} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(1).replace(/\.0$/, '')} L`;
  return fmtMoney(n);
}

export const MOCK_NOTICE = 'Sample data (mock). Replace with API responses.';
