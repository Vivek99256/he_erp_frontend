'use client';
import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Database, Info } from 'lucide-react';
import { KpiCard } from '@/components/cards/kpi-card';
import { AnalyticsCard } from '@/components/cards/cards';
import { GroupedBars } from '@/components/charts/charts';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { useSession } from '@/hooks/use-session';
import { fetchBrainPage, saveBrainDecision, type BrainBlock, type BrainTreeNode } from '@/services/brain';

const ACTION_LABEL: Record<string, string> = { approved: 'Approve', rejected: 'Reject', in_progress: 'Start', done: 'Mark done' };
const words = (s: string) => s.replace('_', ' ').replace(/^./, (c) => c.toUpperCase());

function Tree({ nodes }: { nodes: BrainTreeNode[] }) {
  return (
    <ul className="space-y-1">{nodes.map((n, i) => (
      <li key={`${n.label}-${i}`} className="text-sm">
        {n.children?.length
          ? <details><summary className="cursor-pointer py-1 font-medium text-navy">{n.label}</summary><div className="ml-4 border-l border-border pl-3"><Tree nodes={n.children} /></div></details>
          : <span className="block py-0.5 text-text-secondary">{n.label}</span>}
      </li>
    ))}</ul>
  );
}

function Decisions({ block }: { block: Extract<BrainBlock, { type: 'decisions' }> }) {
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: (v: { key: string; status: string }) => saveBrainDecision(v.key, v.status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['live', 'brain-page'] }),
  });
  return (
    <div className="space-y-3">
      <h2 className="text-section text-navy">{block.title}</h2>
      {!block.ready && <Alert variant="info" title="Approval is not switched on">Choose a single institute. If it is already chosen, the decision table still has to be created by your administrator.</Alert>}
      {save.isError && <Alert variant="info" title="Could not save">{save.error.message}</Alert>}
      {block.items.map((i) => (
        <Card key={i.key} className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div className="min-w-0"><h3 className="text-card-title text-navy">{i.title}</h3><p className="mt-1 text-sm text-text-secondary">{i.detail}</p><p className="mt-1 text-support text-text-secondary">Owner: {i.owner}</p></div>
          <div className="flex items-center gap-2">
            <Badge variant="info">{words(i.status)}</Badge>
            {block.ready && i.actions.map((a) => <Button key={a} disabled={save.isPending} onClick={() => save.mutate({ key: i.key, status: a })}>{ACTION_LABEL[a]}</Button>)}
          </div>
        </Card>
      ))}
    </div>
  );
}

function Block({ block }: { block: BrainBlock }) {
  if (block.type === 'decisions') return <Decisions block={block} />;
  if (block.type === 'note') return <Card className="flex items-start gap-3 p-5"><Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden /><div><h3 className="text-card-title text-navy">{block.title}</h3><p className="mt-1 text-sm text-text-secondary">{block.text}</p></div></Card>;
  if (block.type === 'bars') return <AnalyticsCard title={block.title}><GroupedBars data={block.data} xKey="name" series={[{ key: 'value', label: block.label }]} /></AnalyticsCard>;
  if (block.type === 'tree') return <AnalyticsCard title={block.title}><Tree nodes={block.nodes} /></AnalyticsCard>;
  return (
    <AnalyticsCard title={block.title}>
      <div className="max-h-[28rem] overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-surface"><tr>{block.columns.map((c) => <th key={c} className="border-b border-border px-3 py-2 font-semibold text-navy">{c}</th>)}</tr></thead>
          <tbody>{block.rows.map((r, i) => <tr key={i} className="border-b border-border last:border-0">{r.map((v, j) => <td key={j} className="px-3 py-2 align-top">{v}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </AnalyticsCard>
  );
}

export function BrainBlocks({ page }: { page: string }) {
  const { data: session } = useSession(); const { ready, institute_id, syear } = useLive();
  const q = useQuery({ queryKey: ['live', 'brain-page', page, session?.user.id, institute_id, syear], queryFn: () => fetchBrainPage(page), enabled: ready });
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  if (!q.data) return <div className="space-y-4"><Skeleton className="h-28 w-full" /><Skeleton className="h-64 w-full" /></div>;
  return (
    <div className="space-y-6">
      {q.data.cards.length > 0 && <section aria-label="Key metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-3">{q.data.cards.map((c) => <KpiCard key={c.title} title={c.title} value={c.value} description={c.description} icon={<Database />} />)}</section>}
      {q.data.blocks.map((b, i) => <Block key={`${page}-${i}`} block={b} />)}
    </div>
  );
}
