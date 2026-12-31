import type { MenuItem } from '@/types';

export type CategoryKey =
  | 'operations'
  | 'reports'
  | 'intelligence'
  | 'communication'
  | 'ai-stack'
  | 'schedular';

export type ToolCategoryKey =
  | 'onboarding'
  | 'process-builder'
  | 'master-setup'
  | 'help-guide-support'
  | 'workflow'
  | 'audit-trail'
  | 'knowledge-graph'
  | 'recommendation';

export type AnyCategoryKey = CategoryKey | ToolCategoryKey;

export interface ModuleCategoryDef {
  key: AnyCategoryKey;
  label: string;
  icon: string;
  description: string;
  /** Optional built-in screen id from features/registry.ts to display for this category. */
  screenId?: string;
}

/**
 * Level 3 category tabs shown under every Level 2 menu (matching lms_k12).
 * All Level 3 operation menus of a Level 2 menu appear as tabs inside "Operations".
 */
export const MODULE_CATEGORIES: readonly ModuleCategoryDef[] = [
  { key: 'operations', label: 'Operations', icon: 'Layers', description: 'Day-to-day operations, transactions and workspace screens.' },
  { key: 'reports', label: 'Reports', icon: 'BarChart3', description: 'Operational, compliance and analytical reports.' },
  { key: 'intelligence', label: 'Intelligence', icon: 'Brain', description: 'Predictive insights and analytical views over module data.' },
  { key: 'communication', label: 'Communication', icon: 'MessageSquare', description: 'Broadcast notices, alerts and delivery logs.' },
  { key: 'ai-stack', label: 'AI Stack', icon: 'Sparkles', description: 'AI workflows, templates, policies and automations.', screenId: 'administration.ai.templates' },
  { key: 'schedular', label: 'Schedular', icon: 'CalendarClock', description: 'Recurring scheduled tasks and automation timing.', screenId: 'administration.platform.schedules' },
];

/**
 * Module setup & support tools shown in the collapsible header tool strip (matching lms_k12's ModuleToolStrip).
 */
export const MODULE_TOOL_CATEGORIES: readonly ModuleCategoryDef[] = [
  { key: 'onboarding', label: 'Onboarding', icon: 'UserPlus', description: 'Step-by-step setup journey for this module.', screenId: 'administration.setup.onboarding' },
  { key: 'process-builder', label: 'Process Builder', icon: 'FolderPlus', description: 'Convert SOPs into structured processes, workflows and tasks.', screenId: 'administration.setup.process' },
  { key: 'master-setup', label: 'Master Setup', icon: 'SlidersHorizontal', description: 'Master configuration tables and setup screens for this module.' },
  { key: 'help-guide-support', label: 'Help Guide/Support', icon: 'BookOpen', description: 'Documentation, walkthroughs and support guides.', screenId: 'administration.platform.docs' },
  { key: 'workflow', label: 'Workflow', icon: 'Settings2', description: 'Approval chains and workflow rules configured for this module.', screenId: 'administration.platform.workflows' },
  { key: 'audit-trail', label: 'Audit Trail', icon: 'FileCheck2', description: 'Activity history and access log for this module.', screenId: 'administration.platform.audit' },
  { key: 'knowledge-graph', label: 'Knowledge Graph', icon: 'Network', description: 'Entity relationships and knowledge graph for this module.', screenId: 'administration.ai.knowledge' },
  { key: 'recommendation', label: 'Recommendation', icon: 'Sparkles', description: 'Suggested follow-ups and smart recommendations.', screenId: 'administration.ai.recommendations' },
];

export const CATEGORY_BY_KEY: Record<string, ModuleCategoryDef> = Object.fromEntries(
  [...MODULE_CATEGORIES, ...MODULE_TOOL_CATEGORIES].map((c) => [c.key, c]),
);

export function isCategoryKey(key: string): key is AnyCategoryKey {
  return key in CATEGORY_BY_KEY;
}

export function isToolCategoryKey(key: string): key is ToolCategoryKey {
  return MODULE_TOOL_CATEGORIES.some((t) => t.key === key);
}

export function categoryHref(l2Id: string, categoryKey: AnyCategoryKey, tabId?: string): string {
  const base = `/modules/${encodeURIComponent(l2Id)}/${categoryKey}`;
  return tabId ? `${base}?tab=${encodeURIComponent(tabId)}` : base;
}

export function categoryNavId(l2Id: string, categoryKey: AnyCategoryKey): string {
  return `${l2Id}::cat::${categoryKey}`;
}

export function parseCategoryPath(pathname: string): { l2Id: string; categoryKey: string } | null {
  const parts = pathname.split('/').filter(Boolean);
  if (parts[0] !== 'modules' || parts.length < 3) return null;
  try {
    return { l2Id: decodeURIComponent(parts[1]), categoryKey: decodeURIComponent(parts[2]).toLowerCase() };
  } catch {
    return null;
  }
}

export function categoryMenuItems(l2Id: string): MenuItem[] {
  return MODULE_CATEGORIES.map((cat, index) => ({
    id: categoryNavId(l2Id, cat.key),
    parentId: l2Id,
    level: 3,
    label: cat.label,
    icon: cat.icon,
    href: categoryHref(l2Id, cat.key),
    order: index,
    description: cat.description,
  }));
}

const NOISE_WORDS = /\b(reports?|management|system|modules?|setup|digital|document|and)\b/g;

const SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ['fee', 'fees'],
  ['student', 'students', 'student academics'],
  ['admission', 'admissions', 'enquiry', 'enquiries'],
  ['exam', 'exams', 'examination', 'result', 'results'],
  ['transport', 'transportation'],
  ['ptm', 'parent meeting', 'parent communication'],
  ['complaint', 'complaints', 'grievance', 'lapses', 'lapses grievance'],
  ['inward outward', 'inward and outward', 'digital document'],
  ['hr', 'hrms', 'payroll', 'faculty', 'staff', 'employee'],
  ['timetable', 'time table'],
  ['visitor', 'visitors'],
  ['inventory', 'stock'],
  ['hostel', 'mess'],
  ['library'],
  ['attendance'],
  ['communication', 'notice', 'notices', 'sms'],
  ['petty cash'],
  ['front desk'],
  ['task', 'tasks'],
  ['consent'],
  ['certificate', 'certificates'],
  ['lms', 'learning', 'lms pal'],
  ['pbas', 'appraisal'],
  ['sqaa', 'naac', 'accreditation'],
  ['placement', 'placements'],
  ['internship', 'internships'],
];

function cleanTokens(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(NOISE_WORDS, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function candidateKeys(label: string): string[] {
  const keys = new Set<string>();
  const add = (text: string) => {
    const cleaned = cleanTokens(text);
    if (!cleaned) return;
    keys.add(cleaned);
    if (cleaned.endsWith('s') && cleaned.length > 3) keys.add(cleaned.slice(0, -1));
  };
  add(label);
  const paren = label.match(/\(([^)]+)\)/);
  if (paren?.[1]) add(paren[1]);
  return Array.from(keys);
}

function keysMatch(aKeys: string[], bKeys: string[]): boolean {
  for (const a of aKeys) {
    for (const b of bKeys) {
      if (a === b) return true;
      for (const group of SYNONYM_GROUPS) {
        if (group.includes(a) && group.includes(b)) return true;
      }
    }
  }
  return false;
}

const GENERIC_L1_CONTAINERS = new Set([
  'overview',
  'institute',
  'academics',
  'student academics',
  'campus management',
  'career and placement',
  'quality and accreditation',
  'administration',
  'learning',
]);

function collectMatchedReports(
  items: MenuItem[],
  reportGroups: MenuItem[],
  sourceKeys: string[],
): MenuItem[] {
  const byOrder = (a: MenuItem, b: MenuItem) => a.order - b.order;
  const matched: MenuItem[] = [];
  const seen = new Set<string>();
  for (const group of reportGroups) {
    if (!keysMatch(sourceKeys, candidateKeys(group.label))) continue;
    const children = items.filter((c) => c.parentId === group.id).sort(byOrder);
    const list = children.length > 0 ? children : [group];
    for (const entry of list) {
      if (seen.has(entry.id)) continue;
      seen.add(entry.id);
      matched.push(entry);
    }
  }
  return matched;
}

/**
 * Resolves the report menus belonging to a Level 2 module:
 * - Live mode: matches the Level 2 menu (and, for domain-specific Level 1 modules like Library/HRMS/LMS/PBAS,
 *   falls back to the Level 1 module label) against submenus under the top-level "Reports" module.
 * - Demo mode (no top-level "Reports" module): falls back to report-labeled Level 3 items under `l2`.
 */
export function findModuleReports(items: MenuItem[], l2: MenuItem): MenuItem[] {
  const mainItems = items.filter((i) => !i.masterOnly);
  const byOrder = (a: MenuItem, b: MenuItem) => a.order - b.order;
  const reportsL1Ids = new Set(
    mainItems.filter((i) => i.level === 1 && /\breports?\b/i.test(i.label)).map((i) => i.id),
  );

  // If the user is already browsing inside the top-level Reports module, don't cross-match.
  if (l2.parentId && reportsL1Ids.has(l2.parentId)) {
    return [];
  }

  if (reportsL1Ids.size > 0) {
    const reportGroups = mainItems
      .filter((i) => i.level === 2 && i.parentId && reportsL1Ids.has(i.parentId))
      .sort(byOrder);

    const l2Keys = [l2.label, ...(l2.reportLabels ?? [])].flatMap(candidateKeys);
    const byL2 = collectMatchedReports(mainItems, reportGroups, l2Keys);
    if (byL2.length > 0) return byL2;

    // Fallback: match individual Level 3 report items whose label or legacy route mentions the module key (e.g. attendance).
    const reportGroupIds = new Set(reportGroups.map((g) => g.id));
    const itemMatches = mainItems
      .filter((i) => i.parentId && reportGroupIds.has(i.parentId))
      .filter((i) => {
        const text = `${i.label} ${i.legacy ?? ''} ${i.opId ?? ''}`.toLowerCase();
        return l2Keys.some((k) => text.includes(k)) || keysMatch(l2Keys, candidateKeys(i.label));
      })
      .sort(byOrder);
    if (itemMatches.length > 0) return itemMatches;

    const l1 = l2.parentId ? mainItems.find((i) => i.id === l2.parentId) : undefined;
    if (l1 && !GENERIC_L1_CONTAINERS.has(l1.label.trim().toLowerCase())) {
      const byL1 = collectMatchedReports(mainItems, reportGroups, candidateKeys(l1.label));
      if (byL1.length > 0) return byL1;
    }
  }

  return mainItems.filter((i) => i.parentId === l2.id && /\breports?\b/i.test(i.label)).sort(byOrder);
}
