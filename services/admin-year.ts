import { liveGet, livePost } from '@/lib/api/live';

type Msg = { message: string };

export interface Destination { syear: number; term_id: number; title: string; ready: boolean }
export interface PromotionSummary { active: number; will_move: number; already_there: number; unmapped: { standard: string; students: number }[] }
export interface RolloverInfo {
  from_year: number; to_year: number; term: string | null; destination: Destination | null;
  tables: { key: string; label: string; current: number; next: number }[];
  students: PromotionSummary;
  sections: { id: number; title: string }[];
  standards: { id: number; name: string; grade_id: number; marking_period_id: number | null }[];
  divisions: { id: number; name: string; standard_id: number }[];
}
export interface RolloverPlan {
  tables: { key: string; label: string; rows: number; existing: number; warning: string | null }[];
  students: PromotionSummary | null; destination: Destination | null; blocked: string | null; total: number; confirm: string;
}
export interface RolloverStudent { id: number; enrollment_no: string | null; roll_no: number | null; division: string | null; name: string; moved: boolean }

export const fetchRollover = () => liveGet<{ data: RolloverInfo }>('admin-tools/rollover').then((r) => r.data);
export const fetchRolloverPreview = (tables: string[], students: boolean) =>
  liveGet<{ data: RolloverPlan }>('admin-tools/rollover/preview', { tables: tables.join(','), students: students ? 1 : 0 }).then((r) => r.data);
export const runRollover = (tables: string[], students: boolean, confirm: string) => livePost<Msg>('admin-tools/rollover/run', { tables, students, confirm });
export const fetchRolloverStudents = (standard_id: string, division_id: string) =>
  liveGet<{ data: RolloverStudent[] }>('admin-tools/rollover/students', { standard_id, division_id }).then((r) => r.data);
export const moveStudents = (body: { student_ids: number[]; standard_id: number; division_id: number; confirm: string }) => livePost<Msg>('admin-tools/rollover/students', body);

export interface MonthTotal { id: string; label: string; rows: number; amount: number }
export interface BreakoffInfo {
  source: MonthTotal[];
  targets: { id: string; label: string }[];
  today: { id: number; month: string; admission_year: number; amount: number; head: string; quota: string | null; section: string | null; standard: string | null }[];
}
export interface BreakoffPlan { source: MonthTotal; months: (MonthTotal & { skipped: number })[]; total: number; confirm: string }
export const fetchBreakoffRollover = () => liveGet<{ data: BreakoffInfo }>('admin-tools/breakoff-rollover').then((r) => r.data);
export const fetchBreakoffPreview = (source: string, targets: string[]) =>
  liveGet<{ data: BreakoffPlan }>('admin-tools/breakoff-rollover/preview', { source, targets: targets.join(',') }).then((r) => r.data);
export const runBreakoffRollover = (source: string, targets: string[], confirm: string) => livePost<Msg>('admin-tools/breakoff-rollover', { source, targets, confirm });

export interface BulkUpdateInfo {
  year: number;
  enrolments: { total: number; terms: { term_id: number; title: string | null; n: number; students: number }[]; confirm: string };
  months: (MonthTotal & { receipts: number })[];
}
export const fetchBulkUpdate = () => liveGet<{ data: BulkUpdateInfo }>('admin-tools/bulk-update').then((r) => r.data);
export const inactivateStudents = (confirm: string) => livePost<Msg>('admin-tools/bulk-update/inactivate', { confirm });
export const deleteBreakoffMonths = (months: string[], confirm: string) => livePost<Msg>('admin-tools/bulk-update/delete-breakoff', { months, confirm });
