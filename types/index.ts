export type RoleId =
  | 'super_admin' | 'college_admin' | 'principal' | 'hod' | 'faculty'
  | 'student' | 'accountant' | 'librarian' | 'hr_manager' | 'placement_officer';

export interface MenuItem {
  /** Live menu: item only appears under Masters (the old ERP's master setup menu), not in the main modules row. */
  masterOnly?: boolean;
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
  /** he_erp legacy controller folder this screen is rebuilt from (live menu: the Laravel route name). */
  legacy?: string;
  /** Live menu only: operation id of the screen already built for this page, if any. */
  opId?: string;
  /** Old sub-menu names of a regrouped module, so its Reports tab still finds their reports. */
  reportLabels?: string[];
}

/** One entry of the menu tree returned by Laravel (GET /api/v1/auth/me -> menus), already rights-filtered. */
export interface ApiMenu { id: number; parent_id: number | null; level: 1 | 2 | 3; name: string; link: string | null; icon?: string | null; sort_order: number; has_children: boolean; menu_type?: string | null; report_labels?: string[] }

/** Right-hand master menu group for one level 2 menu (Laravel rightside_menumaster). Child id = menu id of the page. */
export interface RightMenuGroup { id: number; name: string; icon?: string | null; children: { id: number; name: string; link: string | null }[] }

export interface SessionUser { id: string; name: string; email: string; role: RoleId; roleLabel: string; avatarUrl?: string }
export interface Institution { id: string; name: string; short: string; /** 'school' or 'college'; college-only features need 'college'. */ type?: string; /** Branch term is closed: shown greyed out in the switcher. */ termClosed?: boolean }
export interface AcademicTerm { id: string; title: string; shortName?: string; syear?: number; instituteId?: string }
export interface Session {
  user: SessionUser;
  permissions: string[];
  institutions: Institution[];
  academicYears: string[];
  academicTerms?: AcademicTerm[];
  defaultTermId?: string;
  /** Parent institute (group) the user administers, when the user is a group admin. */
  group?: { id: string; name: string; isGroupAdmin: boolean };
  /** True when the data comes from the Laravel backend (role switcher hidden, live screens on). */
  live?: boolean;
  /** Live only: the menu tree from Laravel. When present it replaces the built-in menu config. */
  menus?: ApiMenu[];
  /** Live: master menus per level 2 menu id, shown in the right-hand drawer. */
  rightMenus?: Record<string, RightMenuGroup[]>;
  /** Academic year the backend is running now, e.g. "2026-27". */
  defaultYear?: string;
}
