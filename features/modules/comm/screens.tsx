import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Communication, mobile apps, consent and parent meetings: operation id -> screen. */
export const commScreens: ScreenMap = {
  'comm.circular': lazyCustom(() => import('./circular-screen').then((m) => m.CircularScreen)),
  'comm.smsParents': lazyCustom(() => import('./sms-screens').then((m) => m.SmsParentsScreen)),
  'comm.smsStaff': lazyCustom(() => import('./sms-screens').then((m) => m.SmsStaffScreen)),
  'comm.smsReport': lazyCustom(() => import('./sms-report-screen').then((m) => m.SmsReportScreen)),
  'comm.calendar': lazyCustom(() => import('./calendar-screen').then((m) => m.CalendarScreen)),
  'comm.gallery': lazyCustom(() => import('./gallery-screen').then((m) => m.GalleryScreen)),
  'comm.leaveApplications': lazyCustom(() => import('./leave-screen').then((m) => m.LeaveApplicationScreen)),
  'comm.examSchedule': lazyCustom(() => import('./exam-schedule-screen').then((m) => m.ExamScheduleScreen)),
  'comm.aboutUs': lazyCustom(() => import('./about-screen').then((m) => m.AboutUsScreen)),
  'comm.consentAdd': lazyCustom(() => import('./consent-screens').then((m) => m.AddConsentScreen)),
  'comm.consentDelete': lazyCustom(() => import('./consent-screens').then((m) => m.DeleteConsentScreen)),
  'comm.consentReport': lazyCustom(() => import('./consent-screens').then((m) => m.ConsentReportScreen)),
  'comm.ptmSlots': lazyCustom(() => import('./ptm-screens').then((m) => m.PtmSlotsScreen)),
  'comm.ptmAttendance': lazyCustom(() => import('./ptm-screens').then((m) => m.PtmAttendanceScreen)),
  'comm.poIndicators': lazyCustom(() => import('./indicator-screen').then((m) => m.PoIndicatorScreen)),
};
