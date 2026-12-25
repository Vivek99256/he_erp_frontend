/** Utilities, institutional services, tasks, grievance, accreditation and assets: legacy menu link -> operation id, and the API paths the browser proxy lets through. */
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

export const allowed: RegExp[] = [
  /^admin-tools\/desk\/staff$/,
  /^admin-tools\/(tasks|grievances)(\/\d+)?(\/file)?$/,
  /^admin-tools\/templates(\/\d+)?$/,
  /^admin-tools\/(naac-score|naac-report)$/,
  /^admin-tools\/naac(\/\d+(\/(documents|uploads)(\/\d+)?)?)?$/,
  /^admin-tools\/iqac(\/a[123])?$/,
  /^admin-tools\/rollover(\/(preview|students|run))?$/,
  /^admin-tools\/breakoff-rollover(\/preview)?$/,
  /^admin-tools\/bulk-update(\/(inactivate|delete-breakoff))?$/,
];
