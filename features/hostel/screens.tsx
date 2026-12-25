import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Live Hostel screens. Keys are operation ids that lib/live-menu.ts maps the legacy menu links to. */
export const hostelScreens: ScreenMap = {
  'hostel.types': lazyCustom(() => import('./masters-screen').then((m) => () => m.HostelMasterScreen({ master: 'types' }))),
  'hostel.hostels': lazyCustom(() => import('./masters-screen').then((m) => () => m.HostelMasterScreen({ master: 'hostels' }))),
  'hostel.buildings': lazyCustom(() => import('./masters-screen').then((m) => () => m.HostelMasterScreen({ master: 'buildings' }))),
  'hostel.floors': lazyCustom(() => import('./masters-screen').then((m) => () => m.HostelMasterScreen({ master: 'floors' }))),
  'hostel.rooms': lazyCustom(() => import('./masters-screen').then((m) => () => m.HostelMasterScreen({ master: 'rooms' }))),
  'hostel.visitors': lazyCustom(() => import('./visitors-screen').then((m) => () => m.HostelVisitorsScreen({}))),
  'hostel.visitorReport': lazyCustom(() => import('./visitors-screen').then((m) => () => m.HostelVisitorsScreen({ readOnly: true }))),
  'hostel.allocation': lazyCustom(() => import('./allocation-screen').then((m) => m.HostelAllocationScreen)),
  'hostel.report': lazyCustom(() => import('./report-screen').then((m) => m.HostelReportScreen)),
};
