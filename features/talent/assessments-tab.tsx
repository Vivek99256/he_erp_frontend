'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Ban, Clock, Download, Eye, Pause, Pencil, Play, Plus, Send, Trash2, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { cancelSitting, deleteTest, extendSitting, fetchAssessments, fetchSitting, saveTest, sendTest, setTestStatus, type Question, type Sitting, type Test } from '@/services/candidate-assessments';
import { fetchCandidates, type RecruitmentData } from '@/services/recruitment';
import { downloadCsv } from '@/features/competency/csv';
import { Loading, Table, Td } from '@/features/competency/shared';
import type { Run } from './interviews-tab';
import { NONE, picks } from './posting-form';

const TEST_STATUS = { draft: ['Draft', 'neutral'], published: ['Published', 'success'], paused: ['Paused', 'warning'] } as const;
const SITTING = { invited: ['Sent', 'neutral'], started: ['Being taken', 'warning'], submitted: ['Finished', 'success'], cancelled: ['Cancelled', 'neutral'], expired: ['Link expired', 'neutral'] } as const;

export function AssessmentsTab({ data, run }: { data: RecruitmentData; run: Run }) {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'assessments'], queryFn: fetchAssessments, enabled: ready });
  const [edit, setEdit] = React.useState<Test | 'new' | null>(null);
  const [send, setSend] = React.useState<Test | null>(null);
  const [removing, setRemoving] = React.useState<Test | null>(null);
  const [view, setView] = React.useState<Sitting | null>(null);
  const [job, setJob] = React.useState(NONE);
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  const { tests, sittings } = q.data;
  const rows = sittings.filter((s) => job === NONE || String(s.job_id) === job);
  // Candidates of one opening, best average first.
  const ranking = job === NONE ? [] : Object.values(rows.filter((s) => s.status === 'submitted').reduce<Record<number, { name: string; scores: number[]; passed: number }>>((all, s) => {
    const c = (all[s.application_id] ??= { name: s.candidate, scores: [], passed: 0 });
    c.scores.push(s.percent ?? 0); c.passed += s.passed ? 1 : 0;
    return all;
  }, {})).map((c) => ({ ...c, average: Math.round(c.scores.reduce((a, b) => a + b, 0) / c.scores.length) })).sort((a, b) => b.average - a.average);

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-border p-3">
          <h2 className="font-semibold text-navy">Tests</h2>
          <Button onClick={() => setEdit('new')}><Plus />New test</Button>
        </div>
        {tests.length === 0 ? <EmptyState title="No tests" description="Write a multiple choice test, publish it, then send it to candidates." />
          : (
            <Table head={['Test', 'Job role', 'Round', 'Questions', 'Time', 'Pass mark', 'Status', 'Actions']}>
              {tests.map((t) => (
                <tr key={t.id}>
                  <Td className="font-medium text-navy">{t.title}</Td>
                  <Td>{t.jobrole ?? 'Any'}</Td>
                  <Td className="tabular">{t.round_no}</Td>
                  <Td className="tabular">{t.questions.length}</Td>
                  <Td className="whitespace-nowrap">{t.time_limit_minutes} min</Td>
                  <Td>{t.pass_percent}%</Td>
                  <Td><Badge variant={TEST_STATUS[t.status][1]}>{TEST_STATUS[t.status][0]}</Badge></Td>
                  <Td className="whitespace-nowrap">
                    {t.status === 'published' ? <>
                      <Button variant="ghost" size="icon-sm" aria-label={`Send ${t.title}`} onClick={() => setSend(t)}><Send /></Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`Pause ${t.title}`} onClick={() => run(() => setTestStatus(t.id, 'paused'))}><Pause /></Button>
                    </> : <Button variant="ghost" size="icon-sm" aria-label={`Publish ${t.title}`} onClick={() => run(() => setTestStatus(t.id, 'published'))}><Play /></Button>}
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${t.title}`} onClick={() => setEdit(t)}><Pencil /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Delete ${t.title}`} onClick={() => setRemoving(t)}><Trash2 /></Button>
                  </Td>
                </tr>
              ))}
            </Table>
          )}
      </Card>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <h2 className="mr-auto font-semibold text-navy">Candidate results</h2>
          <Select className="w-48" aria-label="Job opening" value={job} onValueChange={setJob} options={[{ value: NONE, label: 'Job: all' }, ...data.postings.map((p) => ({ value: String(p.id), label: p.title }))]} />
          <Button variant="outline" disabled={!rows.length} onClick={() => downloadCsv('assessment-results.csv', ['Candidate', 'Job opening', 'Test', 'Status', 'Score', 'Percent', 'Result', 'Left the page'],
            rows.map((s) => [s.candidate, s.job_title, s.test, SITTING[s.status][0], s.score === null ? '' : `${s.score}/${s.total}`, s.percent === null ? '' : String(s.percent), s.passed === null ? '' : s.passed ? 'Passed' : 'Not passed', String(s.away_count)]))}><Download />Export</Button>
        </div>
        {ranking.length > 0 && (
          <ol className="divide-y divide-border border-b border-border bg-background px-4 text-sm">
            {ranking.map((c, i) => <li key={i} className="flex justify-between py-1.5 text-navy"><span>{i + 1}. {c.name}</span><span className="tabular">{c.average}% average · passed {c.passed} of {c.scores.length}</span></li>)}
          </ol>
        )}
        {rows.length === 0 ? <EmptyState title="Nothing sent yet" description="Results appear here. Choose a job opening to see its candidates ranked." />
          : (
            <Table head={['Candidate', 'Test', 'Status', 'Score', 'Result', 'Actions']}>
              {rows.map((s) => (
                <tr key={s.id}>
                  <Td><span className="font-medium text-navy">{s.candidate}</span><span className="block text-support text-text-secondary">{s.job_title}</span></Td>
                  <Td>{s.test}</Td>
                  <Td><Badge variant={SITTING[s.status][1]}>{SITTING[s.status][0]}</Badge>
                    <span className="block text-support text-text-secondary">{s.status === 'invited' ? `Link until ${fmtDate(s.expires_at)}` : s.submitted_at ? fmtDate(s.submitted_at) : ''}</span></Td>
                  <Td className="tabular">{s.percent === null ? '-' : `${s.score}/${s.total} (${s.percent}%)`}{s.away_count > 0 && <span className="block text-support text-text-secondary">Left the page {s.away_count} times</span>}</Td>
                  <Td>{s.passed === null ? '-' : <Badge variant={s.passed ? 'success' : 'danger'}>{s.passed ? 'Passed' : 'Not passed'}</Badge>}</Td>
                  <Td className="whitespace-nowrap">
                    {s.status === 'submitted' && <Button variant="ghost" size="icon-sm" aria-label={`Answers of ${s.candidate}`} onClick={() => setView(s)}><Eye /></Button>}
                    {s.status === 'started' && <Button variant="ghost" size="sm" onClick={() => run(() => extendSitting(s.id, 10))}><Clock />10 more minutes</Button>}
                    {(s.status === 'invited' || s.status === 'started') && <Button variant="ghost" size="icon-sm" aria-label={`Cancel the link of ${s.candidate}`} onClick={() => run(() => cancelSitting(s.id))}><Ban /></Button>}
                  </Td>
                </tr>
              ))}
            </Table>
          )}
      </Card>
      {edit && <TestForm test={edit === 'new' ? null : edit} data={data} run={run} onClose={() => setEdit(null)} />}
      {send && <SendDialog test={send} run={run} onClose={() => setSend(null)} />}
      {view && <AnswersDialog sitting={view} onClose={() => setView(null)} />}
      <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} title="Delete this test?" description={removing?.title ?? ''} confirmLabel="Delete" destructive
        onConfirm={async () => { if (removing && await run(() => deleteTest(removing.id))) setRemoving(null); }} />
    </div>
  );
}

const blank = (): Question => ({ question: '', options: ['', ''], correct: 0, marks: 1 });

function TestForm({ test: t, data, run, onClose }: { test: Test | null; data: RecruitmentData; run: Run; onClose: () => void }) {
  const [v, setV] = React.useState({
    title: t?.title ?? '', jobrole_id: t?.jobrole_id ? String(t.jobrole_id) : NONE, round_no: String(t?.round_no ?? 1), time_limit_minutes: String(t?.time_limit_minutes ?? 30),
    pass_percent: String(t?.pass_percent ?? 50), instructions: t?.instructions ?? '',
  });
  const [questions, setQuestions] = React.useState<Question[]>(t?.questions.length ? t.questions : [blank()]);
  const [busy, setBusy] = React.useState(false);
  const set = (patch: Partial<typeof v>) => setV((s) => ({ ...s, ...patch }));
  const change = (i: number, patch: Partial<Question>) => setQuestions((all) => all.map((q, n) => (n === i ? { ...q, ...patch } : q)));
  const complete = v.title.trim() && questions.every((q) => q.question.trim() && q.options.every((o) => o.trim()));
  const save = async () => {
    setBusy(true);
    const ok = await run(() => saveTest(t?.id ?? null, {
      title: v.title.trim(), jobrole_id: v.jobrole_id === NONE ? null : Number(v.jobrole_id), round_no: Number(v.round_no) || 1, time_limit_minutes: Number(v.time_limit_minutes) || 30,
      pass_percent: Number(v.pass_percent) || 50, instructions: v.instructions || null, questions,
    }));
    setBusy(false);
    if (ok) onClose();
  };
  const num = (label: string, key: 'round_no' | 'time_limit_minutes' | 'pass_percent') => (
    <Field label={label} required>{(f) => <Input {...f} type="number" min={1} value={v[key]} onChange={(e) => set({ [key]: e.target.value })} />}</Field>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={t ? 'Edit test' : 'New test'} description="Multiple choice. Choose the round button beside the right option.">
        <div className="max-h-[65vh] space-y-3 overflow-y-auto px-0.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Title" required>{(f) => <Input {...f} maxLength={191} value={v.title} onChange={(e) => set({ title: e.target.value })} />}</Field>
            <Field label="Job role">{(f) => <Select {...f} value={v.jobrole_id} onValueChange={(jobrole_id) => set({ jobrole_id })} options={picks(data.options.roles, 'Any job role')} />}</Field>
            {num('Round', 'round_no')}
            {num('Time limit (minutes)', 'time_limit_minutes')}
            {num('Pass mark (%)', 'pass_percent')}
          </div>
          <Field label="Instructions">{(f) => <Textarea {...f} rows={2} maxLength={2000} value={v.instructions} onChange={(e) => set({ instructions: e.target.value })} />}</Field>
          {questions.map((q, i) => (
            <fieldset key={i} className="space-y-2 rounded-control border border-border p-3">
              <div className="flex items-center gap-2">
                <legend className="mr-auto text-sm font-semibold text-navy">Question {i + 1}</legend>
                <div className="w-24"><Input aria-label={`Marks of question ${i + 1}`} type="number" min={1} max={100} value={q.marks} onChange={(e) => change(i, { marks: Number(e.target.value) || 1 })} /></div>
                <span className="text-support text-text-secondary">marks</span>
                <Button variant="ghost" size="icon-sm" aria-label={`Remove question ${i + 1}`} disabled={questions.length === 1} onClick={() => setQuestions((a) => a.filter((_, n) => n !== i))}><Trash2 /></Button>
              </div>
              <Textarea aria-label={`Question ${i + 1}`} rows={2} maxLength={2000} value={q.question} onChange={(e) => change(i, { question: e.target.value })} placeholder="Question" />
              {q.options.map((o, k) => (
                <div key={k} className="flex items-center gap-2">
                  <input type="radio" name={`correct-${i}`} aria-label={`Option ${k + 1} is right`} checked={q.correct === k} onChange={() => change(i, { correct: k })} />
                  <div className="flex-1"><Input aria-label={`Option ${k + 1}`} maxLength={500} value={o} onChange={(e) => change(i, { options: q.options.map((x, n) => (n === k ? e.target.value : x)) })} placeholder={`Option ${k + 1}`} /></div>
                  <Button variant="ghost" size="icon-sm" aria-label={`Remove option ${k + 1}`} disabled={q.options.length <= 2}
                    onClick={() => change(i, { options: q.options.filter((_, n) => n !== k), correct: q.correct >= k && q.correct > 0 ? q.correct - 1 : q.correct })}><X /></Button>
                </div>
              ))}
              {q.options.length < 6 && <Button variant="ghost" size="sm" onClick={() => change(i, { options: [...q.options, ''] })}><Plus />Option</Button>}
            </fieldset>
          ))}
          <Button variant="outline" disabled={questions.length >= 50} onClick={() => setQuestions((a) => [...a, blank()])}><Plus />Add question</Button>
        </div>
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button loading={busy} disabled={!complete} onClick={save}>Save test</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SendDialog({ test, run, onClose }: { test: Test; run: Run; onClose: () => void }) {
  const candidates = useQuery({ queryKey: ['live', 'candidates'], queryFn: fetchCandidates });
  const [picked, setPicked] = React.useState<number[]>([]);
  const [days, setDays] = React.useState('7');
  const [busy, setBusy] = React.useState(false);
  const open = (candidates.data ?? []).filter((c) => !['hired', 'rejected'].includes(c.status));
  const send = async () => { setBusy(true); const ok = await run(() => sendTest(test.id, picked, Number(days) || 7)); setBusy(false); if (ok) onClose(); };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={`Send "${test.title}"`} description="Each candidate gets a real e-mail with a private link.">
        <div className="space-y-3">
          {!candidates.data ? <Loading /> : (
            <div className="max-h-72 divide-y divide-border overflow-y-auto rounded-control border border-border text-sm">
              {open.length === 0 && <p className="p-3 text-text-secondary">No candidates to send to.</p>}
              {open.map((c) => (
                <label key={c.id} className="flex items-center gap-2 px-3 py-2 text-navy">
                  <input type="checkbox" checked={picked.includes(c.id)} onChange={(e) => setPicked((s) => (e.target.checked ? [...s, c.id] : s.filter((i) => i !== c.id)))} />
                  <span>{c.first_name} {c.last_name}<span className="block text-support text-text-secondary">{c.job_title} · {c.email}</span></span>
                </label>
              ))}
            </div>
          )}
          <Field label="Link works for (days)">{(f) => <Input {...f} type="number" min={1} max={30} value={days} onChange={(e) => setDays(e.target.value)} />}</Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button loading={busy} disabled={!picked.length || picked.length > 50} onClick={send}><Send />Send to {picked.length}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AnswersDialog({ sitting, onClose }: { sitting: Sitting; onClose: () => void }) {
  const q = useQuery({ queryKey: ['live', 'sitting', sitting.id], queryFn: () => fetchSitting(sitting.id) });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={sitting.candidate} description={`${sitting.test} · ${sitting.percent}%`}>
        {q.isError ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : !q.data ? <Loading /> : (
          <ol className="max-h-[65vh] space-y-3 overflow-y-auto text-sm">
            {q.data.map((item, i) => (
              <li key={i}>
                <p className="font-medium text-navy">{i + 1}. {item.question}</p>
                <p className={item.chosen === item.correct ? 'text-success' : 'text-danger'}>{item.chosen === null || item.chosen === undefined ? 'Not answered' : item.options[item.chosen]}</p>
                {item.chosen !== item.correct && <p className="text-text-secondary">Right answer: {item.options[item.correct]}</p>}
              </li>
            ))}
          </ol>
        )}
      </DialogContent>
    </Dialog>
  );
}
