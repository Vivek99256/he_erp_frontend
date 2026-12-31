'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { SearchInput } from '@/components/ui/input';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Loading } from '@/features/finance/deposit/common';
import { useLive } from '@/hooks/use-live';
import { cn } from '@/lib/utils';
import { fetchNaacTree, type NaacNode } from '@/services/admin-naac';
import { NaacMetricEditor } from './naac-metric';

export function useNaacTree() {
  const { ready, institute_id } = useLive();
  return useQuery({ queryKey: ['live', 'naac-tree', institute_id], queryFn: fetchNaacTree, enabled: ready, staleTime: 0, retry: false });
}

/** NAAC: the criteria on the left, what the institute has filled in for the chosen one on the right. */
export function NaacScreen() {
  const tree = useNaacTree();
  const [selected, setSelected] = React.useState<number | null>(null);
  const [search, setSearch] = React.useState('');
  if (tree.isLoading || (!tree.data && !tree.error)) return <Loading />;
  if (tree.error || !tree.data) return <ErrorState description={(tree.error as Error)?.message ?? 'Could not load'} onRetry={() => tree.refetch()} />;
  if (!tree.data.length) return <Card><EmptyState title="No criteria" description="The NAAC criteria list is empty." /></Card>;

  const nodes = tree.data;
  const children = new Map<number, NaacNode[]>();
  nodes.forEach((n) => children.set(n.parent_id, [...(children.get(n.parent_id) ?? []), n]));
  const term = search.trim().toLowerCase();
  const matches = (n: NaacNode): boolean => !term || n.title.toLowerCase().includes(term) || (children.get(n.id) ?? []).some(matches);

  const branch = (parent: number, depth: number): React.ReactNode => (children.get(parent) ?? []).filter(matches).map((n) => {
    const kids = children.get(n.id) ?? [];
    const filled = [n.score !== null ? `Score ${n.score}` : '', n.written ? 'write-up' : '', n.files ? `${n.files}/${n.documents} files` : ''].filter(Boolean).join(' · ');
    const button = (
      <button type="button" onClick={() => setSelected(n.id)} aria-current={selected === n.id || undefined}
        className={cn('w-full rounded-control px-2 py-1.5 text-left text-sm hover:bg-primary-soft hover:text-primary', selected === n.id && 'bg-primary-soft font-semibold text-primary')}>
        {n.title}
        {filled && <span className="block text-support font-normal text-text-secondary">{filled}</span>}
      </button>
    );
    if (!kids.length) return <li key={n.id}>{button}</li>;
    return (
      <li key={n.id}>
        <details open={!!term || depth > 0 || undefined}>
          <summary className="cursor-pointer rounded-control px-1 py-1.5 text-sm font-semibold text-foreground">{n.title}</summary>
          <ul className="ml-2 border-l border-border pl-2">
            <li><button type="button" onClick={() => setSelected(n.id)} className={cn('w-full rounded-control px-2 py-1 text-left text-support text-text-secondary hover:text-primary', selected === n.id && 'bg-primary-soft font-semibold text-primary')}>Overview of this {n.level === 1 ? 'criterion' : 'section'}{filled ? ` · ${filled}` : ''}</button></li>
            {branch(n.id, depth + 1)}
          </ul>
        </details>
      </li>
    );
  });

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <Card className="space-y-2 p-3 lg:sticky lg:top-2 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto">
        <SearchInput aria-label="Search criteria" placeholder="Search criteria" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} />
        <ul className="max-h-80 overflow-y-auto lg:max-h-none">{branch(0, 0)}</ul>
      </Card>
      <div className="min-w-0">
        {selected ? <NaacMetricEditor key={selected} id={selected} onRemoved={() => setSelected(null)} /> : <Card><EmptyState title="Choose a criterion" description="Open a criterion on the left to enter its score, write-up and documents." /></Card>}
      </div>
    </div>
  );
}
