import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Live Admission Management screens, code-split per screen. */
export const admissionScreens: ScreenMap = {
  'admission.dashboard': lazyCustom(() => import('./screens/dashboard-screen').then((m) => m.AdmissionDashboardScreen)),
  'admission.review': lazyCustom(() => import('./screens/applications-view').then((m) => m.AdmissionReviewScreen)),
  'admission.documents': lazyCustom(() => import('./screens/documents-screen').then((m) => m.AdmissionDocumentsScreen)),
  'admission.merit': lazyCustom(() => import('./screens/applications-view').then((m) => m.AdmissionMeritScreen)),
  'admission.offers': lazyCustom(() => import('./screens/offers-screen').then((m) => m.AdmissionOffersScreen)),
  'admission.fees': lazyCustom(() => import('./screens/fees-screen').then((m) => m.AdmissionFeesScreen)),
  'admission.confirm': lazyCustom(() => import('./screens/applications-view').then((m) => m.AdmissionConfirmScreen)),
  'admission.admitted': lazyCustom(() => import('./screens/applications-view').then((m) => m.AdmissionAdmittedScreen)),
  'admission.reports': lazyCustom(() => import('./screens/reports-screen').then((m) => m.AdmissionReportsScreen)),
  'admission.settings': lazyCustom(() => import('./screens/settings-screen').then((m) => m.AdmissionSettingsScreen)),
};
