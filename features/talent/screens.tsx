import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** People & Competency > Talent Management. The key is the operation id that lib/live-menu.ts maps the menu link to. */
export const talentScreens: ScreenMap = {
  'talent.dashboard': lazyCustom(() => import('./dashboard-screen').then((m) => m.TalentDashboardScreen)),
  'talent.administration': lazyCustom(() => import('./administration-screen').then((m) => m.AdministrationScreen)),
  'talent.my-interviews': lazyCustom(() => import('./my-interviews-screen').then((m) => m.MyInterviewsScreen)),
  'talent.onboarding': lazyCustom(() => import('./onboarding-screen').then((m) => m.OnboardingScreen)),
  'talent.performance': lazyCustom(() => import('./performance-screen').then((m) => m.PerformanceScreen)),
  'talent.my-performance': lazyCustom(() => import('./my-performance-screen').then((m) => m.MyPerformanceScreen)),
  'talent.compensation': lazyCustom(() => import('./compensation-screen').then((m) => m.CompensationScreen)),
  'talent.mobility': lazyCustom(() => import('./mobility-screen').then((m) => m.MobilityScreen)),
  'talent.offboarding': lazyCustom(() => import('./offboarding-screen').then((m) => m.OffboardingScreen)),
  'talent.recruitment': lazyCustom(() => import('./recruitment-screen').then((m) => m.RecruitmentScreen)),
};
