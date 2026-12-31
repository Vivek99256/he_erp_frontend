import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Career Counseling. The key is the operation id that lib/screen-modules/career.ts maps the menu link to. */
export const careerCounselingScreens: ScreenMap = {
  'careercounsel.certainty': lazyCustom(() => import('./awareness').then((m) => m.CertaintyScreen)),
  'careercounsel.ambition': lazyCustom(() => import('./awareness').then((m) => m.AmbitionScreen)),
  'careercounsel.alignment': lazyCustom(() => import('./awareness').then((m) => m.AlignmentScreen)),
  'careercounsel.originality': lazyCustom(() => import('./awareness').then((m) => m.OriginalityScreen)),
  'careercounsel.interestProfile': lazyCustom(() => import('./interest-profile').then((m) => m.InterestProfileScreen)),
  'careercounsel.knowingYourself': lazyCustom(() => import('./knowing-yourself').then((m) => m.KnowingYourselfScreen)),
  'careercounsel.findOccupation': lazyCustom(() => import('./find-occupation').then((m) => m.FindOccupationScreen)),
  'careercounsel.colleges': lazyCustom(() => import('./profiles').then((m) => m.CollegesScreen)),
  'careercounsel.courses': lazyCustom(() => import('./profiles').then((m) => m.CoursesScreen)),
  'careercounsel.employers': lazyCustom(() => import('./profiles').then((m) => m.EmployersScreen)),
  'careercounsel.intelligence': lazyCustom(() => import('./intelligence').then((m) => m.IntelligenceScreen)),
};
