'use client';
import * as React from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { AnalyticsCard, MetricCard } from '@/components/cards/cards';
import { AreaTrend, Donut, GroupedBars } from '@/components/charts/charts';
import { EnterpriseDataTable, type ServerQuery } from '@/components/tables/enterprise-data-table';
import { Button } from '@/components/ui/button';
import { LazySection } from '@/components/ui/lazy-section';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { useMenu } from '@/hooks/use-menu';
import { toast } from '@/stores/toast-store';
import { iconFor } from '@/components/navigation/icon-map';
import type { ChartSpec, ColSpec, ListSpec, ReportSpec, Row } from './types';
import { buildColumns, filterOptions } from './rows';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Group rows for a chart. Date columns are grouped by month. */
function aggregate(rows: Row[], cols: ColSpec[], chart: ChartSpec) {
  const gcol = cols.find((c) => c.key === chart.groupBy);
  const groupLabel = (r: Row) => { const v = r[chart.groupBy]; if (gcol?.kind === 'date') { const d = new Date(String(v)); return `${String(d.getUTCFullYear()).slice(2)}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; } return String(v); };
  const agg = chart.value ?? { agg: 'count' as const };
  const groups = new Map<string, Row[]>();
  rows.forEach((r) => { const g = groupLabel(r); groups.set(g, [...(groups.get(g) ?? []), r]); });
  const keys = Array.from(groups.keys()).sort();
  const nice = (g: string) => (gcol?.kind === 'date' ? `${MONTHS[Number(g.slice(3)) - 1]} ${g.slice(0, 2)}` : g);
  const compute = (rs: Row[]) => { if (agg.agg === 'count') return rs.length; const vals = rs.map((r) => Number(r[agg.key]) || 0); const s = vals.reduce((a, b) => a + b, 0); return agg.agg === 'sum' ? s : rs.length ? Math.round((s / rs.length) * 10) / 10 : 0; };
  if (chart.splitBy) {
    const splits = Array.from(new Set(rows.map((r) => String(r[chart.splitBy!]))));
    return { data: keys.map((g) => ({ name: nice(g), ...Object.fromEntries(splits.map((s) => [s, compute((groups.get(g) ?? []).filter((r) => String(r[chart.splitBy!]) === s))])) })) as Record<string, string | number>[], series: splits.map((s) => ({ key: s, label: s })) };
  }
  return { data: keys.map((g) => ({ name: nice(g), value: compute(groups.get(g) ?? []) })) as Record<string, string | number>[], series: [{ key: 'value', label: chart.label ?? (agg.agg === 'count' ? 'Records' : agg.agg === 'sum' ? 'Total' : 'Average') }] };
}

export function ChartBlock({ rows, cols, chart, className }: { rows: Row[]; cols: ColSpec[]; chart: ChartSpec; className?: string }) {
  const { data, series } = React.useMemo(() => aggregate(rows, cols, chart), [rows, cols, chart]);
  return (
    <AnalyticsCard className={className} title={chart.title} description={chart.description}>
      {chart.kind === 'donut' ? <Donut data={data.map((d) => ({ name: String(d.name), value: Number(d.value) }))} />
        : chart.kind === 'area' ? <AreaTrend data={data} xKey="name" series={series} height={240} />
        : <GroupedBars data={data} xKey="name" series={series} height={240} stacked={chart.kind === 'stacked'} horizontal={chart.kind === 'hbar'} />}
    </AnalyticsCard>
  );
}

/** KPI row + segments + optional chart + table. Shared by list and report screens. */
export function DataBlock({ spec, rows, loading, error, onRetry, server }: { spec: ListSpec | ReportSpec; rows: Row[]; loading: boolean; error?: string | null; onRetry?: () => void; server?: { pageCount: number; total: number; onQueryChange: (q: ServerQuery) => void } }) {
  const router = useRouter(); const { items } = useMenu();
  const [segment, setSegment] = React.useState('__all');
  const columns = React.useMemo(() => buildColumns(spec.cols), [spec.cols]);
  const shown = React.useMemo(() => (spec.segments && segment !== '__all' ? rows.filter((r) => String(r[spec.segments!.key]) === segment) : rows), [rows, segment, spec.segments]);
  const filterCols = spec.cols.filter((c) => c.filter ?? (c.kind === 'pick' || c.kind === 'status'));
  const createTarget = spec.type === 'list' && spec.create ? items.find((i) => i.id === spec.create!.to || i.opId === spec.create!.to) : undefined;
  const open = (href: string | undefined, id: string, message: string) => (href ? router.push(href.replace('{id}', id)) : toast.info(message, 'Sample screen: no server is connected'));
  const iconOf = (n?: string) => { if (!n) return undefined; const I = iconFor(n); return <I />; };
  const rowActions = (spec.rowActions ?? [{ label: 'View details' }]).map((a) => ({ label: a.label, icon: iconOf(a.icon), destructive: a.destructive, onClick: (r: Row) => open(a.href, r.id, a.message ?? `${a.label}: ${String(r[spec.cols[0].key])}`) }));
  const bulk = (spec.bulkActions ?? [{ label: 'Export selected' }]).map((a) => ({ label: a.label, destructive: a.destructive, onClick: (rs: Row[]) => toast.success(a.message ?? a.label, `${rs.length} records (sample)`) }));
  const actions = [...(spec.actions ?? [])];

  return (
    <div className="space-y-4">
      {spec.kpis && spec.kpis.length > 0 && <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">{spec.kpis.slice(0, 4).map((kp) => <MetricCard key={kp.label} label={kp.label} value={typeof kp.value === 'function' ? kp.value(rows) : kp.value} hint={kp.hint} />)}</div>}
      {spec.chart && !loading && (
        <LazySection minHeight={260}>
          <ChartBlock rows={shown} cols={spec.cols} chart={spec.chart} />
        </LazySection>
      )}
      {spec.segments && (
        <Tabs value={segment} onValueChange={setSegment}>
          <TabsList className="max-w-full overflow-x-auto no-scrollbar" aria-label="Filter by status">
            <TabsTrigger value="__all">All <Badge variant="neutral" className="ml-1.5 px-1.5">{rows.length}</Badge></TabsTrigger>
            {spec.segments.values.map((v) => <TabsTrigger key={v} value={v}>{v} <Badge variant="neutral" className="ml-1.5 px-1.5">{rows.filter((r) => String(r[spec.segments!.key]) === v).length}</Badge></TabsTrigger>)}
          </TabsList>
        </Tabs>
      )}
      <LazySection minHeight={300}>
        <EnterpriseDataTable<Row>
          key={server ? 'server' : `${segment}-${rows.length}`}
          columns={columns} data={shown} getRowId={(r) => r.id} loading={loading} error={error} onRetry={onRetry} server={server} selectable={spec.selectable ?? true}
          exportName={spec.exportName ?? (spec.title ?? 'export').toLowerCase().replace(/\W+/g, '-')} searchPlaceholder={spec.searchPlaceholder}
          filters={filterCols.map((c) => ({ id: c.key, label: c.header, type: 'select' as const, options: filterOptions(c, rows) }))}
          toolbarExtra={<>{actions.map((a) => <Button key={a.label} variant={a.variant === 'primary' ? 'primary' : 'outline'} onClick={() => open(a.href, '', a.message ?? a.label)}>{iconOf(a.icon)}{a.label}</Button>)}{createTarget && spec.type === 'list' && spec.create && <Button asChild><Link href={createTarget.href}><Plus />{spec.create.label}</Link></Button>}</>}
          bulkActions={bulk} rowActions={rowActions} />
      </LazySection>
    </div>
  );
}
