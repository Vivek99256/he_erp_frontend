import * as React from 'react';
import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/skeleton';
import { fmtInt, fmtMoney, fmtLakh } from '@/lib/mock/gen';
import type { Banner, CardsSpec, ColSpec, CustomProps, CustomSpec, FieldSpec, FormSpec, Kpi, ListSpec, ReportSpec, Row, TabsSpec } from './types';

/**
 * Tiny builders so a module screen file reads like a description of the screen.
 *
 *   list({ title: 'Receipts', cols: [c.id('no', 'Receipt no', 'RCP-'), c.person('student', 'Student'), c.money('amount', 'Amount', [5000, 90000]), c.status('status', ['Paid', 'Cancelled'])] })
 */

// ───────── column builders: c.kind(key, header, ...) ─────────
type Extra = Partial<Omit<ColSpec, 'key' | 'header' | 'kind'>>;
export const c = {
  text: (key: string, header: string, pool?: readonly string[], x: Extra = {}): ColSpec => ({ key, header, kind: 'text', options: pool, ...x }),
  id: (key: string, header: string, prefix = '', x: Extra = {}): ColSpec => ({ key, header, kind: 'id', prefix, ...x }),
  person: (key: string, header: string, sub: ColSpec['sub'] = 'enrollment', x: Extra = {}): ColSpec => ({ key, header, kind: 'person', sub, ...x }),
  faculty: (key: string, header: string, x: Extra = {}): ColSpec => ({ key, header, kind: 'person', sub: 'employee', faculty: true, ...x }),
  pick: (key: string, header: string, options: readonly string[], x: Extra = {}): ColSpec => ({ key, header, kind: 'pick', options, ...x }),
  status: (key: string, header: string, options: readonly string[], weights?: readonly number[], x: Extra = {}): ColSpec => ({ key, header, kind: 'status', options, weights, ...x }),
  money: (key: string, header: string, range: [number, number] = [1000, 50000], x: Extra = {}): ColSpec => ({ key, header, kind: 'money', range, ...x }),
  num: (key: string, header: string, range: [number, number] = [0, 100], x: Extra = {}): ColSpec => ({ key, header, kind: 'num', range, ...x }),
  pct: (key: string, header: string, range: [number, number] = [55, 100], warnBelow?: number, x: Extra = {}): ColSpec => ({ key, header, kind: 'pct', range, warnBelow, ...x }),
  date: (key: string, header: string, between: [string, string] = ['2026-04-01', '2026-12-31'], x: Extra = {}): ColSpec => ({ key, header, kind: 'date', between, ...x }),
  bool: (key: string, header: string, x: Extra = {}): ColSpec => ({ key, header, kind: 'bool', ...x }),
  tags: (key: string, header: string, options: readonly string[], x: Extra = {}): ColSpec => ({ key, header, kind: 'tags', options, ...x }),
  phone: (key: string, header: string, x: Extra = {}): ColSpec => ({ key, header, kind: 'phone', ...x }),
  email: (key: string, header: string, x: Extra = {}): ColSpec => ({ key, header, kind: 'email', ...x }),
};

// ───────── field builders: f.kind(name, label, opts) ─────────
type FX = Partial<Omit<FieldSpec, 'name' | 'label' | 'kind'>>;
const fld = (kind: FieldSpec['kind']) => (name: string, label: string, x: FX = {}): FieldSpec => ({ name, label, kind, ...x });
export const f = {
  text: fld('text'), email: fld('email'), phone: fld('phone'), number: fld('number'), money: fld('money'), date: fld('date'), daterange: fld('daterange'), time: fld('time'),
  textarea: (name: string, label: string, x: FX = {}): FieldSpec => ({ name, label, kind: 'textarea', span: 'full', ...x }),
  switch: fld('switch'), checkbox: fld('checkbox'), password: fld('password'),
  select: (name: string, label: string, options: readonly string[], x: FX = {}): FieldSpec => ({ name, label, kind: 'select', options, ...x }),
  radio: (name: string, label: string, options: readonly string[], x: FX = {}): FieldSpec => ({ name, label, kind: 'radio', options, ...x }),
  checks: (name: string, label: string, options: readonly string[], x: FX = {}): FieldSpec => ({ name, label, kind: 'checks', options, span: 'full', ...x }),
  file: (name: string, label: string, x: FX = {}): FieldSpec => ({ name, label, kind: 'file', span: 'full', ...x }),
};

// ───────── KPI builders (computed from the generated rows) ─────────
const rowNum = (r: Row, key: string) => Number(r[key]) || 0;
export const k = {
  text: (label: string, value: string, hint?: string): Kpi => ({ label, value, hint }),
  count: (label: string, hint?: string): Kpi => ({ label, value: (rows) => fmtInt(rows.length), hint }),
  countWhere: (label: string, key: string, match: string | string[], hint?: string): Kpi => ({ label, value: (rows) => fmtInt(rows.filter((r) => (Array.isArray(match) ? match.includes(String(r[key])) : String(r[key]) === match)).length), hint }),
  sumMoney: (label: string, key: string, hint?: string): Kpi => ({ label, value: (rows) => fmtLakh(rows.reduce((a, r) => a + rowNum(r, key), 0)), hint }),
  sumExact: (label: string, key: string, hint?: string): Kpi => ({ label, value: (rows) => fmtMoney(rows.reduce((a, r) => a + rowNum(r, key), 0)), hint }),
  sum: (label: string, key: string, hint?: string): Kpi => ({ label, value: (rows) => fmtInt(rows.reduce((a, r) => a + rowNum(r, key), 0)), hint }),
  avg: (label: string, key: string, suffix = '', hint?: string): Kpi => ({ label, value: (rows) => `${rows.length ? (rows.reduce((a, r) => a + rowNum(r, key), 0) / rows.length).toFixed(1).replace(/\.0$/, '') : 0}${suffix}`, hint }),
  share: (label: string, key: string, match: string, hint?: string): Kpi => ({ label, value: (rows) => `${rows.length ? Math.round((rows.filter((r) => String(r[key]) === match).length / rows.length) * 100) : 0}%`, hint }),
};

// ───────── screen builders ─────────
export const list = (s: Omit<ListSpec, 'type'>): ListSpec => ({ type: 'list', ...s });
export const report = (s: Omit<ReportSpec, 'type'>): ReportSpec => ({ type: 'report', ...s });
export const form = (s: Omit<FormSpec, 'type'>): FormSpec => ({ type: 'form', ...s });
export const cards = (s: Omit<CardsSpec, 'type'>): CardsSpec => ({ type: 'cards', ...s });
export const tabs = (s: Omit<TabsSpec, 'type'>): TabsSpec => ({ type: 'tabs', ...s });
export const custom = (component: React.ComponentType<CustomProps>, banner?: Banner): CustomSpec => ({ type: 'custom', component, banner });

/** Code-splits a heavy custom screen so it only loads when the user opens that tab or route. */
export const lazyCustom = (
  loader: () => Promise<React.ComponentType<CustomProps>>,
  banner?: Banner,
): CustomSpec => ({
  type: 'custom',
  component: dynamic(loader, {
    loading: () => React.createElement(Skeleton, { className: 'h-64 w-full rounded-card' }),
  }),
  banner,
});

/** Banner for features whose backend has not been ported yet (map section 5 status column). */
export const previewBanner = (text: string, title = 'Design preview'): Banner => ({ variant: 'info', title, text });
