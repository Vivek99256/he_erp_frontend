import { custom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';
import { access } from './access';
import { BroadcastComposer } from './broadcast-composer';
import { communication } from './communication';
import { frontdesk } from './frontdesk';
import { MobileRights } from './mobile-rights';
import { PrintTemplates } from './print-templates';
import { reports } from './reports';
import { RightsMatrix } from './rights-matrix';
import { RolesScreen } from './roles-screen';
import { settings } from './settings';

/**
 * administration screens: communication, frontdesk, reports, access, settings.
 * (platform, setup and ai are owned by another module.)
 * Keys are operation ids from config/navigation.ts (listed here so `npm run coverage` can see them).
 * Bespoke layouts: broadcast composer, role cards, rights matrix, mobile rights, print templates.
 */
export const administrationScreens: ScreenMap = {
  'administration.communication.messages': communication.messages,
  'administration.communication.notices': communication.notices,
  'administration.communication.broadcast': custom(BroadcastComposer),
  'administration.communication.templates': communication.templates,
  'administration.communication.logs': communication.logs,

  'administration.frontdesk.circulars': frontdesk.circulars,
  'administration.frontdesk.discipline': frontdesk.discipline,
  'administration.frontdesk.leave': frontdesk.leave,
  'administration.frontdesk.parents': frontdesk.parents,
  'administration.frontdesk.ptm': frontdesk.ptm,
  'administration.frontdesk.gallery': frontdesk.gallery,
  'administration.frontdesk.pettycash': frontdesk.pettycash,

  'administration.reports.library': reports.library,
  'administration.reports.custom': reports.custom,
  'administration.reports.scheduled': reports.scheduled,

  'administration.access.roles': custom(RolesScreen),
  'administration.access.permissions': custom(RightsMatrix),
  'administration.access.users': access.users,
  'administration.access.profiles': access.profiles,
  'administration.access.mobile': custom(MobileRights),

  'administration.settings.institute': settings.institute,
  'administration.settings.years': settings.years,
  'administration.settings.fields': settings.fields,
  'administration.settings.categories': settings.categories,
  'administration.settings.templates': custom(PrintTemplates),
};
