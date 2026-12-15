import type * as React from 'react';
import type { Rng } from '@/lib/mock/gen';

/**
 * Screen specs: every menu operation (config/navigation.ts) is described by one ScreenSpec.
 * The engine (features/engine/*) renders a spec with the EduVanta components, so each module only declares
 * what is specific to it: columns, filters, fields, KPIs. Use `custom` for anything that needs a bespoke layout.
 *
 * Helpers to build specs live in features/engine/dsl.ts.
 */

// ───────────────────────── Columns (tables) ─────────────────────────
export type ColKind = 'text' | 'person' | 'id' | 'pick' | 'status' | 'money' | 'num' | 'pct' | 'date' | 'bool' | 'tags' | 'phone' | 'email';

export interface ColSpec {
  key: string;
  header: string;
  kind: ColKind;
  /** pick / status / tags: allowed values. */
  options?: readonly string[];
  /** pick / status: relative weights for `options` (same length). */
  weights?: readonly number[];
  /** money / num / pct: [min, max]. */
  range?: [number, number];
  /** id: prefix, e.g. 'RCP-'. */
  prefix?: string;
  /** person: second line under the name. 'enrollment' | 'email' | 'employee' | 'phone' | 'none' | custom literal pool. */
  sub?: 'enrollment' | 'email' | 'employee' | 'phone' | 'none' | readonly string[];
  /** person: generate a faculty-style name (Dr. / Prof.). */
  faculty?: boolean;
  /** date: [fromISO, toISO]. */
  between?: [string, string];
  /** pct: values below this are rendered as a warning (e.g. attendance shortage). */
  warnBelow?: number;
  /** Offer this column in the Filters popover (default: true for pick and status). */
  filter?: boolean;
  /** Custom generator. Overrides the kind default; the value is stored as-is. */
  gen?: (r: Rng, i: number, row: Record<string, unknown>) => unknown;
}

export interface Kpi {
  label: string;
  /** Static text, or a function over the generated rows. */
  value: string | ((rows: Row[]) => string);
  hint?: string;
}
export type Row = Record<string, any> & { id: string };

export interface ActionSpec { label: string; icon?: string; href?: string; variant?: 'primary' | 'outline' | 'secondary'; message?: string }
export interface RowActionSpec { label: string; icon?: string; href?: string; destructive?: boolean; message?: string }

export interface Banner { variant: 'info' | 'warning' | 'success' | 'danger'; title?: string; text: string }

interface Base {
  title?: string;
  description?: string;
  /** Overrides the default sample-data footer. */
  banner?: Banner;
}

// ───────────────────────── List ─────────────────────────
export interface ListSpec extends Base {
  type: 'list';
  cols: ColSpec[];
  /** Number of generated rows (default 36). */
  count?: number;
  /** Explicit rows instead of generated ones. */
  rows?: Row[];
  kpis?: Kpi[];
  /** Segment tabs above the table: filters rows on a column value. First tab is "All". */
  segments?: { key: string; values: readonly string[] };
  /** Primary button that links to another operation, e.g. { label: 'Add student', to: 'academics.students.add' }. Hidden if the user cannot see the target. */
  create?: { label: string; to: string };
  actions?: ActionSpec[];
  rowActions?: RowActionSpec[];
  bulkActions?: { label: string; destructive?: boolean; message?: string }[];
  selectable?: boolean;
  searchPlaceholder?: string;
  exportName?: string;
  /** Optional chart above the table, aggregated from the rows. */
  chart?: ChartSpec;
  /** When the Laravel backend is connected this list reads real data (server-side search and paging) instead of generated rows. */
  live?: LiveListSpec;
}

export interface LiveListSpec {
  /** Endpoint under /api/v1, e.g. 'students'. Must be on the proxy allow-list. */
  path: string;
  cols: ColSpec[];
  /** API record -> table row. Row ids must be unique. */
  map: (r: Record<string, any>) => Row;
  totalLabel?: string;
}

export interface ChartSpec {
  kind: 'bar' | 'stacked' | 'area' | 'donut' | 'hbar';
  title: string;
  description?: string;
  /** Column to group by (pick/status/date month). */
  groupBy: string;
  /** What to aggregate per group. count = number of rows. */
  value?: { agg: 'count' } | { agg: 'sum' | 'avg'; key: string };
  /** For stacked / grouped bars: split each group by this column. */
  splitBy?: string;
  label?: string;
}

// ───────────────────────── Report (filters + run + chart + table) ─────────────────────────
export interface ReportSpec extends Omit<ListSpec, 'type'> {
  type: 'report';
  /** Filter fields shown in the filter bar. */
  filters: FieldSpec[];
}

// ───────────────────────── Form ─────────────────────────
export type FieldKind = 'text' | 'email' | 'phone' | 'number' | 'money' | 'select' | 'radio' | 'checks' | 'date' | 'daterange' | 'time' | 'textarea' | 'switch' | 'checkbox' | 'file' | 'password';

export interface FieldSpec {
  name: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
  options?: readonly string[];
  helper?: string;
  placeholder?: string;
  span?: 'full';
  default?: string | boolean | string[];
  min?: number;
  max?: number;
  /** text: regex source + message. */
  pattern?: { re: string; message: string };
  /** file: accept string and max size. */
  accept?: string;
  maxSizeMB?: number;
  multiple?: boolean;
}

export interface FormSection { title: string; description?: string; columns?: 1 | 2 | 3; fields: FieldSpec[] }

export interface FormSpec extends Base {
  type: 'form';
  sections: FormSection[];
  submitLabel?: string;
  successMessage?: string;
  /** Render sections as wizard steps instead of one long page. */
  wizard?: boolean;
  /** Narrow centred card (default) or full width two-column page. */
  width?: 'narrow' | 'wide';
}

// ───────────────────────── Cards (grid of summary cards) ─────────────────────────
export interface CardItem {
  title: string;
  subtitle?: string;
  status?: string;
  meta?: [label: string, value: string][];
  /** Progress 0-100 shown as a bar. */
  progress?: number;
  href?: string;
  actionLabel?: string;
  message?: string;
}
export interface CardsSpec extends Base {
  type: 'cards';
  items: CardItem[];
  kpis?: Kpi[];
  actions?: ActionSpec[];
  columns?: 2 | 3 | 4;
}

// ───────────────────────── Tabs / custom ─────────────────────────
export interface TabsSpec extends Base {
  type: 'tabs';
  tabs: { id: string; label: string; screen: Exclude<ScreenSpec, TabsSpec> }[];
}
export interface CustomProps { id: string; label: string; moduleLabel: string }
export interface CustomSpec { type: 'custom'; component: React.ComponentType<CustomProps>; banner?: Banner }

export type ScreenSpec = ListSpec | ReportSpec | FormSpec | CardsSpec | TabsSpec | CustomSpec;

/** What each feature module exports: operation id -> screen. Missing ids fall back to a generic list. */
export type ScreenMap = Record<string, ScreenSpec>;
