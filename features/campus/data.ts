import type { Rng } from '@/lib/mock/gen';
import { c } from '@/features/engine/dsl';
import type { ColSpec } from '@/features/engine/types';

/** The mock "today" used by every campus screen (12 Aug 2026). */
export const TODAY = '2026-08-12';

const pad = (n: number) => String(n).padStart(2, '0');
export const hhmm = (r: Rng, h1: number, h2: number) => `${pad(r.int(h1, h2))}:${pad(r.pick([0, 10, 15, 20, 30, 40, 45, 50]))}`;
export const addDays = (iso: string, n: number) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
/** Text column with a custom generator. */
export const tx = (key: string, header: string, gen: ColSpec['gen'], x: Partial<ColSpec> = {}): ColSpec => c.text(key, header, undefined, { gen, ...x });

export const BOOKS: readonly (readonly [title: string, author: string, subject: string, publisher: string])[] = [
  ['Introduction to Algorithms', 'Cormen, Leiserson, Rivest', 'Computer Science', 'PHI Learning'],
  ['Engineering Thermodynamics', 'P. K. Nag', 'Mechanical', 'McGraw Hill'],
  ['Digital Design', 'M. Morris Mano', 'Electronics', 'Pearson'],
  ['Operating System Concepts', 'Silberschatz, Galvin', 'Computer Science', 'Wiley'],
  ['Fluid Mechanics and Hydraulic Machines', 'R. K. Bansal', 'Civil', 'Laxmi Publications'],
  ['Marketing Management', 'Philip Kotler', 'Management', 'Pearson'],
  ['Higher Engineering Mathematics', 'B. S. Grewal', 'Mathematics', 'Khanna Publishers'],
  ['Database System Concepts', 'Korth, Sudarshan', 'Computer Science', 'McGraw Hill'],
  ['Strength of Materials', 'S. Ramamrutham', 'Civil', 'Dhanpat Rai'],
  ['Principles of Corporate Finance', 'Brealey, Myers', 'Management', 'McGraw Hill'],
  ['Signals and Systems', 'Alan V. Oppenheim', 'Electronics', 'Pearson'],
  ['Organic Chemistry', 'Morrison, Boyd', 'Sciences', 'Pearson'],
  ['Wings of Fire', 'A. P. J. Abdul Kalam', 'General', 'Universities Press'],
  ['Machine Learning', 'Tom M. Mitchell', 'Computer Science', 'McGraw Hill'],
];

export const DRIVER_NAMES = ['Ramesh Solanki', 'Mahesh Parmar', 'Dinesh Chauhan', 'Suresh Rathod', 'Bharat Makwana', 'Kiran Thakor', 'Jayesh Vaghela', 'Naresh Dabhi', 'Hitesh Bhoi', 'Pravin Zala'];
export const ROUTE_NAMES = ['Navrangpura - Campus', 'Satellite - Campus', 'Maninagar - Campus', 'Bopal - Campus', 'Gota - Campus', 'Naroda - Campus', 'Vastrapur - Campus', 'Chandkheda - Campus'];
export const STOPS = ['Navrangpura Cross Roads', 'Panchvati Circle', 'Law Garden', 'Shivranjani', 'Jodhpur Cross Roads', 'Iskcon Temple', 'Thaltej Gam', 'Maninagar Station', 'Vastrapur Lake', 'Bopal Chowk', 'Gota Bridge', 'Naroda Patia', 'Chandkheda Gam', 'Sola Overbridge'];

export const vehicleNo = (r: Rng) => `GJ-${pad(r.int(1, 38))}-${r.pick(['AB', 'BT', 'CX', 'TT', 'XY'])}-${r.int(1000, 9999)}`;
export const gstin = (r: Rng) => `24${r.pick(['AAACR', 'AABCT', 'AAGCS', 'AAHFM'])}${r.int(1000, 9999)}${r.pick(['A', 'B', 'K'])}1Z${r.pick(['5', '8', 'M'])}`;

export const ITEMS: readonly (readonly [title: string, category: string, unit: string])[] = [
  ['A4 copier paper (500 sheets)', 'Stationery', 'Ream'], ['Whiteboard marker', 'Stationery', 'Box'], ['Desktop computer i5', 'IT equipment', 'Nos'], ['LAN cable Cat6', 'IT equipment', 'Roll'],
  ['Student bench', 'Furniture', 'Nos'], ['Ceiling fan 1200 mm', 'Electrical', 'Nos'], ['LED tube light 20 W', 'Electrical', 'Nos'], ['Floor cleaner 5 L', 'Housekeeping', 'Can'],
  ['Chemistry beaker 250 ml', 'Laboratory', 'Nos'], ['Digital multimeter', 'Laboratory', 'Nos'], ['Projector 4000 lumen', 'IT equipment', 'Nos'], ['Fire extinguisher 4 kg', 'Safety', 'Nos'],
];
export const VENDORS = ['Shree Ram Stationers', 'Technova Systems Pvt Ltd', 'Gujarat Office Furniture', 'Sai Electricals', 'Om Laboratory Supplies', 'Clean Care Services', 'Bharat Safety Solutions', 'Digital Point Computers'];
