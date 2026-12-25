'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { NotebookPen, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, SearchInput, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { FormDialog, run } from '@/features/exam/common';
import { Header } from '@/features/inventory/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import { deleteSyllabusPlan, fetchPlanCurricula, fetchSyllabusPlans, saveSyllabusPlan, type SyllabusPlan } from '@/services/lms-syllabus-plan';
import { useScope } from '../common';

/** LMS + PAL > Curriculum Planning > Syllabus Plan: objectives, outcomes, materials, assessment and progress per subject. */

const KEYS = ['lms-syllabus-plans'];
const PARTS = [
  ['objectives', 'Objectives'],
  ['learning_outcomes', 'Learning outcomes'],
  ['suggested_materials', 'Suggested materials'],
  ['assessment_plan', 'Assessment plan'],
] as const;

type TextKey = (typeof PARTS)[number][0];
type Form = { id: number | null; standard: number; subject: number; curriculum: string; title: string; progress: string } & Record<TextKey, string>;

export function SyllabusPlanScreen() {
  const { ready } = useLive();
  const qc = useQueryClient();
  const sc = useScope('subject', 'none');
  const [text, setText] = React.useState('');
  const params = { standard_id: sc.standard, subject_id: sc.subject };
  const q = useQuery({ queryKey: ['live', 'lms-syllabus-plans', params], queryFn: () => fetchSyllabusPlans(params), enabled: ready });
  const [form, setForm] = React.useState<Form | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<SyllabusPlan | null>(null);
  const curricula = useQuery({
    queryKey: ['live', 'lms-syllabus-curricula', form?.standard, form?.subject],
    queryFn: () => fetchPlanCurricula({ standard_id: form!.standard, subject_id: form!.subject }),
    enabled: ready && !!form,
  });
  const noCurriculum = !!form && curricula.data?.length === 0;

  const find = text.trim().toLowerCase();
  const rows = (q.data ?? []).filter((r) => !find || `${r.title ?? ''} ${r.subject ?? ''} ${r.curriculum ?? ''}`.toLowerCase().includes(find));

  const openNew = () => setForm({ id: null, standard: sc.standard!, subject: sc.subject!, curriculum: '', title: '', progress: '', objectives: '', learning_outcomes: '', suggested_materials: '', assessment_plan: '' });
  const openEdit = (r: SyllabusPlan) => setForm({
    id: r.id, standard: r.standard_id, subject: r.subject_id, curriculum: String(r.curriculum_id), title: r.title ?? '', progress: r.progress_tracking ? String(r.progress_tracking) : '',
    objectives: r.objectives ?? '', learning_outcomes: r.learning_outcomes ?? '', suggested_materials: r.suggested_materials ?? '', assessment_plan: r.assessment_plan ?? '',
  });

  return (
    <div className="space-y-4">
      <Header note="What each subject sets out to achieve, how it is assessed and how far it has got. Choose a semester and subject to add one." label="Add syllabus plan" onAdd={openNew} disabled={!sc.standard || !sc.subject} />
      <div className="space-y-3">
        {sc.picker}
        <SearchInput aria-label="Search syllabus plans" placeholder="Search title, subject or curriculum" value={text} onChange={(e) => setText(e.target.value)} onClear={() => setText('')} className="sm:max-w-sm" />
      </div>

      {!ready || q.isLoading ? <div className="space-y-3"><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
        : q.error ? <Card><ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></Card>
          : rows.length === 0 ? <Card><EmptyState icon={<NotebookPen aria-hidden />} title="No syllabus plans" description={find ? 'Try another search.' : 'Nothing has been planned for this choice yet.'} /></Card>
            : (
              <ul className="space-y-3">
                {rows.map((r) => (
                  <li key={r.id}>
                    <Card className="space-y-3 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="break-words font-semibold">{r.title || r.curriculum || 'Syllabus plan'}</h3>
                          <p className="text-support text-subtle">{[r.standard, r.subject, r.curriculum].filter(Boolean).join(' · ')}</p>
                        </div>
                        <div className="flex gap-1">
                          <Button size="sm" variant="outline" aria-label={`Edit ${r.title ?? 'syllabus plan'}`} onClick={() => openEdit(r)}><Pencil aria-hidden className="h-4 w-4" /></Button>
                          <Button size="sm" variant="outline" aria-label={`Delete ${r.title ?? 'syllabus plan'}`} onClick={() => setRemoving(r)}><Trash2 aria-hidden className="h-4 w-4" /></Button>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div role="progressbar" aria-label="Progress" aria-valuenow={r.progress_tracking} aria-valuemin={0} aria-valuemax={100} className="h-2 flex-1 overflow-hidden rounded-full bg-background">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, r.progress_tracking)}%` }} />
                        </div>
                        <span className="text-support font-medium tabular-nums">{r.progress_tracking}%</span>
                      </div>
                      <dl className="grid gap-3 md:grid-cols-2">
                        {PARTS.map(([key, label]) => r[key] && (
                          <div key={key} className="min-w-0">
                            <dt className="text-support font-medium text-subtle">{label}</dt>
                            <dd className="mt-0.5 whitespace-pre-line break-words text-sm">{r[key]}</dd>
                          </div>
                        ))}
                      </dl>
                    </Card>
                  </li>
                ))}
              </ul>
            )}

      <FormDialog
        open={!!form} title={form?.id ? 'Edit syllabus plan' : 'Add syllabus plan'} size="lg" onClose={() => setForm(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!form) return;
          setSaving(true);
          const body = {
            standard_id: form.standard, subject_id: form.subject, curriculum_id: form.curriculum ? Number(form.curriculum) : null, title: form.title,
            progress_tracking: form.progress === '' ? null : Number(form.progress), ...Object.fromEntries(PARTS.map(([key]) => [key, form[key]])),
          };
          const ok = await run(() => saveSyllabusPlan(form.id, body), qc, KEYS, 'Saved');
          setSaving(false);
          if (ok) setForm(null);
        }}
      >
        {form && (
          <>
            {noCurriculum && <p className="text-sm text-warning-fg">This subject has no curriculum plan yet. Add one under Curriculum Plan first.</p>}
            <Field label="Curriculum plan" required>{(a) => <Select {...a} value={form.curriculum || undefined} disabled={!curricula.data?.length} onValueChange={(v) => setForm({ ...form, curriculum: v })} options={(curricula.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))} placeholder="Choose a curriculum plan" />}</Field>
            <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
              <Field label="Title">{(a) => <Input {...a} maxLength={255} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />}</Field>
              <Field label="Progress (%)">{(a) => <Input {...a} type="number" min={0} max={100} step="0.01" value={form.progress} onChange={(e) => setForm({ ...form, progress: e.target.value })} />}</Field>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {PARTS.map(([key, label]) => <Field key={key} label={label}>{(a) => <Textarea {...a} rows={3} maxLength={5000} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />}</Field>)}
            </div>
          </>
        )}
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="syllabus plan" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteSyllabusPlan(removing.id), qc, KEYS, 'Deleted'); }} />
    </div>
  );
}
