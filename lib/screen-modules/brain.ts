/** Enterprise Brain: menu link -> operation id, the API path the browser proxy lets through, and the menu itself. */
import type { ApiMenu } from '@/types';
import { type AllowedRoute } from './allowed';

/** Menu groups and pages, in the order shown. 'overview', 'signals' and 'departments' have their own views. */
const GROUPS: [string, [string, string][]][] = [
  ['Overview', [['overview', 'Institute Health']]],
  ['Foundation', [['departments', 'Departments'], ['people', 'People'], ['capabilities', 'Capabilities']]],
  ['Intelligence Loop', [['signals', 'Signals'], ['evidence', 'Evidence'], ['findings', 'Findings'], ['deliberation', 'Deliberation'],
    ['execution', 'Execution'], ['workspace', 'Workspace'], ['reasoning', 'Graph Reasoning']]],
  ['Analytics', [['executive', 'Executive Dashboard'], ['decision-analytics', 'Decision Analytics'], ['decision-intelligence', 'Decision Intelligence'],
    ['organizational-knowledge', 'Organizational Knowledge']]],
  ['Knowledge', [['graph', 'Graph Explorer'], ['kasba', 'KASBA Explorer'], ['library', 'Knowledge Library'], ['memory', 'Memory'], ['eso', 'ESO Library']]],
];
export const PAGES = GROUPS.flatMap(([, pages]) => pages.map(([key]) => key));

export const links: Record<string, string> = Object.fromEntries(PAGES.map((key) => [`brain_${key}.index`, `brain.${key}`]));
export const allowed: AllowedRoute[] = [
  { pattern: /^brain\/summary$/, methods: ['GET'] },
  { pattern: /^brain\/pages\/[a-z-]+$/, methods: ['GET'] },
  { pattern: /^brain\/decisions$/, methods: ['POST'] },
];

const BASE = 9100000; // far above any tblmenumaster id
const row = (n: number, parent: number | null, level: ApiMenu['level'], name: string, link: string | null = null): ApiMenu =>
  ({ id: BASE + n, parent_id: parent === null ? null : BASE + parent, level, name, link, icon: null, sort_order: 9000 + n, has_children: level < 3, menu_type: null });

/**
 * The tab is added here, not in tblmenumaster, so nothing is written to the database. Admin profile only; Laravel
 * checks the same on brain/summary.
 */
const MENU: ApiMenu[] = (() => {
  const out: ApiMenu[] = [row(0, null, 1, 'Enterprise Brain')];
  let n = 0;
  for (const [group, pages] of GROUPS) {
    const parent = ++n;
    out.push(row(parent, 0, 2, group));
    for (const [key, label] of pages) out.push(row(++n, parent, 3, label, `brain_${key}.index`));
  }
  return out;
})();

export function withBrainMenu(menus: ApiMenu[], profile: string | undefined): ApiMenu[] {
  return ['admin', 'super admin'].includes((profile ?? '').trim().toLowerCase()) ? [...menus, ...MENU] : menus;
}
