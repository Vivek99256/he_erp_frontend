'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, Plus, Trash2, Printer } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Loading } from '@/features/hrms/shared';
import { FormDialog, Header, RowActions, run, TableCard, THEAD, th } from '@/features/inventory/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { fmtDate, fmtInt } from '@/lib/mock/gen';
import {
  deletePaper, deleteQuestion, fetchPaper, fetchPaperResults, fetchPapers, fetchQuestion, fetchQuestions, fetchTopics, savePaper, saveQuestion, type PaperRow, type WorkType, type QuestionOption, type QuestionRow,
} from '@/services/lms';
import { toast } from '@/stores/toast-store';
import { NONE, useLmsLookups, useScope, YES_NO } from './common';
import { useAssessLookups, useClassPick } from './assess-common';
import { AssessmentBlueprints } from './assessment-blueprints';
import { PaperTemplates, PrintPaperDialog } from './paper-templates';

const dash = (v: unknown) => (v === null || v === undefined || v === '' ? '-' : String(v));
const flag = (b: boolean) => (b ? '1' : '0');

/* ───────────── Question bank ───────────── */
interface QForm { type: string; chapter: string; topic: string; title: string; points: string; hint: string; description: string; answer: string; options: QuestionOption[] }
const blankOptions = (): QuestionOption[] => Array.from({ length: 4 }, () => ({ answer: '', feedback: null, correct: false }));
const blankQ = (chapter: string): QForm => ({ type: '1', chapter, topic: '', title: '', points: '1', hint: '', description: '', answer: '', options: blankOptions() });

/** The chapter a question bank is opened for from its course page; the bank then stays inside it. */
export interface FixedChapter { standard: number; subject: number; id: number; name: string }

export function QuestionBank({ fixed }: { fixed?: FixedChapter }) {
  const qc = useQueryClient();
  const sc = useScope('topic', 'subject');
  const standard = fixed?.standard ?? sc.standard;
  const subject = fixed?.subject ?? sc.subject;
  const have = !!fixed || sc.have;
  const chapterOptions = fixed ? [{ value: String(fixed.id), label: fixed.name }] : sc.chapterOptions;
  const { lk: al } = useAssessLookups();
  const [typeFilter, setTypeFilter] = React.useState(NONE);
  const [text, setText] = React.useState('');
  const params = { standard_id: standard, subject_id: subject, chapter_id: fixed?.id ?? sc.chapter, topic_id: sc.topic, type_id: typeFilter === NONE ? undefined : Number(typeFilter), q: text.trim() || undefined };
  const q = useQuery({ queryKey: ['live', 'lms-questions', params], queryFn: () => fetchQuestions(params), enabled: sc.ready && have });
  const types = al?.question_types ?? [];

  const [editing, setEditing] = React.useState<number | 'new' | null>(null);
  const [form, setForm] = React.useState<QForm>(blankQ(''));
  const [opening, setOpening] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<QuestionRow | null>(null);
  const topics = useQuery({ queryKey: ['live', 'lms-topics', 'for-question', form.chapter], queryFn: () => fetchTopics({ chapter_id: Number(form.chapter) }), enabled: sc.ready && !!editing && !!form.chapter });
  const hasOptions = types.find((t) => String(t.id) === form.type)?.has_options ?? false;
  const set = <K extends keyof QForm>(k: K, v: QForm[K]) => setForm((s) => ({ ...s, [k]: v }));
  const setOpt = (i: number, patch: Partial<QuestionOption>) => setForm((s) => ({ ...s, options: s.options.map((o, j) => (j === i ? { ...o, ...patch } : o)) }));

  const openNew = () => { setForm(blankQ(String(fixed?.id ?? sc.chapter ?? ''))); setEditing('new'); };
  const openEdit = async (r: QuestionRow) => {
    setOpening(true);
    try {
      const f = await fetchQuestion(r.id);
      const opts = f.options.length ? f.options : blankOptions();
      setForm({ type: String(f.question_type_id), chapter: f.chapter_id ? String(f.chapter_id) : '', topic: f.topic_id ? String(f.topic_id) : '', title: f.question_title, points: String(f.points), hint: f.hint_text ?? '', description: f.description ?? '', answer: f.answer ?? '', options: opts });
      setEditing(r.id);
    } catch (err) { toast.error('Could not open the question', (err as Error).message); } finally { setOpening(false); }
  };

  return (
    <div className="space-y-4">
      <Header note="Questions you can put in question papers. Multiple-choice questions need answer options." label="Add question" onAdd={openNew} disabled={!have} />
      <div className="space-y-3">
        {!fixed && sc.picker}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Question type">{(a) => <Select {...a} value={typeFilter} onValueChange={setTypeFilter} options={[{ value: NONE, label: 'All types' }, ...types.map((t) => ({ value: String(t.id), label: t.name }))]} />}</Field>
          <Field label="Search">{(a) => <Input {...a} value={text} onChange={(e) => setText(e.target.value)} placeholder="Words in the question" />}</Field>
        </div>
      </div>
      <TableCard loading={!sc.ready || (have && q.isLoading)} error={q.error as Error | null} onRetry={() => q.refetch()} empty={!have || (q.data ?? []).length === 0}
        emptyTitle={have ? 'No questions' : 'Choose a semester and subject'} emptyText={have ? `Add the first question for this ${fixed ? 'chapter' : 'subject'}.` : 'The questions of the subject you pick appear here.'}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular" style={{ minWidth: '52rem' }}>
            <thead className={THEAD}><tr><th className={th}>Question</th><th className={th}>Type</th><th className={th}>Chapter</th><th className={`${th} text-right`}>Marks</th><th className={`${th} text-right`}>In papers</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {(q.data ?? []).map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="max-w-md px-4 py-2.5"><span className="line-clamp-2 font-medium text-navy">{r.title || '-'}</span></td>
                  <td className="px-4 py-2.5"><Badge variant="neutral">{r.type_name}</Badge></td>
                  <td className="px-4 py-2.5">{[r.chapter, r.topic].filter(Boolean).join(' › ') || '-'}</td>
                  <td className="px-4 py-2.5 text-right">{r.points}</td>
                  <td className="px-4 py-2.5 text-right">{r.paper_count}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right"><RowActions noun="question" onEdit={() => openEdit(r)} onDelete={() => setRemoving(r)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      <FormDialog
        open={!!editing} title={editing === 'new' ? 'Add question' : 'Edit question'} size="lg" onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); setSaving(true);
          const body = {
            question_type_id: Number(form.type), standard_id: standard, subject_id: subject, chapter_id: form.chapter ? Number(form.chapter) : null, topic_id: form.topic ? Number(form.topic) : null,
            question_title: form.title, points: Number(form.points || 0), hint_text: form.hint || null, description: form.description || null, answer: hasOptions ? null : form.answer || null,
            options: hasOptions ? form.options.filter((o) => o.answer.trim()) : [],
          };
          const ok = await run(() => saveQuestion(editing && editing !== 'new' ? editing : null, body), qc, ['lms-questions', 'lms-outline'], 'Saved');
          setSaving(false); if (ok) setEditing(null);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Question type" required>{(a) => <Select {...a} value={form.type} onValueChange={(v) => set('type', v)} options={types.map((t) => ({ value: String(t.id), label: t.name }))} />}</Field>
          <Field label="Marks" required>{(a) => <Input {...a} type="number" min={0} max={1000} required value={form.points} onChange={(e) => set('points', e.target.value)} />}</Field>
          <Field label="Chapter">{(a) => <Select {...a} value={form.chapter || undefined} disabled={!!fixed} onValueChange={(v) => setForm((s) => ({ ...s, chapter: v === NONE ? '' : v, topic: '' }))} options={[{ value: NONE, label: 'No chapter' }, ...chapterOptions]} placeholder="No chapter" />}</Field>
          <Field label="Topic">{(a) => <Select {...a} value={form.topic || undefined} disabled={!form.chapter} onValueChange={(v) => set('topic', v === NONE ? '' : v)} options={[{ value: NONE, label: 'No topic' }, ...(topics.data ?? []).filter((t) => t.main_topic_id === 0).map((t) => ({ value: String(t.id), label: t.name }))]} placeholder="No topic" />}</Field>
          <Field label="Question" required className="sm:col-span-2">{(a) => <Textarea {...a} rows={3} required maxLength={20000} value={form.title} onChange={(e) => set('title', e.target.value)} />}</Field>
        </div>
        {hasOptions ? (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-foreground">Answer options</legend>
            <p className="text-support text-text-secondary">Tick every correct option. Empty options are ignored.</p>
            {form.options.map((o, i) => (
              <div key={i} className="grid items-center gap-2 sm:grid-cols-[auto_1fr_1fr_auto]">
                <Checkbox checked={o.correct} aria-label={`Option ${i + 1} is correct`} onCheckedChange={(v) => setOpt(i, { correct: v === true })} />
                <Input aria-label={`Option ${i + 1}`} value={o.answer} onChange={(e) => setOpt(i, { answer: e.target.value })} placeholder={`Option ${i + 1}`} maxLength={5000} />
                <Input aria-label={`Feedback for option ${i + 1}`} value={o.feedback ?? ''} onChange={(e) => setOpt(i, { feedback: e.target.value })} placeholder="Feedback (optional)" maxLength={5000} />
                <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove option ${i + 1}`} disabled={form.options.length <= 2} onClick={() => setForm((s) => ({ ...s, options: s.options.filter((_, j) => j !== i) }))}><Trash2 className="size-3.5 text-danger-fg" /></Button>
              </div>
            ))}
            {form.options.length < 12 && <Button type="button" size="sm" variant="outline" onClick={() => setForm((s) => ({ ...s, options: [...s.options, { answer: '', feedback: null, correct: false }] }))}><Plus className="size-3.5" />Add option</Button>}
          </fieldset>
        ) : (
          <Field label="Model answer" helper="Shown to the teacher when checking this question.">{(a) => <Textarea {...a} rows={3} maxLength={20000} value={form.answer} onChange={(e) => set('answer', e.target.value)} />}</Field>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Hint">{(a) => <Input {...a} maxLength={5000} value={form.hint} onChange={(e) => set('hint', e.target.value)} />}</Field>
          <Field label="Explanation">{(a) => <Input {...a} maxLength={250} value={form.description} onChange={(e) => set('description', e.target.value)} />}</Field>
        </div>
      </FormDialog>
      {opening && <p className="text-support text-text-secondary" role="status">Opening question...</p>}
      <ConfirmDelete open={!!removing} noun="question" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteQuestion(removing.id), qc, ['lms-questions', 'lms-outline'], 'Deleted'); }} />
    </div>
  );
}

/* ───────────── Question papers ───────────── */
interface PForm {
  name: string; desc: string; standard: string; subject: string; open: string; close: string; timed: string; minutes: string; attempts: string;
  shuffle: string; feedback: string; answers: string; published: string; questions: number[];
}
const blankP: PForm = { name: '', desc: '', standard: '', subject: '', open: '', close: '', timed: '1', minutes: '30', attempts: '0', shuffle: '0', feedback: '1', answers: '0', published: '1', questions: [] };

function Results({ id, onClose }: { id: number | null; onClose: () => void }) {
  const q = useQuery({ queryKey: ['live', 'lms-paper-results', id], queryFn: () => fetchPaperResults(id!), enabled: id !== null });
  return (
    <Dialog open={id !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={q.data ? `Results: ${q.data.paper.name}` : 'Results'} description="Every attempt students have made on this paper." size="lg">
        {q.isLoading ? <Loading /> : q.error ? <Alert variant="danger">{(q.error as Error).message}</Alert> : (q.data?.attempts.length ?? 0) === 0 ? <p className="py-6 text-center text-sm text-text-secondary">No student has attempted this paper yet.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm tabular" style={{ minWidth: '36rem' }}>
              <thead className={THEAD}><tr><th className={th}>Student</th><th className={th}>Enrolment</th><th className={`${th} text-right`}>Right</th><th className={`${th} text-right`}>Wrong</th><th className={`${th} text-right`}>Marks</th><th className={th}>Date</th></tr></thead>
              <tbody className="divide-y divide-border">
                {q.data!.attempts.map((a) => (
                  <tr key={a.id}><td className="px-4 py-2.5 font-medium text-navy">{a.student}</td><td className="px-4 py-2.5">{dash(a.enrollment_no)}</td><td className="px-4 py-2.5 text-right">{a.right}</td><td className="px-4 py-2.5 text-right">{a.wrong}</td>
                    <td className="px-4 py-2.5 text-right">{a.marks} / {a.total_marks} <span className="text-text-secondary">({a.percent}%)</span></td><td className="px-4 py-2.5">{a.attempted_on ? fmtDate(a.attempted_on) : '-'}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Online exam papers, or the papers worksheets and projects are sent from (those have no timing or attempts). */
export function QuestionPapers({ type }: { type?: WorkType }) {
  const online = !type;
  const noun = type ? `${type} paper` : 'question paper';
  const qc = useQueryClient();
  const { ready, lk } = useLmsLookups();
  const pick = useClassPick({ allDivisions: false });
  const params = { standard_id: pick.standard, subject_id: pick.subject };
  const q = useQuery({ queryKey: ['live', 'lms-papers', type ?? 'online', params], queryFn: () => fetchPapers(params, type), enabled: ready });

  const [editing, setEditing] = React.useState<number | 'new' | null>(null);
  const [form, setForm] = React.useState<PForm>(blankP);
  const [locked, setLocked] = React.useState(0);
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<PaperRow | null>(null);
  const [results, setResults] = React.useState<number | null>(null);
  const [printing, setPrinting] = React.useState<number | null>(null);
  const [search, setSearch] = React.useState('');
  const set = <K extends keyof PForm>(k: K, v: PForm[K]) => setForm((s) => ({ ...s, [k]: v }));
  const stdOptions = pick.stdOptions;
  const subOptions = (lk?.subjects ?? []).filter((x) => String(x.standard_id) === form.standard).map((x) => ({ value: String(x.subject_id), label: x.name }));
  const bank = useQuery({ queryKey: ['live', 'lms-questions', 'picker', form.standard, form.subject], queryFn: () => fetchQuestions({ standard_id: Number(form.standard), subject_id: Number(form.subject) }), enabled: ready && !!editing && !!form.standard && !!form.subject });
  const shown = (bank.data ?? []).filter((r) => !search.trim() || r.title.toLowerCase().includes(search.trim().toLowerCase()));
  const marks = (bank.data ?? []).filter((r) => form.questions.includes(r.id)).reduce((s, r) => s + r.points, 0);

  const openNew = () => { setForm({ ...blankP, standard: pick.standard ? String(pick.standard) : '', subject: pick.subject ? String(pick.subject) : '' }); setLocked(0); setSearch(''); setEditing('new'); };
  const openEdit = async (r: PaperRow) => {
    try {
      const f = await fetchPaper(r.id, type);
      setForm({
        name: f.paper_name, desc: f.paper_desc ?? '', standard: String(f.standard_id), subject: String(f.subject_id), open: f.open_date ?? '', close: f.close_date ?? '', timed: flag(f.timelimit_enable), minutes: String(f.time_allowed || 30),
        attempts: String(f.attempt_allowed), shuffle: flag(f.shuffle_question), feedback: flag(f.show_feedback), answers: flag(f.result_show_ans), published: flag(f.show_hide), questions: f.questions.map((x) => x.id),
      });
      setLocked(f.attempts); setSearch(''); setEditing(r.id);
    } catch (err) { toast.error('Could not open the paper', (err as Error).message); }
  };
  const toggle = (id: number, on: boolean) => set('questions', on ? [...form.questions, id] : form.questions.filter((x) => x !== id));

  return (
    <div className="space-y-4">
      <Header note={online ? 'Online exams: pick questions from the question bank, set when students can attempt and how long they get.' : `${type === 'worksheet' ? 'Worksheet' : 'Project'} papers: pick the questions from the question bank. Send a paper to students from the first tab.`} label={`Add ${noun}`} onAdd={openNew} />
      {pick.picker}
      <TableCard loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={(q.data ?? []).length === 0} emptyTitle={`No ${noun}s`} emptyText={online ? 'Add a question paper to start an online exam.' : `Add a ${noun} before sending one to students.`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular" style={{ minWidth: '58rem' }}>
            <thead className={THEAD}><tr><th className={th}>Paper</th><th className={th}>Semester and subject</th>{online && <th className={th}>Open</th>}<th className={`${th} text-right`}>Questions</th><th className={`${th} text-right`}>Marks</th>{online && <><th className={`${th} text-right`}>Time</th><th className={`${th} text-right`}>Attempts</th></>}<th className={th}>Status</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {(q.data ?? []).map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5 font-medium text-navy">{r.paper_name}</td>
                  <td className="px-4 py-2.5">{r.standard}<div className="text-support text-text-secondary">{dash(r.subject)}</div></td>
                  {online && <td className="px-4 py-2.5">{r.open_date ? fmtDate(r.open_date) : 'Any time'}{r.close_date && <div className="text-support text-text-secondary">to {fmtDate(r.close_date)}</div>}</td>}
                  <td className="px-4 py-2.5 text-right">{fmtInt(r.total_ques)}</td><td className="px-4 py-2.5 text-right">{fmtInt(r.total_marks)}</td>
                  {online && <><td className="px-4 py-2.5 text-right">{r.timelimit_enable ? `${r.time_allowed} min` : 'No limit'}</td><td className="px-4 py-2.5 text-right">{fmtInt(r.attempts)}</td></>}
                  <td className="px-4 py-2.5"><StatusBadge status={r.show_hide ? 'Published' : 'Draft'} /></td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    {online && <Button size="sm" variant="ghost" aria-label="View results" onClick={() => setResults(r.id)}><BarChart3 className="size-3.5" /></Button>}
                    <Button size="sm" variant="ghost" aria-label={`Print ${r.paper_name}`} onClick={() => setPrinting(r.id)}><Printer className="size-3.5" /></Button>
                    <RowActions noun={noun} onEdit={() => openEdit(r)} onDelete={() => setRemoving(r)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      <FormDialog
        open={!!editing} title={`${editing === 'new' ? 'Add' : 'Edit'} ${noun}`} size="lg" onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault();
          if (form.questions.length === 0) { toast.error('Not saved', 'Choose at least one question.'); return; }
          setSaving(true);
          const body = {
            paper_name: form.name, paper_desc: form.desc || null, standard_id: Number(form.standard), subject_id: Number(form.subject), open_date: form.open || null, close_date: form.close || null,
            timelimit_enable: online && form.timed === '1', time_allowed: online && form.timed === '1' ? Number(form.minutes) : null, attempt_allowed: Number(form.attempts || 0),
            shuffle_question: form.shuffle === '1', show_feedback: form.feedback === '1', result_show_ans: form.answers === '1', show_hide: form.published === '1', question_ids: form.questions,
          };
          const ok = await run(() => savePaper(editing && editing !== 'new' ? editing : null, body, type), qc, ['lms-papers', 'lms-questions'], 'Saved');
          setSaving(false); if (ok) setEditing(null);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Paper name" required className="sm:col-span-2">{(a) => <Input {...a} required maxLength={250} value={form.name} onChange={(e) => set('name', e.target.value)} />}</Field>
          <Field label="Semester" required>{(a) => <Select {...a} value={form.standard || undefined} disabled={locked > 0} onValueChange={(v) => setForm((s) => ({ ...s, standard: v, subject: '', questions: [] }))} options={stdOptions} placeholder="Choose a semester" />}</Field>
          <Field label="Subject" required>{(a) => <Select {...a} value={form.subject || undefined} disabled={!form.standard || locked > 0} onValueChange={(v) => setForm((s) => ({ ...s, subject: v, questions: [] }))} options={subOptions} placeholder="Choose a subject" />}</Field>
          {online && <>
          <Field label="Opens on">{(a) => <Input {...a} type="date" value={form.open} onChange={(e) => set('open', e.target.value)} />}</Field>
          <Field label="Closes on">{(a) => <Input {...a} type="date" min={form.open || undefined} value={form.close} onChange={(e) => set('close', e.target.value)} />}</Field>
          <Field label="Time limit">{(a) => <Select {...a} value={form.timed} onValueChange={(v) => set('timed', v)} options={YES_NO} />}</Field>
          <Field label="Minutes allowed" required={form.timed === '1'}>{(a) => <Input {...a} type="number" min={1} max={1440} disabled={form.timed !== '1'} required={form.timed === '1'} value={form.minutes} onChange={(e) => set('minutes', e.target.value)} />}</Field>
          <Field label="Attempts allowed" helper="0 means unlimited.">{(a) => <Input {...a} type="number" min={0} max={100} value={form.attempts} onChange={(e) => set('attempts', e.target.value)} />}</Field>
          <Field label="Published">{(a) => <Select {...a} value={form.published} onValueChange={(v) => set('published', v)} options={YES_NO} />}</Field>
          <Field label="Shuffle questions">{(a) => <Select {...a} value={form.shuffle} onValueChange={(v) => set('shuffle', v)} options={YES_NO} />}</Field>
          <Field label="Show feedback">{(a) => <Select {...a} value={form.feedback} onValueChange={(v) => set('feedback', v)} options={YES_NO} />}</Field>
          <Field label="Show correct answers in result">{(a) => <Select {...a} value={form.answers} onValueChange={(v) => set('answers', v)} options={YES_NO} />}</Field>
          </>}
          {!online && <Field label="Published">{(a) => <Select {...a} value={form.published} onValueChange={(v) => set('published', v)} options={YES_NO} />}</Field>}
          <Field label="Description" className="sm:col-span-2">{(a) => <Textarea {...a} rows={2} maxLength={2000} value={form.desc} onChange={(e) => set('desc', e.target.value)} />}</Field>
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-foreground">Questions <span className="font-normal text-text-secondary">· {form.questions.length} chosen · {marks} marks</span></legend>
          {locked > 0 && <Alert variant="warning">Students have already attempted this paper ({locked}), so its questions, class and subject are locked.</Alert>}
          {!form.standard || !form.subject ? <p className="text-support text-text-secondary">Choose a semester and subject to see its questions.</p> : bank.isLoading ? <Loading /> : (bank.data ?? []).length === 0 ? <p className="text-support text-text-secondary">This subject has no questions yet. Add them in the question bank first.</p> : (
            <>
              <Input aria-label="Search questions" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search questions" />
              <div className="max-h-64 space-y-1 overflow-y-auto rounded-control border border-border p-2">
                {shown.map((r: QuestionRow) => (
                  <label key={r.id} className="flex items-start gap-2 px-1 py-1 text-sm">
                    <Checkbox className="mt-0.5" disabled={locked > 0} checked={form.questions.includes(r.id)} onCheckedChange={(v) => toggle(r.id, v === true)} />
                    <span className="flex-1">{r.title || '-'}<span className="ml-2 text-support text-text-secondary">{r.type_name} · {r.points} mark{r.points === 1 ? '' : 's'}</span></span>
                  </label>
                ))}
              </div>
            </>
          )}
        </fieldset>
      </FormDialog>
      <Results id={results} onClose={() => setResults(null)} />
      <PrintPaperDialog paperId={printing} onClose={() => setPrinting(null)} />
      <ConfirmDelete open={!!removing} noun={noun} onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deletePaper(removing.id, type), qc, ['lms-papers'], 'Deleted'); }} />
    </div>
  );
}

/* ───────────── Online exam (papers + question bank) ───────────── */
export const QuestionBankScreen = () => <QuestionBank />;

export function OnlineExamScreen() {
  const [tab, setTab] = React.useState<'papers' | 'bank' | 'blueprints' | 'templates'>('papers');
  return (
    <div className="space-y-4">
      <div className="inline-flex gap-1 rounded-control border border-border bg-surface p-1" role="tablist" aria-label="Online exam">
        <Button role="tab" aria-selected={tab === 'papers'} size="sm" variant={tab === 'papers' ? 'primary' : 'ghost'} onClick={() => setTab('papers')}>Question papers</Button>
        <Button role="tab" aria-selected={tab === 'bank'} size="sm" variant={tab === 'bank' ? 'primary' : 'ghost'} onClick={() => setTab('bank')}>Question bank</Button>
        <Button role="tab" aria-selected={tab === 'blueprints'} size="sm" variant={tab === 'blueprints' ? 'primary' : 'ghost'} onClick={() => setTab('blueprints')}>Blueprints</Button>
        <Button role="tab" aria-selected={tab === 'templates'} size="sm" variant={tab === 'templates' ? 'primary' : 'ghost'} onClick={() => setTab('templates')}>Templates</Button>
      </div>
      {tab === 'papers' ? <QuestionPapers /> : tab === 'bank' ? <QuestionBank /> : tab === 'blueprints' ? <AssessmentBlueprints /> : <PaperTemplates />}
    </div>
  );
}
