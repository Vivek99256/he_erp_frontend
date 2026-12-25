import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Students and users: operation id -> screen. */
export const peopleScreens: ScreenMap = {
  'people.users': lazyCustom(() => import('./user-screens').then((m) => m.UsersScreen)),
  'people.vaccinations': lazyCustom(() => import('./medical-screen').then((m) => () => m.MedicalScreen({ kind: 'vaccinations' }))),
  'people.heightWeight': lazyCustom(() => import('./medical-screen').then((m) => () => m.MedicalScreen({ kind: 'height-weight' }))),
  'people.discipline': lazyCustom(() => import('./class-record-screens').then((m) => m.DisciplineScreen)),
  'people.placementStatus': lazyCustom(() => import('./class-record-screens').then((m) => m.PlacementStatusScreen)),
  'people.training': lazyCustom(() => import('./training-screen').then((m) => m.TrainingScreen)),
  'people.studentCards': lazyCustom(() => import('./id-card-screens').then((m) => m.StudentCardsScreen)),
  'people.staffCards': lazyCustom(() => import('./id-card-screens').then((m) => m.StaffCardsScreen)),
  'people.teacherTransfer': lazyCustom(() => import('./transfer-screens').then((m) => m.TeacherTransferScreen)),
  'people.migration': lazyCustom(() => import('./transfer-screens').then((m) => m.MigrationScreen)),
};
