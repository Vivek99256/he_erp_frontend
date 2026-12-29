'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Ban, Check, Pencil, Plus, UserX } from 'lucide-react';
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
import { closeInterview, fetchInterviews, saveInterview, type Interview } from '@/services/interviews';
import { fetchCandidates, type RecruitmentData } from '@/services/recruitment';
import { Loading, Table, Td } from '@/features/competency/shared';
import { NONE } from './posting-form';

export const INTERVIEW_STATUS = { scheduled: ['Scheduled', 'warning'], completed: ['Completed', 'success'], cancelled: ['Cancelled', 'danger'], no_show: ['Did not attend', 'neutral'] } as const;
const MODES = [{ value: 'in_person', label: 'In person' }, { value: 'online', label: 'Online' }, { value: 'phone', label: 'Phone' }];
export const modeLabel = (mode: string) => MODES.find((m) => m.value === mode)?.label ?? mode;
export type Run = (action: () => Promise<{ message: string }>) => Promise<boolean>;

export function InterviewsTab({ data, run }: { data: RecruitmentData; run: Run }) {
  const { ready } = useLive();
  const list = useQuery({ queryKey: ['live', 'interviews'], queryFn: fetchInterviews, enabled: ready });
  const [status, setStatus] = React.useState(NONE);
  const [edit, setEdit] = React.useState<Interview | 'new' | null>(null);
  const [cancelling, setCancelling] = React.useState<Interview | null>(null);
  const [scores, setScores] = React.useState<Interview | null>(null);
  const rows = (list.data ?? []).filter((i) => status === NONE || i.status === status);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-3">
        <Select className="w-48" aria-label="Status" value={status} onValueChange={setStatus} options={[{ value: NONE, label: 'Status: all' }, ...Object.entries(INTERVIEW_STATUS).map(([value, [label]]) => ({ value, label }))]} />
        <Button onClick={() => setEdit('new')}><Plus />Schedule interview</Button>
      </div>
      {list.isError ? <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />
        : !list.data ? <Loading />
        : rows.length === 0 ? <EmptyState title="No interviews" description="Schedule an interview for a candidate." />
        : (
          <Table head={['Candidate', 'Round', 'When', 'Place', 'Interviewers', 'Status', 'Actions']}>
            {rows.map((i) => (
              <tr key={i.id}>
                <Td><span className="font-medium text-navy">{i.candidate}</span><span className="block text-support text-text-secondary">{i.job_title}</span></Td>
                <Td className="tabular">{i.round_no}</Td>
                <Td className="whitespace-nowrap">{fmtDate(i.interview_date)} {i.interview_time}<span className="block text-support text-text-secondary">{i.duration} minutes</span></Td>
                <Td>{modeLabel(i.mode)}<span className="block text-support text-text-secondary">{i.location}</span></Td>
                <Td>
                  {i.panel.map((s) => s.name).join(', ')}
                  {i.panel.some((s) => s.done) && <button type="button" className="block text-support text-primary underline" onClick={() => setScores(i)}>Feedback {i.panel.filter((s) => s.done).length} of {i.panel.length}</button>}
                </Td>
                <Td><Badge variant={INTERVIEW_STATUS[i.status][1]}>{INTERVIEW_STATUS[i.status][0]}</Badge>{i.cancel_reason && <span className="block text-support text-text-secondary">{i.cancel_reason}</span>}</Td>
                <Td className="whitespace-nowrap">
                  {i.status === 'scheduled' && <>
                    <Button variant="ghost" size="icon-sm" aria-label={`Mark ${i.candidate} completed`} onClick={() => run(() => closeInterview(i.id, 'completed'))}><Check /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`${i.candidate} did not attend`} onClick={() => run(() => closeInterview(i.id, 'no_show'))}><UserX /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Change the interview of ${i.candidate}`} onClick={() => setEdit(i)}><Pencil /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Cancel the interview of ${i.candidate}`} onClick={() => setCancelling(i)}><Ban /></Button>
                  </>}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      {edit && <InterviewForm interview={edit === 'new' ? null : edit} data={data} run={run} onClose={() => setEdit(null)} />}
      {cancelling && <CancelDialog interview={cancelling} run={run} onClose={() => setCancelling(null)} />}
      {scores && (
        <Dialog open onOpenChange={(o) => !o && setScores(null)}>
          <DialogContent size="lg" title={`Feedback: ${scores.candidate}`} description={`Round ${scores.round_no}`}>
            <ul className="max-h-[60vh] divide-y divide-border overflow-y-auto text-sm">
              {scores.panel.map((s) => (
                <li key={s.user_id} className="py-2">
                  <p className="font-medium text-navy">{s.name}{!s.done && ' · not given yet'}</p>
                  {s.done && <p className="text-text-secondary">Technical {s.technical_score}/10 · Communication {s.communication_score}/10 · {s.recommendation}</p>}
                  {([['Strengths', s.strengths], ['Concerns', s.concerns], ['Comments', s.comments]] as const).filter(([, v]) => v).map(([label, v]) => <p key={label} className="whitespace-pre-line text-navy">{label}: {v}</p>)}
                </li>
              ))}
            </ul>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  );
}

function InterviewForm({ interview: i, data, run, onClose }: { interview: Interview | null; data: RecruitmentData; run: Run; onClose: () => void }) {
  const candidates = useQuery({ queryKey: ['live', 'candidates'], queryFn: fetchCandidates, enabled: !i });
  const [v, setV] = React.useState({
    application_id: i ? String(i.application_id) : NONE, round_no: String(i?.round_no ?? 1), interview_date: i?.interview_date ?? '', interview_time: i?.interview_time ?? '',
    duration: String(i?.duration ?? 30), mode: i?.mode ?? 'in_person', location: i?.location ?? '', meeting_link: i?.meeting_link ?? '', instructions: i?.instructions ?? '',
  });
  const [panel, setPanel] = React.useState<number[]>(i?.panel.map((s) => s.user_id) ?? []);
  const [notify, setNotify] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const set = (patch: Partial<typeof v>) => setV((s) => ({ ...s, ...patch }));
  const save = async () => {
    setBusy(true);
    const ok = await run(() => saveInterview(i?.id ?? null, {
      ...v, application_id: Number(v.application_id), round_no: Number(v.round_no) || 1, duration: Number(v.duration) || 30,
      location: v.location || null, meeting_link: v.meeting_link.trim() || null, instructions: v.instructions || null, interviewer_ids: panel, notify,
    }));
    setBusy(false);
    if (ok) onClose();
  };
  const text = (label: string, key: keyof typeof v, type = 'text', required = false) => (
    <Field label={label} required={required}>{(f) => <Input {...f} type={type} value={v[key]} onChange={(e) => set({ [key]: e.target.value })} />}</Field>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={i ? `Change interview: ${i.candidate}` : 'Schedule interview'} description="Interviewers see it on My Interviews and give their feedback there.">
        <div className="max-h-[65vh] space-y-3 overflow-y-auto px-0.5">
          <div className="grid gap-3 sm:grid-cols-2">
            {!i && <Field label="Candidate" required>{(f) => <Select {...f} value={v.application_id} onValueChange={(application_id) => set({ application_id })}
              options={[{ value: NONE, label: 'Choose' }, ...(candidates.data ?? []).filter((c) => !['hired', 'rejected'].includes(c.status)).map((c) => ({ value: String(c.id), label: `${c.first_name} ${c.last_name} · ${c.job_title ?? ''}` }))]} />}</Field>}
            {text('Round', 'round_no', 'number', true)}
            {text('Date', 'interview_date', 'date', true)}
            {text('Time', 'interview_time', 'time', true)}
            {text('Duration (minutes)', 'duration', 'number', true)}
            <Field label="Mode">{(f) => <Select {...f} value={v.mode} onValueChange={(mode) => set({ mode: mode as Interview['mode'] })} options={MODES} />}</Field>
            {text('Place', 'location')}
            {text('Meeting link', 'meeting_link', 'url')}
          </div>
          <Field label="Instructions for the candidate">{(f) => <Textarea {...f} rows={2} maxLength={5000} value={v.instructions} onChange={(e) => set({ instructions: e.target.value })} />}</Field>
          <fieldset>
            <legend className="mb-1 text-sm font-medium text-navy">Interviewers ({panel.length})</legend>
            <div className="max-h-40 divide-y divide-border overflow-y-auto rounded-control border border-border text-sm">
              {data.options.staff.map((s) => (
                <label key={s.id} className="flex items-center gap-2 px-3 py-1.5 text-navy">
                  <input type="checkbox" checked={panel.includes(s.id)} onChange={(e) => setPanel((x) => (e.target.checked ? [...x, s.id] : x.filter((n) => n !== s.id)))} />{s.name}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex items-center gap-2 text-sm text-navy"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />E-mail these details to the candidate</label>
        </div>
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button loading={busy} disabled={v.application_id === NONE || !v.interview_date || !v.interview_time || !panel.length} onClick={save}>Save interview</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CancelDialog({ interview, run, onClose }: { interview: Interview; run: Run; onClose: () => void }) {
  const [reason, setReason] = React.useState('');
  const [notify, setNotify] = React.useState(false);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Cancel the interview of ${interview.candidate}?`} description={`${fmtDate(interview.interview_date)} ${interview.interview_time}`}>
        <div className="space-y-3">
          <Field label="Reason" required helper="Kept here; it is not put in the e-mail.">{(f) => <Textarea {...f} rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
          <label className="flex items-center gap-2 text-sm text-navy"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />E-mail the candidate that it is cancelled</label>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Keep it</Button>
            <Button variant="destructive" disabled={!reason.trim()} onClick={async () => { if (await run(() => closeInterview(interview.id, 'cancelled', reason.trim(), notify))) onClose(); }}>Cancel interview</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
