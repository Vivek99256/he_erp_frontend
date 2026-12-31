import type { ScreenMap } from '@/features/engine/types';
import { overviewScreens } from './overview/screens';
import { competencyScreens } from './competency/screens';
import { talentScreens } from './talent/screens';
import { staffLmsScreens } from './staff-lms/screens';
import { expenseScreens } from './expenses/screens';
import { workScreens } from './work/screens';
import { recordScreens } from './records/screens';
import { salesScreens } from './sales/screens';
import { toolScreens } from './tools/screens';
import { hrScreens } from './hr/screens';
import { academicsScreens } from './academics/screens';
import { examinationScreens } from './examination/screens';
import { financeScreens } from './finance/screens';
import { hritScreens } from './hr/hrit-screens';
import { campusScreens } from './campus/screens';
import { careerScreens } from './career/screens';
import { learningScreens } from './learning/screens';
import { qualityScreens } from './quality/screens';
import { administrationScreens } from './administration/screens';
import { admissionScreens } from './admission/screens';
import { platformScreens } from './platform/screens';
import { internshipScreens } from './internships/screens';
import { transportScreens } from './transport/screens';
import { hostelScreens } from './hostel/screens';
import { libraryScreens } from './library/screens';
import { reportScreens } from './reports/screens';
import { hrmsLiveScreens } from './hrms/screens';
import { examLiveScreens } from './exam/screens';
import { obeLiveScreens } from './obe/screens';
import { depositLiveScreens } from './finance/deposit/screens';
import { timetableLiveScreens } from './timetable/screens';
import { inventoryLiveScreens } from './inventory/screens';
import { lmsLiveScreens } from './lms/screens';
import { officeLiveScreens } from './office/screens';
import { academicMastersLiveScreens } from './academic-masters/screens';
import { pbasScreens } from './modules/pbas/screens';
import { commScreens } from './modules/comm/screens';
import { adminScreens } from './modules/admin/screens';
import { peopleScreens } from './modules/people/screens';
import { setupScreens } from './modules/setup/screens';
import { placementScreens } from './modules/placement/screens';
import { deskScreens } from './modules/desk/screens';
import { formBuilderScreens } from './modules/formbuilder/screens';
import { brainScreens } from './brain/screens';
import { careerCounselingScreens } from './career-counseling/screens';

/**
 * Screen registry: operation id (`<module>.<submenu>.<operation>`) -> ScreenSpec.
 * One file per module under features/<module>/screens.tsx. Operations without a spec fall back to a generic list
 * (see app/(erp)/[...slug]/route-resolver.tsx) and are reported by `npm run coverage`.
 */
export const screens: ScreenMap = {
  ...overviewScreens, ...academicsScreens, ...examinationScreens, ...financeScreens, ...hrScreens, ...campusScreens,
  ...careerScreens, ...internshipScreens, ...transportScreens, ...hostelScreens, ...libraryScreens, ...reportScreens, ...hrmsLiveScreens, ...examLiveScreens, ...obeLiveScreens, ...depositLiveScreens, ...timetableLiveScreens, ...inventoryLiveScreens, ...lmsLiveScreens, ...officeLiveScreens, ...academicMastersLiveScreens, ...admissionScreens, ...learningScreens, ...qualityScreens, ...administrationScreens, ...platformScreens,
  ...pbasScreens, ...commScreens, ...adminScreens, ...peopleScreens, ...setupScreens, ...placementScreens, ...deskScreens, ...formBuilderScreens, ...competencyScreens, ...talentScreens, ...staffLmsScreens, ...expenseScreens, ...workScreens, ...recordScreens, ...salesScreens, ...toolScreens, ...hritScreens, ...brainScreens, ...careerCounselingScreens,
};
