import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** People & Competency > HRIT. The key is the operation id that lib/live-menu.ts maps the menu link to. */
export const hritScreens: ScreenMap = {
  'hr.monthly-attendance': lazyCustom(() => import('./time-screens').then((m) => m.MonthlyAttendanceScreen)),
  'hr.office-hours': lazyCustom(() => import('./time-screens').then((m) => m.OfficeHoursScreen)),
  'hr.leave-dashboard': lazyCustom(() => import('./leave-screens').then((m) => m.LeaveDashboardScreen)),
  'hr.leave-reports': lazyCustom(() => import('./leave-screens').then((m) => m.LeaveReportsScreen)),
  'hr.leave-encashment': lazyCustom(() => import('./leave-screens').then((m) => m.EncashmentScreen)),
  'hr.payroll-deduction': lazyCustom(() => import('./pay-screens').then((m) => m.DeductionScreen)),
  'hr.monthly-payroll': lazyCustom(() => import('./pay-screens').then((m) => m.MonthlyPayrollScreen)),
  'hr.salary-certificate': lazyCustom(() => import('./pay-screens').then((m) => m.CertificateScreen)),
  'hr.employee-ledger': lazyCustom(() => import('./people-screens').then((m) => m.LedgerScreen)),
  'hr.my': lazyCustom(() => import('./people-screens').then((m) => m.MyHrScreen)),
  'hr.travel-visit': lazyCustom(() => import('./people-screens').then((m) => m.TravelScreen)),
};
