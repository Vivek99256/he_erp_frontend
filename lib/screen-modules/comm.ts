/** Communication, mobile apps, consent and parent meetings: legacy menu link -> operation id, and the API paths the browser proxy lets through. */
export const links: Record<string, string> = {
  'circular.index': 'comm.circular',
  'send_sms_parents.index': 'comm.smsParents',
  'send_sms_staff.index': 'comm.smsStaff',
  'send_sms_report.index': 'comm.smsReport',
  'calendar.index': 'comm.calendar',
  'photo_video_gallary.index': 'comm.gallery',
  'leave_application.index': 'comm.leaveApplications',
  'exam_schedule.index': 'comm.examSchedule',
  'schooldetail.index': 'comm.aboutUs',
  'add_consent_master.index': 'comm.consentAdd',
  'delete_consent_master.index': 'comm.consentDelete',
  'report_consent_master.index': 'comm.consentReport',
  'add_ptm_time_slot_master.index': 'comm.ptmSlots',
  'add_ptm_attened_status.index': 'comm.ptmAttendance',
  'lo_indicator.index': 'comm.poIndicators',
};

export const allowed: RegExp[] = [
  /^comm\/(circulars|exam-schedules|gallery|calendar|leave-applications|about-us|indicators)(\/\d+)?(\/file)?$/,
  /^comm\/indicators\/(subjects|chapters|outcomes)$/,
  /^comm\/sms\/(parents|staff)(\/(setup|students|list))?$/,
  /^comm\/sms\/report$/,
  /^comm\/consents(\/(students|removable|delete|report))?$/,
  /^comm\/ptm\/(slots(\/\d+)?|attendance)$/,
];
