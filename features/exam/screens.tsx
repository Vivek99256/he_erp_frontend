import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Live exam screens (exam types, exam parts, grade scales, class mapping, marks entry). Keys are operation ids that lib/live-menu.ts maps legacy menu links to. */
export const examLiveScreens: ScreenMap = {
  'examLive.types': lazyCustom(() => import('./setup-screens').then((m) => m.ExamTypesScreen)),
  'examLive.gradeMaster': lazyCustom(() => import('./setup-screens').then((m) => m.GradeMasterScreen)),
  'examLive.gradeMapping': lazyCustom(() => import('./setup-screens').then((m) => m.GradeMappingScreen)),
  'examLive.creation': lazyCustom(() => import('./creation-screen').then((m) => m.ExamCreationScreen)),
  'examLive.marks': lazyCustom(() => import('./marks-screen').then((m) => m.MarksEntryScreen)),
  'examLive.resultReport': lazyCustom(() => import('./report-screens').then((m) => m.ResultReportScreen)),
  'examLive.marksDownload': lazyCustom(() => import('./report-screens').then((m) => m.MarksDownloadScreen)),
  'examLive.gradeCard': lazyCustom(() => import('./report-screens').then((m) => m.GradeCardScreen)),
  'examLive.answerSheets': lazyCustom(() => import('./office-screens').then((m) => m.AnswerSheetScreen)),
  'examLive.barcodes': lazyCustom(() => import('./office-screens').then((m) => m.BarcodeScreen)),
  'examLive.certificates': lazyCustom(() => import('./office-screens').then((m) => m.CertificateScreen)),
  'examLive.resultMaster': lazyCustom(() => import('./setup-masters').then((m) => m.ResultMasterScreen)),
  'examLive.rights': lazyCustom(() => import('../administration/rights-live').then((m) => m.RightsLiveScreen)),
  'examLive.alumni': lazyCustom(() => import('./alumni-screen').then((m) => m.AlumniScreen)),
  'examLive.convocation': lazyCustom(() => import('./convocation-screen').then((m) => m.ConvocationScreen)),
  'examLive.seating': lazyCustom(() => import('./seating-screen').then((m) => m.SeatingArrangementScreen)),
  'examLive.examForm': lazyCustom(() => import('./form-screen').then((m) => m.ExamFormScreen)),
  'examLive.resultRemarks': lazyCustom(() => import('./setup-masters').then((m) => m.ResultRemarkScreen)),
  'examLive.resultBook': lazyCustom(() => import('./setup-masters').then((m) => m.ResultBookScreen)),
  'examLive.workingDays': lazyCustom(() => import('./setup-masters').then((m) => m.WorkingDayScreen)),
  'examLive.studentAttendance': lazyCustom(() => import('./setup-masters').then((m) => m.StudentAttendanceScreen)),
  'examLive.resultTemplates': lazyCustom(() => import('./setup-masters').then((m) => m.ResultTemplateScreen)),
};
