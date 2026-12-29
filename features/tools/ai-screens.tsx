'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { saveRecord } from '@/services/records';
import { fetchAiRuns, fetchIngestions, ingest, type Ingestion } from '@/services/tools';
import { Loading, Table, Td } from '@/features/competency/shared';
import { RecordForm } from '@/features/talent/record-form';
import { useRunAndReload } from '@/features/talent/use-run';

/** Ingestion Engine: give it text, a text file or a web page; keep the findings worth keeping as signals. */
export function IngestionScreen() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'tools', 'ingestions'], queryFn: fetchIngestions, enabled: ready });
  const run = useRunAndReload(['tools', 'records']);
  const [adding, setAdding] = React.useState(false);
  const [kept, setKept] = React.useState<Set<string>>(new Set());
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  // The form of the Market Signals screen: a finding becomes one signal.
  const keep = async (source: Ingestion, i: number) => {
    const f = source.findings[i];
    const priority = ['Low', 'Medium', 'High'].includes(f.priority ?? '') ? f.priority : 'Medium';
    if (await run(() => saveRecord('signals', null, { title: (f.title || source.title).slice(0, 191), observed_event: f.detail ?? '', recommended_action: f.action ?? '', priority, review_status: 'New', source_title: source.title, source_url: source.source?.slice(0, 191) ?? '' }))) setKept((s) => new Set(s).add(`${source.id}-${i}`));
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button onClick={() => setAdding(true)}><Plus />Add a source</Button></div>
      {!q.data.length && <Card><EmptyState title="Nothing read yet" description="Paste text, upload a .txt file or give a public web address." /></Card>}
      {q.data.map((s) => (
        <Card key={s.id} className="overflow-hidden">
          <h2 className="border-b border-border p-3 font-semibold text-navy">{s.title}<span className="ml-2 text-support font-normal text-text-secondary">{fmtDate(s.created_at)} {s.source}</span></h2>
          {!s.findings.length ? <p className="p-3 text-sm text-text-secondary">No findings.</p> : (
            <Table head={['Finding', 'Suggested action', 'Priority', '']}>
              {s.findings.map((f, i) => (
                <tr key={i}>
                  <Td><span className="font-medium text-navy">{f.title}</span><span className="block text-support text-text-secondary">{f.detail}</span></Td>
                  <Td>{f.action}</Td><Td>{f.priority}</Td>
                  <Td><Button variant="outline" size="sm" disabled={kept.has(`${s.id}-${i}`)} onClick={() => keep(s, i)}>{kept.has(`${s.id}-${i}`) ? 'Added' : 'Add to signals'}</Button></Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      ))}
      {adding && <RecordForm title="Add a source" description="The offline model reads it. This can take a minute." onClose={() => setAdding(false)}
        fields={[{ key: 'title', label: 'Title', required: true }, { key: 'source', label: 'Web address (https)', type: 'url' }, { key: 'file', label: 'Or a text file', type: 'file', accept: '.txt,.csv,.md' }, { key: 'content', label: 'Or paste the text', type: 'area' }]}
        onSave={(values) => run(async () => ingest(await values()))} />}
    </div>
  );
}

export function AgentRunsScreen() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'tools', 'ai-runs'], queryFn: fetchAiRuns, enabled: ready });
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  return (
    <Card className="overflow-hidden">
      {!q.data.length ? <EmptyState title="The offline model has not been used here yet" description="" /> : (
        <Table head={['When', 'Task', 'By', 'Asked', 'Answer', 'Result', 'Seconds']}>
          {q.data.map((r) => (
            <tr key={r.id}>
              <Td>{fmtDate(r.created_at)}</Td><Td className="font-medium text-navy">{r.agent}</Td><Td>{r.user}</Td>
              <Td><span className="line-clamp-3 max-w-xs">{r.input}</span></Td>
              <Td><span className="line-clamp-3 max-w-xs">{r.output ?? r.error}</span></Td>
              <Td className="capitalize">{r.status}</Td><Td className="tabular">{(r.duration_ms / 1000).toFixed(1)}</Td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}
