'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, MessageSquare } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { fetchMyInterviewResume, fetchMyInterviews, saveFeedback, type Interview, type PanelSeat } from '@/services/interviews';
import { toast } from '@/stores/toast-store';
import { Loading, Table, Td } from '@/features/competency/shared';
import { INTERVIEW_STATUS, modeLabel } from './interviews-tab';
import { saveBase64 } from './save-file';

/** People & Competency > Talent Management > My Interviews: the panels I sit on. */
export function MyInterviewsScreen() {
  const { ready } = useLive();
  const list = useQuery({ queryKey: ['live', 'my-interviews'], queryFn: fetchMyInterviews, enabled: ready });
  const [giving, setGiving] = React.useState<Interview | null>(null);
  const resume = async (id: number) => { try { saveBase64(await fetchMyInterviewResume(id)); } catch (e) { toast.error((e as Error).message); } };
  const rows = list.data ?? [];

  return (
    <Card className="overflow-hidden">
      {list.isError ? <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />
        : !list.data ? <Loading />
        : rows.length === 0 ? <EmptyState title="No interviews" description="Interviews you are asked to take are listed here." />
        : (
          <Table head={['Candidate', 'When', 'Place', 'Status', 'Actions']}>
            {rows.map((i) => (
              <tr key={i.id}>
                <Td><span className="font-medium text-navy">{i.candidate}</span><span className="block text-support text-text-secondary">{i.job_title} · round {i.round_no}</span></Td>
                <Td className="whitespace-nowrap">{fmtDate(i.interview_date)} {i.interview_time}<span className="block text-support text-text-secondary">{i.duration} minutes</span></Td>
                <Td>{modeLabel(i.mode)}<span className="block text-support text-text-secondary">{i.location}</span>
                  {i.meeting_link && <a href={i.meeting_link} target="_blank" rel="noreferrer" className="block text-support text-primary underline">Join</a>}</Td>
                <Td><Badge variant={INTERVIEW_STATUS[i.status][1]}>{INTERVIEW_STATUS[i.status][0]}</Badge></Td>
                <Td className="whitespace-nowrap">
                  {i.has_resume && <Button variant="ghost" size="sm" onClick={() => resume(i.id)}><Download />Résumé</Button>}
                  {i.status !== 'cancelled' && <Button variant="outline" size="sm" onClick={() => setGiving(i)}><MessageSquare />Feedback</Button>}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      {giving && <FeedbackDialog interview={giving} onClose={() => setGiving(null)} />}
    </Card>
  );
}

function FeedbackDialog({ interview, onClose }: { interview: Interview; onClose: () => void }) {
  const qc = useQueryClient();
  const mine: PanelSeat | undefined = interview.panel.find((s) => s.mine);
  const [v, setV] = React.useState({
    technical_score: String(mine?.technical_score ?? ''), communication_score: String(mine?.communication_score ?? ''), recommendation: mine?.recommendation ?? 'hold',
    strengths: mine?.strengths ?? '', concerns: mine?.concerns ?? '', comments: mine?.comments ?? '',
  });
  const [busy, setBusy] = React.useState(false);
  const set = (patch: Partial<typeof v>) => setV((s) => ({ ...s, ...patch }));
  const save = async () => {
    setBusy(true);
    try {
      toast.success((await saveFeedback(interview.id, { ...v, technical_score: Number(v.technical_score), communication_score: Number(v.communication_score) })).message);
      qc.invalidateQueries({ queryKey: ['live', 'my-interviews'] });
      onClose();
    } catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  };
  const score = (label: string, key: 'technical_score' | 'communication_score') => (
    <Field label={label} required>{(f) => <Input {...f} type="number" min={1} max={10} value={v[key]} onChange={(e) => set({ [key]: e.target.value })} />}</Field>
  );
  const area = (label: string, key: 'strengths' | 'concerns' | 'comments') => (
    <Field label={label}>{(f) => <Textarea {...f} rows={2} maxLength={5000} value={v[key]} onChange={(e) => set({ [key]: e.target.value })} />}</Field>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={`Feedback: ${interview.candidate}`} description={interview.job_title ?? ''}>
        <div className="max-h-[65vh] space-y-3 overflow-y-auto px-0.5">
          <div className="grid gap-3 sm:grid-cols-3">
            {score('Technical score (1–10)', 'technical_score')}
            {score('Communication score (1–10)', 'communication_score')}
            <Field label="Recommendation" required>{(f) => <Select {...f} value={v.recommendation} onValueChange={(recommendation) => set({ recommendation })} options={[{ value: 'hire', label: 'Hire' }, { value: 'hold', label: 'Hold' }, { value: 'reject', label: 'Reject' }]} />}</Field>
          </div>
          {area('Key strengths (optional)', 'strengths')}
          {area('Areas of concern (optional)', 'concerns')}
          {area('Additional comments (optional)', 'comments')}
        </div>
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button loading={busy} disabled={!v.technical_score || !v.communication_score} onClick={save}>Save feedback</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
