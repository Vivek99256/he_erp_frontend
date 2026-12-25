import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Live timetable screens (periods, class timetable editor and views, proxy and extra lectures). Keys are operation ids that lib/live-menu.ts maps legacy menu links to. */
export const timetableLiveScreens: ScreenMap = {
  'ttLive.periods': lazyCustom(() => import('./period-screen').then((m) => m.PeriodsScreen)),
  'ttLive.editor': lazyCustom(() => import('./class-screens').then((m) => m.TimetableEditorScreen)),
  'ttLive.classView': lazyCustom(() => import('./class-screens').then((m) => m.ClassTimetableView)),
  'ttLive.facultyView': lazyCustom(() => import('./class-screens').then((m) => m.FacultyTimetableView)),
  'ttLive.proxy': lazyCustom(() => import('./proxy-screens').then((m) => m.ProxyScreen)),
  'ttLive.extra': lazyCustom(() => import('./proxy-screens').then((m) => m.ExtraLectureScreen)),
};
