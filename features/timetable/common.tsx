'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLive } from '@/hooks/use-live';
import { fetchTtLookups, type TtPeriod } from '@/services/timetable';
import { THEAD, th } from '@/features/hrms/shared';

/** Classes, divisions, lecturers, rooms and periods of the chosen institute. */
export function useTtLookups() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'tt-lookups'], queryFn: fetchTtLookups, enabled: ready });
  const d = q.data;
  return {
    ready, isLoading: q.isLoading, error: q.error as Error | null, refetch: q.refetch,
    standards: d?.standards ?? [], divisions: d?.divisions ?? [], teachers: d?.teachers ?? [], departments: d?.departments ?? [], rooms: d?.rooms ?? [], periods: d?.periods ?? [],
    days: d?.days ?? [], types: d?.types ?? [],
  };
}

export const DAY_ORDER = ['M', 'T', 'W', 'H', 'F', 'S'];
export const DAY_NAME: Record<string, string> = { M: 'Monday', T: 'Tuesday', W: 'Wednesday', H: 'Thursday', F: 'Friday', S: 'Saturday' };

/** Weekly grid: a row per period, a column per day. `render` draws what is in a cell; `onCell` makes cells clickable. */
export function WeekGrid<T extends { week_day: string; period_id: number }>({ periods, entries, render, onCell, empty = '' }: {
  periods: TtPeriod[]; entries: T[]; render: (e: T) => React.ReactNode; onCell?: (day: string, period: TtPeriod, items: T[]) => void; empty?: string;
}) {
  const by = new Map<string, T[]>();
  entries.forEach((e) => { const k = `${e.week_day}|${e.period_id}`; by.set(k, [...(by.get(k) ?? []), e]); });
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[56rem] table-fixed border-collapse text-left text-sm">
        <thead className={THEAD}>
          <tr><th className={`${th} w-32`}>Period</th>{DAY_ORDER.map((d) => <th key={d} className={th}>{DAY_NAME[d]}</th>)}</tr>
        </thead>
        <tbody>
          {periods.map((p) => (
            <tr key={p.id} className="border-b border-border align-top">
              <th scope="row" className="bg-background px-4 py-2.5 text-left font-medium text-navy">
                {p.title}
                {p.start_time && <span className="block text-support font-normal text-text-secondary tabular">{p.start_time} - {p.end_time}</span>}
              </th>
              {DAY_ORDER.map((d) => {
                const items = by.get(`${d}|${p.id}`) ?? [];
                const inner = items.length ? <div className="space-y-2">{items.map((e, i) => <div key={i}>{render(e)}</div>)}</div> : <span className="text-text-secondary">{empty}</span>;
                return (
                  <td key={d} className="border-l border-border p-0">
                    {onCell ? (
                      <button type="button" onClick={() => onCell(d, p, items)} aria-label={`${DAY_NAME[d]}, ${p.title}`} className="block min-h-16 w-full px-3 py-2 text-left hover:bg-primary-soft/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary">{inner}</button>
                    ) : <div className="min-h-12 px-3 py-2">{inner}</div>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
