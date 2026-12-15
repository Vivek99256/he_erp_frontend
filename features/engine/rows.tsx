'use client';
import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Avatar } from '@/components/ui/avatar';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { dateBetween, emailFor, facultyName, fmtDate, fmtMoney, personName, phone, rngFor, type Rng } from '@/lib/mock/gen';
import type { ColSpec, Row } from './types';

const TEXT_POOL = ['Annual intake', 'Mid-term batch', 'Semester cohort', 'Scholarship round', 'Lab upgrade', 'Hall allocation', 'Vendor renewal', 'Orientation week', 'Audit follow-up', 'Policy review', 'Convocation prep', 'Grievance queue'];

function value(col: ColSpec, r: Rng, i: number, row: Row): unknown {
  if (col.gen) return col.gen(r, i, row);
  switch (col.kind) {
    case 'text': return col.options ? r.pick(col.options) : `${r.pick(TEXT_POOL)} #${i + 1}`;
    case 'person': {
      const name = col.faculty ? facultyName(r) : personName(r);
      const sub = col.sub ?? 'enrollment';
      row[`${col.key}__sub`] = Array.isArray(sub) ? r.pick(sub as readonly string[]) : sub === 'enrollment' ? `EIT26${r.int(1000, 9999)}` : sub === 'employee' ? `EMP-${r.int(100, 899)}` : sub === 'email' ? emailFor(name) : sub === 'phone' ? phone(r) : '';
      return name;
    }
    case 'id': return `${col.prefix ?? ''}${26000 + i * 3 + r.int(0, 2)}`;
    case 'pick': case 'status': return col.weights && col.options ? r.weighted(col.options, col.weights) : r.pick(col.options ?? ['-']);
    case 'money': return r.int(col.range?.[0] ?? 1000, col.range?.[1] ?? 50000);
    case 'num': return r.int(col.range?.[0] ?? 0, col.range?.[1] ?? 100);
    case 'pct': return r.int(col.range?.[0] ?? 55, col.range?.[1] ?? 100);
    case 'date': return dateBetween(r, col.between?.[0] ?? '2026-04-01', col.between?.[1] ?? '2026-12-31');
    case 'bool': return r.chance(0.7);
    case 'tags': { const o = col.options ?? []; const n = r.int(1, Math.min(3, o.length)); return [...o].sort(() => r.next() - 0.5).slice(0, n); }
    case 'phone': return phone(r);
    case 'email': return emailFor(personName(r));
  }
}

/** Deterministic rows for a column set. Same seed -> same table. */
export function genRows(cols: ColSpec[], count: number, seed: string): Row[] {
  const r = rngFor(seed);
  return Array.from({ length: count }, (_, i) => {
    const row: Row = { id: `${seed}-${i}` };
    for (const col of cols) row[col.key] = value(col, r, i, row);
    return row;
  });
}

/** Turn column specs into TanStack column definitions with EduVanta cell renderers. */
export function buildColumns(cols: ColSpec[]): ColumnDef<Row, any>[] {
  return cols.map((col): ColumnDef<Row, any> => {
    const base: ColumnDef<Row, any> = { accessorKey: col.key, header: col.header };
    const filterable = col.filter ?? (col.kind === 'pick' || col.kind === 'status');
    if (filterable) base.filterFn = 'equalsString';
    switch (col.kind) {
      case 'person': return { ...base, cell: ({ row }) => { const sub = row.original[`${col.key}__sub`] as string; return <div className="flex items-center gap-2.5"><Avatar name={String(row.original[col.key])} size="sm" /><div className="leading-tight"><p className="font-medium">{row.original[col.key]}</p>{sub && <p className="text-support text-subtle tabular">{sub}</p>}</div></div>; } };
      case 'id': return { ...base, cell: ({ getValue }) => <span className="tabular font-medium text-primary">{getValue<string>()}</span> };
      case 'status': return { ...base, cell: ({ getValue }) => <StatusBadge status={String(getValue())} /> };
      case 'money': return { ...base, cell: ({ getValue }) => <span className="tabular">{fmtMoney(getValue<number>())}</span> };
      case 'num': return { ...base, cell: ({ getValue }) => <span className="tabular">{new Intl.NumberFormat('en-IN').format(getValue<number>())}</span> };
      case 'pct': return { ...base, cell: ({ getValue }) => { const v = getValue<number>(); const low = col.warnBelow !== undefined && v < col.warnBelow; return <div className="flex w-32 items-center gap-2"><Progress value={v} tone={low ? 'danger' : 'primary'} label={`${col.header} ${v}%`} /><span className={`tabular text-support ${low ? 'font-semibold text-danger-fg' : ''}`}>{v}%</span></div>; } };
      case 'date': return { ...base, cell: ({ getValue }) => <span className="tabular text-subtle">{fmtDate(getValue<string>())}</span> };
      case 'bool': return { ...base, cell: ({ getValue }) => <StatusBadge status={getValue<boolean>() ? 'Yes' : 'No'} /> };
      case 'tags': return { ...base, enableSorting: false, cell: ({ getValue }) => <div className="flex flex-wrap gap-1">{(getValue<string[]>() ?? []).map((t) => <Badge key={t} variant="neutral">{t}</Badge>)}</div> };
      case 'phone': return { ...base, cell: ({ getValue }) => <span className="tabular">{getValue<string>()}</span> };
      case 'email': return { ...base, cell: ({ getValue }) => <span className="text-text-secondary">{getValue<string>()}</span> };
      default: return base;
    }
  });
}

/** Distinct values for a filterable column, used for the Filters popover. */
export function filterOptions(col: ColSpec, rows: Row[]) {
  const set = col.options ? [...col.options] : Array.from(new Set(rows.map((r) => String(r[col.key]))));
  return set.map((v) => ({ value: v, label: v }));
}
