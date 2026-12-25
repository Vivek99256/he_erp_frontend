/** PBAS and HRMS appraisal: legacy menu link -> operation id, and the API paths the browser proxy lets through. */
// The HRMS appraisal pages (teaching_process.index etc.) and Employee Investment are Custom module pages: left unmapped on purpose.
export const links: Record<string, string> = {
  'pbas.profile.index': 'pbas.profile',
  'pbas.lectures.index': 'pbas.lectures',
  'pbas.materials.index': 'pbas.materials',
  'pbas.papers.index': 'pbas.papers',
  'pbas.expert-lectures.index': 'pbas.expertLectures',
  'pbas.books.index': 'pbas.books',
  'pbas.research-projects.index': 'pbas.researchProjects',
  'pbas.research-individuals.index': 'pbas.researchIndividuals',
  'pbas.project-guides.index': 'pbas.projectGuides',
  'pbas.sttps.index': 'pbas.sttps',
  'pbas.awards.index': 'pbas.awards',
  'pbas.admin-duties.index': 'pbas.adminDuties',
  'pbas.events.index': 'pbas.events',
  'pbas.industrial-visits.index': 'pbas.industrialVisits',
  'pbas.memberships.index': 'pbas.memberships',
  'pbas.community-activities.index': 'pbas.communityActivities',
  'pbas.report.index': 'pbas.report',
  'pbas.hod.index': 'pbas.hod',
  'pbas.principal.index': 'pbas.principal',
  'institute_detail.index': 'pbas.instituteDetail',
  'form16.index': 'pbas.form16',
  'import-leave': 'pbas.leaveImport',
};
export const allowed: RegExp[] = [
  /^pbas\/(profile|report(\/\d+)?|hod(\/(lock|comments))?|principal(\/acr)?|entries\/[a-z-]+(\/\d+)?)$/,
  /^pbas\/(form16(\/(lookups|employees))?|leave-import(\/preview)?|institute|departments(\/\d+(\/staff)?)?|compliance(\/\d+)?)$/,
];
