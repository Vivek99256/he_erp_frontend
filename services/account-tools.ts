import { liveDelete, liveGet, livePut } from '@/lib/api/live';

type Msg = { message: string; data?: Record<string, number> };

// Language setting
export interface LangMenu { menu_id: number; menu: string; labels: number; customised: number }
export interface LangLabel { string: string; default: string; value: string; customised: boolean }
export const fetchLanguageMenus = () => liveGet<{ data: { menus: LangMenu[] } }>('account-tools/language').then((r) => r.data.menus);
export const fetchLanguageLabels = (menu_id: number) => liveGet<{ data: { menus: LangMenu[]; labels: LangLabel[] } }>('account-tools/language', { menu_id }).then((r) => r.data.labels);
export const saveLanguage = (menu_id: number, values: Record<string, string>) => livePut<Msg>('account-tools/language', { menu_id, values });
export const resetLanguage = (menu_id: number) => liveDelete<Msg>('account-tools/language', { menu_id });

// Mobile app menu rights
export type MobileProfile = 'Admin' | 'Teacher' | 'Student';
export interface MobileTile { id: number; title: string; icon: string | null; sort_order: number; active: boolean }
export interface MobileGroup { main_title: string; color: string | null; sort_order: number; tiles: MobileTile[] }
export const fetchMobileMenu = (profile: MobileProfile) => liveGet<{ data: { groups: MobileGroup[] } }>('account-tools/mobile-menu', { profile }).then((r) => r.data.groups);
export const saveMobileTile = (id: number, b: { profile: MobileProfile; title: string; icon?: string; sort_order: number; active: boolean }) => livePut<Msg>(`account-tools/mobile-menu/tiles/${id}`, b);
export const saveMobileGroup = (b: { profile: MobileProfile; main_title: string; new_title: string; color?: string; sort_order: number }) => livePut<Msg>('account-tools/mobile-menu/groups', b);

// Dashboard setting
export interface DashboardBox { menu_id: number; page: string; box: string; selected: boolean }
export const fetchDashboardBoxes = () => liveGet<{ data: { boxes: DashboardBox[] } }>('account-tools/dashboard').then((r) => r.data.boxes);
export const saveDashboardBoxes = (menu_ids: number[]) => livePut<Msg>('account-tools/dashboard', { menu_ids });

// ERP status
export type ModuleState = 'in_use' | 'not_in_use' | 'not_measured';
export interface ErpStatus {
  percentage: number; totals: { students: number; staff: number; classes: number };
  modules: { module: string; count: number; unit: string; expected: number | null; status: ModuleState }[];
  summary: { in_use: number; not_in_use: number; not_measured: number };
}
export const fetchErpStatus = (percentage: number) => liveGet<{ data: ErpStatus }>('account-tools/erp-status', { percentage }).then((r) => r.data);

// Implementation / Onboarding
export interface ImplementationStep { no: number; title: string; what: string; count: number; done: boolean; menu_id: number | null }
export const fetchImplementation = () => liveGet<{ data: { steps: ImplementationStep[]; done: number; total: number } }>('account-tools/implementation').then((r) => r.data);
export interface OnboardingPage { menu_id: number; name: string; area: string; type: 'Master' | 'Entry' | 'Report' | 'Other'; status: 'has_data' | 'empty' | 'unknown' }
export const fetchOnboarding = () => liveGet<{ data: { pages: OnboardingPage[]; summary: { has_data: number; empty: number; unknown: number } } }>('account-tools/onboarding').then((r) => r.data);

// Dashboard boxes the user picked in Dashboard setting, with their figures
export interface BoxColumn { key: string; label: string; type?: 'inr' | 'int' | 'date' }
export interface DashboardBoxData {
  menu_id: number | null; title: string; stats: { label: string; value: number; type?: 'inr' }[]; columns: BoxColumn[]; rows: Record<string, string | number | null>[]; empty: string;
}
export const fetchMyBoxes = () => liveGet<{ data: { boxes: DashboardBoxData[]; note: string | null } }>('dashboard/boxes').then((r) => r.data);

/* ───────────── Manage Institute (Super Admin) ───────────── */
export interface InstituteDetail {
  id: number; logo: string | null; expire_date: string | null; is_lms: boolean;
  SchoolName: string; ShortCode: string; ContactPerson: string; Mobile: string; Email: string; ReceiptHeader: string; ReceiptAddress: string;
  FeeEmail: string; ReceiptContact: string; SortOrder: string; cheque_return_charges: string; institute_type: string;
}
export type InstituteBody = Partial<Pick<InstituteDetail, 'SchoolName' | 'ShortCode' | 'ContactPerson' | 'Mobile' | 'Email' | 'ReceiptHeader' | 'ReceiptAddress' | 'FeeEmail' | 'ReceiptContact' | 'SortOrder' | 'cheque_return_charges' | 'institute_type'>>;
export const fetchInstitutes = () => liveGet<{ data: InstituteDetail[]; meta: { types: string[] } }>('manage-institute').then((r) => r.data);
export const saveInstitute = (id: number, body: InstituteBody) => livePut<Msg>(`manage-institute/${id}`, body);
