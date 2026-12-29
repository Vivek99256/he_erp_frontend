'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, UserPlus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { fmtDate } from '@/lib/mock/gen';
import { fetchCycleOptions } from '@/services/competency-assessments';
import {
  assignTest, createTest, decideProposal, deleteTest, fetchAnswers, fetchAttempts, fetchProposals, fetchTest, fetchTestOptions, fetchTests,
  publishTest, type Marked, type TestRow,
} from '@/services/competency-tests';
import { toast } from '@/stores/toast-store';
import { Loading, PeoplePicker, Table, Td } from './shared';

const NONE = 'none';
const SUB = [['tests', 'Assessments'], ['results', 'Results'], ['proposals', 'Rating proposals']] as const;
const statusBadge = (s: TestRow['status']) => <Badge variant={s === 'published' ? 'success' : 'neutral'}>{s === 'superseded' ? 'Replaced' : s === 'published' ? 'Published' : 'Draft'}</Badge>;
const pct = (v: string | null) => (v === null ? '-' : `${Number(v)}%`);

export function MarkedAnswers({ result }: { result: Marked }) {
  return (
    <div className="space-y-3 text-sm">
      <p className="font-semibold text-navy">Score {pct(result.percent)} ({Number(result.total_score ?? 0)} of {Number(result.max_score ?? 0)} marks)</p>
      <ol className="space-y-2">
        {result.answers.map((a, i) => (
          <li key={i} className="rounded-control border border-border p-3">
            <p className="text-navy">{i + 1}. {a.question_text}</p>
            <p className="text-support text-text-secondary">{a.item_label}</p>
            <p>Answer: {a.selected_option ?? 'Not answered'} {a.selected_option === a.correct_option ? <Badge variant="success">Correct</Badge> : <Badge variant="danger">Wrong</Badge>}</p>
            {a.selected_option !== a.correct_option && <p className="text-text-secondary">Correct answer: {a.correct_option}</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Competency Assessments > Assessments: the written tests staff sit themselves. */
export function WrittenTests({ ready }: { ready: boolean }) {
  const qc = useQueryClient();
  const [sub, setSub] = React.useState<(typeof SUB)[number][0]>('tests');
  const tests = useQuery({ queryKey: ['live', 'tests'], queryFn: fetchTests, enabled: ready && sub === 'tests' });
  const attempts = useQuery({ queryKey: ['live', 'test-attempts'], queryFn: fetchAttempts, enabled: ready && sub === 'results' });
  const proposals = useQuery({ queryKey: ['live', 'test-proposals'], queryFn: fetchProposals, enabled: ready && sub === 'proposals' });
  const [writing, setWriting] = React.useState(false);
  const [viewing, setViewing] = React.useState<number | null>(null);
  const [assigning, setAssigning] = React.useState<number | null>(null);
  const [answersOf, setAnswersOf] = React.useState<number | null>(null);
  const [removing, setRemoving] = React.useState<TestRow | null>(null);
  const refresh = () => { for (const k of ['tests', 'test', 'test-attempts', 'test-proposals']) qc.invalidateQueries({ queryKey: ['live', k] }); };
  const run = async (action: () => Promise<{ message: string }>) => {
    try { const res = await action(); toast.success('Done', res.message); refresh(); } catch (err) { toast.error('Not done', (err as Error).message); }
  };
  const current = sub === 'tests' ? tests : sub === 'results' ? attempts : proposals;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={sub} onValueChange={(v) => setSub(v as typeof sub)}>
          <TabsList aria-label="Written tests">{SUB.map(([v, label]) => <TabsTrigger key={v} value={v}>{label}</TabsTrigger>)}</TabsList>
        </Tabs>
        <Button onClick={() => setWriting(true)}><Plus className="size-3.5" />New assessment</Button>
      </div>

      <Card className="overflow-hidden">
        {current.isError ? <ErrorState description={(current.error as Error).message} onRetry={() => current.refetch()} />
          : !current.data ? <Loading />
          : current.data.length === 0 ? <EmptyState title={sub === 'tests' ? 'No assessment yet' : sub === 'results' ? 'Nobody has taken one yet' : 'No rating proposals'} description="" />
          : sub === 'tests' ? (
            <Table head={['Assessment', 'Job role', 'Questions', 'Assigned', 'Taken', 'Status', 'Actions']}>
              {tests.data!.map((t) => (
                <tr key={t.id}>
                  <Td><button type="button" className="text-left font-medium text-navy hover:underline" onClick={() => setViewing(t.id)}>{t.title}</button></Td>
                  <Td>{t.jobrole ?? '-'}</Td><Td>{t.questions}</Td><Td>{t.assigned}</Td><Td>{t.attempts}</Td><Td>{statusBadge(t.status)}</Td>
                  <Td>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => run(() => publishTest(t.id, t.status !== 'published'))}>{t.status === 'published' ? 'Unpublish' : 'Publish'}</Button>
                      <Button size="sm" variant="outline" onClick={() => setAssigning(t.id)}><UserPlus className="size-3.5" />Assign</Button>
                      {t.attempts === 0 && <Button size="icon-sm" variant="ghost" aria-label={`Delete ${t.title}`} onClick={() => setRemoving(t)}><Trash2 /></Button>}
                    </div>
                  </Td>
                </tr>
              ))}
            </Table>
          ) : sub === 'results' ? (
            <Table head={['Person', 'Assessment', 'Score', 'Result', 'Submitted', '']}>
              {attempts.data!.map((a) => (
                <tr key={a.id}>
                  <Td>{a.name}</Td><Td>{a.title}</Td><Td>{pct(a.percent)}</Td>
                  <Td>{!a.submitted_at ? <Badge variant="warning">In progress</Badge> : a.pass_percent === null ? '-' : Number(a.percent) >= Number(a.pass_percent) ? <Badge variant="success">Passed</Badge> : <Badge variant="danger">Not passed</Badge>}</Td>
                  <Td>{a.submitted_at ? fmtDate(a.submitted_at) : '-'}</Td>
                  <Td>{a.submitted_at && <Button size="sm" variant="outline" onClick={() => setAnswersOf(a.id)}>Answers</Button>}</Td>
                </tr>
              ))}
            </Table>
          ) : (
            <Table head={['Person', 'Capability item', 'Evidence', 'Current level', 'Suggested level', 'Decision']}>
              {proposals.data!.map((p) => (
                <tr key={p.id}>
                  <Td>{p.name}</Td>
                  <Td><p className="text-navy">{p.item_label}</p><p className="text-support text-text-secondary">{p.competency}</p></Td>
                  <Td>{pct(p.scored_percent)} of {p.questions} questions</Td><Td>{p.current_rating ?? '-'}</Td><Td>{p.proposed_rating}</Td>
                  <Td>{p.status === 'pending' ? (
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => run(() => decideProposal(p.id, 'approve'))}>Approve</Button>
                      <Button size="sm" variant="ghost" onClick={() => run(() => decideProposal(p.id, 'reject'))}>Reject</Button>
                    </div>
                  ) : <Badge variant={p.status === 'rejected' ? 'neutral' : 'success'}>{p.status === 'auto_applied' ? 'Applied on pass' : p.status === 'approved' ? 'Approved' : 'Rejected'}</Badge>}</Td>
                </tr>
              ))}
            </Table>
          )}
      </Card>

      {writing && <AuthorDialog ready={ready} onClose={() => setWriting(false)} onSaved={refresh} />}
      {viewing !== null && <TestView id={viewing} onClose={() => setViewing(null)} />}
      {answersOf !== null && <AnswersView id={answersOf} onClose={() => setAnswersOf(null)} />}
      {assigning !== null && <Assign testId={assigning} onClose={() => setAssigning(null)} onSaved={refresh} />}
      <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} destructive title="Delete assessment?" confirmLabel="Delete"
        description={removing ? `"${removing.title}" will be removed.` : ''}
        onConfirm={() => { const t = removing; setRemoving(null); if (t) run(() => deleteTest(t.id)); }} />
    </>
  );
}

function TestView({ id, onClose }: { id: number; onClose: () => void }) {
  const record = useQuery({ queryKey: ['live', 'test', id], queryFn: () => fetchTest(id), gcTime: 0 });
  const t = record.data;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={t?.title ?? 'Assessment'} description={t ? `${t.jobrole ?? '-'} · ${t.time_limit_minutes ? `${t.time_limit_minutes} minutes` : 'untimed'} · pass ${pct(t.pass_percent)}` : undefined}>
        {record.isError ? <ErrorState description={(record.error as Error).message} onRetry={() => record.refetch()} /> : !t ? <Loading /> : (
          <div className="space-y-3 text-sm">
            <ol className="space-y-2">
              {t.questions.map((q, i) => (
                <li key={q.id} className="rounded-control border border-border p-3">
                  <p className="text-navy">{i + 1}. {q.question_text}</p><p className="text-support text-text-secondary">{q.item_label} · {q.max_score} mark(s)</p>
                  <ul className="mt-1">{q.options.map((o) => <li key={o} className={o === q.correct_option ? 'font-semibold text-navy' : ''}>{o === q.correct_option ? '✓ ' : '• '}{o}</li>)}</ul>
                </li>
              ))}
            </ol>
            {t.assigned.length > 0 && <div><h4 className="font-semibold text-navy">Assigned to</h4><p>{t.assigned.map((a) => `${a.name}${a.due_date ? ` (due ${fmtDate(a.due_date)})` : ''}`).join(', ')}</p></div>}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function AnswersView({ id, onClose }: { id: number; onClose: () => void }) {
  const record = useQuery({ queryKey: ['live', 'test-answers', id], queryFn: () => fetchAnswers(id), gcTime: 0 });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title="Answers">
        {record.isError ? <ErrorState description={(record.error as Error).message} onRetry={() => record.refetch()} /> : !record.data ? <Loading /> : <MarkedAnswers result={record.data} />}
      </DialogContent>
    </Dialog>
  );
}

function Assign({ testId, onClose, onSaved }: { testId: number; onClose: () => void; onSaved: () => void }) {
  const [due, setDue] = React.useState('');
  const options = useQuery({ queryKey: ['live', 'assessment-cycle-options'], queryFn: fetchCycleOptions });
  return (
    <PeoplePicker title="Assign this assessment" description="Staff in the job role already see it once it is published. Assign it to anyone else who should take it."
      people={options.data?.people ?? []} loading={!options.data} onClose={onClose}
      footer={<Field label="Due date">{(a) => <Input {...a} type="date" value={due} onChange={(e) => setDue(e.target.value)} />}</Field>}
      onSave={async (ids) => {
        try { const res = await assignTest(testId, ids, due); toast.success('Assigned', res.message); onSaved(); onClose(); } catch (err) { toast.error('Not assigned', (err as Error).message); }
      }} />
  );
}

interface Draft { key: number; item: number; text: string; options: string[]; correct: number; marks: string }

/** Write multiple-choice questions about what a job role requires. */
function AuthorDialog({ ready, onClose, onSaved }: { ready: boolean; onClose: () => void; onSaved: () => void }) {
  const options = useQuery({ queryKey: ['live', 'test-options'], queryFn: fetchTestOptions, enabled: ready, gcTime: 0 });
  const [v, setV] = React.useState({ role: NONE, competency: NONE, title: '', minutes: '', pass: '', open: false });
  const [questions, setQuestions] = React.useState<Draft[]>([]);
  const [error, setError] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const next = React.useRef(1);
  const set = (patch: Partial<typeof v>) => setV((s) => ({ ...s, ...patch }));
  const role = options.data?.roles.find((r) => String(r.id) === v.role);
  const competencies = Array.from(new Map((role?.items ?? []).map((i) => [i.competency_id, i.competency])));
  const items = (role?.items ?? []).filter((i) => v.competency === NONE || String(i.competency_id) === v.competency);
  const add = (item: number) => setQuestions((q) => [...q, { key: next.current++, item, text: '', options: ['', ''], correct: 0, marks: '1' }]);
  const edit = (key: number, patch: Partial<Draft>) => setQuestions((q) => q.map((x) => (x.key === key ? { ...x, ...patch } : x)));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!role || !v.title.trim() || !questions.length) return setError('Choose a job role, give a title and write at least one question.');
    setSaving(true); setError('');
    try {
      const res = await createTest({
        jobrole_id: role.id, title: v.title.trim(), time_limit_minutes: v.minutes, pass_percent: v.pass, is_open: v.open,
        questions: questions.map((q) => ({ kasba_item_id: q.item, question_text: q.text.trim(), options: q.options.map((o) => o.trim()).filter(Boolean), correct_option: q.options[q.correct]?.trim() ?? '', max_score: Number(q.marks) || 1 })),
      });
      toast.success('Draft saved', res.message); onSaved(); onClose();
    } catch (err) { setError((err as Error).message); } finally { setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title="New assessment" description={`Multiple-choice questions, marked automatically. Write at least ${options.data?.min_questions ?? 2} for each item you test.`}>
        {options.isError ? <ErrorState description={(options.error as Error).message} onRetry={() => options.refetch()} /> : !options.data ? <Loading /> : (
          <form onSubmit={submit} className="space-y-3" noValidate>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Job role" required>{(a) => <Select {...a} value={v.role} onValueChange={(r) => { set({ role: r, competency: NONE }); setQuestions([]); }} options={[{ value: NONE, label: 'Choose…' }, ...options.data.roles.map((r) => ({ value: String(r.id), label: `${r.name} (${r.items.length} items)` }))]} />}</Field>
              <Field label="What it covers">{(a) => <Select {...a} disabled={!role} value={v.competency} onValueChange={(competency) => { set({ competency }); setQuestions([]); }} options={[{ value: NONE, label: 'The whole job role' }, ...competencies.map(([id, name]) => ({ value: String(id), label: name }))]} />}</Field>
              <Field label="Title" required>{(a) => <Input {...a} value={v.title} onChange={(e) => set({ title: e.target.value })} />}</Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Minutes" helper="Blank: no limit">{(a) => <Input {...a} inputMode="numeric" value={v.minutes} onChange={(e) => set({ minutes: e.target.value })} />}</Field>
                <Field label="Pass %" helper="Blank: no pass mark">{(a) => <Input {...a} inputMode="numeric" value={v.pass} onChange={(e) => set({ pass: e.target.value })} />}</Field>
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.open} onChange={(e) => set({ open: e.target.checked })} />Open to everyone, not only this job role</label>

            {role && items.length === 0 && <p className="text-sm text-text-secondary">Nothing is mapped to this job role yet. Add requirements in Frameworks &amp; Requirements first.</p>}
            {items.map((item) => (
              <section key={item.id} className="space-y-2 rounded-control border border-border p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-navy">{item.item_label} <span className="text-support font-normal text-text-secondary">· {item.kasba_type} · {item.competency}</span></p>
                  <Button type="button" size="sm" variant="outline" onClick={() => add(item.id)}><Plus className="size-3.5" />Question</Button>
                </div>
                {questions.filter((q) => q.item === item.id).map((q) => (
                  <div key={q.key} className="space-y-2 rounded-control bg-background p-3">
                    <Textarea aria-label="Question" placeholder="What do you want to ask?" value={q.text} onChange={(e) => edit(q.key, { text: e.target.value })} />
                    {q.options.map((o, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <input type="radio" name={`correct-${q.key}`} checked={q.correct === i} onChange={() => edit(q.key, { correct: i })} aria-label={`Answer ${i + 1} is correct`} />
                        <Input aria-label={`Answer ${i + 1}`} placeholder={`Answer ${i + 1}`} value={o} maxLength={255} onChange={(e) => edit(q.key, { options: q.options.map((x, n) => (n === i ? e.target.value : x)) })} />
                      </div>
                    ))}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {q.options.length < 6 ? <Button type="button" size="sm" variant="ghost" onClick={() => edit(q.key, { options: [...q.options, ''] })}><Plus className="size-3.5" />Answer</Button> : <span />}
                      <label className="flex items-center gap-2 text-sm">Marks<Input className="w-20" inputMode="numeric" value={q.marks} onChange={(e) => edit(q.key, { marks: e.target.value })} /></label>
                      <Button type="button" size="icon-sm" variant="ghost" aria-label="Remove question" onClick={() => setQuestions((x) => x.filter((y) => y.key !== q.key))}><Trash2 /></Button>
                    </div>
                  </div>
                ))}
              </section>
            ))}

            {error && <p role="alert" className="text-sm text-danger-fg">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
              <Button type="submit" loading={saving}>Save draft</Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
