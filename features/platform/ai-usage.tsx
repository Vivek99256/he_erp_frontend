'use client';
import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { AnalyticsCard, MetricCard } from '@/components/cards/cards';
import { AreaTrend, Donut, GroupedBars } from '@/components/charts/charts';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { Alert } from '@/components/ui/alert';
import { fmtInt, rngFor } from '@/lib/mock/gen';
import type { CustomProps } from '@/features/engine/types';
import { Page } from './shared';

const MODULES = ['Admissions', 'Finance', 'Examinations', 'Front desk', 'Library', 'Attendance'];
const MONEY = (n: number) => `$${n.toFixed(2)}`;

export function AiUsageScreen({ label }: CustomProps) {
  const { perModule, daily, totals } = React.useMemo(() => {
    const r = rngFor('platform|ai-usage');
    const perModule = MODULES.map((m, i) => { const requests = r.int(120, 1800) - i * 60; const tokens = requests * r.int(700, 1600); return { id: m, name: m, requests, tokens: Math.round(tokens / 1000), cost: Math.round((tokens / 1e6) * r.pick([4, 6, 9]) * 100) / 100 }; });
    const daily = Array.from({ length: 14 }, (_, i) => ({ name: `${i + 1} Dec`, Input: r.int(180, 420), Output: r.int(60, 160) }));
    const totals = { tokens: perModule.reduce((a, x) => a + x.tokens, 0), cost: perModule.reduce((a, x) => a + x.cost, 0), requests: perModule.reduce((a, x) => a + x.requests, 0) };
    return { perModule, daily, totals };
  }, []);
  const cols = React.useMemo<ColumnDef<(typeof perModule)[number], any>[]>(() => [
    { accessorKey: 'name', header: 'Module' },
    { accessorKey: 'requests', header: 'Requests', cell: ({ getValue }) => <span className="tabular">{fmtInt(getValue<number>())}</span> },
    { accessorKey: 'tokens', header: 'Tokens (thousands)', cell: ({ getValue }) => <span className="tabular">{fmtInt(getValue<number>())}</span> },
    { accessorKey: 'cost', header: 'Cost', cell: ({ getValue }) => <span className="tabular">{MONEY(getValue<number>())}</span> },
  ], []);
  return (
    <Page title={label} description="How much the AI features are used and what they cost. Figures below are invented examples.">
      <Alert variant="info" className="mb-4">No AI feature is running, so there is no real usage. This layout shows what would be tracked.</Alert>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Tokens this month" value={`${fmtInt(totals.tokens)}K`} />
        <MetricCard label="Cost this month" value={MONEY(totals.cost)} />
        <MetricCard label="Requests" value={fmtInt(totals.requests)} />
        <MetricCard label="Average reply time" value="2.4 s" />
      </div>
      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <AnalyticsCard title="Tokens per day" description="Thousands of tokens, last 14 days"><AreaTrend data={daily} xKey="name" series={[{ key: 'Input', label: 'Input' }, { key: 'Output', label: 'Output' }]} height={240} /></AnalyticsCard>
        <AnalyticsCard title="Cost per module" description="US dollars this month"><GroupedBars data={perModule.map((m) => ({ name: m.name, Cost: m.cost }))} xKey="name" series={[{ key: 'Cost', label: 'Cost' }]} height={240} /></AnalyticsCard>
      </div>
      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[22rem_1fr]">
        <AnalyticsCard title="Share of tokens" description="By module"><Donut data={perModule.map((m) => ({ name: m.name, value: m.tokens }))} /></AnalyticsCard>
        <EnterpriseDataTable columns={cols} data={perModule} getRowId={(m) => m.id} exportName="ai-usage" searchPlaceholder="Search modules..." pageSizes={[10]} />
      </div>
    </Page>
  );
}
