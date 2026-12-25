import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Utilities, institutional services, tasks, grievance, accreditation and assets: operation id -> screen. */
export const adminScreens: ScreenMap = {
  'admin.tasks': lazyCustom(() => import('./tasks-screen').then((m) => m.TasksScreen)),
  'admin.grievances': lazyCustom(() => import('./grievance-screen').then((m) => m.GrievanceScreen)),
  'admin.templates': lazyCustom(() => import('./templates-screen').then((m) => m.TemplatesScreen)),
  'admin.naac': lazyCustom(() => import('./naac-screen').then((m) => m.NaacScreen)),
  'admin.iqac': lazyCustom(() => import('./iqac-screen').then((m) => m.IqacScreen)),
  'admin.naacScore': lazyCustom(() => import('./naac-reports').then((m) => m.NaacScoreScreen)),
  'admin.naacReport': lazyCustom(() => import('./naac-reports').then((m) => m.NaacReportScreen)),
  'admin.rollover': lazyCustom(() => import('./rollover-screen').then((m) => m.RolloverScreen)),
  'admin.breakoffRollover': lazyCustom(() => import('./breakoff-screen').then((m) => m.BreakoffRolloverScreen)),
  'admin.bulkUpdate': lazyCustom(() => import('./bulk-update-screen').then((m) => m.BulkUpdateScreen)),
};
