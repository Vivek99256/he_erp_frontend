/** Masters, settings and remaining reports: legacy menu link -> operation id, and the API paths the browser proxy lets through. */
import { type AllowedRoute } from './allowed';

export const links: Record<string, string> = {
  'add_fields.index': 'setup.fields',
  'add_room_type_master.index': 'setup.roomTypes',
  'add_admission_category_master.index': 'setup.admissionCategories',
  'student_change_request_type.index': 'setup.requestTypes',
  'indicator_mapping.index': 'setup.questionMap',
  'add_implementation.index': 'setup.implementation',
  'manage_sms_api.index': 'setup.smsApi',
  'smtp_setting.index': 'setup.smtp',
  'biomatrix.index': 'setup.biometric',
  online_admission_report: 'setup.onlineAdmissions',
  show_details: 'setup.chequeReport',
  'dynamic_report.index': 'setup.dynamicReport',
};
export const allowed: AllowedRoute[] = [
  { pattern: /^setup\/(room-types|admission-categories|request-types|biometric|smtp|sms-api)$/, methods: ['GET', 'POST'] },
  { pattern: /^setup\/(room-types|admission-categories|request-types|biometric|smtp|sms-api)\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^setup\/fields$/, methods: ['GET', 'POST'] },
  { pattern: /^setup\/fields\/\d+$/, methods: ['DELETE'] },
  { pattern: /^setup\/question-map\/lookups$/, methods: ['GET'] },
  { pattern: /^setup\/question-map$/, methods: ['GET', 'POST'] },
  { pattern: /^setup\/question-map\/\d+$/, methods: ['DELETE'] },
  { pattern: /^setup\/implementation$/, methods: ['GET', 'PUT'] },
  { pattern: /^setup\/online-admissions$/, methods: ['GET'] },
  { pattern: /^setup\/online-admissions\/eligible$/, methods: ['POST'] },
  { pattern: /^setup\/online-admissions\/\d+\/birth-certificate$/, methods: ['GET'] },
  { pattern: /^setup\/cheque-report$/, methods: ['GET'] },
  { pattern: /^setup\/dynamic-reports$/, methods: ['GET', 'POST'] },
  { pattern: /^setup\/dynamic-reports\/fields$/, methods: ['GET'] },
  { pattern: /^setup\/dynamic-reports\/\d+$/, methods: ['GET', 'DELETE'] },
];
