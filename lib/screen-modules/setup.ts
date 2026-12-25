/** Masters, settings and remaining reports: legacy menu link -> operation id, and the API paths the browser proxy lets through. */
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
export const allowed: RegExp[] = [
  /^setup\/(room-types|admission-categories|request-types|biometric|fields|smtp|sms-api|question-map|dynamic-reports)(\/\d+)?$/,
  /^setup\/(question-map\/lookups|dynamic-reports\/fields|implementation|cheque-report)$/,
  /^setup\/online-admissions(\/eligible|\/\d+\/birth-certificate)?$/,
];
