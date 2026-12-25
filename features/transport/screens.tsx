import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Live Transport screens. Keys are operation ids that lib/live-menu.ts maps the legacy menu links to. */
export const transportScreens: ScreenMap = {
  'transport.shifts': lazyCustom(() => import('./master-screen').then((m) => () => m.TransportMasterScreen({ master: 'shifts' }))),
  'transport.staff': lazyCustom(() => import('./master-screen').then((m) => () => m.TransportMasterScreen({ master: 'staff' }))),
  'transport.vehicles': lazyCustom(() => import('./master-screen').then((m) => () => m.TransportMasterScreen({ master: 'vehicles' }))),
  'transport.routes': lazyCustom(() => import('./master-screen').then((m) => () => m.TransportMasterScreen({ master: 'routes' }))),
  'transport.stops': lazyCustom(() => import('./master-screen').then((m) => () => m.TransportMasterScreen({ master: 'stops' }))),
  'transport.rates': lazyCustom(() => import('./master-screen').then((m) => () => m.TransportMasterScreen({ master: 'rates' }))),
  'transport.routeBuses': lazyCustom(() => import('./route-links-screen').then((m) => m.RouteBusScreen)),
  'transport.routeStops': lazyCustom(() => import('./route-links-screen').then((m) => m.RouteStopScreen)),
  'transport.mapping': lazyCustom(() => import('./mapping-screen').then((m) => m.TransportMappingScreen)),
  'transport.vanWise': lazyCustom(() => import('./van-reports-screen').then((m) => m.VanWiseReportScreen)),
  'transport.vanSummary': lazyCustom(() => import('./van-reports-screen').then((m) => m.VanSummaryScreen)),
};
