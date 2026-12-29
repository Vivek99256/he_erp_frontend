'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import type { Task, Work } from '@/services/work';
import { Loading } from '@/features/competency/shared';
import { nice } from '@/features/talent/journey-dialog';
import { useRunAndReload } from '@/features/talent/use-run';

export const STATES = ['PENDING', 'IN-PROGRESS', 'ON HOLD', 'COMPLETED'];
export const STATE_WORDS: Record<string, string> = { PENDING: 'Pending', 'IN-PROGRESS': 'In progress', 'ON HOLD': 'On hold', COMPLETED: 'Completed' };
export const useWorkRun = () => useRunAndReload(['work']);
export const byId = (rows: { id: number; name: string }[]) => rows.map((r) => ({ value: String(r.id), label: r.name }));
export const today = () => new Date().toLocaleDateString('en-CA');
export const stateWords = (t: Task, data: Work) => data.statuses.find((s) => s.id === t.status_id)?.name ?? STATE_WORDS[t.state];

export function StateBadge({ task, data }: { task: Task; data: Work }) {
  const variant = task.approval === 'pending' ? 'warning' : task.overdue ? 'danger' : task.state === 'COMPLETED' ? 'success' : 'neutral';
  return <Badge variant={variant}>{task.approval === 'pending' ? 'Waiting approval' : task.approval === 'sent_back' ? 'Sent back' : task.overdue ? `Overdue · ${stateWords(task, data)}` : stateWords(task, data) ?? nice(task.state)}</Badge>;
}

export function Loaded<T>({ name, load, children }: { name: string; load: () => Promise<T>; children: (data: T) => React.ReactNode }) {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'work', name], queryFn: load, enabled: ready });
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  return <>{children(q.data)}</>;
}

export function Tiles({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {items.map(([label, value]) => <Card key={label} className="p-3"><p className="text-support text-text-secondary">{label}</p><p className="text-lg font-semibold tabular text-navy">{value}</p></Card>)}
    </div>
  );
}

export function Bars({ title, rows }: { title: string; rows: [string, number][] }) {
  const top = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <Card className="space-y-2 p-4">
      <h2 className="font-semibold text-navy">{title}</h2>
      {!rows.length && <p className="text-support text-text-secondary">Nothing yet.</p>}
      {rows.map(([label, value]) => (
        <div key={label} className="space-y-1">
          <div className="flex justify-between text-support"><span>{label}</span><span className="tabular">{value}</span></div>
          <div className="h-2 rounded-full bg-border"><div className="h-2 rounded-full bg-primary" style={{ width: `${(value / top) * 100}%` }} /></div>
        </div>
      ))}
    </Card>
  );
}
