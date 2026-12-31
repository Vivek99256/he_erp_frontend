/** Utilities, institutional services, tasks, grievance, accreditation and assets: legacy menu link -> operation id, and the API paths the browser proxy lets through. */
import { type AllowedRoute } from './allowed';

export const links: Record<string, string> = {
  'task.index': 'admin.tasks',
  'complaint.index': 'admin.grievances',
  'templatemaster.index': 'admin.templates',
  'naac_master.index': 'admin.naac',
  'naac_parts.index': 'admin.iqac',
  'naac_score_report.index': 'admin.naacScore',
  'naac_report_master.index': 'admin.naacReport',
  'rollover.index': 'admin.rollover',
  'monthly_breakoff.index': 'admin.breakoffRollover',
  'student_bulk_update.index': 'admin.bulkUpdate',
};

export const allowed: AllowedRoute[] = [
  { pattern: /^admin-tools\/desk\/staff$/, methods: ['GET'] },
  { pattern: /^admin-tools\/(tasks|grievances)$/, methods: ['GET', 'POST'] },
  { pattern: /^admin-tools\/(tasks|grievances)\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^admin-tools\/(tasks|grievances)\/\d+\/file$/, methods: ['GET'] },
  { pattern: /^admin-tools\/templates$/, methods: ['GET', 'POST'] },
  { pattern: /^admin-tools\/templates\/\d+$/, methods: ['GET', 'PUT', 'DELETE'] },
  { pattern: /^admin-tools\/(naac-score|naac-report)$/, methods: ['GET'] },
  { pattern: /^admin-tools\/naac$/, methods: ['GET'] },
  { pattern: /^admin-tools\/naac\/\d+$/, methods: ['GET', 'PUT', 'DELETE'] },
  { pattern: /^admin-tools\/naac\/\d+\/standards$/, methods: ['POST'] },
  { pattern: /^admin-tools\/naac\/\d+\/documents$/, methods: ['POST'] },
  { pattern: /^admin-tools\/naac\/\d+\/documents\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^admin-tools\/naac\/\d+\/uploads\/\d+$/, methods: ['DELETE'] },
  { pattern: /^admin-tools\/iqac$/, methods: ['GET'] },
  { pattern: /^admin-tools\/iqac\/a[123]$/, methods: ['PUT'] },
  { pattern: /^admin-tools\/rollover$/, methods: ['GET'] },
  { pattern: /^admin-tools\/rollover\/preview$/, methods: ['GET'] },
  { pattern: /^admin-tools\/rollover\/students$/, methods: ['GET', 'POST'] },
  { pattern: /^admin-tools\/rollover\/run$/, methods: ['POST'] },
  { pattern: /^admin-tools\/breakoff-rollover$/, methods: ['GET', 'POST'] },
  { pattern: /^admin-tools\/breakoff-rollover\/preview$/, methods: ['GET'] },
  { pattern: /^admin-tools\/bulk-update$/, methods: ['GET'] },
  { pattern: /^admin-tools\/bulk-update\/(inactivate|delete-breakoff)$/, methods: ['POST'] },
];
