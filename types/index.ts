export type RoleId =
  | 'super_admin' | 'college_admin' | 'principal' | 'hod' | 'faculty'
  | 'student' | 'accountant' | 'librarian' | 'hr_manager' | 'placement_officer';

export interface MenuItem {
  id: string;
  parentId: string | null;
  level: 1 | 2 | 3;
  label: string;
  icon?: string;
  /** Route. Level 1 / 2 hrefs point at their first child. */
  href: string;
  order: number;
  /** Permission required to see this item. */
  permission?: string;
  description?: string;
  /** Backend readiness of the feature behind this entry (section 5 of the source map). */
  status?: 'ready' | 'partial' | 'stub' | 'placeholder' | 'gap';
  /** he_erp legacy controller folder this screen is rebuilt from. */
  legacy?: string;
}

export interface SessionUser { id: string; name: string; email: string; role: RoleId; roleLabel: string; avatarUrl?: string }
export interface Institution { id: string; name: string; short: string; /** Branch term is closed: shown greyed out in the switcher. */ termClosed?: boolean }
export interface Session {
  user: SessionUser;
  permissions: string[];
  institutions: Institution[];
  academicYears: string[];
  /** Parent institute (group) the user administers, when the user is a group admin. */
  group?: { id: string; name: string; isGroupAdmin: boolean };
  /** True when the data comes from the Laravel backend (role switcher hidden, live screens on). */
  live?: boolean;
  /** Academic year the backend is running now, e.g. "2026-27". */
  defaultYear?: string;
}
