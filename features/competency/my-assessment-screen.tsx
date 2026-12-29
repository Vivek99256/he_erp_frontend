'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fetchMyTests, fetchPaper, saveAnswers, startTest, type Paper } from '@/services/competency-tests';
import { toast } from '@/stores/toast-store';
import { Loading, Table, Td } from './shared';
import { MarkedAnswers } from './written-tests';

/** People & Competency > My Growth > My Competency Assessment. */
export function MyAssessmentScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const [open, setOpen] = React.useState<number | null>(null);
  const list = useQuery({ queryKey: ['live', 'my-tests'], queryFn: fetchMyTests, enabled: ready && open === null });
  const paper = useQuery({ queryKey: ['live', 'my-paper', open], queryFn: () => fetchPaper(open as number), enabled: ready && open !== null, gcTime: 0, refetchOnWindowFocus: false });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['live', 'my-paper'] }); qc.invalidateQueries({ queryKey: ['live', 'my-tests'] }); };

  if (open !== null) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => setOpen(null)}><ArrowLeft className="size-3.5" />All my assessments</Button>
        <Card className="p-4">
          {paper.isError ? <ErrorState description={(paper.error as Error).message} onRetry={() => paper.refetch()} />
            : !paper.data ? <Loading /> : <Sitting key={paper.data.state} id={open} paper={paper.data} onChanged={refresh} />}
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">The assessments published for your job role or assigned to you: take them here and see your result.</p>
      <Card className="overflow-hidden">
        {list.isError ? <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />
          : !list.data ? <Loading />
          : list.data.length === 0 ? <EmptyState title="No assessment for you right now" description="" />
          : (
            <Table head={['Assessment', 'Questions', 'Time', 'Status', 'Score', '']}>
              {list.data.map((t) => (
                <tr key={t.id}>
                  <Td className="font-medium text-navy">{t.title}</Td><Td>{t.questions}</Td><Td>{t.time_limit_minutes ? `${t.time_limit_minutes} min` : 'No limit'}</Td>
                  <Td><Badge variant={t.state === 'submitted' ? 'success' : t.state === 'in_progress' ? 'warning' : 'neutral'}>{t.state === 'submitted' ? 'Submitted' : t.state === 'in_progress' ? 'In progress' : 'Not started'}</Badge></Td>
                  <Td>{t.percent === null ? '-' : `${Number(t.percent)}%`}</Td>
                  <Td><Button size="sm" variant="outline" onClick={() => setOpen(t.id)}>{t.state === 'submitted' ? 'Result' : t.state === 'in_progress' ? 'Continue' : 'Open'}</Button></Td>
                </tr>
              ))}
            </Table>
          )}
      </Card>
    </div>
  );
}

function Sitting({ id, paper, onChanged }: { id: number; paper: Paper; onChanged: () => void }) {
  const questions = paper.questions ?? [];
  const [answers, setAnswers] = React.useState<Record<number, string>>(() => Object.fromEntries(questions.filter((q) => q.selected).map((q) => [q.id, q.selected as string])));
  const [busy, setBusy] = React.useState(false);
  const [confirm, setConfirm] = React.useState(false);
  const [left, setLeft] = React.useState<number | null>(paper.seconds_left ?? null);
  const latest = React.useRef(answers);
  latest.current = answers;
  const sent = React.useRef(false);

  const send = async (submit: boolean) => {
    setBusy(true);
    try { const res = await saveAnswers(id, latest.current, submit); toast.success(submit ? 'Submitted' : 'Saved', res.message); if (submit) onChanged(); }
    catch (err) { sent.current = false; toast.error('Not saved', (err as Error).message); } finally { setBusy(false); }
  };

  // Count down from what the server said; at zero the answers are submitted once.
  React.useEffect(() => {
    if (paper.state !== 'in_progress' || paper.seconds_left === null || paper.seconds_left === undefined) return;
    const end = Date.now() + paper.seconds_left * 1000;
    const tick = () => {
      const s = Math.max(0, Math.round((end - Date.now()) / 1000));
      setLeft(s);
      if (s === 0 && !sent.current) { sent.current = true; void send(true); }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paper.state, paper.seconds_left]);

  if (paper.state === 'submitted' && paper.result) {
    return <div className="space-y-3"><h2 className="font-semibold text-navy">{paper.title}</h2><MarkedAnswers result={paper.result} /></div>;
  }
  if (paper.state === 'not_started') {
    return (
      <div className="space-y-3 text-sm">
        <h2 className="font-semibold text-navy">{paper.title}</h2>
        <p className="text-text-secondary">{paper.time_limit_minutes ? `You have ${paper.time_limit_minutes} minutes once you start. The time keeps running if you leave.` : 'There is no time limit. You can save and continue later.'}</p>
        <Button loading={busy} onClick={async () => { setBusy(true); try { await startTest(id); onChanged(); } catch (err) { toast.error('Not started', (err as Error).message); } finally { setBusy(false); } }}>Start assessment</Button>
      </div>
    );
  }

  const answered = Object.keys(answers).length;
  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-navy">{paper.title}</h2>
        <p className="tabular text-text-secondary">{answered} of {questions.length} answered{left !== null && ` · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left`}</p>
      </div>
      <ol className="space-y-3">
        {questions.map((q, i) => (
          <li key={q.id}>
            <fieldset className="rounded-control border border-border p-3">
              <legend className="px-1 text-navy">{i + 1}. {q.text}</legend>
              {q.options.map((o) => (
                <label key={o} className="flex items-center gap-2 py-1">
                  <input type="radio" name={`q-${q.id}`} checked={answers[q.id] === o} onChange={() => setAnswers((a) => ({ ...a, [q.id]: o }))} />{o}
                </label>
              ))}
            </fieldset>
          </li>
        ))}
      </ol>
      <div className="flex justify-end gap-2">
        <Button variant="outline" loading={busy} onClick={() => send(false)}>Save and continue later</Button>
        <Button disabled={busy} onClick={() => setConfirm(true)}>Submit assessment</Button>
      </div>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Submit assessment?" confirmLabel="Submit"
        description={`${questions.length - answered ? `${questions.length - answered} question(s) are not answered and will score nothing. ` : ''}You cannot change your answers after submitting.`}
        onConfirm={() => { setConfirm(false); void send(true); }} />
    </div>
  );
}
