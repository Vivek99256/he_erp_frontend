'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fetchSimulations, finishSimulation, playSimulation, removeSimulation, saveSimulation, type Simulation } from '@/services/tools';
import { Loading, Table, Td } from '@/features/competency/shared';
import { RecordForm } from '@/features/talent/record-form';
import { useRunAndReload } from '@/features/talent/use-run';

const options = (...values: string[]) => values.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }));

export function SimulationsScreen() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'tools', 'simulations'], queryFn: fetchSimulations, enabled: ready });
  const run = useRunAndReload(['tools']);
  const [edit, setEdit] = React.useState<Simulation | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<Simulation | null>(null);
  const [playing, setPlaying] = React.useState<Simulation | null>(null);
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;

  return (
    <Card className="overflow-hidden">
      <div className="flex justify-end border-b border-border p-3"><Button onClick={() => setEdit('new')}><Plus />New simulation</Button></div>
      {!q.data.length ? <EmptyState title="No simulations yet" description="Upload a self-contained HTML page, or give the address of one." /> : (
        <Table head={['Title', 'Category', 'Difficulty', 'Status', 'My progress', 'Actions']}>
          {q.data.map((s) => (
            <tr key={s.id}>
              <Td className="font-medium text-navy">{s.title}<span className="block text-support font-normal text-text-secondary">{[s.tags, s.credit].filter(Boolean).join(' · ')}</span></Td>
              <Td>{s.category ?? '-'}</Td><Td className="capitalize">{s.difficulty}</Td><Td className="capitalize">{s.status}</Td>
              <Td>{s.progress === 'completed' ? 'Completed' : s.progress ? 'Started' : '-'}</Td>
              <Td className="whitespace-nowrap">
                <Button variant="ghost" size="icon-sm" aria-label={`Play ${s.title}`} onClick={() => setPlaying(s)}><Play /></Button>
                <Button variant="ghost" size="icon-sm" aria-label={`Edit ${s.title}`} onClick={() => setEdit(s)}><Pencil /></Button>
                <Button variant="ghost" size="icon-sm" aria-label={`Delete ${s.title}`} onClick={() => setRemoving(s)}><Trash2 /></Button>
              </Td>
            </tr>
          ))}
        </Table>
      )}
      {edit && (
        <RecordForm title={edit === 'new' ? 'New simulation' : 'Edit simulation'} description="Upload one .html file (up to 2 MB), or give an https address." onClose={() => setEdit(null)}
          initial={edit === 'new' ? { difficulty: 'intro', status: 'draft' } : { ...edit }}
          fields={[{ key: 'title', label: 'Title', required: true }, { key: 'category', label: 'Category' }, { key: 'tags', label: 'Tags' },
            { key: 'difficulty', label: 'Difficulty', type: 'select', options: options('intro', 'intermediate', 'advanced') }, { key: 'status', label: 'Status', type: 'select', options: options('draft', 'published', 'archived') },
            { key: 'file', label: 'HTML file', type: 'file', accept: '.html,.htm' }, { key: 'url', label: 'Or a web address (https)', type: 'url' }, { key: 'credit', label: 'Credit', type: 'area' }]}
          onSave={(values) => run(async () => saveSimulation(edit === 'new' ? null : edit.id, await values()))} />
      )}
      {playing && <Player simulation={playing} onClose={() => setPlaying(null)} />}
      <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} title="Delete this simulation?" description={removing?.title ?? ''} confirmLabel="Delete" destructive
        onConfirm={async () => { if (removing && await run(() => removeSimulation(removing.id))) setRemoving(null); }} />
    </Card>
  );
}

function Player({ simulation, onClose }: { simulation: Simulation; onClose: () => void }) {
  const q = useQuery({ queryKey: ['live', 'tools', 'simulation', simulation.id], queryFn: () => playSimulation(simulation.id), gcTime: 0 });
  const run = useRunAndReload(['tools']);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={simulation.title} description="">
        {q.isError ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : !q.data ? <Loading /> : (
          // No allow-same-origin: the page runs its scripts but cannot reach the ERP or the signed-in session.
          <iframe title={simulation.title} sandbox="allow-scripts allow-forms" {...(q.data.html ? { srcDoc: q.data.html } : { src: q.data.url ?? 'about:blank' })} className="h-[60vh] w-full rounded-control border border-border bg-white" />
        )}
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button onClick={async () => { if (await run(() => finishSimulation(simulation.id))) onClose(); }}><CheckCircle2 />Mark as completed</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
