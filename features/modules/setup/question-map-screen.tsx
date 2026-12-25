'use client';
import * as React from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { deleteQuestion, fetchPaperQuestions, fetchQuestionLookups, saveQuestions, type Paper, type PaperQuestion, type QuestionLookups } from '@/services/setup-screens';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { FormDialog } from '@/features/exam/common';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { useRefresh, useSave, useSetupQuery, type Errors } from './common';

const unique = (list: string[]) => [...new Set(list)].map((x) => ({ value: x, label: x }));

/** Exam & Question Master: pick a paper (date, medium, standard, subject), then list and add its questions. */
export function QuestionMapScreen() {
  const lookups = useSetupQuery(['question-lookups'], fetchQuestionLookups);
  const [v, setV] = React.useState<Paper>({ date: '', medium: '', standard: '', subject: '' });
  const [errors, setErrors] = React.useState<Errors>({});
  const [paper, setPaper] = React.useState<Paper | null>(null);
  if (!lookups.ready || lookups.isLoading) return <Loading />;
  if (lookups.error || !lookups.data) return <ErrorState description={(lookups.error as Error)?.message ?? 'Could not load'} onRetry={() => lookups.refetch()} />;
  const l = lookups.data;
  if (!l.subjects.length) return <Card><EmptyState title="No subjects to choose from" description="Learning outcome subjects have not been set up yet, so no paper can be chosen." /></Card>;
  const set = (k: keyof Paper, x: string) => {
    setV((s) => ({ ...s, [k]: x, ...(k === 'medium' ? { standard: '', subject: '' } : k === 'standard' ? { subject: '' } : {}) }));
    setPaper(null);
  };
  const search = (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Errors = {};
    if (!v.date) bad.date = 'Choose the exam date.';
    if (!v.medium) bad.medium = 'Choose a medium.';
    if (!v.standard) bad.standard = 'Choose a standard.';
    if (!v.subject) bad.subject = 'Choose a subject.';
    setErrors(bad);
    if (!Object.keys(bad).length) setPaper(v);
  };
  const inStandard = l.subjects.filter((s) => s.medium === v.medium && s.standard === v.standard);
  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={search} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
          <Field label="Exam date" required error={errors.date}>{(a) => <Input {...a} type="date" value={v.date} onChange={(e) => set('date', e.target.value)} />}</Field>
          <Field label="Medium" required error={errors.medium}>{(a) => <Select {...a} value={v.medium} onValueChange={(x) => set('medium', x)} options={unique(l.subjects.map((s) => s.medium))} placeholder="Choose a medium" />}</Field>
          <Field label="Standard" required error={errors.standard}>{(a) => <Select {...a} value={v.standard} onValueChange={(x) => set('standard', x)} options={unique(l.subjects.filter((s) => s.medium === v.medium).map((s) => s.standard))} placeholder="Choose a standard" disabled={!v.medium} />}</Field>
          <Field label="Subject" required error={errors.subject}>{(a) => <Select {...a} value={v.subject} onValueChange={(x) => set('subject', x)} options={inStandard.map((s) => ({ value: s.subject, label: s.label }))} placeholder="Choose a subject" disabled={!v.standard} />}</Field>
          <Button type="submit"><Search className="size-3.5" />Search</Button>
        </form>
      </Card>
      {paper ? <PaperQuestions key={JSON.stringify(paper)} paper={paper} lookups={l} /> : <Card><EmptyState title="Choose a paper" description="Pick the exam date, medium, standard and subject, then press Search to see its questions." /></Card>}
    </div>
  );
}

function PaperQuestions({ paper, lookups }: { paper: Paper; lookups: QuestionLookups }) {
  const refresh = useRefresh();
  const [adding, setAdding] = React.useState(false);
  const [removing, setRemoving] = React.useState<PaperQuestion | null>(null);
  const q = useSetupQuery(['questions', paper], () => fetchPaperQuestions(paper));
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  const indicators = lookups.indicators.filter((i) => i.medium === paper.medium && i.standard === paper.standard && i.subject === paper.subject);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">{q.data.length} question(s), {q.data.reduce((n, x) => n + Number(x.marks), 0)} marks in total.</p>
        <Button onClick={() => setAdding(true)} disabled={!indicators.length} title={indicators.length ? undefined : 'This subject has no learning outcomes yet'}><Plus className="size-3.5" />Add questions</Button>
      </div>
      {!indicators.length && <p className="text-support text-warning-fg">This subject has no learning outcomes yet, so questions cannot be added to it.</p>}
      {q.data.length === 0 ? <Card><EmptyState title="No questions for this paper" description="Add its questions and map each one to a learning outcome." /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[52rem]`}>
              <thead className={HEAD}><tr><th className={TH}>#</th><th className={TH}>Question title</th><th className={`${TH} text-right`}>Marks</th><th className={TH}>Learning outcome</th><th className={TH}>Exam type</th><th className={TH}>Exam code</th><th className={`${TH} w-20 text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {q.data.map((r, i) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className={TD}>{i + 1}</td>
                    <td className={`${TD} font-medium`}>{r.title}</td>
                    <td className={`${TD} text-right`}>{r.marks}</td>
                    <td className={`${TD} max-w-96`}>{r.indicator ?? '-'}</td>
                    <td className={TD}>{r.exam_type}</td>
                    <td className={TD}>{r.exam_code}</td>
                    <td className={`${TD} text-right`}><Button size="sm" variant="ghost" aria-label="Delete question" disabled={r.has_marks} title={r.has_marks ? 'Student marks are saved against it' : undefined} onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {adding && <AddQuestions paper={paper} examTypes={lookups.exam_types} indicators={indicators} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); refresh('questions'); }} />}
      <ConfirmDelete open={!!removing} noun="question" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Deleted', (await deleteQuestion(removing.id)).message); refresh('questions'); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

const blank = () => ({ title: '', marks: '', indicator_id: '' });

function AddQuestions({ paper, examTypes, indicators, onClose, onSaved }: { paper: Paper; examTypes: string[]; indicators: QuestionLookups['indicators']; onClose: () => void; onSaved: () => void }) {
  const [rows, setRows] = React.useState([blank()]);
  const [examType, setExamType] = React.useState('');
  const [examCode, setExamCode] = React.useState('');
  const { saving, errors, submit } = useSave();
  const change = (i: number, k: 'title' | 'marks' | 'indicator_id', x: string) => setRows((s) => s.map((r, j) => (j === i ? { ...r, [k]: x } : r)));
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await submit(() => saveQuestions({ ...paper, exam_type: examType, exam_code: examCode, questions: rows }))) onSaved();
  };
  return (
    <FormDialog open size="lg" title="Add questions" onClose={onClose} onSubmit={send} saving={saving}>
      <div className="max-h-[65vh] space-y-3 overflow-y-auto p-1">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Exam type" required error={errors.exam_type}>{(a) => <Select {...a} value={examType} onValueChange={setExamType} options={examTypes.map((x) => ({ value: x, label: x }))} placeholder="Choose a type" />}</Field>
          <Field label="Exam code" required error={errors.exam_code}>{(a) => <Input {...a} maxLength={50} value={examCode} onChange={(e) => setExamCode(e.target.value)} />}</Field>
        </div>
        {rows.map((r, i) => (
          <fieldset key={i} className="grid gap-3 rounded-card border border-border p-3 sm:grid-cols-[minmax(0,1fr)_6rem_auto]">
            <legend className="px-1 text-sm font-medium">Question {i + 1}</legend>
            <Field label="Question title" required error={errors[`questions.${i}.title`]}>{(a) => <Input {...a} maxLength={50} value={r.title} onChange={(e) => change(i, 'title', e.target.value)} />}</Field>
            <Field label="Marks" required error={errors[`questions.${i}.marks`]}>{(a) => <Input {...a} type="number" min={1} max={9999} value={r.marks} onChange={(e) => change(i, 'marks', e.target.value)} />}</Field>
            <Button type="button" size="sm" variant="ghost" className="self-end" aria-label={`Remove question ${i + 1}`} disabled={rows.length === 1} onClick={() => setRows((s) => s.filter((_, j) => j !== i))}><X className="size-3.5" /></Button>
            <div className="sm:col-span-3">
              <Field label="Learning outcome" required error={errors[`questions.${i}.indicator_id`]}>{(a) => <Select {...a} value={r.indicator_id} onValueChange={(x) => change(i, 'indicator_id', x)} options={indicators.map((x) => ({ value: String(x.id), label: x.indicator }))} placeholder="Choose a learning outcome" />}</Field>
            </div>
          </fieldset>
        ))}
        {errors.questions && <p role="alert" className="text-support text-danger-fg">{errors.questions}</p>}
        <Button type="button" size="sm" variant="outline" onClick={() => setRows((s) => [...s, blank()])}><Plus className="size-3.5" />Add another question</Button>
      </div>
    </FormDialog>
  );
}
