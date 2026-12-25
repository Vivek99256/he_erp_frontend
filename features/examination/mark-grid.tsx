'use client';
import * as React from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { controlBase } from '@/components/ui/field';
import { cn } from '@/lib/utils';
import type { Student } from './shared';

export interface GridCol { key: string; label: string; max: number }
export type GridValues = Record<string, Record<string, string>>;

export function cellError(v: string | undefined, max: number): string | null {
  if (v === undefined || v === '') return null;
  const n = Number(v);
  if (Number.isNaN(n)) return 'Enter a number';
  if (n < 0) return 'Cannot be negative';
  if (n > max) return `Maximum is ${max}`;
  return null;
}

/**
 * Editable students x components grid. Each cell is validated against its maximum; Enter moves down a row.
 * `extra` renders computed columns (total, grade, status) from a row's values.
 */
export function MarkGrid({ students, cols, values, absent, onChange, onAbsent, extraHeaders, extra, idPrefix, allowAbsent = true }: {
  students: Student[]; cols: GridCol[]; values: GridValues; absent?: Record<string, boolean>;
  onChange: (studentId: string, key: string, v: string) => void; onAbsent?: (studentId: string, v: boolean) => void;
  extraHeaders: string[]; extra: (s: Student, vals: Record<string, string>, isAbsent: boolean) => React.ReactNode[]; idPrefix: string; allowAbsent?: boolean;
}) {
  const move = (e: React.KeyboardEvent<HTMLInputElement>, row: number, col: number) => {
    if (e.key !== 'Enter' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const next = e.key === 'ArrowUp' ? row - 1 : row + 1;
    document.getElementById(`${idPrefix}-${next}-${col}`)?.focus();
  };
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] border-collapse text-sm">
        <thead>
          <tr className="border-b border-border bg-background text-left text-support text-text-secondary">
            <th scope="col" className="sticky left-0 z-10 w-14 bg-background px-3 py-2.5 font-medium">Roll</th>
            <th scope="col" className="sticky left-14 z-10 min-w-[11.25rem] bg-background px-3 py-2.5 font-medium">Student</th>
            {allowAbsent && <th scope="col" className="px-3 py-2.5 text-center font-medium">Absent</th>}
            {cols.map((c) => <th key={c.key} scope="col" className="px-3 py-2.5 text-right font-medium">{c.label}<span className="block font-normal text-subtle">out of {c.max}</span></th>)}
            {extraHeaders.map((h) => <th key={h} scope="col" className="px-3 py-2.5 text-right font-medium">{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {students.map((s, ri) => {
            const vals = values[s.id] ?? {}; const ab = !!absent?.[s.id];
            return (
              <tr key={s.id} className="border-b border-border last:border-0 hover:bg-background/60">
                <td className="sticky left-0 z-10 bg-surface px-3 py-2 tabular text-text-secondary">{s.roll}</td>
                <th scope="row" className="sticky left-14 z-10 bg-surface px-3 py-2 text-left font-medium"><span className="block">{s.name}</span><span className="block text-support font-normal text-subtle tabular">{s.enrollment}</span></th>
                {allowAbsent && <td className="px-3 py-2 text-center"><Checkbox aria-label={`Mark ${s.name} absent`} checked={ab} onCheckedChange={(v) => onAbsent?.(s.id, v === true)} /></td>}
                {cols.map((c, ci) => {
                  const err = cellError(vals[c.key], c.max);
                  return (
                    <td key={c.key} className="px-3 py-2 text-right">
                      <input id={`${idPrefix}-${ri}-${ci}`} type="number" inputMode="decimal" min={0} max={c.max} step="0.5" disabled={ab}
                        value={ab ? '' : vals[c.key] ?? ''} placeholder={ab ? 'AB' : '-'}
                        aria-label={`${s.name}, ${c.label}, out of ${c.max}`} aria-invalid={err ? true : undefined} title={err ?? undefined}
                        onChange={(e) => onChange(s.id, c.key, e.target.value)} onKeyDown={(e) => move(e, ri, ci)}
                        className={cn(controlBase, 'ml-auto h-8 w-20 px-2 text-right tabular [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none')} />
                      {err && <span className="mt-0.5 block text-[0.6875rem] text-danger-fg">{err}</span>}
                    </td>
                  );
                })}
                {extra(s, vals, ab).map((n, i) => <td key={i} className="px-3 py-2 text-right tabular">{n}</td>)}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
