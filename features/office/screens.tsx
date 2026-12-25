import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Front office, live: masters, inward / outward, petty cash, visitors and the student front desk. */
export const officeLiveScreens: ScreenMap = {
  'office.places': lazyCustom(() => import('./masters-screen').then((m) => () => m.OfficeMasterScreen({ kind: 'places' }))),
  'office.fileLocations': lazyCustom(() => import('./masters-screen').then((m) => () => m.OfficeMasterScreen({ kind: 'file-locations' }))),
  'office.pettyTitles': lazyCustom(() => import('./masters-screen').then((m) => () => m.OfficeMasterScreen({ kind: 'petty-titles' }))),
  'office.inward': lazyCustom(() => import('./register-screen').then((m) => () => m.OfficeRegisterScreen({ kind: 'inward' }))),
  'office.outward': lazyCustom(() => import('./register-screen').then((m) => () => m.OfficeRegisterScreen({ kind: 'outward' }))),
  'office.pettyCash': lazyCustom(() => import('./petty-cash-screen').then((m) => m.PettyCashScreen)),
  'office.visitors': lazyCustom(() => import('./visitors-screen').then((m) => m.VisitorsScreen)),
  'office.frontDesk': lazyCustom(() => import('./front-desk-screen').then((m) => m.FrontDeskScreen)),
};
