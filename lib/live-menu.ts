import type { MenuItem, ApiMenu } from '@/types';
import type { ResolvedNav } from '@/lib/navigation';
import * as pbasModule from '@/lib/screen-modules/pbas';
import * as commModule from '@/lib/screen-modules/comm';
import * as adminModule from '@/lib/screen-modules/admin';
import * as peopleModule from '@/lib/screen-modules/people';
import * as setupModule from '@/lib/screen-modules/setup';
import * as placementModule from '@/lib/screen-modules/placement';
import * as deskModule from '@/lib/screen-modules/desk';
import * as formBuilderModule from '@/lib/screen-modules/formbuilder';
import * as brainModule from '@/lib/screen-modules/brain';
import * as careerModule from '@/lib/screen-modules/career';

/**
 * Menu from the Laravel API (GET /api/v1/auth/me -> menus). Laravel already filtered it by the user's rights,
 * dropped disabled items and fixed the depth (level 1 to 3), so the frontend only maps it to MenuItem.
 * Pages live at /m/<menu id>; a container (no page of its own) points at its first page.
 */

/** Legacy Laravel route name -> operation id of a screen already built in this frontend. Unmapped pages show "not built yet". */
export const liveScreens: Record<string, string> = {
  ...pbasModule.links, ...commModule.links, ...adminModule.links, ...peopleModule.links, ...setupModule.links, ...placementModule.links, ...deskModule.links, ...formBuilderModule.links, ...brainModule.links, ...careerModule.links,
  // Wave 1: Students Operations & Master Setup
  'search_student.index': 'academics.students.directory',
  'add_student.index': 'academics.students.add',
  'bulk_student_update.index': 'academics.students.bulkUpdate',
  'transfer_student.index': 'academics.students.transfer',
  'bulk_student_batch.index': 'academics.students.bulkBatch',
  'student_optional_subject.index': 'academics.students.optionalSubjects',
  'student_quota.index': 'academics.students.quotas',
  'add_house.index': 'academics.students.houses',
  'student_infirmary.index': 'academics.students.infirmary',
  'student_health.index': 'academics.students.healthRecords',
  // Transport
  'transport_shift.index': 'transport.shifts',
  'add_driver.index': 'transport.staff',
  'add_vehicle.index': 'transport.vehicles',
  'add_route.index': 'transport.routes',
  'add_stop.index': 'transport.stops',
  'transport_rate.index': 'transport.rates',
  'map_route_bus.index': 'transport.routeBuses',
  'map_route_stop.index': 'transport.routeStops',
  'map_student.index': 'transport.mapping',
  'van_wise_report.index': 'transport.vanWise',
  'van_wise_students_detail_report.index': 'transport.vanSummary',
  // Reports
  admission_enquiry_report: 'report.admission-enquiry',
  admission_registration_report: 'report.admission-forms',
  admission_without_con_report: 'report.admission-pending',
  admission_confirmation_report: 'report.admission-confirmed',
  admission_enquiry_followup_report: 'report.admission-followup',
  'show_inward_report.index': 'report.inward',
  'show_outward_report.index': 'report.outward',
  'classteacherReport.index': 'report.class-teachers',
  'proxy_report.index': 'report.proxy',
  'todays_proxy_report.index': 'report.proxy-today',
  'user_report.index': 'report.users',
  'user_log.index': 'report.access-log',
  complaint_report_index: 'report.grievances',
  show_visitor_report: 'report.visitors',
  'missing_document_report.index': 'report.missing-documents',
  'notification_report.index': 'report.app-notifications',
  'register_parents_report.index': 'report.app-registered-parents',
  'teacher_daily_report.index': 'report.teacher-daily',
  'monthly_payroll_report.index': 'report.monthly-payroll',
  'employee_payroll_history.index': 'report.employee-payroll-history',
  'payroll_report.index': 'report.payroll-register',
  'payroll_bankwise_report.index': 'report.payroll-bankwise',
  'pettycashreport.index': 'report.petty-cash',
  frontdesk_report_index: 'report.front-desk',
  // Front office
  'add_place_master.index': 'office.places',
  'add_physical_file_location.index': 'office.fileLocations',
  'pettycashmaster.index': 'office.pettyTitles',
  'add_inward.index': 'office.inward',
  'add_outward.index': 'office.outward',
  'pettycash.index': 'office.pettyCash',
  'add_visitor_master.index': 'office.visitors',
  'frontdesk.index': 'office.frontDesk',
  'std_div_map.index': 'academicMasters.divisionMap',
  'subject_master.index': 'academicMasters.subjects',
  'sub_std_map.index': 'academicMasters.subjectMap',
  'batch_master.index': 'academicMasters.batches',
  'classteacher.index': 'academicMasters.classTeachers',
  'division_capacity_master.index': 'academicMasters.planner',
  'syllabus_import.index': 'academicMasters.syllabusImport',
  room_report: 'hostel.report',
  // Timetable
  'period_master.index': 'ttLive.periods',
  'create-timetable.index': 'ttLive.editor',
  'classwise_timetable.index': 'ttLive.classView',
  'facultywise_timetable.index': 'ttLive.facultyView',
  'proxy_master.index': 'ttLive.proxy',
  'assign-extra-lecture.index': 'ttLive.extra',
  // Inventory
  'add_inventory_master_setup.index': 'invLive.setup',
  'add_inventory_item_category_master.index': 'invLive.categories',
  'add_inventory_item_sub_category_master.index': 'invLive.subCategories',
  'add_inventory_item.index': 'invLive.items',
  'add_inventory_item_tax_master.index': 'invLive.taxes',
  'add_inventory_vendor_master.index': 'invLive.vendors',
  'add_requisition.index': 'invLive.requisitions',
  'requisition_approved.index': 'invLive.approvals',
  'add_inventory_item_quotation.index': 'invLive.quotations',
  'add_inventory_generate_po.index': 'invLive.orders',
  'add_inventory_negotiate_po.index': 'invLive.negotiate',
  'show_inventory_item_receivable.index': 'invLive.receipts',
  'show_inventory_item_allocation.index': 'invLive.allocations',
  'show_inventory_item_return.index': 'invLive.returns',
  'add_inventory_item_defective.index': 'invLive.defectives',
  'add_item_direct_purchase.index': 'invLive.direct',
  'inventory_requisition_report.index': 'report.inventory-requisitions',
  'inventory_item_wise_report.index': 'report.inventory-item-wise',
  'inventory_overall_item_report.index': 'report.inventory-stock',
  'inventory_staff_wise_report.index': 'report.inventory-staff-wise',
  'inventory_delivery_status_report.index': 'report.inventory-delivery',
  // LMS
  'chapter_master.index': 'lmsLive.chapters',
  'topic_master.index': 'lmsLive.topics',
  'subtopic_master.index': 'lmsLive.subTopics',
  'content_master.index': 'lmsLive.content',
  'lms_dashboard.index': 'lmsLive.dashboard',
  'result_personalize_marks.index': 'lmsLive.personalizeMarks',
  'pal_content.misconceptions': 'lmsLive.misconceptions',
  'pal_content.pedagogy': 'lmsLive.pedagogyEngine',
  'lms_syllabus.index': 'lmsLive.syllabusPlan',
  'lms_planning_report.index': 'lmsLive.planningReport',
  'lms_monthly_plan.index': 'lmsLive.monthlyPlan',
  'course_master.index': 'lmsLive.courses',
  'syllabus.index': 'lmsLive.syllabus',
  'book_list.index': 'lmsLive.books',
  'question_paper.index': 'lmsLive.onlineExam',
  'question_master.index': 'lmsLive.questions',
  'student_homework.index': 'lmsLive.homework',
  'student_homework_submission.index': 'lmsLive.homeworkSubmission',
  'lmsAssignment.index': 'lmsLive.assignments',
  'lmsWorksheet.index': 'lmsLive.worksheet',
  'lmsProject.index': 'lmsLive.project',
  'lmsAssignment_submission.index': 'lmsLive.assignmentSubmission',
  'lmsAnnotate_assignment.index': 'lmsLive.assignmentReview',
  'lessonplanning.index': 'lmsLive.lessonPlanning',
  'lessonplanningReport.index': 'lmsLive.teacherDiary',
  'lms_curriculum.index': 'lmsLive.curriculumPlan',
  'lmsSocialCollabrotive.index': 'lmsLive.doubts',
  'lmsVirtualClassroom.index': 'lmsLive.virtualClassroom',
  'lmsPortfolio.index': 'lmsLive.portfolio',
  'lmsCounselling.index': 'lmsLive.counselling',
  'lmsLeaderboard.index': 'lmsLive.leaderboard',
  'lb_master.index': 'lmsLive.leaderboardRules',
  'lmsmapping.index': 'lmsLive.mapping',
  'bulk_chapter_upload.index': 'lmsLive.bulkUpload',
  'lmsStudent_report.index': 'lmsLive.reportStudent',
  'lmsExamwise_progress_report.index': 'lmsLive.reportExamwise',
  'question_wise_report': 'lmsLive.reportQuestionWise',
  'lmsActivityStream.index': 'lmsLive.activityStream',
  'lmsCommunication.index': 'lmsLive.notifications',
  // Exam
  'exam_master.index': 'examLive.types',
  'exam_creation.index': 'examLive.creation',
  'grade_master.index': 'examLive.gradeMaster',
  'std_grd_maping.index': 'examLive.gradeMapping',
  'marks_entry.index': 'examLive.marks',
  'result_report.index': 'examLive.resultReport',
  'result-marks-excel.index': 'examLive.marksDownload',
  'student-result.index': 'examLive.gradeCard',
  'upload_result.index': 'examLive.answerSheets',
  'print_barcode.index': 'examLive.barcodes',
  'student_certificate.index': 'examLive.certificates',
  'result_master.index': 'examLive.resultMaster',
  'result_remark_master.index': 'examLive.resultRemarks',
  'result_book_master.index': 'examLive.resultBook',
  'exam_form.index': 'examLive.examForm',
  'exam_seating.index': 'examLive.seating',
  'alumni.index': 'examLive.alumni',
  'add_user_profile.index': 'examLive.rights',
  'convocation_data.index': 'examLive.convocation',
  'working_day_master.index': 'examLive.workingDays',
  'student_attendance_master.index': 'examLive.studentAttendance',
  'result-template.index': 'examLive.resultTemplates',
  // OBE
  'lo_master.index': 'obeLive.programOutcomes',
  'lo_category.index': 'obeLive.courseOutcomes',
  'add_course_co.index': 'obeLive.courseDetails',
  'co_po_mapping.index': 'obeLive.mapping',
  'print_co_po.index': 'obeLive.attainment',
  'pbas_feedback_student.index': 'obeLive.feedbackAlumni',
  'pbas_feedback_hod.index': 'obeLive.feedbackHod',
  'pbas_feedback_principal.index': 'obeLive.feedbackPrincipal',
  'employer_feedback.index': 'obeLive.feedbackEmployer',
  'deposit_refund.index': 'depositLive.search',
  'deposit_refund_my_requests.index': 'depositLive.requests',
  'deposit_refund_accounts_head.index': 'depositLive.accountsHead',
  'deposit_refund_principal.index': 'depositLive.principal',
  'deposit_refund_payment.index': 'depositLive.payment',
  'deposit_refund_report_deposit_in_hand': 'depositLive.inHand',
  'deposit_refund_report_refunds_given': 'depositLive.refundsGiven',
  'deposit_refund_report_pending_approvals': 'depositLive.pending',
  'deposit_refund_report_unclaimed_deposits': 'depositLive.unclaimed',
  'deposit_refund_report_deductions_made': 'depositLive.deductions',
  // HRMS
  'leave-type.index': 'hrmsLive.leaveTypes',
  'holiday.index': 'hrmsLive.holidays',
  'leave-apply.index': 'hrmsLive.applyLeave',
  'my-leave': 'hrmsLive.myLeave',
  'hrms_job_title.index': 'hrmsLive.designations',
  'hrms_inout_time.index': 'hrmsLive.punch',
  'hrms_attendance.index': 'hrmsLive.attendance',
  'payroll_type.index': 'hrmsLive.payrollTypes',
  'employee_salary_structure.index': 'hrmsLive.salaryStructure',
  'employee_salary_structure.rollover': 'hrmsLive.rollover',
  'salary_structure_report.index': 'report.salary-structure',
  // Library
  'books.index': 'library.books',
  // People & Competency
  'competency_assessments.index': 'competency.assessments',
  'competency_my_assessment.index': 'competency.my-assessment',
  'competency_profiles.index': 'competency.profiles',
  'competency_audit.index': 'competency.audit',
  'competency_dashboard.index': 'competency.dashboard',
  'talent_recruitment.index': 'talent.recruitment',
  'talent_mobility.index': 'talent.mobility',
  'talent_offboarding.index': 'talent.offboarding',
  'talent_dashboard.index': 'talent.dashboard',
  'talent_administration.index': 'talent.administration',
  'expense_dashboard.index': 'expense.dashboard',
  'expense_mine.index': 'expense.mine',
  'expense_approvals.index': 'expense.approvals',
  'expense_categories.index': 'expense.categories',
  'expense_advances.index': 'expense.advances',
  'expense_advance_summary.index': 'expense.advance-summary',
  'expense_unpaid.index': 'expense.unpaid',
  'work_dashboard.index': 'work.dashboard',
  'work_my_tasks.index': 'work.my-tasks',
  'work_projects.index': 'work.projects',
  'work_dependencies.index': 'work.dependencies',
  'work_calendar.index': 'work.calendar',
  'work_reports.index': 'work.reports',
  'work_statuses.index': 'work.statuses',
  'work_priorities.index': 'work.priorities',
  'work_audit.index': 'work.audit',
  'org_profile.index': 'records.companies',
  'org_departments.index': 'records.departments',
  'org_centers.index': 'records.centers',
  'org_disciplinary.index': 'records.disciplinary',
  'sup_organizations.index': 'records.organizations',
  'sup_contacts.index': 'records.contacts',
  'sup_products.index': 'records.products',
  'sup_tickets.index': 'records.tickets',
  'sup_faq.index': 'records.faqs',
  'sup_contracts.index': 'records.contracts',
  'sup_assets.index': 'records.assets',
  'sup_email_templates.index': 'records.email-templates',
  'sup_reports.index': 'records.support-reports',
  'sal_command.index': 'sales.command',
  'sal_reports.index': 'sales.reports',
  'sal_quotes.index': 'sales.quotes',
  'sal_orders.index': 'sales.orders',
  'sal_invoices.index': 'sales.invoices',
  'sal_leads.index': 'sales.leads',
  'sal_campaigns.index': 'sales.campaigns',
  'sal_opportunities.index': 'sales.opportunities',
  'sal_signals.index': 'sales.signals',
  'sal_playbooks.index': 'sales.playbooks',
  'org_documents.index': 'tools.department-documents',
  'org_health.index': 'tools.health',
  'org_relationships.index': 'tools.relationships',
  'org_brain.index': 'tools.brain',
  'sal_ingestion.index': 'tools.ingestion',
  'sal_portfolio.index': 'tools.portfolio',
  'sal_kit.index': 'tools.sales-kit',
  'sal_outreach.index': 'tools.outreach',
  'sal_agent_runs.index': 'tools.agent-runs',
  'sup_sms.index': 'tools.sms',
  'sal_services.index': 'tools.services',
  'sal_social_posts.index': 'tools.social-posts',
  'sup_customer_products.index': 'tools.customer-products',
  'work_integrations.index': 'tools.integrations',
  'elms_simulations.index': 'tools.simulations',
  'hr_monthly_attendance.index': 'hr.monthly-attendance',
  'hr_office_hours.index': 'hr.office-hours',
  'hr_leave_dashboard.index': 'hr.leave-dashboard',
  'hr_leave_reports.index': 'hr.leave-reports',
  'hr_leave_encashment.index': 'hr.leave-encashment',
  'hr_payroll_deduction.index': 'hr.payroll-deduction',
  'hr_salary_certificate.index': 'hr.salary-certificate',
  'hr_monthly_payroll.index': 'hr.monthly-payroll',
  'hr_employee_ledger.index': 'hr.employee-ledger',
  'hr_my.index': 'hr.my',
  'hr_travel_visit.index': 'hr.travel-visit',
  'elms_overview.index': 'staff-lms.overview',
  'elms_my_learning.index': 'staff-lms.my-learning',
  'elms_catalog.index': 'staff-lms.catalog',
  'elms_sessions.index': 'staff-lms.sessions',
  'elms_records.index': 'staff-lms.records',
  'elms_team.index': 'staff-lms.team',
  'elms_assignments.index': 'staff-lms.assignments',
  'elms_builder.index': 'staff-lms.builder',
  'elms_admin.index': 'staff-lms.admin',
  'talent_compensation.index': 'talent.compensation',
  'talent_performance.index': 'talent.performance',
  'talent_my_performance.index': 'talent.my-performance',
  'talent_onboarding.index': 'talent.onboarding',
  'talent_my_interviews.index': 'talent.my-interviews',
  'competency_gaps.index': 'competency.gaps',
  'competency_progress.index': 'competency.progress',
  'competency_certifications.index': 'competency.certifications',
  'competency_my_certifications.index': 'competency.my-certifications',
  'competency_development.index': 'competency.development',
  'competency_my_capability.index': 'competency.my-capability',
  'competency_roles_tasks.index': 'competency.roles',
  'competency_library.index': 'competency.library',
  'competency_framework.index': 'competency.frameworks',
  'competency_explorer.index': 'competency.explorer',
  // Hostel
  'add_hostel_type_master.index': 'hostel.types',
  'add_hostel_master.index': 'hostel.hostels',
  'add_hostel_building_master.index': 'hostel.buildings',
  'add_hostel_floor_master.index': 'hostel.floors',
  'add_hostel_room_master.index': 'hostel.rooms',
  'add_hostel_visitor_master.index': 'hostel.visitors',
  'show_hostel_visitor_report.index': 'hostel.visitorReport',
  'hostel_room_allocation.index': 'hostel.allocation',
  'hostel_report.index': 'hostel.report',
  // Wave 1: Student Reports
  'student_report.index': 'academics.students.reportRegister',
  'student_strength_report.index': 'academics.students.reportStrength',
  'inactive_student_report.index': 'academics.students.reportInactive',
  'student_certificate_report.index': 'academics.students.reportCertificates',
  'student_health_report': 'academics.students.reportHealth',
  'student_request_report.index': 'academics.students.reportRequests',
  'student_homework_report_index': 'academics.students.reportHomework',
  'dicipline_report.index': 'academics.students.reportDiscipline',
  // Wave 2: Student Attendance & Reports
  'students_attendance.index': 'academics.attendance.mark',
  'monthwise_student_attendance_report': 'academics.attendance.register',
  'daywise_student_attendance_report': 'academics.attendance.register',
  'yearly_student_attendance': 'academics.attendance.yearly',
  'semwise_report.index': 'academics.attendance.semwise',
  'semwise_report_v1.index': 'academics.attendance.overall',
  'month_to_month_report.index': 'academics.attendance.monthToMonth',
  'subject_detail_attendance_report.index': 'academics.attendance.register',
  'hrms_attendance_report.index': 'hrms.attendance.report',
  'hrms_attendance_report.early_going_report': 'hrms.attendance.earlyGoing',
  // Wave 2: Admission Management
  'admission.dashboard.index': 'admission.dashboard',
  'admission.review.index': 'admission.review',
  'admission.documents.index': 'admission.documents',
  'admission.merit.index': 'admission.merit',
  'admission.offers.index': 'admission.offers',
  'admission.fees.index': 'admission.fees',
  'admission.confirm.index': 'admission.confirm',
  'admission.admitted.index': 'admission.admitted',
  'admission.reports.index': 'admission.reports',
  'admission.settings.index': 'admission.settings',
  // Wave 2: Fees Management & Reports
  'fees_collect.index': 'finance.fees.liveCollect',
  'online_fees.index': 'finance.fees.masterPaymentGateway',
  'fees_cancel.index': 'finance.fees.liveCancel',
  'cheque_reconciliation.index': 'finance.fees.liveChequeReconciliation',
  'fees_refund.index': 'finance.fees.liveRefund',
  'other_fees_collect.index': 'finance.fees.liveOtherCollect',
  'other_fees_cancel.index': 'finance.fees.liveOtherCancel',
  'fees_waiver.index': 'finance.fees.liveWaiver',
  'scholarship_data.index': 'finance.fees.liveScholarship',
  'fees_collection_report.index': 'finance.fees.liveReportCollection',
  'fees_status_report.index': 'finance.fees.liveReportStatus',
  'fees_overall_report.index': 'finance.fees.liveReportStatus',
  'fees_defaulter_report.index': 'finance.fees.liveReportDefaulter',
  'fees_cancel_report_index': 'finance.fees.liveReportCancel',
  'fees_refund_report_fees': 'finance.fees.liveReportRefund',
  'fees_waiver_report.index': 'finance.fees.liveReportWaiver',
  'other_fees_report.index': 'finance.fees.liveReportOther',
  'otherNew_fees_report.index': 'finance.fees.liveReportOther',
  'fees_structure_report_index': 'finance.fees.liveReportStatus',
  'fees_monthly_report.index': 'finance.fees.liveReportCollection',
  'institute_wise_fees_paid_report_index': 'finance.fees.liveReportCollection',
  'fees_fine_discount_report_index': 'finance.fees.liveReportCollection',
  'fees_type_wise_report.index': 'finance.fees.liveReportCollection',
  'otherNew_cancel_fees_report.index': 'finance.fees.liveReportCancel',
  'student_breakoff_report.index': 'finance.fees.liveReportBreakoff',
  'cheque_cash.index': 'finance.fees.liveReportChequeCash',
  'cheque_reconciliation_report.index': 'finance.fees.liveReportChequeCash',
  'tally_export_fees_report.index': 'finance.fees.liveReportCollection',
  'fees_overall_headwise_report.index': 'finance.fees.liveReportHeadwise',
  'fees_headwise_pending_report.index': 'finance.fees.liveReportHeadwise',
  'fees_payout_report.index': 'finance.fees.liveReportCollection',
  // Fees Masters
  'fees_config_master.index': 'finance.fees.masterConfig',
  'fees_late_master.index': 'finance.fees.masterLate',
  'fees_receipt_book_master.index': 'finance.fees.masterReceiptBook',
  'fees_title.index': 'finance.fees.masterTitle',
  'other_fees_title.index': 'finance.fees.masterOtherTitle',
  'fees_breackoff.index': 'finance.fees.masterBreakoff',
  'update_fees_breackoff.index': 'finance.fees.masterUpdateBreakoff',
  'map_year.index': 'finance.fees.masterMapYear',
  'fees_month_header.index': 'finance.fees.masterMonthHeader',
  'other_fee_map.index': 'finance.fees.masterOtherFeeMap',
  'bank_master.index': 'finance.fees.masterBank',
  'fees_circular_master.index': 'finance.fees.masterCircular',
  // Internship Management (INS-068 .. INS-077)
  'internship.policy.index': 'internships.policy',
  'internship.dashboard.index': 'internships.dashboard',
  'internship.opportunities.index': 'internships.opportunities',
  'internship.applications.index': 'internships.applications',
  'internship.records.index': 'internships.records',
  'internship.logbook.index': 'internships.logbook',
  'internship.evaluation.index': 'internships.evaluation',
  'internship.viva.index': 'internships.viva',
  'internship.completion.index': 'internships.completion',
  'internship.student.index': 'internships.student',
};

// Legacy menu icons are font classes ("mdi mdi-bus fa-fw", "teacher"). Map by keyword to the icon names we ship.
const ICON_RULES: [RegExp, string][] = [
  [/career counsel/i, 'Target'],
  [/currency-inr|fees|rupee/i, 'IndianRupee'], [/school|institute/i, 'School'], [/student/i, 'GraduationCap'], [/teacher|lecturer|user/i, 'Users'],
  [/bus|transport/i, 'Bus'], [/hotel|hostel/i, 'BedDouble'], [/calendar/i, 'CalendarDays'], [/report|file-chart|chart/i, 'BarChart3'],
  [/content-paste|exam/i, 'ClipboardCheck'], [/inventory|pie/i, 'Boxes'], [/library|book/i, 'Library'], [/hrms|hr\b/i, 'Briefcase'],
  [/lms/i, 'MonitorPlay'], [/ptm/i, 'MessageSquare'], [/api|setting|vector|database|field/i, 'Settings2'], [/inward|outward/i, 'Inbox'],
];
// Only modules (level 1) get an icon, so the submenu row stays even.
const iconName = (m: ApiMenu) => (m.level === 1 ? ICON_RULES.find(([re]) => re.test(`${m.icon ?? ''} ${m.name}`))?.[1] ?? 'Layers' : undefined);

function build(menus: ApiMenu[]): MenuItem[] {
  const kids = new Map<number | null, ApiMenu[]>();
  menus.forEach((m) => kids.set(m.parent_id, [...(kids.get(m.parent_id) ?? []), m]));
  const sorted = (pid: number | null) => (kids.get(pid) ?? []).slice().sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
  const firstPage = (m: ApiMenu): string | undefined => {
    if (m.link) return `/m/${m.id}`;
    for (const c of sorted(m.id)) { const h = firstPage(c); if (h) return h; }
    return undefined;
  };
  const out: MenuItem[] = [];
  const walk = (pid: number | null) => sorted(pid).forEach((m, i) => {
    const href = firstPage(m);
    if (!href) return;
    out.push({ id: String(m.id), parentId: pid === null ? null : String(pid), level: m.level, label: m.name, icon: iconName(m), href, order: i, legacy: m.link ?? undefined, opId: m.link ? liveScreens[m.link] : undefined, reportLabels: m.report_labels });
    walk(m.id);
  });
  walk(null);
  return out;
}

/**
 * Same rule as the old ERP (MenuMiddleware / MasterSetupMenuMiddleware): MASTER-type menus never show in the main
 * modules rows (Dashboard + modules -> submenus -> operations). They live in the separate Masters menu.
 * main: everything that is not MASTER, and nothing under a MASTER parent.
 * masters: each MASTER module with everything under it, plus any MASTER submenu / operation found inside a normal
 *   module (kept under its parent so the page is still reachable).
 */
export function splitMenus(menus: ApiMenu[]): { main: MenuItem[]; masters: MenuItem[]; all: MenuItem[] } {
  const isMaster = (m: ApiMenu) => (m.menu_type ?? '').toUpperCase() === 'MASTER';
  const byId = new Map(menus.map((m) => [m.id, m]));
  const up = (m: ApiMenu) => { const chain: ApiMenu[] = []; for (let c: ApiMenu | undefined = m; c; c = c.parent_id ? byId.get(c.parent_id) : undefined) chain.push(c); return chain; };
  const keepMain = new Set<number>(); const keepMaster = new Set<number>();
  menus.forEach((m) => {
    const chain = up(m);
    if (!chain.some(isMaster)) keepMain.add(m.id);
    else chain.forEach((c) => keepMaster.add(c.id)); // the item and its ancestors
  });
  const main = build(menus.filter((m) => keepMain.has(m.id)));
  const masters = build(menus.filter((m) => keepMaster.has(m.id)));
  const mainIds = new Set(main.map((i) => i.id));
  const all = [...main, ...masters.filter((i) => !mainIds.has(i.id)).map((i) => ({ ...i, masterOnly: true }))];
  return { main, masters, all };
}

/** Icon for a right-hand menu group (old ERP: side-<icon>.png), by keyword. */
export function rightGroupIcon(g: { name: string; icon?: string | null }): string {
  const t = `${g.icon ?? ''} ${g.name}`;
  const rules: [RegExp, string][] = [[/fee/i, 'IndianRupee'], [/api/i, 'Settings2'], [/student/i, 'GraduationCap'], [/academic|config/i, 'Award'], [/data|migrat/i, 'Wrench'], [/hostel/i, 'BedDouble'], [/transport/i, 'Bus'], [/exam/i, 'ClipboardCheck'], [/inventor/i, 'Boxes'], [/payroll|leave|attend/i, 'Briefcase'], [/lms|learn/i, 'MonitorPlay']];
  return rules.find(([re]) => re.test(t))?.[1] ?? 'Building2';
}

export function toMenuItems(menus: ApiMenu[]): MenuItem[] { return splitMenus(menus).all; }

export function resolveLiveNav(items: MenuItem[], pathname: string): ResolvedNav {
  const byOrder = (a: MenuItem, b: MenuItem) => a.order - b.order;
  const id = pathname.match(/^\/m\/(\d+)/)?.[1];
  const trail: MenuItem[] = [];
  for (let cur = items.find((i) => i.id === id); cur; cur = cur.parentId ? items.find((i) => i.id === cur!.parentId) : undefined) trail.unshift(cur);
  const [active1, active2, active3] = trail;
  const l1 = items.filter((i) => i.level === 1).sort(byOrder);
  const l2 = active1 ? items.filter((i) => i.parentId === active1.id).sort(byOrder) : [];
  const l3 = active2 ? items.filter((i) => i.parentId === active2.id).sort(byOrder) : [];
  return { l1, l2, l3, active1, active2, active3, trail };
}
