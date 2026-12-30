import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Academic masters, live: semester divisions, subjects and their mapping, batches, class lecturers and the division planner. */
export const academicMastersLiveScreens: ScreenMap = {
  'academicMasters.divisionMap': lazyCustom(() => import('./division-map-screen').then((m) => m.DivisionMapScreen)),
  'academicMasters.subjects': lazyCustom(() => import('./subjects-screen').then((m) => m.SubjectsScreen)),
  'academicMasters.subjectMap': lazyCustom(() => import('./subject-map-screen').then((m) => m.SubjectMapScreen)),
  'academicMasters.batches': lazyCustom(() => import('./batches-screen').then((m) => m.BatchesScreen)),
  'academicMasters.classTeachers': lazyCustom(() => import('./class-teachers-screen').then((m) => m.ClassTeachersScreen)),
  'academicMasters.planner': lazyCustom(() => import('./planner-screen').then((m) => m.PlannerScreen)),
  'academicMasters.syllabusImport': lazyCustom(() => import('./syllabus-import-screen').then((m) => m.SyllabusImportScreen)),
};
