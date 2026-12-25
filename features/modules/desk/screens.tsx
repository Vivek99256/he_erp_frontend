import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Front-desk pages: operation id -> screen. */
export const deskScreens: ScreenMap = {
  'desk.smsTemplates': lazyCustom(() => import('./sms-templates-screen').then((m) => m.SmsTemplatesScreen)),
  'desk.parentMessages': lazyCustom(() => import('./parent-messages-screen').then((m) => m.ParentMessagesScreen)),
  'desk.homeworkReport': lazyCustom(() => import('./homework-report-screen').then((m) => m.HomeworkReportScreen)),
};
