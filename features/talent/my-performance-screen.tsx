'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { fetchMyPerformance, saveMyGoal, saveMyReview, type MyReview } from '@/services/performance';
import { Loading, Table, Td } from '@/features/competency/shared';
import type { Run } from './interviews-tab';
import { nice } from './journey-dialog';
import { RecordForm } from './record-form';
import { useRunAndReload } from './use-run';

/** People & Competency > Talent Management > My Performance. */
export function MyPerformanceScreen() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'my-performance'], queryFn: fetchMyPerformance, enabled: ready });
  const run = useRunAndReload(['my-performance']);
  const [open, setOpen] = React.useState<{ review: MyReview; side: 'self' | 'team' } | null>(null);
  const [goal, setGoal] = React.useState<{ id: number; progress: number; achieved_value: unknown } | null>(null);
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  const { mine, team, goals } = q.data;
  const reviews = (rows: MyReview[], side: 'self' | 'team') => (
    <Table head={[side === 'self' ? 'Cycle' : 'Employee', 'Stage', 'Due date', 'Self', 'Rating', 'Actions']}>
      {rows.map((r) => {
        const mineToDo = r.cycle_status !== 'closed' && r.stage === (side === 'self' ? 'self_review' : 'manager_review');
        return (
          <tr key={r.id}>
            <Td><span className="font-medium text-navy">{side === 'self' ? r.cycle : r.employee}</span>{side === 'team' && <span className="block text-support text-text-secondary">{r.cycle}</span>}</Td>
            <Td><Badge variant={r.stage === 'completed' ? 'success' : 'neutral'}>{nice(r.stage)}</Badge></Td>
            <Td>{r.due_date ? fmtDate(r.due_date) : '-'}</Td>
            <Td className="tabular">{r.self_rating ?? '-'}</Td>
            <Td>{r.overall_rating === null ? '-' : `${r.overall_rating} of ${r.scale} · ${r.overall_rating_label}`}{side === 'self' && r.manager_comments && <span className="block whitespace-pre-line text-support text-text-secondary">{r.manager_comments}</span>}</Td>
            <Td>{mineToDo && <Button size="sm" onClick={() => setOpen({ review: r, side })}>{side === 'self' ? 'Self review' : 'Review'}</Button>}</Td>
          </tr>
        );
      })}
    </Table>
  );

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <h2 className="border-b border-border p-3 font-semibold text-navy">My reviews</h2>
        {mine.length ? reviews(mine, 'self') : <EmptyState title="No reviews" description="Your review appears here when a cycle is launched." />}
      </Card>
      {team.length > 0 && <Card className="overflow-hidden"><h2 className="border-b border-border p-3 font-semibold text-navy">Reviews I give</h2>{reviews(team, 'team')}</Card>}
      <Card className="overflow-hidden">
        <h2 className="border-b border-border p-3 font-semibold text-navy">My goals</h2>
        {!goals.length ? <EmptyState title="No goals" description="Goals set for you are listed here." /> : (
          <Table head={['Goal', 'Due date', 'Progress', 'Status', 'Actions']}>
            {goals.map((g) => (
              <tr key={g.id}>
                <Td><span className="font-medium text-navy">{g.title}</span><span className="block text-support text-text-secondary">{[g.metric, g.target_value && `Target ${g.target_value}`].filter(Boolean).join(' · ')}</span></Td>
                <Td>{g.due_date ? fmtDate(String(g.due_date)) : '-'}</Td>
                <Td className="tabular">{g.progress}%</Td>
                <Td>{nice(g.status)}</Td>
                <Td>{!['cancelled', 'achieved', 'missed'].includes(g.status) && <Button variant="outline" size="sm" onClick={() => setGoal({ id: g.id, progress: g.progress, achieved_value: g.achieved_value })}>Update progress</Button>}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {open && <ReviewForm review={open.review} side={open.side} run={run} onClose={() => setOpen(null)} />}
      {goal && <RecordForm title="Update progress" fields={[{ key: 'progress', label: 'Progress (%)', type: 'number', required: true }, { key: 'achieved_value', label: 'Achieved so far' }]}
        initial={goal} onClose={() => setGoal(null)} onSave={(values) => run(async () => saveMyGoal(goal.id, await values()))} />}
    </div>
  );
}

function ReviewForm({ review: r, side, run, onClose }: { review: MyReview; side: 'self' | 'team'; run: Run; onClose: () => void }) {
  const prefix = side === 'self' ? 'self' : 'manager';
  const [rating, setRating] = React.useState((side === 'self' ? r.self_rating : r.manager_rating) ?? '');
  const [comments, setComments] = React.useState((side === 'self' ? r.self_comments : r.manager_comments) ?? '');
  const [busy, setBusy] = React.useState(false);
  const save = async (submit: boolean) => {
    setBusy(true);
    const ok = await run(() => saveMyReview(r.id, side, { [`${prefix}_rating`]: rating === '' ? null : Number(rating), [`${prefix}_comments`]: comments || null, submit }));
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={side === 'self' ? `Self review: ${r.cycle}` : `Review of ${r.employee}`} description="After submitting you cannot change it.">
        <div className="space-y-3 text-sm">
          {side === 'team' && <p className="text-navy">Self rating: {r.self_rating ?? '-'}<span className="block whitespace-pre-line text-text-secondary">{r.self_comments}</span></p>}
          <Field label={`Rating (out of ${r.scale})`} required>{(f) => <Input {...f} type="number" min={0} max={r.scale} step={0.5} value={rating} onChange={(e) => setRating(e.target.value)} />}</Field>
          <Field label="Comments">{(f) => <Textarea {...f} rows={5} maxLength={5000} value={comments} onChange={(e) => setComments(e.target.value)} />}</Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={busy} onClick={() => save(false)}>Save draft</Button>
            <Button loading={busy} disabled={rating === ''} onClick={() => save(true)}>Submit</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
