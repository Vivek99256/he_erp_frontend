import type { ScreenMap } from '@/features/engine/types';
import { overviewScreens } from './overview/screens';
import { academicsScreens } from './academics/screens';
import { examinationScreens } from './examination/screens';
import { financeScreens } from './finance/screens';
import { hrScreens } from './hr/screens';
import { campusScreens } from './campus/screens';
import { careerScreens } from './career/screens';
import { learningScreens } from './learning/screens';
import { qualityScreens } from './quality/screens';
import { administrationScreens } from './administration/screens';
import { admissionScreens } from './admission/screens';
import { platformScreens } from './platform/screens';
import { internshipScreens } from './internships/screens';

/**
 * Screen registry: operation id (`<module>.<submenu>.<operation>`) -> ScreenSpec.
 * One file per module under features/<module>/screens.tsx. Operations without a spec fall back to a generic list
 * (see app/(erp)/[...slug]/route-resolver.tsx) and are reported by `npm run coverage`.
 */
export const screens: ScreenMap = {
  ...overviewScreens, ...academicsScreens, ...examinationScreens, ...financeScreens, ...hrScreens, ...campusScreens,
  ...careerScreens, ...internshipScreens, ...admissionScreens, ...learningScreens, ...qualityScreens, ...administrationScreens, ...platformScreens,
};
