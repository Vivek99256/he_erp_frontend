import type { MenuItem, ApiMenu } from '@/types';
import type { ResolvedNav } from '@/lib/navigation';

/**
 * Menu from the Laravel API (GET /api/v1/auth/me -> menus). Laravel already filtered it by the user's rights,
 * dropped disabled items and fixed the depth (level 1 to 3), so the frontend only maps it to MenuItem.
 * Pages live at /m/<menu id>; a container (no page of its own) points at its first page.
 */

/** Legacy Laravel route name -> operation id of a screen already built in this frontend. Unmapped pages show "not built yet". */
export const liveScreens: Record<string, string> = {
  // Wave 1: Students Operations & Master Setup
  'search_student.index': 'academics.students.directory',
  'add_student.index': 'academics.students.add',
  'bulk_student_update.index': 'academics.students.bulkUpdate',
  'transfer_student.index': 'academics.students.transfer',
  'bulk_student_batch.index': 'academics.students.bulkBatch',
  'student_optional_subject.index': 'academics.students.optionalSubjects',
  'student_quota.index': 'academics.students.quotas',
  'add_house.index': 'academics.students.houses',
  // Wave 1: Student Reports
  'student_report.index': 'academics.students.reportRegister',
  'student_strength_report.index': 'academics.students.reportStrength',
  'inactive_student_report.index': 'academics.students.reportInactive',
  'student_certificate_report.index': 'academics.students.reportCertificates',
  'student_health_report': 'academics.students.reportHealth',
  'student_request_report.index': 'academics.students.reportRequests',
  'student_homework_report_index': 'academics.students.reportHomework',
  'dicipline_report.index': 'academics.students.reportDiscipline',
  // Wave 2: Student Attendance & Reports
  'students_attendance.index': 'academics.attendance.mark',
  'monthwise_student_attendance_report': 'academics.attendance.register',
  'daywise_student_attendance_report': 'academics.attendance.register',
  'yearly_student_attendance': 'academics.attendance.yearly',
  'semwise_report.index': 'academics.attendance.semwise',
  'semwise_report_v1.index': 'academics.attendance.overall',
  'month_to_month_report.index': 'academics.attendance.monthToMonth',
  'subject_detail_attendance_report.index': 'academics.attendance.register',
  'hrms_attendance_report.index': 'hrms.attendance.report',
  'hrms_attendance_report.early_going_report': 'hrms.attendance.earlyGoing',
  // Wave 2: Admission Management
  'admission.dashboard.index': 'admission.dashboard',
  'admission.review.index': 'admission.review',
  'admission.documents.index': 'admission.documents',
  'admission.merit.index': 'admission.merit',
  'admission.offers.index': 'admission.offers',
  'admission.fees.index': 'admission.fees',
  'admission.confirm.index': 'admission.confirm',
  'admission.admitted.index': 'admission.admitted',
  'admission.reports.index': 'admission.reports',
  'admission.settings.index': 'admission.settings',
  // Internship Management (INS-068 .. INS-077)
  'internship.policy.index': 'internships.policy',
  'internship.dashboard.index': 'internships.dashboard',
  'internship.opportunities.index': 'internships.opportunities',
  'internship.applications.index': 'internships.applications',
  'internship.records.index': 'internships.records',
  'internship.logbook.index': 'internships.logbook',
  'internship.evaluation.index': 'internships.evaluation',
  'internship.viva.index': 'internships.viva',
  'internship.completion.index': 'internships.completion',
  'internship.student.index': 'internships.student',
};

// Legacy menu icons are font classes ("mdi mdi-bus fa-fw", "teacher"). Map by keyword to the icon names we ship.
const ICON_RULES: [RegExp, string][] = [
  [/currency-inr|fees|rupee/i, 'IndianRupee'], [/school|institute/i, 'School'], [/student/i, 'GraduationCap'], [/teacher|lecturer|user/i, 'Users'],
  [/bus|transport/i, 'Bus'], [/hotel|hostel/i, 'BedDouble'], [/calendar/i, 'CalendarDays'], [/report|file-chart|chart/i, 'BarChart3'],
  [/content-paste|exam/i, 'ClipboardCheck'], [/inventory|pie/i, 'Boxes'], [/library|book/i, 'Library'], [/hrms|hr\b/i, 'Briefcase'],
  [/lms/i, 'MonitorPlay'], [/ptm/i, 'MessageSquare'], [/api|setting|vector|database|field/i, 'Settings2'], [/inward|outward/i, 'Inbox'],
];
// Only modules (level 1) get an icon, so the submenu row stays even.
const iconName = (m: ApiMenu) => (m.level === 1 ? ICON_RULES.find(([re]) => re.test(`${m.icon ?? ''} ${m.name}`))?.[1] ?? 'Layers' : undefined);

function build(menus: ApiMenu[]): MenuItem[] {
  const kids = new Map<number | null, ApiMenu[]>();
  menus.forEach((m) => kids.set(m.parent_id, [...(kids.get(m.parent_id) ?? []), m]));
  const sorted = (pid: number | null) => (kids.get(pid) ?? []).slice().sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
  const firstPage = (m: ApiMenu): string | undefined => {
    if (m.link) return `/m/${m.id}`;
    for (const c of sorted(m.id)) { const h = firstPage(c); if (h) return h; }
    return undefined;
  };
  const out: MenuItem[] = [];
  const walk = (pid: number | null) => sorted(pid).forEach((m, i) => {
    const href = firstPage(m);
    if (!href) return;
    out.push({ id: String(m.id), parentId: pid === null ? null : String(pid), level: m.level, label: m.name, icon: iconName(m), href, order: i, legacy: m.link ?? undefined, opId: m.link ? liveScreens[m.link] : undefined });
    walk(m.id);
  });
  walk(null);
  return out;
}

/**
 * Same rule as the old ERP (MenuMiddleware / MasterSetupMenuMiddleware): MASTER-type menus never show in the main
 * modules rows (Dashboard + modules -> submenus -> operations). They live in the separate Masters menu.
 * main: everything that is not MASTER, and nothing under a MASTER parent.
 * masters: each MASTER module with everything under it, plus any MASTER submenu / operation found inside a normal
 *   module (kept under its parent so the page is still reachable).
 */
export function splitMenus(menus: ApiMenu[]): { main: MenuItem[]; masters: MenuItem[]; all: MenuItem[] } {
  const isMaster = (m: ApiMenu) => (m.menu_type ?? '').toUpperCase() === 'MASTER';
  const byId = new Map(menus.map((m) => [m.id, m]));
  const up = (m: ApiMenu) => { const chain: ApiMenu[] = []; for (let c: ApiMenu | undefined = m; c; c = c.parent_id ? byId.get(c.parent_id) : undefined) chain.push(c); return chain; };
  const keepMain = new Set<number>(); const keepMaster = new Set<number>();
  menus.forEach((m) => {
    const chain = up(m);
    if (!chain.some(isMaster)) keepMain.add(m.id);
    else chain.forEach((c) => keepMaster.add(c.id)); // the item and its ancestors
  });
  const main = build(menus.filter((m) => keepMain.has(m.id)));
  const masters = build(menus.filter((m) => keepMaster.has(m.id)));
  const mainIds = new Set(main.map((i) => i.id));
  const all = [...main, ...masters.filter((i) => !mainIds.has(i.id)).map((i) => ({ ...i, masterOnly: true }))];
  return { main, masters, all };
}

/** Icon for a right-hand menu group (old ERP: side-<icon>.png), by keyword. */
export function rightGroupIcon(g: { name: string; icon?: string | null }): string {
  const t = `${g.icon ?? ''} ${g.name}`;
  const rules: [RegExp, string][] = [[/fee/i, 'IndianRupee'], [/api/i, 'Settings2'], [/student/i, 'GraduationCap'], [/academic|config/i, 'Award'], [/data|migrat/i, 'Wrench'], [/hostel/i, 'BedDouble'], [/transport/i, 'Bus'], [/exam/i, 'ClipboardCheck'], [/inventor/i, 'Boxes'], [/payroll|leave|attend/i, 'Briefcase'], [/lms|learn/i, 'MonitorPlay']];
  return rules.find(([re]) => re.test(t))?.[1] ?? 'Building2';
}

export function toMenuItems(menus: ApiMenu[]): MenuItem[] { return splitMenus(menus).all; }

export function resolveLiveNav(items: MenuItem[], pathname: string): ResolvedNav {
  const byOrder = (a: MenuItem, b: MenuItem) => a.order - b.order;
  const id = pathname.match(/^\/m\/(\d+)/)?.[1];
  const trail: MenuItem[] = [];
  for (let cur = items.find((i) => i.id === id); cur; cur = cur.parentId ? items.find((i) => i.id === cur!.parentId) : undefined) trail.unshift(cur);
  const [active1, active2, active3] = trail;
  const l1 = items.filter((i) => i.level === 1).sort(byOrder);
  const l2 = active1 ? items.filter((i) => i.parentId === active1.id).sort(byOrder) : [];
  const l3 = active2 ? items.filter((i) => i.parentId === active2.id).sort(byOrder) : [];
  return { l1, l2, l3, active1, active2, active3, trail };
}
