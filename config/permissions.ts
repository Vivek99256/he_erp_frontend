import type { RoleId } from '@/types';

/**
 * Permission strings are `<area>:<action>`. Wildcards: `*` (all) and `<area>:*`.
 * In production these come from the API (`GET /api/v1/me`, flat permission strings built from
 * tblgroupwise_rights + tblindividual_rights); this table only seeds the mock session.
 * NOTE: frontend visibility is UX only. Laravel must authorise every request.
 *
 * Roles: EduVanta's ten roles are display labels. Source of truth is tbluserprofilemaster (decision D8);
 * `heProfiles` below is the proposed mapping and is shown on Administration > Roles and access > Profile mapping.
 */
export const roleLabels: Record<RoleId, string> = {
  super_admin: 'Super Admin', college_admin: 'College Admin', principal: 'Principal', hod: 'HOD', faculty: 'Faculty',
  student: 'Student', accountant: 'Accountant', librarian: 'Librarian', hr_manager: 'HR Manager', placement_officer: 'Placement Officer',
};

/** Proposed he_erp profile (tbluserprofilemaster) -> EduVanta role. To be confirmed by the owner (D8). */
export const heProfiles: { profile: string; role: RoleId; note: string }[] = [
  { profile: 'Super Admin', role: 'super_admin', note: 'Logs in with sub_institute_id = 0 and switches institute' },
  { profile: 'Admin', role: 'college_admin', note: 'Legacy variants: admin, Admin, ADMIN are compared as strings today' },
  { profile: 'Principal', role: 'principal', note: '' },
  { profile: 'HOD', role: 'hod', note: '' },
  { profile: 'Teacher', role: 'faculty', note: 'Teachers use teacherapiController in the mobile app' },
  { profile: 'Student', role: 'student', note: 'Students log in against tblstudent, not tbluser' },
  { profile: 'Accountant', role: 'accountant', note: '' },
  { profile: 'Librarian', role: 'librarian', note: '' },
  { profile: 'HR', role: 'hr_manager', note: '' },
  { profile: 'Placement Officer', role: 'placement_officer', note: '' },
];

/**
 * he_erp profile name (tbluserprofilemaster.name, 43 rows, many duplicated per institute) -> EduVanta role, used only to
 * decide which menus to SHOW. Unknown profiles get the view-only faculty set. Laravel enforces the real rights.
 */
export function roleForProfile(name: string | null | undefined, isGroupAdmin = false): RoleId {
  if (isGroupAdmin) return 'super_admin';
  const n = (name ?? '').trim().toLowerCase();
  const table: [RegExp, RoleId][] = [
    [/^(super admin|admin|administrator)$/, 'college_admin'], [/principal|director/, 'principal'], [/^hod|head of/, 'hod'],
    [/lecturer|teacher|faculty|professor/, 'faculty'], [/student/, 'student'], [/account|cashier|fees/, 'accountant'],
    [/librar/, 'librarian'], [/^hr|human/, 'hr_manager'], [/placement/, 'placement_officer'],
  ];
  return table.find(([re]) => re.test(n))?.[1] ?? 'faculty';
}

export const mockRolePermissions: Record<RoleId, string[]> = {
  super_admin: ['*'],
  college_admin: ['overview:*', 'group:view', 'students:*', 'admissions:*', 'programs:*', 'departments:*', 'timetable:*', 'attendance:*', 'exams:*', 'results:*', 'fees:view', 'faculty:*', 'library:*', 'hostel:*', 'transport:*', 'inventory:*', 'visitors:*', 'placements:view', 'alumni:*', 'lms:*', 'quality:*', 'communication:*', 'reports:*', 'roles:view', 'settings:view', 'platform:view'],
  principal: ['overview:*', 'group:view', 'students:view', 'admissions:view', 'programs:view', 'departments:view', 'timetable:view', 'attendance:view', 'exams:view', 'results:view', 'fees:view', 'accounts:view', 'faculty:view', 'hrms:view', 'library:view', 'placements:view', 'alumni:view', 'lms:view', 'quality:*', 'communication:*', 'reports:*'],
  hod: ['overview:view', 'students:view', 'students:export', 'programs:view', 'departments:view', 'timetable:*', 'attendance:*', 'exams:view', 'results:view', 'faculty:view', 'lms:view', 'quality:view', 'communication:view', 'reports:view'],
  faculty: ['overview:view', 'students:view', 'timetable:view', 'attendance:view', 'attendance:mark', 'exams:view', 'results:view', 'results:enter', 'library:view', 'lms:*', 'quality:view', 'communication:view'],
  student: ['overview:view', 'timetable:view', 'attendance:view', 'exams:view', 'results:view', 'fees:view', 'library:view', 'hostel:view', 'transport:view', 'placements:view', 'lms:view', 'communication:view'],
  accountant: ['overview:view', 'fees:*', 'accounts:*', 'students:view', 'reports:view', 'communication:view'],
  librarian: ['overview:view', 'library:*', 'students:view', 'communication:view', 'reports:view'],
  hr_manager: ['overview:view', 'faculty:*', 'hrms:*', 'quality:view', 'communication:view', 'reports:view'],
  placement_officer: ['overview:view', 'placements:*', 'alumni:*', 'students:view', 'communication:view', 'reports:view'],
};

/** Pure matcher shared by the nav filter and `usePermission`. */
export function can(granted: string[], required?: string): boolean {
  if (!required) return true;
  if (granted.includes('*') || granted.includes(required)) return true;
  const [area] = required.split(':');
  return granted.includes(`${area}:*`);
}
