'use client';
import * as React from 'react';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { useQuery } from '@tanstack/react-query';
import { Loading } from '@/features/competency/shared';

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const money = (n: number | string | null | undefined) => Number(n ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const label = (s: string) => s.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

export const Tiles = ({ items }: { items: [string, React.ReactNode][] }) => (
  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    {items.map(([name, value]) => <Card key={name} className="p-4"><p className="text-support text-text-secondary">{name}</p><p className="tabular text-2xl font-semibold text-navy">{value}</p></Card>)}
  </div>
);

export function MonthYear({ month, year, onMonth, onYear }: { month: string; year: number; onMonth: (m: string) => void; onYear: (y: number) => void }) {
  const now = new Date().getFullYear();
  return (
    <>
      <Select className="w-32" aria-label="Month" value={month} onValueChange={onMonth} options={MONTHS.map((m) => ({ value: m, label: m }))} />
      <Select className="w-32" aria-label="Year" value={String(year)} onValueChange={(y) => onYear(Number(y))} options={Array.from({ length: 7 }, (_, i) => String(now + 1 - i)).map((y) => ({ value: y, label: y }))} />
    </>
  );
}

/** Fetches, shows the loading and error states, and hands the data over. */
export function Load<T>({ name, get, children }: { name: unknown[]; get: () => Promise<T>; children: (data: T) => React.ReactNode }) {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'hr', ...name], queryFn: get, enabled: ready });
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  return <>{children(q.data)}</>;
}
