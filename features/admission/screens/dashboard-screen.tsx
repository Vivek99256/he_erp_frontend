'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { MetricCard } from '@/components/cards/cards';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { LazySection } from '@/components/ui/lazy-section';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/states';
import type { CustomProps } from '@/features/engine/types';
import { useLive } from '@/hooks/use-live';
import { fetchAdmissionDashboard } from '@/services/admission';

export function AdmissionDashboardScreen(_props: CustomProps) {
  const { ready, institute_id, syear } = useLive();
  const q = useQuery({
    queryKey: ['live', 'admission-dashboard', institute_id, syear],
    queryFn: fetchAdmissionDashboard,
    enabled: ready,
  });

  if (!ready || q.isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-card" />)}
        </div>
        <Skeleton className="h-64 w-full rounded-card" />
      </div>
    );
  }
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;

  // the backend sends { key: { label, count } }
  const metrics = Object.entries(q.data?.metrics ?? {}).map(([key, m]) => ({ key, label: m.label, count: m.count }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map((m) => <MetricCard key={m.key} label={m.label} value={String(m.count)} />)}
      </div>

      <LazySection minHeight={220}>
        <Card className="p-4">
          <h3 className="mb-3 text-sm font-semibold text-navy">Workflow Stage Summary</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {metrics.map((m) => (
              <div key={m.key} className="flex items-center justify-between gap-2 rounded-control border border-border px-3 py-2.5">
                <span className="text-sm font-medium text-foreground">{m.label}</span>
                <Badge variant="info" className="tabular">{m.count}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </LazySection>
    </div>
  );
}
