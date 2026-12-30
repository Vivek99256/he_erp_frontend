import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { backendFetch, backendLive, SESSION_COOKIE, TOKEN_COOKIE } from '@/lib/backend';
import { crud, type AllowedRoute } from '@/lib/screen-modules/allowed';
import * as pbasModule from '@/lib/screen-modules/pbas';
import * as commModule from '@/lib/screen-modules/comm';
import * as adminModule from '@/lib/screen-modules/admin';
import * as peopleModule from '@/lib/screen-modules/people';
import * as setupModule from '@/lib/screen-modules/setup';
import * as placementModule from '@/lib/screen-modules/placement';
import * as deskModule from '@/lib/screen-modules/desk';
import * as formBuilderModule from '@/lib/screen-modules/formbuilder';
import { forwardDocument, isDocumentPath } from '@/lib/documents-proxy';

/**
 * Proxy to Laravel /api/v1 for the browser. Only allow-listed endpoints pass, and only for the HTTP method(s)
 * Laravel actually registers for that path; the bearer token is added here from the httpOnly cookie. Laravel
 * still authorises and scopes every request itself.
 */
export const dynamic = 'force-dynamic';
const ALLOWED: AllowedRoute[] = [
  { pattern: /^dashboard\/(summary|boxes)$/, methods: ['GET'] },
  { pattern: /^group\/overview$/, methods: ['GET'] },
  { pattern: /^lookups\/(labels|academics)$/, methods: ['GET'] },
  { pattern: /^manage-institute$/, methods: ['GET'] },
  { pattern: /^manage-institute\/\d+$/, methods: ['PUT'] },

  // Students
  { pattern: /^students$/, methods: ['GET', 'POST'] },
  { pattern: /^students\/\d+$/, methods: ['GET', 'PUT'] },
  ...crud('students\\/quotas'),
  ...crud('students\\/houses'),
  { pattern: /^students\/(bulk-update|transfer|bulk-batch)$/, methods: ['POST'] },
  { pattern: /^students\/promotion$/, methods: ['GET'] },
  { pattern: /^students\/optional-subjects$/, methods: ['GET', 'POST'] },
  { pattern: /^students\/infirmary$/, methods: ['GET', 'POST'] },
  { pattern: /^students\/infirmary\/students$/, methods: ['GET'] },
  { pattern: /^students\/infirmary\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^students\/health$/, methods: ['GET', 'POST'] },
  { pattern: /^students\/health\/students$/, methods: ['GET'] },
  { pattern: /^students\/health\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^students\/health\/\d+\/file$/, methods: ['GET'] },
  { pattern: /^students\/reports\/(register|strength|inactive|certificates|health|requests|homework|discipline)$/, methods: ['GET'] },

  // Attendance
  { pattern: /^attendance\/save$/, methods: ['POST'] },
  { pattern: /^attendance\/(lectures|batches|roster|register|yearly|semwise|month-to-month|overall|hrms-report|early-going)$/, methods: ['GET'] },

  // Admission
  { pattern: /^admission\/dashboard$/, methods: ['GET'] },
  { pattern: /^admission\/applications$/, methods: ['GET'] },
  { pattern: /^admission\/applications\/\d+$/, methods: ['GET'] },
  { pattern: /^admission\/applications\/\d+\/action$/, methods: ['POST'] },
  { pattern: /^admission\/documents$/, methods: ['GET'] },
  { pattern: /^admission\/documents\/\d+\/(verify|reject)$/, methods: ['POST'] },
  { pattern: /^admission\/(offers|fees|reports)$/, methods: ['GET'] },
  { pattern: /^admission\/settings$/, methods: ['GET', 'POST'] },

  // Library
  { pattern: /^library\/lookups$/, methods: ['GET'] },
  ...crud('library\\/books'),
  { pattern: /^library\/books\/\d+\/items$/, methods: ['GET', 'POST'] },
  { pattern: /^library\/items\/\d+$/, methods: ['DELETE'] },
  { pattern: /^library\/(members|loans)$/, methods: ['GET'] },
  { pattern: /^library\/(issue|return)$/, methods: ['POST'] },
  { pattern: /^library\/circulation\/\d+\/renew$/, methods: ['POST'] },
  { pattern: /^library\/reports\/(catalogue|circulation)$/, methods: ['GET'] },

  // Hostel
  { pattern: /^hostel\/lookups$/, methods: ['GET'] },
  ...crud('hostel\\/masters\\/(types|hostels|buildings|floors|rooms)'),
  ...crud('hostel\\/visitors'),
  { pattern: /^hostel\/allocation$/, methods: ['GET', 'POST'] },
  { pattern: /^hostel\/allocation\/\d+$/, methods: ['DELETE'] },
  { pattern: /^hostel\/reports\/(allocation|rooms)$/, methods: ['GET'] },

  // Transport
  { pattern: /^transport\/lookups$/, methods: ['GET'] },
  ...crud('transport\\/masters\\/(shifts|staff|vehicles|routes|stops|rates)'),
  { pattern: /^transport\/links\/(buses|stops)$/, methods: ['GET', 'POST'] },
  { pattern: /^transport\/links\/buses\/\d+$/, methods: ['DELETE'] },
  { pattern: /^transport\/links\/stops\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^transport\/mapping$/, methods: ['GET', 'POST'] },
  { pattern: /^transport\/mapping\/\d+$/, methods: ['DELETE'] },
  { pattern: /^transport\/reports\/(van-wise|van-summary)$/, methods: ['GET'] },

  // Reports (read-only)
  { pattern: /^reports\/[a-z-]+(\/meta)?$/, methods: ['GET'] },

  // Academic masters
  { pattern: /^academic-masters\/lookups$/, methods: ['GET'] },
  { pattern: /^academic-masters\/division-map$/, methods: ['GET'] },
  { pattern: /^academic-masters\/division-map\/\d+$/, methods: ['PUT'] },
  ...crud('academic-masters\\/subjects'),
  // Syllabus import (the multipart upload goes through lib/documents-proxy)
  { pattern: /^academic-masters\/syllabus-imports(\/options)?$/, methods: ['GET'] },
  { pattern: /^academic-masters\/syllabus-imports\/url$/, methods: ['POST'] },
  { pattern: /^academic-masters\/syllabus-imports\/\d+$/, methods: ['GET', 'PUT'] },
  { pattern: /^academic-masters\/syllabus-imports\/\d+\/rows\/\d+$/, methods: ['PUT'] },
  { pattern: /^academic-masters\/syllabus-imports\/\d+\/(commit|retry|curricula)$/, methods: ['POST'] },
  { pattern: /^academic-masters\/subject-map$/, methods: ['GET', 'POST'] },
  { pattern: /^academic-masters\/subject-map\/subjects$/, methods: ['GET'] },
  { pattern: /^academic-masters\/subject-map\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^academic-masters\/batches$/, methods: ['GET'] },
  { pattern: /^academic-masters\/batches\/\d+\/\d+$/, methods: ['PUT'] },
  ...crud('academic-masters\\/class-teachers'),
  ...crud('academic-masters\\/division-planner'),

  // Front office
  { pattern: /^office\/lookups$/, methods: ['GET'] },
  { pattern: /^office\/(places|file-locations|petty-titles)$/, methods: ['GET', 'POST'] },
  { pattern: /^office\/(places|file-locations|petty-titles)\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^office\/(inward|outward)$/, methods: ['GET', 'POST'] },
  { pattern: /^office\/(inward|outward)\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^office\/(inward|outward)\/\d+\/file$/, methods: ['GET'] },
  { pattern: /^office\/petty-cash$/, methods: ['GET', 'POST'] },
  { pattern: /^office\/petty-cash\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^office\/petty-cash\/\d+\/file$/, methods: ['GET'] },
  { pattern: /^office\/visitors$/, methods: ['GET', 'POST'] },
  { pattern: /^office\/visitors\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^office\/visitors\/\d+\/photo$/, methods: ['GET'] },
  { pattern: /^office\/visitors\/\d+\/check-out$/, methods: ['POST'] },
  { pattern: /^office\/front-desk$/, methods: ['GET', 'POST'] },
  { pattern: /^office\/front-desk\/students$/, methods: ['GET'] },
  { pattern: /^office\/front-desk\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^office\/front-desk\/\d+\/photo$/, methods: ['GET'] },

  // HRMS
  { pattern: /^hrms\/lookups$/, methods: ['GET'] },
  ...crud('hrms\\/leave-types'),
  { pattern: /^hrms\/holidays$/, methods: ['GET', 'POST'] },
  { pattern: /^hrms\/holidays\/[\d,]+$/, methods: ['DELETE'] },
  { pattern: /^hrms\/leaves$/, methods: ['GET', 'POST'] },
  { pattern: /^hrms\/leaves\/mine$/, methods: ['GET'] },
  { pattern: /^hrms\/leaves\/\d+\/decision$/, methods: ['PUT'] },
  { pattern: /^hrms\/leaves\/\d+\/cancel$/, methods: ['POST'] },
  ...crud('hrms\\/job-titles'),
  { pattern: /^hrms\/punch$/, methods: ['GET'] },
  { pattern: /^hrms\/punch\/(in|out)$/, methods: ['POST'] },
  ...crud('hrms\\/attendance'),

  // Timetable
  { pattern: /^timetable\/lookups$/, methods: ['GET'] },
  ...crud('timetable\\/periods'),
  { pattern: /^timetable\/class$/, methods: ['GET'] },
  { pattern: /^timetable\/class\/cell$/, methods: ['PUT'] },
  { pattern: /^timetable\/faculty$/, methods: ['GET'] },
  { pattern: /^timetable\/proxies$/, methods: ['GET', 'POST'] },
  { pattern: /^timetable\/proxies\/plan$/, methods: ['GET'] },
  { pattern: /^timetable\/proxies\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^timetable\/extra-lectures$/, methods: ['GET', 'POST'] },
  { pattern: /^timetable\/extra-lectures\/\d+$/, methods: ['DELETE'] },

  // Certificates
  { pattern: /^certificates\/lookups$/, methods: ['GET'] },
  { pattern: /^certificates\/students$/, methods: ['GET'] },
  { pattern: /^certificates\/(preview|issue)$/, methods: ['POST'] },

  // Outcome based education
  { pattern: /^obe\/(lookups|chapters)$/, methods: ['GET'] },
  ...crud('obe\\/program-outcomes'),
  ...crud('obe\\/course-outcomes'),
  ...crud('obe\\/course-details'),
  { pattern: /^obe\/co-po$/, methods: ['GET', 'PUT'] },
  { pattern: /^obe\/attainment$/, methods: ['GET'] },
  { pattern: /^obe\/attainment\/weights$/, methods: ['PUT'] },
  { pattern: /^obe\/feedback\/outcomes$/, methods: ['GET'] },
  { pattern: /^obe\/feedback\/(alumni|hod|principal|employer)$/, methods: ['GET', 'POST'] },
  { pattern: /^obe\/feedback\/(alumni|hod|principal|employer)\/\d+$/, methods: ['PUT', 'DELETE'] },

  // Alumni
  { pattern: /^alumni$/, methods: ['GET', 'POST'] },
  { pattern: /^alumni\/(lookups|import-candidates)$/, methods: ['GET'] },
  { pattern: /^alumni\/import$/, methods: ['POST'] },
  { pattern: /^alumni\/\d+$/, methods: ['PUT', 'DELETE'] },

  // Rights
  { pattern: /^rights\/profiles$/, methods: ['GET'] },
  { pattern: /^rights\/profiles\/\d+$/, methods: ['GET', 'PUT'] },
  { pattern: /^rights\/users$/, methods: ['GET'] },
  { pattern: /^rights\/users\/\d+$/, methods: ['GET', 'PUT', 'DELETE'] },

  // Account and account tools
  { pattern: /^account\/password$/, methods: ['POST'] },
  { pattern: /^account\/profile$/, methods: ['GET', 'PUT'] },
  { pattern: /^account-tools\/language$/, methods: ['GET', 'PUT', 'DELETE'] },
  { pattern: /^account-tools\/dashboard$/, methods: ['GET', 'PUT'] },
  { pattern: /^account-tools\/(erp-status|implementation|onboarding)$/, methods: ['GET'] },
  { pattern: /^account-tools\/mobile-menu$/, methods: ['GET'] },
  { pattern: /^account-tools\/mobile-menu\/tiles\/\d+$/, methods: ['PUT'] },
  { pattern: /^account-tools\/mobile-menu\/groups$/, methods: ['PUT'] },
  { pattern: /^account-tools\/custom-module\/options$/, methods: ['GET'] },
  { pattern: /^account-tools\/custom-module\/tables$/, methods: ['GET', 'POST'] },
  { pattern: /^account-tools\/custom-module\/tables\/\d+$/, methods: ['GET', 'PUT', 'DELETE'] },
  { pattern: /^account-tools\/custom-module\/tables\/\d+\/columns$/, methods: ['POST'] },
  { pattern: /^account-tools\/custom-module\/tables\/\d+\/columns\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^account-tools\/custom-module\/tables\/\d+\/plan$/, methods: ['GET'] },
  { pattern: /^account-tools\/custom-module\/tables\/\d+\/apply$/, methods: ['POST'] },

  // Custom module run-time pages
  { pattern: /^custom-modules\/resolve$/, methods: ['GET'] },
  { pattern: /^custom-modules\/\d+$/, methods: ['GET'] },
  { pattern: /^custom-modules\/\d+\/records$/, methods: ['GET', 'POST'] },
  { pattern: /^custom-modules\/\d+\/records\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^custom-modules\/\d+\/records\/\d+\/file\/[A-Za-z_][A-Za-z0-9_]*$/, methods: ['GET'] },
  { pattern: /^custom-modules\/\d+\/(students|employees)$/, methods: ['GET'] },

  // Convocation
  { pattern: /^convocation\/lookups$/, methods: ['GET'] },
  ...crud('convocation\\/events'),
  { pattern: /^convocation\/registrations$/, methods: ['GET', 'POST'] },
  { pattern: /^convocation\/registrations\/(decide|dispatch)$/, methods: ['POST'] },
  { pattern: /^convocation\/registrations\/\d+$/, methods: ['DELETE'] },

  // Exam: forms, seating, setup, core
  { pattern: /^exam\/forms$/, methods: ['GET', 'POST'] },
  { pattern: /^exam\/forms\/lookups$/, methods: ['GET'] },
  { pattern: /^exam\/forms\/(bulk|decide)$/, methods: ['POST'] },
  { pattern: /^exam\/forms\/\d+$/, methods: ['DELETE'] },
  { pattern: /^exam\/seating\/lookups$/, methods: ['GET'] },
  { pattern: /^exam\/seating\/rooms$/, methods: ['GET', 'POST'] },
  { pattern: /^exam\/seating\/rooms\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^exam\/seating\/plan$/, methods: ['GET', 'DELETE'] },
  { pattern: /^exam\/seating\/(generate|move)$/, methods: ['POST'] },
  { pattern: /^exam\/setup\/lookups$/, methods: ['GET'] },
  { pattern: /^exam\/setup\/result-settings$/, methods: ['GET', 'POST'] },
  { pattern: /^exam\/setup\/result-settings\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^exam\/setup\/result-settings\/\d+\/image\/(teacher|principal|director)$/, methods: ['GET'] },
  ...['remarks', 'result-books', 'working-days', 'result-templates'].map((p) => ({ pattern: new RegExp(`^exam\\/setup\\/${p}$`), methods: ['GET', 'POST'] })),
  { pattern: /^exam\/setup\/(remarks|result-books|working-days|result-templates)\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^exam\/setup\/result-books\/\d+\/image\/(left|right)$/, methods: ['GET'] },
  { pattern: /^exam\/setup\/student-attendance$/, methods: ['GET', 'POST'] },
  { pattern: /^exam\/setup\/result-templates\/tags$/, methods: ['GET'] },
  { pattern: /^exam\/(lookups|subjects|outcomes)$/, methods: ['GET'] },
  ...crud('exam\\/masters'),
  ...crud('exam\\/exams'),
  { pattern: /^exam\/grades$/, methods: ['GET', 'POST'] },
  { pattern: /^exam\/grades\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^exam\/grades\/\d+\/items$/, methods: ['POST'] },
  { pattern: /^exam\/grade-items\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^exam\/grade-mapping$/, methods: ['GET', 'POST'] },
  { pattern: /^exam\/grade-mapping\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^exam\/marks$/, methods: ['POST'] },
  { pattern: /^exam\/marks\/sheet$/, methods: ['GET'] },
  { pattern: /^exam\/marks\/approve$/, methods: ['PUT'] },
  { pattern: /^exam\/answer-sheets$/, methods: ['GET', 'POST'] },
  { pattern: /^exam\/answer-sheets\/\d+$/, methods: ['DELETE'] },
  { pattern: /^exam\/answer-sheets\/\d+\/file$/, methods: ['GET'] },
  { pattern: /^exam\/barcodes$/, methods: ['GET'] },
  { pattern: /^exam\/reports\/(lookups|merit|classwise|subject-progress|marks-sheet|students)$/, methods: ['GET'] },
  { pattern: /^exam\/reports\/grade-card\/\d+$/, methods: ['GET'] },

  // Inventory
  { pattern: /^inventory\/lookups$/, methods: ['GET'] },
  ...crud('inventory\\/setup'),
  ...crud('inventory\\/categories'),
  ...crud('inventory\\/sub-categories'),
  ...crud('inventory\\/items'),
  ...crud('inventory\\/taxes'),
  ...crud('inventory\\/vendors'),
  ...crud('inventory\\/requisitions'),
  { pattern: /^inventory\/approvals$/, methods: ['GET', 'PUT'] },
  { pattern: /^inventory\/allocations$/, methods: ['GET', 'POST'] },
  { pattern: /^inventory\/allocations\/\d+$/, methods: ['DELETE'] },
  { pattern: /^inventory\/returns$/, methods: ['GET', 'POST'] },
  { pattern: /^inventory\/returns\/\d+$/, methods: ['GET'] },
  { pattern: /^inventory\/returns\/entry\/\d+$/, methods: ['DELETE'] },
  { pattern: /^inventory\/quotations$/, methods: ['GET', 'POST'] },
  { pattern: /^inventory\/quotations\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^inventory\/quotations\/\d+\/approval$/, methods: ['PUT'] },
  { pattern: /^inventory\/purchase-orders$/, methods: ['GET', 'POST', 'PUT', 'DELETE'] },
  { pattern: /^inventory\/purchase-orders\/detail$/, methods: ['GET'] },
  { pattern: /^inventory\/purchase-orders\/approval$/, methods: ['PUT'] },
  { pattern: /^inventory\/receipts$/, methods: ['GET', 'POST'] },
  { pattern: /^inventory\/receipts\/lines$/, methods: ['GET'] },
  { pattern: /^inventory\/receipts\/\d+$/, methods: ['DELETE'] },
  ...crud('inventory\\/direct-purchases'),
  ...crud('inventory\\/defectives'),

  // LMS: curriculum (courses, chapters, topics, content), course view and lesson docs
  { pattern: /^lms\/lookups$/, methods: ['GET'] },
  { pattern: /^lms\/courses$/, methods: ['GET'] },
  { pattern: /^lms\/courses\/outline$/, methods: ['GET'] },
  { pattern: /^lms\/course-curriculum$/, methods: ['GET'] },
  { pattern: /^lms\/coherence$/, methods: ['GET'] },
  { pattern: /^lms\/coherence\/links$/, methods: ['POST'] },
  { pattern: /^lms\/coherence\/links\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^lms\/lesson-docs$/, methods: ['GET'] },
  { pattern: /^lms\/lesson-docs\/\d+$/, methods: ['GET', 'PUT', 'DELETE'] },
  ...crud('lms\\/chapters'),
  ...crud('lms\\/topics'),
  ...crud('lms\\/contents'),
  ...crud('lms\\/syllabus'),
  ...crud('lms\\/book-list'),

  // LMS: assessments
  { pattern: /^lms\/assessment\/(lookups|students)$/, methods: ['GET'] },
  { pattern: /^lms\/questions$/, methods: ['GET', 'POST'] },
  { pattern: /^lms\/questions\/\d+$/, methods: ['GET', 'PUT', 'DELETE'] },
  { pattern: /^lms\/question-papers$/, methods: ['GET', 'POST'] },
  { pattern: /^lms\/question-papers\/\d+$/, methods: ['GET', 'PUT', 'DELETE'] },
  { pattern: /^lms\/question-papers\/\d+\/results$/, methods: ['GET'] },
  { pattern: /^lms\/homework$/, methods: ['GET', 'POST', 'DELETE'] },
  { pattern: /^lms\/homework\/submit$/, methods: ['PUT'] },
  { pattern: /^lms\/homework\/\d+\/file$/, methods: ['GET'] },
  { pattern: /^lms\/assignments$/, methods: ['GET', 'POST', 'DELETE'] },
  { pattern: /^lms\/assignments\/\d+\/review$/, methods: ['PUT'] },
  { pattern: /^lms\/assignments\/\d+\/file$/, methods: ['GET'] },
  { pattern: /^lms\/(worksheet|project)-papers$/, methods: ['GET', 'POST'] },
  { pattern: /^lms\/(worksheet|project)-papers\/\d+$/, methods: ['GET', 'PUT', 'DELETE'] },
  { pattern: /^lms\/(worksheets|projects)$/, methods: ['GET', 'POST', 'DELETE'] },

  // LMS: planning (lesson plans, curriculum plans and their units/outcomes)
  { pattern: /^lms\/planning\/(lookups|report)$/, methods: ['GET'] },
  { pattern: /^lms\/lesson-plans$/, methods: ['GET', 'POST'] },
  { pattern: /^lms\/lesson-plans\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^lms\/lesson-plans\/\d+\/execution$/, methods: ['PUT'] },
  { pattern: /^lms\/curriculum-plans$/, methods: ['GET', 'POST'] },
  { pattern: /^lms\/curriculum-plans\/\d+$/, methods: ['GET', 'PUT', 'DELETE'] },
  { pattern: /^lms\/curriculum-plans\/\d+\/units$/, methods: ['GET', 'POST'] },
  { pattern: /^lms\/curriculum-plans\/\d+\/units\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^lms\/curriculum-plans\/\d+\/outcomes$/, methods: ['POST'] },
  { pattern: /^lms\/curriculum-plans\/\d+\/outcomes\/\d+$/, methods: ['PUT', 'DELETE'] },

  // LMS: PAL common mistakes and the material that corrects them
  { pattern: /^lms\/syllabus-plans$/, methods: ['GET', 'POST'] },
  { pattern: /^lms\/syllabus-plans\/curricula$/, methods: ['GET'] },
  { pattern: /^lms\/syllabus-plans\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^lms\/assessment-blueprints$/, methods: ['GET', 'POST'] },
  { pattern: /^lms\/assessment-blueprints\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^lms\/assessment-blueprints\/\d+\/clone$/, methods: ['POST'] },
  { pattern: /^lms\/paper-templates$/, methods: ['GET', 'POST'] },
  { pattern: /^lms\/paper-templates\/paper\/\d+$/, methods: ['GET'] },
  { pattern: /^lms\/paper-templates\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^lms\/pedagogy-engine$/, methods: ['GET'] },
  { pattern: /^lms\/misconceptions$/, methods: ['GET', 'POST'] },
  { pattern: /^lms\/misconceptions\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^lms\/misconceptions\/\d+\/status$/, methods: ['PUT'] },
  { pattern: /^lms\/misconceptions\/\d+\/correctives$/, methods: ['POST'] },
  { pattern: /^lms\/misconceptions\/\d+\/correctives\/\d+$/, methods: ['DELETE'] },

  // LMS: engagement (doubts, virtual classrooms, portfolio, counselling, leader board)
  { pattern: /^lms\/doubts$/, methods: ['GET', 'POST'] },
  { pattern: /^lms\/doubts\/\d+$/, methods: ['GET'] },
  { pattern: /^lms\/doubts\/\d+\/replies$/, methods: ['POST'] },
  ...crud('lms\\/virtual-classrooms'),
  { pattern: /^lms\/portfolio$/, methods: ['GET'] },
  { pattern: /^lms\/portfolio\/\d+\/feedback$/, methods: ['PUT'] },
  { pattern: /^lms\/counselling$/, methods: ['GET'] },
  { pattern: /^lms\/leaderboard$/, methods: ['GET'] },
  { pattern: /^lms\/leaderboard\/(filters|rankings)$/, methods: ['GET'] },
  ...crud('lms\\/leaderboard-rules'),

  // LMS: communication
  { pattern: /^lms\/personalize-marks$/, methods: ['GET', 'POST'] },
  { pattern: /^lms\/personalize-marks\/\d+$/, methods: ['DELETE'] },
  { pattern: /^lms\/dashboard\/\d+$/, methods: ['GET'] },
  { pattern: /^lms\/activity-stream$/, methods: ['GET'] },
  { pattern: /^lms\/activity-stream\/tasks\/\d+$/, methods: ['POST'] },
  { pattern: /^lms\/notifications$/, methods: ['GET'] },
  { pattern: /^lms\/bulk\/(chapters|topics|contents)$/, methods: ['POST'] },

  // LMS: reports and global mapping
  { pattern: /^lms\/reports\/(papers|students|examwise|question-wise)$/, methods: ['GET'] },
  { pattern: /^lms\/reports\/student-analysis\/\d+$/, methods: ['GET'] },
  ...crud('lms\\/mappings'),

  // Payroll
  ...crud('payroll\\/types'),
  { pattern: /^payroll\/structure$/, methods: ['GET'] },
  { pattern: /^payroll\/structure\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^payroll\/rollover$/, methods: ['GET', 'POST'] },

  // Fees
  { pattern: /^fees\/students$/, methods: ['GET'] },
  { pattern: /^fees\/student\/\d+\/dues$/, methods: ['GET'] },
  { pattern: /^fees\/collect$/, methods: ['POST'] },
  { pattern: /^fees\/receipts$/, methods: ['GET'] },
  { pattern: /^fees\/receipt\/\d+$/, methods: ['GET'] },
  { pattern: /^fees\/cancel$/, methods: ['POST'] },
  { pattern: /^fees\/cheque-reconciliation$/, methods: ['GET'] },
  { pattern: /^fees\/cheque-reconciliation\/(clear|bounce)$/, methods: ['POST'] },
  { pattern: /^fees\/refunds$/, methods: ['GET', 'POST'] },
  { pattern: /^fees\/other$/, methods: ['GET'] },
  { pattern: /^fees\/other\/(collect|cancel)$/, methods: ['POST'] },
  { pattern: /^fees\/waivers$/, methods: ['GET', 'POST'] },
  ...crud('fees\\/scholarships'),
  { pattern: /^fees\/reports$/, methods: ['GET'] },
  { pattern: /^fees\/deposit-refund\/lookups$/, methods: ['GET'] },
  { pattern: /^fees\/deposit-refund\/students$/, methods: ['GET'] },
  { pattern: /^fees\/deposit-refund\/account\/(legacy_)?\d+$/, methods: ['GET'] },
  { pattern: /^fees\/deposit-refund\/requests$/, methods: ['GET', 'POST'] },
  { pattern: /^fees\/deposit-refund\/requests\/\d+$/, methods: ['GET'] },
  { pattern: /^fees\/deposit-refund\/requests\/\d+\/(resubmit|cancel)$/, methods: ['POST'] },
  { pattern: /^fees\/deposit-refund\/accounts-head$/, methods: ['GET'] },
  { pattern: /^fees\/deposit-refund\/accounts-head\/decide$/, methods: ['POST'] },
  { pattern: /^fees\/deposit-refund\/principal$/, methods: ['GET'] },
  { pattern: /^fees\/deposit-refund\/principal\/decide$/, methods: ['POST'] },
  { pattern: /^fees\/deposit-refund\/payment$/, methods: ['GET'] },
  { pattern: /^fees\/deposit-refund\/payment\/\d+\/pay$/, methods: ['POST'] },
  { pattern: /^fees\/deposit-refund\/payment\/\d+\/voucher$/, methods: ['GET'] },
  { pattern: /^fees\/deposit-refund\/reports\/(deposit-in-hand|refunds-given|pending-approvals|unclaimed|deductions)$/, methods: ['GET'] },
  { pattern: /^fees\/deposit-refund\/reports\/statement\/(legacy_)?\d+$/, methods: ['GET'] },
  { pattern: /^fees\/masters\/lookups$/, methods: ['GET'] },
  ...crud('fees\\/masters\\/config'),
  ...crud('fees\\/masters\\/late'),
  ...crud('fees\\/masters\\/receipt-books'),
  ...crud('fees\\/masters\\/titles'),
  ...crud('fees\\/masters\\/other-titles'),
  ...crud('fees\\/masters\\/breakoff'),
  { pattern: /^fees\/masters\/map-years$/, methods: ['GET', 'POST'] },
  { pattern: /^fees\/masters\/map-years\/\d+$/, methods: ['DELETE'] },
  { pattern: /^fees\/masters\/month-headers$/, methods: ['GET', 'POST'] },
  { pattern: /^fees\/masters\/month-headers\/\d+$/, methods: ['DELETE'] },
  { pattern: /^fees\/masters\/other-fee-map$/, methods: ['GET', 'POST'] },
  { pattern: /^fees\/masters\/other-fee-map\/\d+$/, methods: ['DELETE'] },
  ...crud('fees\\/masters\\/banks'),
  ...crud('fees\\/masters\\/circulars'),
  { pattern: /^fees\/masters\/payment-gateway$/, methods: ['GET', 'POST'] },
  { pattern: /^fees\/masters\/payment-gateway\/\d+$/, methods: ['DELETE'] },

  // Internships
  { pattern: /^internships\/policy$/, methods: ['GET'] },
  { pattern: /^internships\/policy\/types$/, methods: ['POST'] },
  { pattern: /^internships\/policy\/types\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^internships\/policy\/version$/, methods: ['POST'] },
  { pattern: /^internships\/policy\/activate\/\d+$/, methods: ['POST'] },
  { pattern: /^internships\/dashboard$/, methods: ['GET'] },
  { pattern: /^internships\/opportunities$/, methods: ['GET', 'POST'] },
  { pattern: /^internships\/opportunities\/\d+\/status$/, methods: ['PUT'] },
  { pattern: /^internships\/students$/, methods: ['GET'] },
  { pattern: /^internships\/applications$/, methods: ['GET', 'POST'] },
  { pattern: /^internships\/applications\/decision$/, methods: ['POST'] },
  { pattern: /^internships\/records$/, methods: ['GET'] },
  { pattern: /^internships\/records\/\d+$/, methods: ['GET', 'PUT'] },
  { pattern: /^internships\/documents\/\d+\/update$/, methods: ['POST'] },
  { pattern: /^internships\/records\/\d+\/logbook$/, methods: ['GET', 'POST'] },
  { pattern: /^internships\/logbook\/\d+\/review$/, methods: ['POST'] },
  { pattern: /^internships\/records\/\d+\/evaluation$/, methods: ['GET', 'POST'] },
  { pattern: /^internships\/records\/\d+\/viva$/, methods: ['GET', 'POST'] },
  { pattern: /^internships\/records\/\d+\/complete$/, methods: ['POST'] },
  { pattern: /^internships\/student-hub$/, methods: ['GET'] },

  ...pbasModule.allowed, ...commModule.allowed, ...adminModule.allowed, ...peopleModule.allowed, ...setupModule.allowed, ...placementModule.allowed, ...deskModule.allowed, ...formBuilderModule.allowed,
];

async function forward(req: Request, ctx: { params: Promise<{ path: string[] }> }, method: 'GET' | 'POST' | 'PUT' | 'DELETE') {
  if (!backendLive) return NextResponse.json({ error: { code: 'demo', message: 'No backend is configured.' } }, { status: 404 });
  const segments = (await ctx.params).path;
  if (segments.some((seg) => seg === '.' || seg === '..' || seg === '')) {
    return NextResponse.json({ error: { code: 'not_found', message: 'Unknown endpoint.' } }, { status: 404 });
  }
  const path = segments.join('/');
  if (isDocumentPath(path)) {
    const authToken = (await cookies()).get(TOKEN_COOKIE)?.value;
    if (!authToken) return NextResponse.json({ status: 0, message: 'Sign in required.' }, { status: 401 });
    return forwardDocument(req, path, authToken);
  }
  if (!ALLOWED.some((e) => e.pattern.test(path) && e.methods.includes(method))) return NextResponse.json({ error: { code: 'not_found', message: 'Unknown endpoint.' } }, { status: 404 });
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  if (!token) return NextResponse.json({ error: { code: 'unauthenticated', message: 'Sign in required.' } }, { status: 401 });

  let body: unknown;
  if (method === 'POST' || method === 'PUT') {
    body = await req.json().catch(() => undefined);
  }

  let r;
  try {
    r = await backendFetch(path, { method, token, body, search: new URL(req.url).search });
  } catch {
    return NextResponse.json({ error: { code: 'unreachable', message: 'Cannot reach the server.' } }, { status: 502 });
  }
  const res = NextResponse.json(r.json ?? { error: { code: 'bad_response', message: 'Unexpected server response.' } }, { status: r.json ? r.status : 502 });
  if (r.status === 401) for (const name of [SESSION_COOKIE, TOKEN_COOKIE]) res.cookies.set(name, '', { httpOnly: true, path: '/', maxAge: 0 });
  return res;
}

export async function GET(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return forward(req, ctx, 'GET');
}

export async function POST(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return forward(req, ctx, 'POST');
}

export async function PUT(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return forward(req, ctx, 'PUT');
}

export async function DELETE(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return forward(req, ctx, 'DELETE');
}
