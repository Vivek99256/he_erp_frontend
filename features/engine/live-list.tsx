'use client';
import * as React from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { ServerQuery } from '@/components/tables/enterprise-data-table';
import { fmtInt } from '@/lib/mock/gen';
import { liveGet, type LiveList } from '@/lib/api/live';
import { useLive } from '@/hooks/use-live';
import { useLazyVisible } from '@/components/ui/lazy-section';
import { DataBlock } from './data-block';
import type { ListSpec, Row } from './types';

const useDebounced = <T,>(value: T, ms: number) => {
  const [v, setV] = React.useState(value);
  React.useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
};

/** A list backed by Laravel: search and paging happen on the server, so a 3,000-row class register stays fast. */
export function LiveListBody({ spec }: { spec: ListSpec }) {
  const live = spec.live!;
  const { ready, institute_id, syear } = useLive();
  const hostRef = React.useRef<HTMLDivElement>(null);
  const visible = useLazyVisible(hostRef);
  const [query, setQuery] = React.useState<ServerQuery>({ pageIndex: 0, pageSize: 25, sorting: [], globalFilter: '', columnFilters: [] });
  const search = useDebounced(query.globalFilter, 350);
  const q = useQuery({
    queryKey: ['live', live.path, institute_id, syear, query.pageIndex, query.pageSize, search],
    queryFn: () => liveGet<LiveList<Record<string, any>>>(live.path, { institute_id, syear, page: query.pageIndex + 1, per_page: query.pageSize, q: search }),
    placeholderData: keepPreviousData, enabled: ready && visible,
  });
  const rows = React.useMemo<Row[]>(() => (q.data?.data ?? []).map(live.map), [q.data, live.map]);
  const total = q.data?.meta.total ?? 0;
  const view = React.useMemo<ListSpec>(() => ({ ...spec, cols: live.cols, kpis: [{ label: live.totalLabel ?? 'Records', value: fmtInt(total), hint: search ? `Matching "${search}"` : undefined }], segments: undefined, chart: undefined, selectable: false, bulkActions: [] }), [spec, live, total, search]);
  return (
    <div ref={hostRef}>
      <DataBlock spec={view} rows={rows} loading={!ready || !visible || q.isLoading} error={q.isError ? (q.error as Error).message : null} onRetry={() => q.refetch()}
        server={{ pageCount: Math.max(1, q.data?.meta.last_page ?? 1), total, onQueryChange: setQuery }} />
    </div>
  );
}
