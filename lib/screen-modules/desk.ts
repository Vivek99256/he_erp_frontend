/** Front-desk pages: legacy menu link -> operation id, and the API paths the browser proxy lets through. */
export const links: Record<string, string> = {
  'sms_template_master.index': 'desk.smsTemplates',
  'parent_communication.index': 'desk.parentMessages',
  student_homework_submission_report_index: 'desk.homeworkReport',
};
export const allowed: RegExp[] = [
  /^desk\/sms-templates(\/\d+)?$/,
  /^desk\/parent-messages(\/\d+\/reply)?$/,
  /^desk\/homework-report(\/(lookups|\d+\/file))?$/,
];
