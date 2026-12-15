import type { ScreenMap } from '@/features/engine/types';
import { hostel } from './hostel';
import { inventory } from './inventory';
import { library } from './library';
import { transport } from './transport';
import { visitors } from './visitors';

/**
 * campus screens. Keys are operation ids from config/navigation.ts (listed here so `npm run coverage` can see them).
 * Each module's specs live in its own file; bespoke layouts: library circulation desk (circulation-desk.tsx).
 */
export const campusScreens: ScreenMap = {
  'campus.library.catalogue': library.catalogue,
  'campus.library.circulation': library.circulation,
  'campus.library.members': library.members,
  'campus.library.fines': library.fines,
  'campus.library.verification': library.verification,
  'campus.library.reports': library.reports,

  'campus.hostel.rooms': hostel.rooms,
  'campus.hostel.allocation': hostel.allocation,
  'campus.hostel.mess': hostel.mess,
  'campus.hostel.attendance': hostel.attendance,
  'campus.hostel.visitors': hostel.visitors,
  'campus.hostel.reports': hostel.reports,

  'campus.transport.routes': transport.routes,
  'campus.transport.vehicles': transport.vehicles,
  'campus.transport.drivers': transport.drivers,
  'campus.transport.allocation': transport.allocation,
  'campus.transport.reports': transport.reports,

  'campus.inventory.items': inventory.items,
  'campus.inventory.vendors': inventory.vendors,
  'campus.inventory.quotations': inventory.quotations,
  'campus.inventory.orders': inventory.orders,
  'campus.inventory.allocation': inventory.allocation,

  'campus.visitors.log': visitors.log,
  'campus.visitors.preregister': visitors.preregister,
  'campus.visitors.passes': visitors.passes,

  'campus.inward-outward.inward': visitors.inward,
  'campus.inward-outward.outward': visitors.outward,
  'campus.inward-outward.reports': visitors.dispatch,
};
