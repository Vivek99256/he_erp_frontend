'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fetchAllExpenses, fetchMyExpenses, type Expenses } from '@/services/expenses';
import { Loading } from '@/features/competency/shared';
import { nice } from '@/features/talent/journey-dialog';
import { useRunAndReload } from '@/features/talent/use-run';

export const money = (v: unknown) => `₹${Number(v ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const useExpenseRun = () => useRunAndReload(['expenses']);
export const unclaimed = (a: { advance_amount: string; claimed_amount: string; status: string }) => (a.status === 'paid' ? Number(a.advance_amount) - Number(a.claimed_amount) : 0);

export const Status = ({ value }: { value: string }) => (
  <Badge variant={value === 'paid' || value === 'claimed' ? 'success' : value === 'rejected' ? 'danger' : value === 'draft' || value === 'cancelled' ? 'neutral' : 'warning'}>{nice(value)}</Badge>
);

export function Loaded({ mine, children }: { mine?: boolean; children: (data: Expenses) => React.ReactNode }) {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'expenses', mine ? 'mine' : 'all'], queryFn: mine ? fetchMyExpenses : fetchAllExpenses, enabled: ready });
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  return <>{children(q.data)}</>;
}
