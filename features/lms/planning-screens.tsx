'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardCheck, Eye, Layers, Pencil, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Select } from '@/components/ui/select';
import { Loading } from '@/features/hrms/shared';
import { FormDialog, Header, RowActions, run, TableCard, THEAD, th, today } from '@/features/inventory/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { fmtDate, fmtInt } from '@/lib/mock/gen';
import {
  deleteCurriculum, deleteLessonPlan, fetchCurricula, fetchCurriculum, fetchLessonPlans, fetchPlanningLookups, recordLesson, saveCurriculum, saveLessonPlan, type CurriculumRow, type LessonPlanRow,
} from '@/services/lms';
import { toast } from '@/stores/toast-store';
import { useLive } from '@/hooks/use-live';
import { useLmsLookups, useTermScope } from './common';
import { useClassPick } from './assess-common';
import { CurriculumUnits } from './planning/curriculum-units';

const dash = (v: unknown) => (v === null || v === undefined || v === '' ? '-' : String(v));

function usePlanningLookups() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'lms-planning-lookups'], queryFn: fetchPlanningLookups, enabled: ready });
  return { ready, ...q, lk: q.data };
}

/* ───────────── Lesson planning ───────────── */
interface PForm { slot: string; date: string; title: string; description: string }
const blankPlan: PForm = { slot: '', date: today(), title: '', description: '' };
interface RForm { status: 'YES' | 'NO'; date: string; reason: string }

/** The add, edit, record and delete dialogs of a lesson plan, shared by the list and the monthly calendar. */
export function usePlanEditor() {
  const qc = useQueryClient();
  const { lk, ready } = usePlanningLookups();
  const slots = lk?.slots ?? [];
  const slotKey = (s: { standard_id: number; division_id: number; subject_id: number }) => `${s.standard_id}-${s.division_id}-${s.subject_id}`;
  const slotOptions = slots.map((s) => ({ value: slotKey(s), label: `${s.standard} · ${s.division} · ${s.subject ?? '-'}` }));

  const [editing, setEditing] = React.useState<LessonPlanRow | 'new' | null>(null);
  const [form, setForm] = React.useState<PForm>(blankPlan);
  const [saving, setSaving] = React.useState(false);
  const [recording, setRecording] = React.useState<LessonPlanRow | null>(null);
  const [rec, setRec] = React.useState<RForm>({ status: 'YES', date: today(), reason: '' });
  const [removing, setRemoving] = React.useState<LessonPlanRow | null>(null);
  const keys = ['lms-lesson-plans', 'lms-curricula', 'lms-planning-report'];

  const openNew = (date?: string) => { setForm({ ...blankPlan, date: date ?? blankPlan.date }); setEditing('new'); };
  const openEdit = (r: LessonPlanRow) => { setForm({ slot: slotKey(r), date: r.school_date ?? today(), title: r.title, description: r.description ?? '' }); setEditing(r); };
  const openRecord = (r: LessonPlanRow) => { setRec({ status: r.status ?? 'YES', date: r.done_on ?? r.school_date ?? today(), reason: r.reason ?? '' }); setRecording(r); };

  const dialogs = (
    <>
      <FormDialog
        open={!!editing} title={editing === 'new' ? 'Plan a lesson' : 'Edit lesson plan'} onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault();
          const s = slots.find((x) => slotKey(x) === form.slot);
          if (!s) { toast.error('Not saved', 'Choose a class and subject.'); return; }
          setSaving(true);
          const body = { title: form.title, description: form.description || null, school_date: form.date, standard_id: s.standard_id, division_id: s.division_id, subject_id: s.subject_id };
          const ok = await run(() => saveLessonPlan(editing && editing !== 'new' ? editing.id : null, body), qc, keys, 'Saved');
          setSaving(false); if (ok) setEditing(null);
        }}
      >
        <Field label="Class, division and subject" required>{(a) => <Select {...a} value={form.slot || undefined} onValueChange={(v) => setForm((s) => ({ ...s, slot: v }))} options={slotOptions} placeholder="Choose what you teach" />}</Field>
        <Field label="Lesson date" required>{(a) => <Input {...a} type="date" required value={form.date} onChange={(e) => setForm((s) => ({ ...s, date: e.target.value }))} />}</Field>
        <Field label="Title" required>{(a) => <Input {...a} required maxLength={150} value={form.title} onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))} />}</Field>
        <Field label="Details">{(a) => <Textarea {...a} rows={3} maxLength={250} value={form.description} onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))} />}</Field>
      </FormDialog>
      <FormDialog
        open={!!recording} title={recording ? `Was it taught? ${recording.title}` : 'Record lesson'} onClose={() => setRecording(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); if (!recording) return; setSaving(true);
          const ok = await run(() => recordLesson(recording.id, rec), qc, keys, 'Saved');
          setSaving(false); if (ok) setRecording(null);
        }}
      >
        <Field label="Lesson taught" required>{(a) => <Select {...a} value={rec.status} onValueChange={(v) => setRec((s) => ({ ...s, status: v as 'YES' | 'NO' }))} options={[{ value: 'YES', label: 'Yes, it was taught' }, { value: 'NO', label: 'No, it was not taught' }]} />}</Field>
        <Field label="Date" required>{(a) => <Input {...a} type="date" required value={rec.date} onChange={(e) => setRec((s) => ({ ...s, date: e.target.value }))} />}</Field>
        <Field label="Remarks" required helper="What was covered, or why it was not taught.">{(a) => <Textarea {...a} rows={3} required maxLength={250} value={rec.reason} onChange={(e) => setRec((s) => ({ ...s, reason: e.target.value }))} />}</Field>
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="lesson plan" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteLessonPlan(removing.id), qc, keys, 'Deleted'); }} />
    </>
  );
  return { lk, ready, slots, openNew, openEdit, openRecord, askDelete: setRemoving, dialogs };
}

export function LessonPlanningScreen() {
  const { lk, ready, slots, openNew, openEdit, openRecord, askDelete: setRemoving, dialogs } = usePlanEditor();
  const pick = useClassPick();
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const params = { from: from || undefined, to: to || undefined, standard_id: pick.standard, division_id: pick.division, subject_id: pick.subject };
  const q = useQuery({ queryKey: ['live', 'lms-lesson-plans', params], queryFn: () => fetchLessonPlans(params), enabled: ready });

  return (
    <div className="space-y-4">
      <Header note={lk?.admin ? 'Every teacher\u2019s lesson plans. Only the teacher who made a plan can change it.' : 'Plan your lessons by date, class and subject, then record whether each one was taught.'}
        label="Plan a lesson" onAdd={() => openNew()} disabled={slots.length === 0} />
      {ready && !lk?.admin && slots.length === 0 && !q.isLoading && <Alert variant="info">You have no classes in the timetable for this academic year, so there is nothing to plan yet.</Alert>}
      {ready && lk?.admin && slots.length === 0 && <Alert variant="info">You are viewing all teachers&apos; plans. To plan a lesson yourself you need classes in the timetable.</Alert>}
      <div className="space-y-3">
        {pick.picker}
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="From">{(a) => <Input {...a} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />}</Field>
          <Field label="To">{(a) => <Input {...a} type="date" min={from || undefined} value={to} onChange={(e) => setTo(e.target.value)} />}</Field>
        </div>
      </div>
      <TableCard loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={(q.data ?? []).length === 0} emptyTitle="No lesson plans" emptyText="Lesson plans you add appear here, newest date first.">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular" style={{ minWidth: '54rem' }}>
            <thead className={THEAD}><tr><th className={th}>Date</th><th className={th}>Lesson</th><th className={th}>Semester and subject</th>{lk?.admin && <th className={th}>Teacher</th>}<th className={th}>Taught</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {(q.data ?? []).map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="whitespace-nowrap px-4 py-2.5">{r.school_date ? fmtDate(r.school_date) : '-'}</td>
                  <td className="px-4 py-2.5"><span className="font-medium text-navy">{r.title}</span>{r.description && <div className="line-clamp-1 text-support text-text-secondary">{r.description}</div>}</td>
                  <td className="px-4 py-2.5">{r.standard} · {dash(r.division)}<div className="text-support text-text-secondary">{dash(r.subject)}</div></td>
                  {lk?.admin && <td className="px-4 py-2.5">{dash(r.teacher)}</td>}
                  <td className="px-4 py-2.5">
                    <StatusBadge status={r.status === 'YES' ? 'Completed' : r.status === 'NO' ? 'Cancelled' : 'Planned'} />
                    {r.reason && <div className="mt-1 line-clamp-1 text-support text-text-secondary">{r.reason}{r.done_on ? ` · ${fmtDate(r.done_on)}` : ''}</div>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    {r.mine ? (
                      <>
                        <Button size="sm" variant="ghost" aria-label="Record whether taught" onClick={() => openRecord(r)}><ClipboardCheck className="size-3.5" /></Button>
                        <RowActions noun="lesson plan" onEdit={() => openEdit(r)} onDelete={() => setRemoving(r)} />
                      </>
                    ) : <span className="text-support text-text-secondary">View only</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      {dialogs}
    </div>
  );
}

/* ───────────── Curriculum plans ───────────── */
interface CForm {
  standard: string; subject: string; board: string; name: string; alignment: string; holistic: string; models: string[]; objective: string; chapter: string; outcome: string; assessment: string;
}
const blankCur: CForm = { standard: '', subject: '', board: '', name: '', alignment: '', holistic: '', models: [], objective: '', chapter: '', outcome: '', assessment: '' };

/** The old ERP stores some of these fields as HTML; show it as readable text. */
const plain = (html: string | null) => (html ?? '').replace(/<\/(li|p|h\d|div|tr)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();

export function CurriculumView({ id, onClose }: { id: number | null; onClose: () => void }) {
  const q = useQuery({ queryKey: ['live', 'lms-curriculum', id], queryFn: () => fetchCurriculum(id!), enabled: id !== null });
  const c = q.data;
  const sections: [string, string | null | undefined][] = c ? [['Curriculum alignment', c.curriculum_alignment], ['Holistic curriculum', c.holistic_curriculum], ['Objective', c.objective], ['Chapters', c.chapter], ['Outcome', c.outcome], ['Assessment tool', c.assessment_tool]] : [];
  return (
    <Dialog open={id !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={c?.curriculum_name ?? 'Curriculum plan'} size="lg">
        {q.isLoading ? <Loading /> : q.error ? <Alert variant="danger">{(q.error as Error).message}</Alert> : c && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-2">{c.models.length === 0 ? <span className="text-text-secondary">No teaching models chosen.</span> : c.models.map((m) => <Badge key={m} variant="info">{m.split(' (')[0]}</Badge>)}</div>
            <div><p className="mb-1 text-support text-text-secondary">Lessons completed: {c.completed_lessons} of {c.total_lessons}</p><Progress value={c.total_lessons ? (c.completed_lessons * 100) / c.total_lessons : 0} tone="success" label="Lessons completed" /></div>
            {sections.filter(([, v]) => plain(v ?? null)).map(([label, v]) => <div key={label}><h3 className="font-semibold text-navy">{label}</h3><p className="mt-0.5 whitespace-pre-line text-text-secondary">{plain(v ?? null)}</p></div>)}
            <div>
              <h3 className="mb-1 font-semibold text-navy">Course outcomes</h3>
              {c.outcomes.length === 0 ? <p className="text-text-secondary">No course outcomes are set for this subject.</p> : (
                <ul className="divide-y divide-border rounded-control border border-border">
                  {c.outcomes.map((o) => (
                    <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                      <span>{o.short_code && <span className="mr-2 font-medium">{o.short_code}</span>}{o.title}</span>
                      <span className="flex flex-wrap gap-1">{o.programme_outcomes.length === 0 ? <span className="text-support text-text-secondary">Not mapped</span> : o.programme_outcomes.map((p) => <Badge key={p} variant="neutral">{p}</Badge>)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function CurriculumPlanScreen() {
  const qc = useQueryClient();
  const { lk: pl } = usePlanningLookups();
  const { ready, lk } = useLmsLookups();
  const q = useQuery({ queryKey: ['live', 'lms-curricula'], queryFn: () => fetchCurricula(), enabled: ready });
  const [editing, setEditing] = React.useState<number | 'new' | null>(null);
  const [form, setForm] = React.useState<CForm>(blankCur);
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<CurriculumRow | null>(null);
  const [viewing, setViewing] = React.useState<number | null>(null);
  const [unitsOf, setUnitsOf] = React.useState<CurriculumRow | null>(null);
  const set = <K extends keyof CForm>(k: K, v: CForm[K]) => setForm((s) => ({ ...s, [k]: v }));
  const { standards: stdOptions } = useTermScope(lk);
  const subOptions = (lk?.subjects ?? []).filter((x) => String(x.standard_id) === form.standard).map((x) => ({ value: String(x.subject_id), label: x.name }));

  const openEdit = async (r: CurriculumRow) => {
    try {
      const f = await fetchCurriculum(r.id);
      setForm({ standard: String(f.standard_id), subject: String(f.subject_id), board: String(f.board_id), name: f.curriculum_name, alignment: f.curriculum_alignment ?? '', holistic: f.holistic_curriculum ?? '', models: f.models,
        objective: f.objective ?? '', chapter: f.chapter ?? '', outcome: f.outcome ?? '', assessment: f.assessment_tool ?? '' });
      setEditing(r.id);
    } catch (err) { toast.error('Could not open the plan', (err as Error).message); }
  };

  if (unitsOf) return <CurriculumUnits plan={unitsOf} onBack={() => setUnitsOf(null)} />;

  return (
    <div className="space-y-4">
      <Header note="The course design of each subject: board, teaching models, objectives and outcomes, with how many planned lessons are done." label="Add curriculum plan" onAdd={() => { setForm(blankCur); setEditing('new'); }} />
      <TableCard loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={(q.data ?? []).length === 0} emptyTitle="No curriculum plans" emptyText="Add the first curriculum plan for a subject.">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular" style={{ minWidth: '52rem' }}>
            <thead className={THEAD}><tr><th className={th}>Curriculum</th><th className={th}>Semester and subject</th><th className={th}>Board</th><th className={th}>Models</th><th className={th}>Lessons done</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {(q.data ?? []).map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5 font-medium text-navy">{r.curriculum_name}</td>
                  <td className="px-4 py-2.5">{r.standard}<div className="text-support text-text-secondary">{dash(r.subject)}</div></td>
                  <td className="px-4 py-2.5">{dash(r.board)}</td>
                  <td className="px-4 py-2.5">{r.models.length ? r.models.map((m) => m.split(' (')[0]).join(', ') : '-'}</td>
                  <td className="min-w-40 px-4 py-2.5"><div className="mb-1 text-support text-text-secondary">{fmtInt(r.completed_lessons)} of {fmtInt(r.total_lessons)}</div><Progress value={r.total_lessons ? (r.completed_lessons * 100) / r.total_lessons : 0} tone="success" label={`${r.curriculum_name} progress`} /></td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    <Button size="sm" variant="outline" onClick={() => setUnitsOf(r)}><Layers className="size-3.5" />Units &amp; outcomes</Button>
                    <Button size="sm" variant="ghost" aria-label="View curriculum plan" onClick={() => setViewing(r.id)}><Eye className="size-3.5" /></Button>
                    <RowActions noun="curriculum plan" onEdit={() => openEdit(r)} onDelete={() => setRemoving(r)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      <FormDialog
        open={!!editing} title={editing === 'new' ? 'Add curriculum plan' : 'Edit curriculum plan'} size="lg" onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); setSaving(true);
          const body = { standard_id: Number(form.standard), subject_id: Number(form.subject), board_id: Number(form.board), curriculum_name: form.name, curriculum_alignment: form.alignment || null, holistic_curriculum: form.holistic || null,
            model_integration: form.models, objective: form.objective || null, chapter: form.chapter || null, outcome: form.outcome || null, assessment_tool: form.assessment || null };
          const ok = await run(() => saveCurriculum(editing && editing !== 'new' ? editing : null, body), qc, ['lms-curricula', 'lms-curriculum'], 'Saved');
          setSaving(false); if (ok) setEditing(null);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Semester" required>{(a) => <Select {...a} value={form.standard || undefined} onValueChange={(v) => setForm((s) => ({ ...s, standard: v, subject: '' }))} options={stdOptions} placeholder="Choose a semester" />}</Field>
          <Field label="Subject" required>{(a) => <Select {...a} value={form.subject || undefined} disabled={!form.standard} onValueChange={(v) => set('subject', v)} options={subOptions} placeholder="Choose a subject" />}</Field>
          <Field label="University or board" required>{(a) => <Select {...a} value={form.board || undefined} onValueChange={(v) => set('board', v)} options={(pl?.boards ?? []).map((b) => ({ value: String(b.id), label: b.name }))} placeholder="Choose a board" />}</Field>
          <Field label="Curriculum name" required>{(a) => <Input {...a} required maxLength={255} value={form.name} onChange={(e) => set('name', e.target.value)} />}</Field>
          <Field label="Curriculum alignment" className="sm:col-span-2">{(a) => <Textarea {...a} rows={3} maxLength={20000} value={form.alignment} onChange={(e) => set('alignment', e.target.value)} />}</Field>
          <Field label="Holistic curriculum" className="sm:col-span-2">{(a) => <Textarea {...a} rows={3} maxLength={20000} value={form.holistic} onChange={(e) => set('holistic', e.target.value)} />}</Field>
        </div>
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium text-foreground">Teaching models</legend>
          {(pl?.models ?? []).map((m) => (
            <label key={m} className="flex items-center gap-2 text-sm"><Checkbox checked={form.models.includes(m)} onCheckedChange={(v) => set('models', v === true ? [...form.models, m] : form.models.filter((x) => x !== m))} />{m}</label>
          ))}
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Objective">{(a) => <Textarea {...a} rows={3} maxLength={20000} value={form.objective} onChange={(e) => set('objective', e.target.value)} />}</Field>
          <Field label="Chapters">{(a) => <Textarea {...a} rows={3} maxLength={20000} value={form.chapter} onChange={(e) => set('chapter', e.target.value)} />}</Field>
          <Field label="Outcome">{(a) => <Textarea {...a} rows={3} maxLength={20000} value={form.outcome} onChange={(e) => set('outcome', e.target.value)} />}</Field>
          <Field label="Assessment tool">{(a) => <Textarea {...a} rows={3} maxLength={20000} value={form.assessment} onChange={(e) => set('assessment', e.target.value)} />}</Field>
        </div>
      </FormDialog>
      <CurriculumView id={viewing} onClose={() => setViewing(null)} />
      <ConfirmDelete open={!!removing} noun="curriculum plan" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteCurriculum(removing.id), qc, ['lms-curricula'], 'Deleted'); }} />
    </div>
  );
}
