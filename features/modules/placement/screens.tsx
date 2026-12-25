import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';
import type { CrudKind } from './crud-screen';

const crud = (kind: CrudKind) => lazyCustom(() => import('./crud-screen').then((m) => () => m.CrudScreen({ kind })));

/** Placement: operation id -> screen. */
export const placementScreens: ScreenMap = {
  'placement.dashboard': lazyCustom(() => import('./dashboard-screen').then((m) => m.PlacementDashboardScreen)),
  'placement.companies': lazyCustom(() => import('./companies-screen').then((m) => m.CompaniesScreen)),
  'placement.drives': lazyCustom(() => import('./drives-screen').then((m) => m.DrivesScreen)),
  'placement.verification': lazyCustom(() => import('./students-screens').then((m) => m.VerificationScreen)),
  'placement.resumeReviews': lazyCustom(() => import('./students-screens').then((m) => m.ResumeReviewsScreen)),
  'placement.training': lazyCustom(() => import('./students-screens').then((m) => m.TrainingScreen)),
  'placement.offers': lazyCustom(() => import('./offers-screen').then((m) => m.OffersScreen)),
  'placement.requirements': lazyCustom(() => import('./comms-screens').then((m) => m.RequirementsScreen)),
  'placement.notifications': lazyCustom(() => import('./comms-screens').then((m) => m.NotificationsScreen)),
  'placement.settings': lazyCustom(() => import('./comms-screens').then((m) => m.SettingsScreen)),
  'placement.reports': lazyCustom(() => import('./reports-screen').then((m) => m.PlacementReportsScreen)),
  'placement.masters': crud('masters'),
  'placement.seasons': crud('seasons'),
  'placement.templates': crud('templates'),
  'placement.coordinators': crud('coordinators'),
  'placement.policies': crud('policies'),
  'placement.eligibility': crud('eligibility-templates'),
  'placement.announcements': crud('announcements'),
  'placement.outcomes': crud('outcomes'),
};
