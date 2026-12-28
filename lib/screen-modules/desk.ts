/** Front-desk pages: legacy menu link -> operation id, and the API paths the browser proxy lets through. */
import { type AllowedRoute } from './allowed';

export const links: Record<string, string> = {
  'sms_template_master.index': 'desk.smsTemplates',
  'parent_communication.index': 'desk.parentMessages',
  student_homework_submission_report_index: 'desk.homeworkReport',
};
export const allowed: AllowedRoute[] = [
  { pattern: /^desk\/sms-templates$/, methods: ['GET', 'POST'] },
  { pattern: /^desk\/sms-templates\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^desk\/parent-messages$/, methods: ['GET'] },
  { pattern: /^desk\/parent-messages\/\d+\/reply$/, methods: ['PUT'] },
  { pattern: /^desk\/homework-report\/lookups$/, methods: ['GET'] },
  { pattern: /^desk\/homework-report$/, methods: ['GET'] },
  { pattern: /^desk\/homework-report\/\d+\/file$/, methods: ['GET'] },
];
