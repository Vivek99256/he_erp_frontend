import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Live Admission Management screens, code-split per screen. */
export const admissionScreens: ScreenMap = {
  'admission.dashboard': lazyCustom(() => import('./admission-screens').then((m) => m.AdmissionDashboardScreen)),
  'admission.review': lazyCustom(() => import('./admission-screens').then((m) => m.AdmissionReviewScreen)),
  'admission.documents': lazyCustom(() => import('./admission-screens').then((m) => m.AdmissionDocumentsScreen)),
  'admission.merit': lazyCustom(() => import('./admission-screens').then((m) => m.AdmissionMeritScreen)),
  'admission.offers': lazyCustom(() => import('./admission-screens').then((m) => m.AdmissionOffersScreen)),
  'admission.fees': lazyCustom(() => import('./admission-screens').then((m) => m.AdmissionFeesScreen)),
  'admission.confirm': lazyCustom(() => import('./admission-screens').then((m) => m.AdmissionConfirmScreen)),
  'admission.admitted': lazyCustom(() => import('./admission-screens').then((m) => m.AdmissionAdmittedScreen)),
  'admission.reports': lazyCustom(() => import('./admission-screens').then((m) => m.AdmissionReportsScreen)),
  'admission.settings': lazyCustom(() => import('./admission-screens').then((m) => m.AdmissionSettingsScreen)),
};
