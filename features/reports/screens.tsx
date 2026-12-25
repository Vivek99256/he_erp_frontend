import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Live read-only reports. Keys are operation ids that lib/live-menu.ts maps the legacy menu links to; the server describes each report. */
const keys = [
  'admission-enquiry', 'admission-forms', 'admission-pending', 'admission-confirmed', 'admission-followup',
  'inward', 'outward', 'class-teachers', 'proxy', 'proxy-today', 'users', 'access-log', 'grievances', 'salary-structure',
  'visitors', 'missing-documents', 'app-notifications', 'app-registered-parents', 'teacher-daily',
  'monthly-payroll', 'employee-payroll-history', 'payroll-register', 'payroll-bankwise', 'petty-cash', 'front-desk',
  'inventory-requisitions', 'inventory-item-wise', 'inventory-stock', 'inventory-staff-wise', 'inventory-delivery',
] as const;

export const reportScreens: ScreenMap = Object.fromEntries(
  keys.map((key) => [`report.${key}`, lazyCustom(() => import('./report-screen').then((m) => () => m.ReportScreen({ reportKey: key })))]),
);
