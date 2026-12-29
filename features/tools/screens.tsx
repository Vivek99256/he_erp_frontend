import * as React from 'react';
import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';
import type { Area, Channel } from '@/services/tools';
import type { View } from './graph-screens';

const files = (area: Area) => lazyCustom(() => import('./files-screen').then((m) => function Files() { return <m.FilesScreen area={area} />; }));
const messages = (channel: Channel) => lazyCustom(() => import('./messages-screen').then((m) => function Messaging() { return <m.MessagesScreen channel={channel} />; }));
const graph = (view: View) => lazyCustom(() => import('./graph-screens').then((m) => function Knowledge() { return <m.GraphScreen view={view} />; }));
const list = (...types: string[]) => lazyCustom(() => import('@/features/records/record-screen').then((m) => function Records() {
  return <div className="space-y-4">{types.map((type) => <m.RecordScreen key={type} type={type} />)}</div>;
}));

/** The remaining People & Competency pages. The key is the operation id that lib/live-menu.ts maps the menu link to. */
export const toolScreens: ScreenMap = {
  'tools.department-documents': files('org-files'), 'tools.sales-kit': files('sales-kit'),
  'tools.outreach': messages('email'), 'tools.sms': messages('sms'),
  'tools.health': graph('health'), 'tools.relationships': graph('relationships'), 'tools.brain': graph('brain'),
  'tools.ingestion': lazyCustom(() => import('./ai-screens').then((m) => m.IngestionScreen)),
  'tools.agent-runs': lazyCustom(() => import('./ai-screens').then((m) => m.AgentRunsScreen)),
  'tools.simulations': lazyCustom(() => import('./simulations-screen').then((m) => m.SimulationsScreen)),
  'tools.services': list('services'), 'tools.portfolio': list('portfolio'), 'tools.social-posts': list('social-posts'), 'tools.integrations': list('webhooks'),
  'tools.customer-products': list('customer-products', 'implementation-items'),
};
