import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

const entry = (slug: string) => lazyCustom(() => import('./entry-screen').then((m) => () => m.PbasEntryScreen({ slug })));

/** PBAS and HRMS appraisal: operation id -> screen. */
export const pbasScreens: ScreenMap = {
  'pbas.profile': lazyCustom(() => import('./profile-screen').then((m) => m.PbasProfileScreen)),
  'pbas.lectures': entry('lectures'),
  'pbas.materials': entry('materials'),
  'pbas.papers': entry('papers'),
  'pbas.expertLectures': entry('expert-lectures'),
  'pbas.books': entry('books'),
  'pbas.researchProjects': entry('research-projects'),
  'pbas.researchIndividuals': entry('research-individuals'),
  'pbas.projectGuides': entry('project-guides'),
  'pbas.sttps': entry('sttps'),
  'pbas.awards': entry('awards'),
  'pbas.adminDuties': entry('admin-duties'),
  'pbas.events': entry('events'),
  'pbas.industrialVisits': entry('industrial-visits'),
  'pbas.memberships': entry('memberships'),
  'pbas.communityActivities': entry('community-activities'),
  'pbas.report': lazyCustom(() => import('./report-screen').then((m) => m.PbasReportScreen)),
  'pbas.hod': lazyCustom(() => import('./review-screens').then((m) => m.PbasHodScreen)),
  'pbas.principal': lazyCustom(() => import('./review-screens').then((m) => m.PbasPrincipalScreen)),
  'pbas.instituteDetail': lazyCustom(() => import('./institute-screen').then((m) => m.InstituteDetailScreen)),
  'pbas.form16': lazyCustom(() => import('./form16-screen').then((m) => m.Form16Screen)),
  'pbas.leaveImport': lazyCustom(() => import('./leave-import-screen').then((m) => m.LeaveImportScreen)),
};
