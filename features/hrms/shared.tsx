'use client';
import * as React from 'react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';

export const Loading = () => <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>;

/** Card that shows skeleton / error / empty states around a table. */
export function TableCard({ loading, error, onRetry, empty, emptyTitle, emptyText, children }: {
  loading: boolean; error?: Error | null; onRetry?: () => void; empty: boolean; emptyTitle: string; emptyText: string; children: React.ReactNode;
}) {
  return (
    <Card className="overflow-hidden">
      {loading ? <Loading /> : error ? <ErrorState description={error.message} onRetry={onRetry} /> : empty ? <EmptyState title={emptyTitle} description={emptyText} /> : children}
    </Card>
  );
}

export const th = 'px-4 py-2.5';
export const THEAD = 'border-b border-border bg-background text-support font-semibold text-text-secondary';
export const today = () => new Date().toLocaleDateString('en-CA');
/** "2026-12-21 13:21:14" or ISO -> "13:21" */
export const hhmm = (s: string | null | undefined) => (s ? s.replace('T', ' ').slice(11, 16) : '-');
