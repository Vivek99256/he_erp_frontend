import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** People & Competency > Task Management. The key is the operation id that lib/live-menu.ts maps the menu link to. */
export const workScreens: ScreenMap = {
  'work.dashboard': lazyCustom(() => import('./insight-screens').then((m) => m.WorkDashboardScreen)),
  'work.my-tasks': lazyCustom(() => import('./my-tasks-screen').then((m) => m.MyTasksScreen)),
  'work.projects': lazyCustom(() => import('./record-screens').then((m) => m.ProjectsScreen)),
  'work.dependencies': lazyCustom(() => import('./insight-screens').then((m) => m.DependenciesScreen)),
  'work.calendar': lazyCustom(() => import('./record-screens').then((m) => m.CalendarScreen)),
  'work.reports': lazyCustom(() => import('./insight-screens').then((m) => m.WorkReportsScreen)),
  'work.statuses': lazyCustom(() => import('./record-screens').then((m) => m.StatusesScreen)),
  'work.priorities': lazyCustom(() => import('./record-screens').then((m) => m.PrioritiesScreen)),
  'work.audit': lazyCustom(() => import('./insight-screens').then((m) => m.WorkAuditScreen)),
};
