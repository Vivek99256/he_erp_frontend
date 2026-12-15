import type { MenuItem } from '@/types';

/**
 * Centralised hierarchical menu (EduVanta rule: one menu config, pages never define menus).
 * Source: NEXTJS_MIGRATION_SOURCE_MAP.docx sections 4.2, 5 and 8.4.
 *
 * href pattern: /<module>/<submenu>/<operation>. Ids are `<module>.<submenu>.<operation>` and are the
 * keys used by the screen registry (features/registry.ts). In production the API (`GET /api/v1/menu`, task F4)
 * returns this tree; the frontend then only keeps the route-to-screen map.
 *
 * `legacy` notes which he_erp controller folder is the rule source for the screens (for the migration team).
 * `status` mirrors section 5 of the map for features that depend on a backend that is not yet ported:
 *   ready | partial | stub | placeholder | gap (no legacy module identified).
 */
export type ScreenStatus = 'ready' | 'partial' | 'stub' | 'placeholder' | 'gap';
type Op = [slug: string, label: string, permission?: string];
interface Sub { slug: string; label: string; icon: string; permission: string; legacy?: string; status?: ScreenStatus; ops: Op[] }
interface Mod { slug: string; label: string; icon: string; subs: Sub[] }

const modules: Mod[] = [
  // ───────────────────────────── Overview ─────────────────────────────
  { slug: 'overview', label: 'Overview', icon: 'LayoutDashboard', subs: [
    { slug: 'dashboard', label: 'Dashboard', icon: 'Gauge', permission: 'overview:view', legacy: 'dashboardController', ops: [['executive', 'Executive view'], ['academic', 'Academic view'], ['financial', 'Financial view', 'fees:view']] },
    { slug: 'announcements', label: 'Announcements', icon: 'Megaphone', permission: 'overview:view', legacy: 'front_desk/circular', ops: [['all', 'All announcements'], ['create', 'Create announcement', 'communication:create']] },
    { slug: 'calendar', label: 'Academic calendar', icon: 'CalendarDays', permission: 'overview:view', legacy: 'calendar/', ops: [['month', 'Month view'], ['events', 'Events'], ['holidays', 'Holidays']] },
    { slug: 'group', label: 'Group overview', icon: 'Network', permission: 'group:view', legacy: 'new (g2gv0 pattern)', ops: [['summary', 'Group summary'], ['institutes', 'Institutes and terms']] },
  ] },

  // ───────────────────────────── Academics ─────────────────────────────
  { slug: 'academics', label: 'Academics', icon: 'GraduationCap', subs: [
    { slug: 'students', label: 'Students', icon: 'Users', permission: 'students:view', legacy: 'student/ (43 controllers)', ops: [
      ['directory', 'Student directory'], ['add', 'Add student', 'students:create'], ['profile', 'Student profile'], ['active', 'Active students'], ['inactive', 'Inactive students'],
      ['enrollment', 'Enrolment', 'students:create'], ['documents', 'Documents'], ['certificates', 'Certificates and TC', 'students:create'], ['idcards', 'ID cards', 'students:create'],
      ['health', 'Health records'], ['promotion', 'Promotion and roll-over', 'students:promote'], ['import', 'Bulk import', 'students:create'], ['reports', 'Student reports', 'reports:view'] ] },
    { slug: 'admissions', label: 'Admissions', icon: 'ClipboardCheck', permission: 'admissions:view', legacy: 'admission/ (16) + Services/Admission', ops: [
      ['enquiries', 'Enquiries'], ['applications', 'Applications'], ['new', 'New application', 'admissions:create'], ['registration', 'Registration', 'admissions:create'], ['merit', 'Merit lists'], ['reports', 'Admission reports', 'reports:view']] },
    { slug: 'programs', label: 'Courses and programs', icon: 'BookOpen', permission: 'programs:view', legacy: 'school_setup/ (standard, subject, batch, lesson planning)', ops: [
      ['programs', 'Programs'], ['courses', 'Courses and subjects'], ['syllabus', 'Syllabus and topics'], ['batches', 'Batches and divisions'], ['lessonplans', 'Lesson planning'], ['add', 'Add program', 'programs:create']] },
    { slug: 'departments', label: 'Departments', icon: 'Building2', permission: 'departments:view', legacy: 'HRMS/departmentController', ops: [['directory', 'Department directory'], ['add', 'Add department', 'departments:create'], ['hod', 'HOD assignment', 'departments:create']] },
    { slug: 'timetable', label: 'Timetable', icon: 'CalendarClock', permission: 'timetable:view', legacy: 'time_table/ (3)', ops: [
      ['class', 'Class timetable'], ['faculty', 'Faculty timetable'], ['rooms', 'Room allocation', 'timetable:create'], ['generate', 'Generate timetable', 'timetable:create'], ['extra', 'Extra lectures', 'timetable:create'], ['reports', 'Timetable reports', 'reports:view']] },
    { slug: 'attendance', label: 'Attendance', icon: 'UserCheck', permission: 'attendance:view', legacy: 'attendance/ (5) + yearly_attendance', ops: [
      ['mark', 'Mark attendance', 'attendance:mark'], ['register', 'Attendance register'], ['shortage', 'Shortage list'], ['reports', 'Attendance reports', 'reports:view']] },
  ] },

  // ───────────────────────────── Examination ─────────────────────────────
  { slug: 'examination', label: 'Examination', icon: 'FileCheck2', subs: [
    { slug: 'setup', label: 'Exam setup', icon: 'SlidersHorizontal', permission: 'exams:view', legacy: 'result/ExamMaster, GradeMaster, co_scholastic, template_result', ops: [
      ['exams', 'Exam master', 'exams:create'], ['grades', 'Grade master', 'exams:create'], ['coscholastic', 'Co-scholastic areas', 'exams:create'], ['templates', 'Result templates', 'exams:create']] },
    { slug: 'schedule', label: 'Exam schedule', icon: 'CalendarRange', permission: 'exams:view', legacy: 'front_desk/exam_schedule, result/exam_creation', ops: [
      ['calendar', 'Exam calendar'], ['create', 'Create exam', 'exams:create'], ['seating', 'Seating plan', 'exams:create'], ['invigilation', 'Invigilation duty', 'exams:create']] },
    { slug: 'hall-tickets', label: 'Hall tickets', icon: 'Ticket', permission: 'exams:view', status: 'gap', ops: [['generate', 'Generate tickets', 'exams:create'], ['issued', 'Issued tickets']] },
    { slug: 'results', label: 'Results', icon: 'Award', permission: 'results:view', legacy: 'result/ (marks_entry, new_result, cbse_result)', ops: [
      ['marks', 'Enter marks', 'results:enter'], ['publish', 'Publish results', 'results:publish'], ['marksheets', 'Marksheets'], ['revaluation', 'Re-evaluation'], ['analysis', 'Result analysis']] },
    { slug: 'outcomes', label: 'Learning outcomes', icon: 'Target', permission: 'results:view', legacy: 'learning_outcome/ (9)', ops: [['indicators', 'Outcome indicators'], ['entry', 'Outcome entry', 'results:enter'], ['reports', 'Outcome reports']] },
  ] },

  // ───────────────────────────── Finance ─────────────────────────────
  { slug: 'finance', label: 'Finance', icon: 'Wallet', subs: [
    { slug: 'fees', label: 'Fees', icon: 'Receipt', permission: 'fees:view', legacy: 'fees/ (60 controllers). Wave 2, after security fixes F6', ops: [
      ['collection', 'Fee collection'], ['receipts', 'Receipts'], ['dues', 'Outstanding dues'], ['concessions', 'Concessions', 'fees:create'], ['cancellations', 'Cancellations', 'fees:create'], ['refunds', 'Refunds', 'fees:create'],
      ['online', 'Online payments'], ['nach', 'NACH mandates', 'fees:create'], ['cheques', 'Cheque reconciliation', 'fees:create'], ['other', 'Other fees'], ['reports', 'Fee reports', 'reports:view']] },
    { slug: 'setup', label: 'Fee setup', icon: 'Settings', permission: 'fees:create', legacy: 'fees/ structure, breakoff, bank master, imprest, config', ops: [
      ['structure', 'Fee structure'], ['heads', 'Fee heads'], ['breakoff', 'Instalments (break-off)'], ['banks', 'Bank master'], ['imprest', 'Imprest accounts'], ['config', 'Fee configuration']] },
    { slug: 'accounts', label: 'Accounts', icon: 'Landmark', permission: 'accounts:view', status: 'gap', legacy: 'No ledger, voucher or budget module identified (nearest: imprest, PettyCash*)', ops: [['ledger', 'General ledger'], ['vouchers', 'Vouchers', 'accounts:create'], ['expenses', 'Expenses'], ['budget', 'Budget']] },
  ] },

  // ───────────────────────────── HR and Faculty ─────────────────────────────
  { slug: 'hr', label: 'HR and Faculty', icon: 'Briefcase', subs: [
    { slug: 'faculty', label: 'Faculty', icon: 'Presentation', permission: 'faculty:view', legacy: 'HRMS/ (3)', ops: [['directory', 'Faculty directory'], ['add', 'Add faculty', 'faculty:create'], ['workload', 'Workload'], ['attendance', 'Staff attendance']] },
    { slug: 'leave', label: 'Leave', icon: 'PlaneTakeoff', permission: 'faculty:view', legacy: 'leave/ (3)', ops: [['apply', 'Apply for leave'], ['approvals', 'Leave approvals', 'faculty:create'], ['balances', 'Leave balances'], ['policies', 'Leave policies', 'faculty:create']] },
    { slug: 'payroll', label: 'HRMS and payroll', icon: 'Banknote', permission: 'hrms:view', legacy: 'Payroll/ (1 large class, to be split)', ops: [['structure', 'Salary structure', 'hrms:create'], ['run', 'Payroll run', 'hrms:create'], ['payslips', 'Payslips'], ['statutory', 'Statutory reports'], ['recruitment', 'Recruitment', 'hrms:create']] },
  ] },

  // ───────────────────────────── Campus ─────────────────────────────
  { slug: 'campus', label: 'Campus management', icon: 'School', subs: [
    { slug: 'library', label: 'Library', icon: 'Library', permission: 'library:view', legacy: 'library/ (4)', ops: [
      ['catalogue', 'Catalogue'], ['circulation', 'Issue and return', 'library:create'], ['members', 'Members'], ['fines', 'Fines'], ['verification', 'Stock verification', 'library:create'], ['reports', 'Library reports', 'reports:view']] },
    { slug: 'hostel', label: 'Hostel', icon: 'BedDouble', permission: 'hostel:view', legacy: 'hostel_management/ (11)', ops: [
      ['rooms', 'Rooms'], ['allocation', 'Allocation', 'hostel:create'], ['mess', 'Mess'], ['attendance', 'Hostel attendance'], ['visitors', 'Hostel visitors'], ['reports', 'Hostel reports', 'reports:view']] },
    { slug: 'transport', label: 'Transport', icon: 'Bus', permission: 'transport:view', legacy: 'transportation/ (12)', ops: [
      ['routes', 'Routes'], ['vehicles', 'Vehicles'], ['drivers', 'Drivers'], ['allocation', 'Allocation', 'transport:create'], ['reports', 'Transport reports', 'reports:view']] },
    { slug: 'inventory', label: 'Inventory', icon: 'Boxes', permission: 'inventory:view', legacy: 'inventory/ (23)', ops: [
      ['items', 'Items and stock'], ['vendors', 'Vendors'], ['quotations', 'Quotations', 'inventory:create'], ['orders', 'Purchase orders', 'inventory:create'], ['allocation', 'Issue and allocation', 'inventory:create']] },
    { slug: 'visitors', label: 'Visitors', icon: 'DoorOpen', permission: 'visitors:view', legacy: 'visitor_management/ (1)', ops: [['log', 'Visitor log'], ['preregister', 'Pre-register visitor', 'visitors:create'], ['passes', 'Visitor passes']] },
    { slug: 'inward-outward', label: 'Inward and outward', icon: 'Mails', permission: 'visitors:view', legacy: 'inward_outward/ (6)', ops: [['inward', 'Inward register'], ['outward', 'Outward register'], ['reports', 'Dispatch reports', 'reports:view']] },
  ] },

  // ───────────────────────────── Career ─────────────────────────────
  { slug: 'career', label: 'Career and placement', icon: 'Rocket', subs: [
    { slug: 'placements', label: 'Placements', icon: 'Handshake', permission: 'placements:view', legacy: 'placement/ (23) + Services/Placement. Cleanest conversion', ops: [
      ['drives', 'Placement drives'], ['companies', 'Companies'], ['registrations', 'Student registrations'], ['offers', 'Offers'], ['reports', 'Placement reports', 'reports:view']] },
    { slug: 'internships', label: 'Internships', icon: 'BriefcaseBusiness', permission: 'placements:view', legacy: 'internship/ (8)', ops: [['openings', 'Openings'], ['applications', 'Applications'], ['reports', 'Internship reports', 'reports:view']] },
    { slug: 'alumni', label: 'Alumni', icon: 'Award', permission: 'alumni:view', status: 'gap', legacy: 'No legacy alumni module identified', ops: [['directory', 'Alumni directory'], ['events', 'Alumni events', 'alumni:create'], ['contributions', 'Contributions']] },
  ] },

  // ───────────────────────────── Learning (proposed addition) ─────────────────────────────
  { slug: 'learning', label: 'Learning', icon: 'MonitorPlay', subs: [
    { slug: 'lms', label: 'Learning management', icon: 'NotebookPen', permission: 'lms:view', legacy: 'lms/ (49 controllers; split by sub-area)', ops: [
      ['content', 'Content library'], ['assignments', 'Assignments'], ['tests', 'Online tests'], ['flashcards', 'Flashcards'], ['counselling', 'Counselling'], ['reports', 'Learning reports', 'reports:view']] },
    { slug: 'obe', label: 'Outcome-based education', icon: 'Target', permission: 'lms:view', legacy: 'OBE/ (3)', ops: [['outcomes', 'Program outcomes'], ['mapping', 'CO-PO mapping', 'lms:create'], ['attainment', 'Attainment']] },
    { slug: 'bazar', label: 'Campus bazar', icon: 'ShoppingBag', permission: 'lms:view', legacy: 'bazar/ (2)', ops: [['catalogue', 'Catalogue'], ['orders', 'Orders']] },
  ] },

  // ───────────────────────────── Quality (proposed addition) ─────────────────────────────
  { slug: 'quality', label: 'Quality and accreditation', icon: 'BadgeCheck', subs: [
    { slug: 'sqaa', label: 'NAAC and SQAA', icon: 'ShieldCheck', permission: 'quality:view', legacy: 'sqaa/ (4)', ops: [['criteria', 'Criteria'], ['evidence', 'Evidence documents', 'quality:create'], ['ssr', 'SSR progress']] },
    { slug: 'pbas', label: 'Faculty appraisal (PBAS)', icon: 'ClipboardList', permission: 'quality:view', legacy: 'pbas/ (5) + Services/Pbas', ops: [['forms', 'Appraisal forms'], ['review', 'Review queue', 'quality:create'], ['reports', 'Appraisal reports', 'reports:view']] },
    { slug: 'skill', label: 'Skill development', icon: 'Sparkles', permission: 'quality:view', legacy: 'skill/ (1)', ops: [['matrix', 'Skill matrix'], ['programs', 'Skill programs']] },
    { slug: 'consent', label: 'Consent', icon: 'FileSignature', permission: 'quality:view', legacy: 'consent/ (3)', ops: [['forms', 'Consent forms'], ['responses', 'Responses']] },
  ] },

  // ───────────────────────────── Administration ─────────────────────────────
  { slug: 'administration', label: 'Administration', icon: 'Settings2', subs: [
    { slug: 'communication', label: 'Communication', icon: 'MessageSquare', permission: 'communication:view', legacy: 'easy_com/ (12)', ops: [
      ['messages', 'Messages'], ['notices', 'Notices'], ['broadcast', 'SMS and email', 'communication:create'], ['templates', 'Templates', 'communication:create'], ['logs', 'Delivery log']] },
    { slug: 'frontdesk', label: 'Front desk', icon: 'ConciergeBell', permission: 'communication:view', legacy: 'frontdesk/ (6), front_desk/ (11), ptm/ (2)', ops: [
      ['circulars', 'Circulars'], ['discipline', 'Discipline'], ['leave', 'Student leave'], ['parents', 'Parent communication'], ['ptm', 'Parent-teacher meetings'], ['gallery', 'Gallery'], ['pettycash', 'Petty cash', 'accounts:view']] },
    { slug: 'reports', label: 'Reports and analytics', icon: 'BarChart3', permission: 'reports:view', legacy: 'report/ (3)', ops: [['library', 'Report library'], ['custom', 'Custom reports', 'reports:create'], ['scheduled', 'Scheduled reports', 'reports:create']] },
    { slug: 'access', label: 'Roles and access', icon: 'ShieldCheck', permission: 'roles:view', legacy: 'user/ (8): groupwise and individual rights', status: 'ready', ops: [
      ['roles', 'Role access'], ['permissions', 'Rights matrix', 'roles:create'], ['users', 'Users'], ['profiles', 'Profile mapping', 'roles:create'], ['mobile', 'Mobile app rights', 'roles:create']] },
    { slug: 'settings', label: 'Institute settings', icon: 'Cog', permission: 'settings:view', legacy: 'settings/ (6), school_setup/school', ops: [
      ['institute', 'Institute profile', 'settings:edit'], ['years', 'Academic years and terms', 'settings:edit'], ['fields', 'Custom fields', 'settings:edit'], ['categories', 'Module categories', 'settings:edit'], ['templates', 'Print templates', 'settings:edit']] },
    { slug: 'platform', label: 'Platform services', icon: 'Layers', permission: 'platform:view', status: 'partial', legacy: 'lms_k12 app/platform-services; backend ported from next_lms_erp', ops: [
      ['workflows', 'Workflows'], ['notifications', 'Notifications'], ['schedules', 'Schedules'], ['documents', 'Documents'], ['integrations', 'Integrations'], ['audit', 'Audit log'], ['activity', 'Activity feed'], ['docs', 'Version docs']] },
    { slug: 'setup', label: 'Setup and configuration', icon: 'Wrench', permission: 'platform:view', status: 'partial', legacy: 'lms_k12 app/general', ops: [
      ['onboarding', 'Onboarding'], ['process', 'Process builder', 'platform:create'], ['ingestion', 'Data ingestion', 'platform:create'], ['administration', 'Platform administration'], ['roadmap', 'What is coming']] },
    { slug: 'ai', label: 'AI and insights', icon: 'Brain', permission: 'ai:view', status: 'placeholder', legacy: 'lms_k12 app/ai; AI track P2, optional', ops: [
      ['providers', 'AI providers'], ['models', 'Model management'], ['templates', 'Template management'], ['policies', 'AI policies'], ['agents', 'Agent management'], ['assistant', 'Assistant'], ['knowledge', 'Knowledge and RAG'],
      ['recommendations', 'Recommendations'], ['usage', 'Usage and cost'], ['evaluation', 'AI evaluation']] },
  ] },
];

function build(): MenuItem[] {
  const items: MenuItem[] = [];
  modules.forEach((m, mi) => {
    const first = m.subs[0];
    items.push({ id: m.slug, parentId: null, level: 1, label: m.label, icon: m.icon, order: mi, href: `/${m.slug}/${first.slug}/${first.ops[0][0]}` });
    m.subs.forEach((s, si) => {
      const sid = `${m.slug}.${s.slug}`;
      items.push({ id: sid, parentId: m.slug, level: 2, label: s.label, icon: s.icon, order: si, permission: s.permission, href: `/${m.slug}/${s.slug}/${s.ops[0][0]}`, status: s.status, legacy: s.legacy });
      s.ops.forEach(([slug, label, perm], oi) => {
        items.push({ id: `${sid}.${slug}`, parentId: sid, level: 3, label, order: oi, permission: perm ?? s.permission, href: `/${m.slug}/${s.slug}/${slug}`, status: s.status, legacy: s.legacy });
      });
    });
  });
  return items;
}

export const menuConfig: MenuItem[] = build();
/** Every operation id (level 3), used by the registry coverage check. */
export const operationIds = menuConfig.filter((i) => i.level === 3).map((i) => i.id);
