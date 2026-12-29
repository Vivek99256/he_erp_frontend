import * as React from 'react';
import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';
import type { Kind } from '@/services/sales';

const documents = (kind: Kind) => lazyCustom(() => import('./documents-screen').then((m) => function Documents() { return <m.DocumentsScreen kind={kind} />; }));
const list = (type: string) => lazyCustom(() => import('@/features/records/record-screen').then((m) => function Records() { return <m.RecordScreen type={type} />; }));

/** Sales & Marketing Intelligence. The key is the operation id that lib/live-menu.ts maps the menu link to. */
export const salesScreens: ScreenMap = {
  'sales.command': lazyCustom(() => import('./overview-screens').then((m) => m.CommandCenterScreen)),
  'sales.reports': lazyCustom(() => import('./overview-screens').then((m) => m.SalesReportsScreen)),
  'sales.quotes': documents('quotes'), 'sales.orders': documents('orders'), 'sales.invoices': documents('invoices'),
  'sales.leads': list('leads'), 'sales.campaigns': list('campaigns'), 'sales.opportunities': list('opportunities'), 'sales.signals': list('signals'), 'sales.playbooks': list('playbooks'),
};
