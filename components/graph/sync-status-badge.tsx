'use client';

/**
 * Knowledge Graph sync health badge — polls the MySQL-only sync-status endpoint
 * (GraphDrain::depth(), no Bolt round-trip, so this is safe to poll often) every
 * 30s. Mirrors k12's GraphSyncStatus.tsx (same role, same polling interval).
 */
import { useQuery } from '@tanstack/react-query';
import { CircleAlert, CircleCheck, Loader2 } from 'lucide-react';
import { useLive } from '@/hooks/use-live';
import { fetchSyncStatus } from '@/services/knowledge-graph-browser';

export function SyncStatusBadge() {
  const { ready } = useLive();
  const { data, isLoading } = useQuery({
    queryKey: ['live', 'kg-sync-status'],
    queryFn: fetchSyncStatus,
    enabled: ready,
    refetchInterval: 30_000,
  });

  if (!ready || isLoading || !data) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs text-text-secondary">
        <Loader2 className="size-3.5 animate-spin" /> Sync status
      </span>
    );
  }

  if (!data.enabled) {
    return <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs text-text-secondary">Sync disabled</span>;
  }

  if (data.healthy) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-2.5 py-1 text-xs font-medium text-success-fg">
        <CircleCheck className="size-3.5" /> Sync healthy
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-danger/30 bg-danger/10 px-2.5 py-1 text-xs font-medium text-danger-fg"
      title={`${data.nodes_pending} node(s), ${data.relationships_pending} relationship(s) pending; oldest ${data.stalled_minutes}m`}
    >
      <CircleAlert className="size-3.5" /> Sync backlog ({data.nodes_pending + data.relationships_pending})
    </span>
  );
}
