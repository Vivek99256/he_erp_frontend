import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Masters, settings and remaining reports: operation id -> screen. */
export const setupScreens: ScreenMap = {
  'setup.roomTypes': lazyCustom(() => import('./masters-screen').then((m) => () => m.SetupMasterScreen({ kind: 'room-types' }))),
  'setup.admissionCategories': lazyCustom(() => import('./masters-screen').then((m) => () => m.SetupMasterScreen({ kind: 'admission-categories' }))),
  'setup.requestTypes': lazyCustom(() => import('./masters-screen').then((m) => () => m.SetupMasterScreen({ kind: 'request-types' }))),
  'setup.biometric': lazyCustom(() => import('./masters-screen').then((m) => () => m.SetupMasterScreen({ kind: 'biometric' }))),
  'setup.fields': lazyCustom(() => import('./fields-screen').then((m) => m.FieldSettingsScreen)),
  'setup.questionMap': lazyCustom(() => import('./question-map-screen').then((m) => m.QuestionMapScreen)),
  'setup.implementation': lazyCustom(() => import('./implementation-screen').then((m) => m.ImplementationStrengthScreen)),
  'setup.smtp': lazyCustom(() => import('./connection-screens').then((m) => m.SmtpSettingScreen)),
  'setup.smsApi': lazyCustom(() => import('./connection-screens').then((m) => m.SmsApiScreen)),
  'setup.onlineAdmissions': lazyCustom(() => import('./report-screens').then((m) => m.OnlineAdmissionReportScreen)),
  'setup.chequeReport': lazyCustom(() => import('./report-screens').then((m) => m.ChequeReconciliationReportScreen)),
  'setup.dynamicReport': lazyCustom(() => import('./dynamic-report-screen').then((m) => m.DynamicReportScreen)),
};
