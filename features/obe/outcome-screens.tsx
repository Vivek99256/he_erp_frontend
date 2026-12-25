'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE } from '@/components/filters/academic-scope-selects';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { THEAD, th, TableCard } from '@/features/hrms/shared';
import { ConfirmDelete } from '@/features/transport/master-screen';
import {
  deleteCourseOutcome, deleteProgramOutcome, fetchCourseOutcomes, fetchObeChapters, fetchProgramOutcomes, saveCourseOutcome, saveProgramOutcome,
  type Outcome, type OutcomeInput,
} from '@/services/obe';
import { ALL, FormDialog, Header, RowActions, run } from '@/features/exam/common';
import { useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import { useObeLookups, useTermStandards } from './common';

type Form = { grade: string; std: string; sub: string; chapter: string; title: string; code: string; order: string; show: boolean; available: boolean };
const blank: Form = { grade: '', std: '', sub: '', chapter: '', title: '', code: '', order: '', show: true, available: true };

/** Shared by programme outcomes (POs, may cover a whole programme) and course outcomes (COs, always for one class and subject). */
function OutcomeScreen({ course }: { course: boolean }) {
  const qc = useQueryClient();
  const lk = useObeLookups();
  const key = course ? 'obe-course-outcomes' : 'obe-program-outcomes';
  const noun = course ? 'course outcome' : 'programme outcome';
  const [grade, setGrade] = React.useState(ALL);
  const [scope, setScope] = React.useState(EMPTY_ACADEMIC_SCOPE);
  const { institute_id, syear, term_id } = useLive();
  React.useEffect(() => { setScope(EMPTY_ACADEMIC_SCOPE); }, [institute_id, syear, term_id]);
  const classes = useAcademicLookups().data?.standards ?? [];
  const inTerm = useTermStandards();
  const fStd = scope.standardId;
  const list = useQuery({
    queryKey: ['live', key, grade, fStd],
    queryFn: () => (course ? fetchCourseOutcomes({ standard_id: fStd || undefined }) : fetchProgramOutcomes({ grade_id: grade === ALL ? undefined : grade })),
    enabled: lk.ready,
  });
  const [editing, setEditing] = React.useState<Outcome | 'new' | null>(null);
  const [form, setForm] = React.useState<Form>(blank);
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<Outcome | null>(null);
  // a section without a semester is narrowed here; outcomes with no class stay visible so they can be fixed
  const rows = (list.data ?? []).filter((r) => !course || !scope.gradeId || fStd || !r.standard_id || classes.some((c) => c.id === r.standard_id && c.grade_id === Number(scope.gradeId)));
  const unplaced = course ? rows.filter((r) => !r.standard_id || !r.subject_id).length : 0;

  // the header term's semesters, plus the one an edited outcome already has
  const stds = lk.standards.filter((s) => (!form.grade || String(s.grade_id) === form.grade) && (inTerm.has(s.id) || String(s.id) === form.std));
  const subs = lk.subjects.filter((s) => String(s.standard_id) === form.std);
  const chapters = useQuery({ queryKey: ['live', 'obe-chapters', form.sub], queryFn: () => fetchObeChapters(Number(form.sub)), enabled: !course && !!form.sub && editing !== null });

  const open = (r: Outcome | 'new') => {
    setEditing(r);
    setForm(r === 'new' ? { ...blank, grade: !course && grade !== ALL ? grade : '' } : {
      grade: String(r.grade_id), std: r.standard_id ? String(r.standard_id) : '', sub: r.subject_id ? String(r.subject_id) : '', chapter: r.chapter_id ? String(r.chapter_id) : '',
      title: r.title, code: r.short_code, order: r.sort_order == null ? '' : String(r.sort_order), show: !!r.show_hide, available: !!r.availability,
    });
  };
  const set = (p: Partial<Form>) => setForm((s) => ({ ...s, ...p }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    const body: OutcomeInput = {
      grade_id: Number(form.grade), standard_id: form.std ? Number(form.std) : null, subject_id: form.sub ? Number(form.sub) : null, ...(course ? {} : { chapter_id: form.chapter ? Number(form.chapter) : null }),
      title: form.title.trim(), short_code: form.code.trim(), sort_order: form.order === '' ? '' : Number(form.order), availability: form.available, show_hide: form.show,
    };
    const id = editing && editing !== 'new' ? editing.id : null;
    const ok = await run(() => (course ? saveCourseOutcome(id, body) : saveProgramOutcome(id, body)), qc, [key], 'Saved');
    setSaving(false); if (ok) setEditing(null);
  };

  return (
    <div className="space-y-4">
      <Header
        note={course ? 'What a student should be able to do after a subject. Tag exam parts with a course outcome to measure it.' : 'What a programme promises its graduates (POs and PSOs). A semester and subject are optional, for outcomes tied to one subject.'}
        label={`Add ${noun}`} onAdd={() => open('new')}
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {course
          ? <AcademicScopeSelects value={scope} onChange={setScope} showDivision={false} allLabels={{ grade: 'All sections', standard: 'All semesters' }} />
          : <Field label="Programme">{(a) => <Select {...a} value={grade} onValueChange={setGrade} options={[{ value: ALL, label: 'All programmes' }, ...lk.grades.map((g) => ({ value: String(g.id), label: g.name }))]} />}</Field>}
      </div>
      {unplaced > 0 && <Alert variant="warning" title={`${unplaced} ${unplaced === 1 ? 'outcome has' : 'outcomes have'} no semester or subject`}>Edit them and choose the semester and subject, otherwise they do not appear in the CO to PO mapping.</Alert>}
      <TableCard loading={!lk.ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle={`No ${noun}s`} emptyText={`Add a ${noun} to get started.`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[52rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>Code</th><th className={th}>Outcome</th><th className={th}>{course ? 'Semester' : 'Programme'}</th><th className={th}>{course ? 'Subject' : 'Semester and subject'}</th><th className={`${th} text-right`}>Order</th><th className={th}>Status</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="align-top hover:bg-background/60">
                  <td className="whitespace-nowrap px-4 py-2.5 font-medium text-navy">{r.short_code}</td>
                  <td className="max-w-[32rem] px-4 py-2.5">{r.title}</td>
                  <td className="px-4 py-2.5">{course ? r.standard ?? <span className="text-warning-fg">Not set</span> : r.grade ?? '-'}</td>
                  <td className="px-4 py-2.5">{course ? r.subject ?? <span className="text-warning-fg">Not set</span> : [r.standard, r.subject].filter(Boolean).join(' · ') || 'Whole programme'}</td>
                  <td className="px-4 py-2.5 text-right">{r.sort_order ?? '-'}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={r.show_hide ? 'Active' : 'Inactive'} /></td>
                  <td className="px-4 py-2.5 text-right"><RowActions noun={noun} onEdit={() => open(r)} onDelete={() => setRemoving(r)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>

      <FormDialog open={!!editing} size="md" title={editing === 'new' ? `Add ${noun}` : `Edit ${noun}`} onClose={() => setEditing(null)} saving={saving} onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Programme" required>{(a) => <Select {...a} value={form.grade || undefined} placeholder="Choose" onValueChange={(v) => set({ grade: v, std: '', sub: '', chapter: '' })} options={lk.grades.map((g) => ({ value: String(g.id), label: g.name }))} />}</Field>
          <Field label="Code" required helper={course ? 'For example CO1' : 'For example PO1 or PSO1 (up to 10 characters)'}>{(a) => <Input {...a} required maxLength={course ? 60 : 10} value={form.code} onChange={(e) => set({ code: e.target.value })} />}</Field>
          <Field label="Semester" required={course}>{(a) => <Select {...a} value={form.std || (course ? undefined : ALL)} placeholder="Choose" disabled={!form.grade} onValueChange={(v) => set({ std: v === ALL ? '' : v, sub: '', chapter: '' })} options={[...(course ? [] : [{ value: ALL, label: 'Whole programme' }]), ...stds.map((s) => ({ value: String(s.id), label: s.name }))]} />}</Field>
          <Field label="Subject" required={course}>{(a) => <Select {...a} value={form.sub || (course ? undefined : ALL)} placeholder="Choose" disabled={!form.std} onValueChange={(v) => set({ sub: v === ALL ? '' : v, chapter: '' })} options={[...(course ? [] : [{ value: ALL, label: 'No subject' }]), ...subs.map((s) => ({ value: String(s.subject_id), label: s.name }))]} />}</Field>
          {!course && <Field label="Chapter">{(a) => <Select {...a} value={form.chapter || ALL} disabled={!form.sub} onValueChange={(v) => set({ chapter: v === ALL ? '' : v })} options={[{ value: ALL, label: 'No chapter' }, ...(chapters.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))]} />}</Field>}
          <Field label="Order">{(a) => <Input {...a} type="number" min={0} max={100000} value={form.order} onChange={(e) => set({ order: e.target.value })} />}</Field>
        </div>
        <Field label="Outcome" required>{(a) => <Textarea {...a} required rows={3} maxLength={255} value={form.title} onChange={(e) => set({ title: e.target.value })} />}</Field>
        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.show} onCheckedChange={(v) => set({ show: v === true })} />Show in mapping and reports</label>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.available} onCheckedChange={(v) => set({ available: v === true })} />Available</label>
        </div>
      </FormDialog>
      <ConfirmDelete open={!!removing} noun={noun} onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => (course ? deleteCourseOutcome(removing.id) : deleteProgramOutcome(removing.id)), qc, [key], 'Deleted'); }} />
    </div>
  );
}

export const ProgramOutcomesScreen = () => <OutcomeScreen course={false} />;
export const CourseOutcomesScreen = () => <OutcomeScreen course />;
