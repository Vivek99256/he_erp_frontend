import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Live outcome based education screens. Keys are operation ids that lib/live-menu.ts maps legacy menu links to. */
export const obeLiveScreens: ScreenMap = {
  'obeLive.programOutcomes': lazyCustom(() => import('./outcome-screens').then((m) => m.ProgramOutcomesScreen)),
  'obeLive.courseOutcomes': lazyCustom(() => import('./outcome-screens').then((m) => m.CourseOutcomesScreen)),
  'obeLive.courseDetails': lazyCustom(() => import('./course-screen').then((m) => m.CourseDetailsScreen)),
  'obeLive.mapping': lazyCustom(() => import('./mapping-screen').then((m) => m.CoPoMappingScreen)),
  'obeLive.attainment': lazyCustom(() => import('./attainment-screen').then((m) => m.AttainmentScreen)),
  'obeLive.feedbackAlumni': lazyCustom(() => import('./feedback-screens').then((m) => m.AlumniFeedbackScreen)),
  'obeLive.feedbackHod': lazyCustom(() => import('./feedback-screens').then((m) => m.HodFeedbackScreen)),
  'obeLive.feedbackPrincipal': lazyCustom(() => import('./feedback-screens').then((m) => m.PrincipalFeedbackScreen)),
  'obeLive.feedbackEmployer': lazyCustom(() => import('./feedback-screens').then((m) => m.EmployerFeedbackScreen)),
};
