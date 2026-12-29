import * as React from 'react';
import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

const list = (type: string) => lazyCustom(() => import('./record-screen').then((m) => function Records() { return <m.RecordScreen type={type} />; }));

/** Organizational Management and Support. The key is the operation id that lib/live-menu.ts maps the menu link to. */
export const recordScreens: ScreenMap = {
  'records.companies': list('companies'), 'records.centers': list('centers'), 'records.departments': list('department-profiles'), 'records.disciplinary': list('disciplinary'),
  'records.organizations': list('organizations'), 'records.contacts': list('contacts'), 'records.products': list('products'), 'records.tickets': list('tickets'), 'records.faqs': list('faqs'),
  'records.contracts': list('contracts'), 'records.assets': list('assets'), 'records.email-templates': list('email-templates'),
  'records.support-reports': lazyCustom(() => import('./support-reports').then((m) => m.SupportReportsScreen)),
};
