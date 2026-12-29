import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** People & Competency. The key is the operation id that lib/live-menu.ts maps the menu link to. */
export const competencyScreens: ScreenMap = {
  'competency.development': lazyCustom(() => import('./development-screen').then((m) => m.DevelopmentScreen)),
  'competency.certifications': lazyCustom(() => import('./certifications-screen').then((m) => m.CertificationsScreen)),
  'competency.my-certifications': lazyCustom(() => import('./my-certifications-screen').then((m) => m.MyCertificationsScreen)),
  'competency.progress': lazyCustom(() => import('./progress-screen').then((m) => m.CapabilityProgressScreen)),
  'competency.gaps': lazyCustom(() => import('./gaps-screen').then((m) => m.GapInboxScreen)),
  'competency.dashboard': lazyCustom(() => import('./dashboard-screen').then((m) => m.CompetencyDashboardScreen)),
  'competency.audit': lazyCustom(() => import('./audit-screen').then((m) => m.AuditScreen)),
  'competency.assessments': lazyCustom(() => import('./assessments-screen').then((m) => m.CompetencyAssessmentsScreen)),
  'competency.my-capability': lazyCustom(() => import('./my-capability-screen').then((m) => m.MyCapabilityScreen)),
  'competency.my-assessment': lazyCustom(() => import('./my-assessment-screen').then((m) => m.MyAssessmentScreen)),
  'competency.profiles': lazyCustom(() => import('./profiles-screen').then((m) => m.EmployeeProfilesScreen)),
  'competency.roles': lazyCustom(() => import('./role-library-screen').then((m) => m.RoleLibraryScreen)),
  'competency.library': lazyCustom(() => import('./library-screen').then((m) => m.CompetencyLibraryScreen)),
  'competency.frameworks': lazyCustom(() => import('./frameworks-screen').then((m) => m.FrameworksScreen)),
  'competency.explorer': lazyCustom(() => import('./explorer-screen').then((m) => m.RoleExplorerScreen)),
};
