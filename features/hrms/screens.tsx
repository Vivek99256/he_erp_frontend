import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Live HRMS screens (leave, holidays, designations, staff attendance, payroll set-up). Keys are operation ids that lib/live-menu.ts maps legacy menu links to. */
export const hrmsLiveScreens: ScreenMap = {
  'hrmsLive.leaveTypes': lazyCustom(() => import('./masters-screen').then((m) => m.LeaveTypesScreen)),
  'hrmsLive.designations': lazyCustom(() => import('./masters-screen').then((m) => m.DesignationsScreen)),
  'hrmsLive.payrollTypes': lazyCustom(() => import('./masters-screen').then((m) => m.PayrollTypesScreen)),
  'hrmsLive.holidays': lazyCustom(() => import('./leave-screens').then((m) => m.HolidaysScreen)),
  'hrmsLive.applyLeave': lazyCustom(() => import('./leave-screens').then((m) => m.ApplyLeaveScreen)),
  'hrmsLive.myLeave': lazyCustom(() => import('./leave-screens').then((m) => m.MyLeaveScreen)),
  'hrmsLive.punch': lazyCustom(() => import('./attendance-screens').then((m) => m.PunchScreen)),
  'hrmsLive.attendance': lazyCustom(() => import('./attendance-screens').then((m) => m.AttendanceScreen)),
  'hrmsLive.salaryStructure': lazyCustom(() => import('./payroll-screens').then((m) => m.SalaryStructureScreen)),
  'hrmsLive.rollover': lazyCustom(() => import('./payroll-screens').then((m) => m.RolloverScreen)),
};
