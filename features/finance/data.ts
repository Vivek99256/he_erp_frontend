import { fmtDate, personName, rngFor, type Rng } from '@/lib/mock/gen';

/** "Today" for every sample screen in this module (matches the 12 Aug 2026 sample date used across the app). */
export const TODAY = '2026-08-12';
export const ACADEMIC_YEAR = '2026-27';
export const INSTITUTION = { name: 'EduVanta Institute of Technology', address: 'Campus Road, Ahmedabad, Gujarat 380015', affiliation: 'Affiliated to a state technical university' };

export const COUNTER_MODES = ['Cash', 'Cheque', 'DD', 'UPI', 'POS', 'NACH'] as const;
export type CounterMode = (typeof COUNTER_MODES)[number];
export const BANKS = ['State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Bank of Baroda', 'Axis Bank', 'Punjab National Bank', 'Canara Bank', 'Kotak Mahindra Bank', 'Union Bank of India', 'Bank of India'] as const;
export const CASHIERS = ['Ms. Nisha Joshi', 'Mr. Harsh Desai', 'Ms. Pooja Shah', 'Mr. Dev Kulkarni'] as const;
export const FEE_HEADS = ['Tuition fee', 'Development fee', 'Examination fee', 'Laboratory fee', 'Library fee', 'Enrolment fee', 'Student activity fee', 'Hostel rent', 'Transport fee', 'Caution deposit'] as const;
export const LATE_FINE_PER_DAY = 50;
export const LATE_FINE_CAP = 2000;
export const CONCESSION_LIMIT = 5000;
export const CASH_LIMIT = 199999;

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const two = (n: number) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ''));
const three = (n: number) => [n >= 100 ? `${ONES[Math.floor(n / 100)]} Hundred` : '', n % 100 ? two(n % 100) : ''].filter(Boolean).join(' ');

/** 42500 -> "Rupees Forty-Two Thousand Five Hundred Only" (Indian grouping: thousand, lakh, crore). */
export function rupeesInWords(amount: number): string {
  const n = Math.round(Math.abs(amount));
  if (n === 0) return 'Rupees Zero Only';
  const parts = [
    Math.floor(n / 1e7) ? `${three(Math.floor(n / 1e7))} Crore` : '',
    Math.floor(n / 1e5) % 100 ? `${two(Math.floor(n / 1e5) % 100)} Lakh` : '',
    Math.floor(n / 1e3) % 100 ? `${two(Math.floor(n / 1e3) % 100)} Thousand` : '',
    n % 1000 ? three(n % 1000) : '',
  ].filter(Boolean);
  return `Rupees ${parts.join(' ')} Only`;
}

const dayDiff = (a: string, b: string) => Math.round((new Date(a).getTime() - new Date(b).getTime()) / 86400000);
export const daysOverdue = (dueDate: string) => Math.max(0, dayDiff(TODAY, dueDate));
export const lateFine = (dueDate: string, balance: number) => (balance > 0 ? Math.min(daysOverdue(dueDate) * LATE_FINE_PER_DAY, LATE_FINE_CAP) : 0);

// ───────────── students and dues for the counter ─────────────
export interface FeeStudent { id: string; name: string; enrollment: string; program: string; semester: string; division: string; category: string; mobile: string; guardian: string; quota: string }
export interface DueRow { id: string; head: string; instalment: string; dueDate: string; amount: number; concession: number; paid: number }

const PROGRAMS = ['B.Tech Computer Science', 'B.Tech Mechanical', 'B.Tech Electronics', 'MBA', 'M.Tech Civil', 'BBA'];
const CATEGORIES = ['General', 'OBC', 'SC', 'ST', 'EWS'];
const QUOTAS = ['Merit seat', 'Management quota', 'Government quota', 'Merit seat'];

export const FEE_STUDENTS: FeeStudent[] = (() => {
  const r = rngFor('fees-counter-students');
  return Array.from({ length: 12 }, (_, i) => {
    const name = personName(r);
    return {
      id: `stu-${i + 1}`, name, enrollment: `EIT26${1000 + r.int(0, 8999)}`, program: r.pick(PROGRAMS), semester: String(r.int(1, 8)), division: r.pick(['A', 'B', 'C']),
      category: r.pick(CATEGORIES), mobile: `${r.pick([6, 7, 8, 9])}${String(r.int(100000000, 999999999))}`, guardian: `${r.pick(['Mr.', 'Mrs.'])} ${r.pick(['Rajesh', 'Suresh', 'Anita', 'Mahesh', 'Kavita', 'Dinesh'])} ${name.split(' ')[1]}`, quota: r.pick(QUOTAS),
    };
  });
})();

export function duesFor(student: FeeStudent): DueRow[] {
  const r = rngFor(`dues|${student.id}`);
  const tuition = r.pick([62500, 68000, 72500, 55000]);
  const term1Paid = r.chance(0.55);
  const rows: DueRow[] = [
    { id: 'd1', head: 'Tuition fee', instalment: 'Term 1', dueDate: '2026-07-15', amount: tuition, concession: r.chance(0.3) ? 5000 : 0, paid: term1Paid ? tuition : r.chance(0.4) ? Math.round(tuition / 2 / 500) * 500 : 0 },
    { id: 'd2', head: 'Tuition fee', instalment: 'Term 2', dueDate: '2026-12-15', amount: tuition, concession: 0, paid: 0 },
    { id: 'd3', head: 'Development fee', instalment: 'Term 1', dueDate: '2026-07-15', amount: 12000, concession: 0, paid: term1Paid ? 12000 : 0 },
    { id: 'd4', head: 'Examination fee', instalment: 'Term 1', dueDate: '2026-08-31', amount: 4500, concession: 0, paid: 0 },
    { id: 'd5', head: 'Laboratory fee', instalment: 'Term 1', dueDate: '2026-07-31', amount: 6000, concession: 0, paid: r.chance(0.5) ? 6000 : 0 },
    { id: 'd6', head: 'Library fee', instalment: 'Annual', dueDate: '2026-08-05', amount: 2500, concession: 0, paid: r.chance(0.6) ? 2500 : 0 },
  ];
  if (r.chance(0.5)) rows.push({ id: 'd7', head: 'Transport fee', instalment: 'Term 1', dueDate: '2026-08-20', amount: 9500, concession: 0, paid: 0 });
  return rows;
}

export const balanceOf = (d: DueRow) => Math.max(0, d.amount - d.concession - d.paid);

export function dueStatus(d: DueRow): string {
  const bal = balanceOf(d);
  if (bal === 0) return 'Paid';
  if (daysOverdue(d.dueDate) > 0) return 'Overdue';
  return d.paid > 0 ? 'Partially paid' : 'Upcoming';
}

// ───────────── receipts ─────────────
export interface ReceiptLine { head: string; instalment: string; amount: number }
export interface ReceiptData {
  no: string; date: string; academicYear: string;
  student: { name: string; enrollment: string; program: string; semester: string; division: string };
  lines: ReceiptLine[]; fine: number; concession: number; concessionReason?: string; total: number;
  mode: string; reference?: string; bank?: string; collectedBy: string; remarks?: string; status: 'Paid' | 'Cancelled'; balanceAfter?: number;
}

export const receiptNo = (n: number) => `RCP/26-27/${String(n).padStart(5, '0')}`;

/** Deterministic receipt for a row of the receipts list: split the amount over typical heads. */
export function receiptFromRow(row: Record<string, any>): ReceiptData {
  const r: Rng = rngFor(`receipt|${row.no}`);
  const total = Number(row.amount) || 0;
  const tuition = Math.round((total * 0.72) / 100) * 100;
  const lines: ReceiptLine[] = [{ head: 'Tuition fee', instalment: 'Term 1', amount: Math.min(tuition, total) }];
  let rest = total - lines[0].amount;
  if (rest > 0) { const dev = Math.min(rest, Math.round((total * 0.2) / 100) * 100); if (dev > 0) { lines.push({ head: 'Development fee', instalment: 'Term 1', amount: dev }); rest -= dev; } }
  if (rest > 0) lines.push({ head: 'Examination fee', instalment: 'Term 1', amount: rest });
  const mode = String(row.mode);
  return {
    no: String(row.no), date: String(row.date), academicYear: ACADEMIC_YEAR,
    student: { name: String(row.student), enrollment: String(row.student__sub ?? ''), program: String(row.program), semester: String(row.semester), division: r.pick(['A', 'B', 'C']) },
    lines, fine: 0, concession: 0, total, mode,
    reference: mode === 'Cheque' || mode === 'DD' ? String(r.int(100000, 999999)) : mode === 'UPI' ? `${r.int(400000000000, 499999999999)}` : undefined,
    bank: mode === 'Cheque' || mode === 'DD' ? r.pick(BANKS) : undefined,
    collectedBy: String(row.collectedBy), status: row.status === 'Cancelled' ? 'Cancelled' : 'Paid',
  };
}

export const fmtD = fmtDate;
