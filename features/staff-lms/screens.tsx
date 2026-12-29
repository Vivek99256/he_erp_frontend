import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** People & Competency > LMS. The key is the operation id that lib/live-menu.ts maps the menu link to. */
export const staffLmsScreens: ScreenMap = {
  'staff-lms.overview': lazyCustom(() => import('./overview-screen').then((m) => m.OverviewScreen)),
  'staff-lms.my-learning': lazyCustom(() => import('./my-learning-screen').then((m) => m.MyLearningScreen)),
  'staff-lms.catalog': lazyCustom(() => import('./catalog-screen').then((m) => m.CatalogScreen)),
  'staff-lms.sessions': lazyCustom(() => import('./sessions-screen').then((m) => m.SessionsScreen)),
  'staff-lms.records': lazyCustom(() => import('./records-screen').then((m) => m.RecordsScreen)),
  'staff-lms.team': lazyCustom(() => import('./team-screen').then((m) => m.TeamScreen)),
  'staff-lms.assignments': lazyCustom(() => import('./assignments-screen').then((m) => m.AssignmentsScreen)),
  'staff-lms.builder': lazyCustom(() => import('./builder-screen').then((m) => m.BuilderScreen)),
  'staff-lms.admin': lazyCustom(() => import('./admin-screen').then((m) => m.LmsAdminScreen)),
};
