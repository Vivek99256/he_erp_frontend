import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Live Internship Management screens (TPM-INS-068 .. TPM-INS-077), code-split per screen. */
export const internshipScreens: ScreenMap = {
  'internships.policy': lazyCustom(() => import('./policy-screen').then((m) => m.InternshipPolicyScreen)),
  'internships.dashboard': lazyCustom(() => import('./dashboard-screen').then((m) => m.InternshipDashboardScreen)),
  'internships.opportunities': lazyCustom(() => import('./opportunities-screen').then((m) => m.InternshipOpportunitiesScreen)),
  'internships.applications': lazyCustom(() => import('./applications-screen').then((m) => m.InternshipApplicationsScreen)),
  'internships.records': lazyCustom(() => import('./records-hub-screen').then((m) => m.InternshipRecordHubScreen)),
  'internships.logbook': lazyCustom(() => import('./execution-screens').then((m) => m.InternshipLogbookScreen)),
  'internships.evaluation': lazyCustom(() => import('./execution-screens').then((m) => m.InternshipEvaluationScreen)),
  'internships.viva': lazyCustom(() => import('./execution-screens').then((m) => m.InternshipVivaScreen)),
  'internships.completion': lazyCustom(() => import('./execution-screens').then((m) => m.InternshipCompletionScreen)),
  'internships.student': lazyCustom(() => import('./my-internship-screen').then((m) => m.MyInternshipScreen)),
};
