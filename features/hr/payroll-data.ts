import { personName, rngFor } from '@/lib/mock/gen';

export const PAY_MONTHS = ['Aug 2026', 'Jul 2026', 'Jun 2026'] as const;
export const PAY_GROUPS = ['All staff', 'Teaching', 'Non-teaching'] as const;
export const DEPARTMENTS = ['Computer Science', 'Mechanical', 'Electronics', 'Civil', 'Management', 'Sciences', 'Library', 'Accounts', 'Administration'] as const;
const DAYS_IN: Record<string, number> = { 'Aug 2026': 31, 'Jul 2026': 31, 'Jun 2026': 30 };

export interface PayEmployee {
  id: string; name: string; empId: string; designation: string; dept: string; group: 'Teaching' | 'Non-teaching';
  basic: number; hra: number; conveyance: number; special: number; gross: number;
  pf: number; esi: number; pt: number; tds: number; lopDays: number; lop: number; deductions: number; net: number;
  employerPf: number; employerEsi: number; flags: string[]; pan: string; uan: string; account: string; daysInMonth: number; paidDays: number;
}

const ROLES: { title: string; group: PayEmployee['group']; basic: [number, number]; depts: readonly string[] }[] = [
  { title: 'Professor', group: 'Teaching', basic: [120000, 160000], depts: DEPARTMENTS.slice(0, 6) },
  { title: 'Associate professor', group: 'Teaching', basic: [85000, 110000], depts: DEPARTMENTS.slice(0, 6) },
  { title: 'Assistant professor', group: 'Teaching', basic: [55000, 75000], depts: DEPARTMENTS.slice(0, 6) },
  { title: 'Lecturer', group: 'Teaching', basic: [40000, 50000], depts: DEPARTMENTS.slice(0, 6) },
  { title: 'Lab technician', group: 'Non-teaching', basic: [28000, 36000], depts: DEPARTMENTS.slice(0, 4) },
  { title: 'Accountant', group: 'Non-teaching', basic: [35000, 48000], depts: ['Accounts'] },
  { title: 'Office superintendent', group: 'Non-teaching', basic: [40000, 52000], depts: ['Administration'] },
  { title: 'Librarian', group: 'Non-teaching', basic: [38000, 50000], depts: ['Library'] },
  { title: 'Office attendant', group: 'Non-teaching', basic: [8500, 10500], depts: ['Administration', 'Library'] },
];

/** Annual income tax under the new regime (sample slabs), including 4% cess and the section 87A rebate up to 12 lakh taxable income. */
export function annualTax(taxable: number): number {
  const slabs: [number, number][] = [[400000, 0], [800000, 0.05], [1200000, 0.1], [1600000, 0.15], [2000000, 0.2], [2400000, 0.25], [Infinity, 0.3]];
  let tax = 0; let prev = 0;
  for (const [limit, rate] of slabs) { if (taxable > prev) tax += (Math.min(taxable, limit) - prev) * rate; prev = limit; }
  if (taxable <= 1200000) tax = 0;
  return Math.round(tax * 1.04);
}

/** Deterministic payroll rows for a month. Salary components follow the structure: basic, HRA 40%, conveyance, special allowance. */
export function genPayroll(month: string, count = 18): PayEmployee[] {
  const r = rngFor(`payroll|${month}`);
  const days = DAYS_IN[month] ?? 30;
  return Array.from({ length: count }, (_, i) => {
    const role = ROLES[i % ROLES.length];
    const name = `${role.group === 'Teaching' && i % 2 === 0 ? 'Dr. ' : ''}${personName(r)}`;
    const basic = Math.round(r.int(role.basic[0], role.basic[1]) / 500) * 500;
    const hra = Math.round(basic * 0.4); const conveyance = 1600; const special = Math.round((basic * r.int(15, 30)) / 100 / 100) * 100;
    const gross = basic + hra + conveyance + special;
    const lopDays = r.chance(0.14) ? r.int(1, 3) : 0;
    const lop = Math.round((gross / days) * lopDays);
    const pf = Math.round(Math.min(basic, 15000) * 0.12);
    const esi = gross <= 21000 ? Math.round(gross * 0.0075) : 0;
    const pt = gross > 12000 ? 200 : 0;
    const tds = Math.round(annualTax(gross * 12 - 75000 - pf * 12) / 12);
    const deductions = pf + esi + pt + tds + lop;
    const flags: string[] = [];
    if (lopDays) flags.push(`Loss of pay: ${lopDays} day${lopDays > 1 ? 's' : ''}`);
    if (r.chance(0.07)) flags.push('Bank details pending');
    if (r.chance(0.07)) flags.push('Joined this month');
    return {
      id: `emp-${i + 1}`, name, empId: `EMP-${String(100 + i * 7)}`, designation: role.title, dept: r.pick(role.depts), group: role.group,
      basic, hra, conveyance, special, gross, pf, esi, pt, tds, lopDays, lop, deductions, net: gross - deductions,
      employerPf: pf, employerEsi: esi ? Math.round(gross * 0.0325) : 0, flags,
      pan: `XXXXX${r.int(1000, 9999)}${String.fromCharCode(65 + r.int(0, 25))}`, uan: `XXXXXXXX${r.int(1000, 9999)}`, account: `XXXX ${r.int(1000, 9999)}`, daysInMonth: days, paidDays: days - lopDays,
    };
  });
}

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
